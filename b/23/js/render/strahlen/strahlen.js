// Die Durchgänge der Strahlen, auf WebGL 2 und WebGPU gleich. Kein eigener Knoten mit versteckter Reihenfolge: rechne() läuft vor dem
// Szenendurchgang, die Materialien lesen danach fertige Texturen (lesen.js). Alles in halber Auflösung je Seite (Stufe Niedrig: ein Viertel), RGBA16F:
//   1 Vorpass   Geometrie von ctx.schatten.vor:   rgb = Normale in der Welt, a = Abstand (−z) in m, 0 = nichts
//   2 Spur      je Bildpunkt ein Schattenstrahl zu einer nach Beitrag gewählten Lampe und ein Abpraller
//   3 Sammeln   Verlauf aus dem vorigen Bild, geprüft an Tiefe und Normale
//   4 Filter    à-trous 3 × 3 mit Schrittweite 1, 2, 4
// Spur, Sammeln und Filter schreiben je zwei Bilder:
//   A  rgb = Verhältnis «mit Schatten / ohne Schatten» des direkten Lichts je Farbkanal, −1 = keine Lampe sieht die Fläche an
//      a   = freier Anteil des Halbraums, geschlossen gerechnet (sicht.umgebung), rauschfrei
//   B  rgb = Licht des Abprallers (Leuchtdichte, kosinusgewichtet gemittelt) geteilt durch die Lichtstärke aller Lampen zusammen (u.mass)
//      a   = Länge des Verlaufs in Bildern
// Weil beide Grössen nur Verhältnisse sind, gilt der Verlauf weiter, wenn alle Lampen im gleichen Mass heller oder dunkler werden.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, abs, cos, cross, dot, exp, exp2, float, floor, fract, int, interleavedGradientNoise, ivec2, log2, max, min, mix, normalWorld,
  normalize, outputStruct, positionView, pow, screenCoordinate, select, sin, sqrt, texture, uniform, vec2, vec3, vec4
} from 'three/tsl';
import { abfall } from '../lichterfeld.js';
import { SONNE } from '../../lichtquellen.js';
import { DATEN, KANTE } from './blaurauschen.js';
import { Paar, WEIT, ziel } from './lesen.js';

const HELL = 1.5;                                // Obergrenze eines einzelnen Abprallers (Anteil von u.mass): sonst blitzen Punkte auf, wenn ein Strahl die Decke dicht über einer Kugel trifft
const ZAEHLT_BIS = 2000;                         // darüber stellt halbe Genauigkeit nicht mehr jede ganze Zahl dar

const hell3 = v => dot(v, vec3(0.3, 0.5, 0.2));

function rauschtextur() {
  const roh = atob(DATEN), d = new Uint8Array(roh.length);
  for (let i = 0; i < d.length; i++) d[i] = roh.charCodeAt(i);
  const t = new THREE.DataTexture(d, KANTE, KANTE);
  t.needsUpdate = true; t.name = 'blaurauschen';
  return t;
}

// sonne: ctx.sonne. Ihr Schatten läuft nicht über die Strahlen, nur ihr Abpraller (ohne Zufall am Treffer).
// szene: Geometrie des Vorpasses, sicht und feld (Lampen) von render/schatten, schnitt: schnitt.js, leser: lesen.js, deckel: siehe HELL
export function baueStrahlen(camera, { szene, sicht, feld, schnitt, leser, sonne, deckel = HELL }) {
  const vor = [ziel('strahlen-vorpass A', 1, true), ziel('strahlen-vorpass B', 1, true)];
  const spur = ziel('strahlen-spur', 2), verlauf = [ziel('strahlen-verlauf A', 2), ziel('strahlen-verlauf B', 2)], sieb = [ziel('strahlen-filter A', 2), ziel('strahlen-filter B', 2)];
  const T = {
    vor: texture(vor[0].texture), vorAlt: texture(vor[1].texture),
    neuA: texture(spur.textures[0]), neuB: texture(spur.textures[1]), altA: texture(verlauf[1].textures[0]), altB: texture(verlauf[1].textures[1]),
    einA: texture(verlauf[0].textures[0]), einB: texture(verlauf[0].textures[1]),
    rauschen: texture(rauschtextur())
  };
  const u = {
    gross: uniform(new THREE.Vector2(1, 1)), mass: leser.u.mass, grossAlt: uniform(new THREE.Vector2(1, 1)),
    auge: uniform(new THREE.Vector3()), rechts: uniform(new THREE.Vector3()), oben: uniform(new THREE.Vector3()), vorn: uniform(new THREE.Vector3()),
    altVP: uniform(new THREE.Matrix4()),
    w1: uniform(new THREE.Vector4()), w2: uniform(new THREE.Vector4()), w3: uniform(new THREE.Vector4()), saat: uniform(0),
    kappung: uniform(0), hoechstA: uniform(1), hoechstB: uniform(1),      // Verlauf: Rest nach Änderung des Lichts, Obergrenzen für Schatten und Abpraller
    schritt: uniform(1, 'int'), sigma: uniform(1)
  };

  const punkt = () => ivec2(floor(screenCoordinate.xy)).toVar();
  const uvVon = q => vec2(q).add(0.5).div(u.gross);
  const strahl = uv => u.vorn.add(u.rechts.mul(uv.x.mul(2).sub(1))).add(u.oben.mul(float(1).sub(uv.y.mul(2))));       // Sehstrahl mit Tiefe 1; uv von oben links
  const da = g => g.a.greaterThan(0.01).and(g.a.lessThan(WEIT));

  // Direktes Licht der Lampe i am Punkt P mit der Normalen n. Muss dieselbe Formel sein wie in render/lichterfeld.js.
  const beitrag = (i, P, n) => {
    const o = feld.ort.element(i).toVar(), f = feld.farbe.element(i).toVar(), l = o.xyz.sub(P).toVar(), d2 = dot(l, l).toVar(), d = d2.sqrt().max(1e-4).toVar();
    const flach = select(o.w.lessThan(0), max(l.y.div(d), 0), 1);
    return { o, f, l, d, e: f.xyz.mul(max(dot(n, l), 0).div(d).mul(abfall(d2, o.w)).mul(flach)).toVar() };
  };
  // Alle Lampen einmal: Summe des unbeschatteten Lichts, dazu eine Wahl im Verhältnis zum Beitrag (Reservoir mit einer Zufallszahl)
  const waehle = (P, n, zufall) => {
    const summe = vec3(0).toVar(), W = float(0).toVar(), xi = float(zufall).toVar(), wahl = int(-1).toVar();
    Loop(feld.n, ({ i }) => {
      const { e } = beitrag(i, P, n), g = e.x.add(e.y).add(e.z).toVar();
      If(g.greaterThan(0), () => {
        summe.addAssign(e); W.addAssign(g);
        const t = g.div(W).toVar();
        If(xi.lessThan(t), () => { wahl.assign(i); xi.divAssign(t); }).Else(() => { xi.assign(xi.sub(t).div(max(float(1).sub(t), 1e-6))); });
      });
    });
    return { summe, W, wahl };
  };
  // Licht der gewählten Lampe, geteilt durch die Wahrscheinlichkeit ihrer Wahl, mal Sicht zu einem Zufallspunkt auf ihr
  const schattenstrahl = (P, n, o, wahl, W, z) => {
    const b = beitrag(wahl, P, n), L = b.l.div(b.d).toVar(), eben = b.o.w.lessThan(0).toVar();
    const r = sqrt(z.x).mul(b.f.w.fract()).toVar(), phi = z.y.mul(6.2831853).toVar();
    const t1 = select(eben, vec3(1, 0, 0), normalize(cross(L, select(abs(L.y).lessThan(0.9), vec3(0, 1, 0), vec3(1, 0, 0))))).toVar(), t2 = select(eben, vec3(0, 0, 1), cross(L, t1));
    const auf = b.o.xyz.add(t1.mul(cos(phi)).add(t2.mul(sin(phi))).mul(r));
    return b.e.div(max(b.e.x.add(b.e.y).add(b.e.z), 1e-9)).mul(W).mul(schnitt.durchlicht(o, auf.sub(o), sicht.ort(o), int(b.f.w)));
  };

  const scheint = sonne.u.scheint.greaterThan(0.5), RICHTUNG = vec3(...SONNE.richtung);

  /* ---------- Spur ---------- */
  const mSpur = material('Spur', () => {
    const q = punkt(), g = T.vor.load(q).toVar(), A = vec4(-1, -1, -1, 1).toVar(), B = vec4(0).toVar();
    If(da(g), () => {
      const n = normalize(g.xyz).toVar(), uv = uvVon(q).toVar(), z = g.a.toVar(), V = strahl(uv).mul(z).toVar(), fern = z.mul(0.0015).add(0.006).toVar();
      const p0 = V.add(u.auge).add(n.mul(0.01)).toVar();
      A.a.assign(sicht.umgebung(p0, n, sicht.ort(p0)));
      If(feld.n.greaterThan(0).or(scheint), () => {
        // Acht Bit reichen für die Lampenwahl nicht, der feine Rest kommt aus einem Bildpunktmuster
        const fein = interleavedGradientNoise(vec2(q).add(u.saat.mul(5.588238))).div(256).toVar();
        const r1 = T.rauschen.load(q.mod(ivec2(KANTE))).add(fein).toVar(), r2 = T.rauschen.load(q.add(ivec2(23, 41)).mod(ivec2(KANTE))).add(fein).toVar();
        const a = fract(r1.add(u.w1)).toVar(), b = fract(r2.add(u.w2)).toVar(), c = fract(r1.wzyx.add(r2.yxwz).add(u.w3)).toVar();
        // Startpunkt innerhalb des Bildpunkts verschieben, auf der Tangentialebene: glättet beim Sammeln harte Schattenkanten
        const s = strahl(uv.add(a.zw.sub(0.5).div(u.gross))).toVar(), zn = dot(n, V).div(dot(n, s)).toVar();
        If(abs(zn.sub(z)).lessThan(z.mul(0.05)), () => { V.assign(s.mul(zn)); });
        const P = V.add(u.auge).toVar(), o = P.add(n.mul(fern)).toVar();

        const w = waehle(P, n, a.x);
        If(w.W.greaterThan(1e-6), () => { A.xyz.assign(schattenstrahl(P, n, o, w.wahl, w.W, b.xy).div(max(w.summe, 1e-7)).min(64)); });

        // Abpraller: eine Richtung, nach dem Kosinus verteilt. Am Treffer das direkte Licht aller Lampen, davon eine mit Schattenstrahl.
        const zz = c.x.mul(2).sub(1).toVar(), rr = sqrt(max(float(1).sub(zz.mul(zz)), 0)).toVar(), phi = c.y.mul(6.2831853).toVar();
        const d = normalize(n.add(vec3(rr.mul(cos(phi)), zz, rr.mul(sin(phi))).mul(0.999))).toVar(), t = schnitt.treffer(o, d, b.z).toVar();
        If(t.y.greaterThan(-0.5), () => {
          const k = int(t.y.add(0.5)).toVar(), H = o.add(d.mul(t.x)).toVar(), m = schnitt.seite(k, H).toVar(), oh = H.add(m.mul(0.01)).toVar();
          const v = waehle(H, m, b.w), E = vec3(0).toVar();
          If(v.W.greaterThan(1e-7), () => { E.assign(schattenstrahl(H, m, oh, v.wahl, v.W, c.zw)); });
          If(scheint, () => {
            const cos = dot(m, RICHTUNG).toVar();
            If(cos.greaterThan(0), () => { E.addAssign(sonne.u.staerke.mul(cos).mul(sonne.weg === 'formel' ? schnitt.durchlicht(oh, RICHTUNG.mul(3000), sicht.ort(oh), int(sonne.platz)).mul(sonne.bleche(oh)) : sonne.an(oh, 0.05))); });
          });
          If(E.x.add(E.y).add(E.z).greaterThan(0), () => {
            const L = E.mul(schnitt.albedo.element(k).xyz).div(Math.PI).div(u.mass).toVar();
            B.assign(vec4(L.mul(min(float(deckel).div(max(max(L.x, max(L.y, L.z)), 1e-6)), 1)), 1));
          });
        });
      });
    });
    return Paar(A, B);
  });

  /* ---------- Sammeln ---------- */
  // Halbe Genauigkeit hat zehn Bit Mantisse: Bei langem Verlauf ist der Zuwachs kleiner als eine Stufe und fiele weg, das Bild würde mit
  // der Zeit dunkler. Deshalb selbst runden, mit Zufall.
  const runde = (v, q, k) => {
    const stufe = exp2(floor(log2(max(abs(v), 1e-6))).sub(10)).toVar();
    return floor(v.div(stufe).add(interleavedGradientNoise(vec2(q).add(u.saat.mul(2.083)).add(k)))).mul(stufe);
  };
  const mSammeln = material('Sammeln', () => {
    const q = punkt(), g = T.vor.load(q).toVar(), A = T.neuA.load(q).toVar(), B = vec4(T.neuB.load(q).xyz, 1).toVar();
    If(da(g).and(u.kappung.greaterThan(0)), () => {
      const n = normalize(g.xyz).toVar(), v = strahl(uvVon(q)).mul(g.a).toVar(), c = u.altVP.mul(vec4(v.add(u.auge), 1)).toVar();                    // c.w = Tiefe im vorigen Bild
      If(c.w.greaterThan(0.01), () => {
        const f = vec2(c.x.div(c.w).mul(0.5).add(0.5), c.y.div(c.w).mul(-0.5).add(0.5)).mul(u.grossAlt).sub(0.5).toVar();
        const ganz = floor(f.add(0.5)).toVar();
        f.assign(select(abs(f.sub(ganz)).lessThan(0.004), ganz, f));     // steht die Kamera, genau treffen: sonst verschmiert jedes Bild ein wenig
        const e = ivec2(floor(f)).toVar(), r = f.sub(floor(f)).toVar();
        const tol = c.w.mul(0.01).add(0.01).div(max(abs(dot(n, normalize(v))), 0.08)).toVar();               // bei flachem Blick mehr: ein Bildpunkt springt dort weit
        const sA = vec3(0).toVar(), gA = float(0).toVar(), sB = vec4(0).toVar(), gB = float(0).toVar();
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const s = e.add(ivec2(dx, dy)).toVar(), b = (dx ? r.x : float(1).sub(r.x)).mul(dy ? r.y : float(1).sub(r.y)).toVar();
          If(b.greaterThan(0.001).and(s.x.greaterThanEqual(0)).and(s.y.greaterThanEqual(0)).and(s.x.lessThan(int(u.grossAlt.x))).and(s.y.lessThan(int(u.grossAlt.y))), () => {
            const l = T.vorAlt.load(s).toVar();
            If(abs(l.a.sub(c.w)).lessThan(tol).and(dot(l.xyz, n).greaterThan(0.9)), () => {
              const a = T.altA.load(s).toVar();
              sB.addAssign(T.altB.load(s).mul(b)); gB.addAssign(b);
              If(a.x.greaterThan(-0.5), () => { sA.addAssign(a.xyz.mul(b)); gA.addAssign(b); });
            });
          });
        }
        If(gB.greaterThan(0.05), () => {
          const alt = sB.div(gB).toVar(), zahl = min(alt.w, u.kappung).toVar();
          B.assign(vec4(runde(mix(alt.xyz, B.xyz, float(1).div(min(zahl, u.hoechstB.sub(1)).add(1))), q, 11.3), min(zahl.add(1), ZAEHLT_BIS)));
          If(gA.greaterThan(0.02), () => {
            const vorher = sA.div(gA).toVar();
            If(A.x.lessThan(-0.5), () => { A.xyz.assign(vorher); })
              .Else(() => { A.xyz.assign(runde(mix(vorher, A.xyz, float(1).div(min(zahl, u.hoechstA.sub(1)).add(1))), q, 0)); });
          });
        });
      });
    });
    return Paar(A, B);
  });

  /* ---------- Filter ---------- */
  const mFilter = material('Filter', () => {
    const q = punkt(), g = T.vor.load(q).toVar(), A = T.einA.load(q).toVar(), B = T.einB.load(q).toVar();
    If(da(g), () => {
      const n = normalize(g.xyz).toVar(), P = strahl(uvVon(q)).mul(g.a).toVar(), eng = g.a.mul(0.004).add(0.004).toVar();
      // Kante im Schatten oder Rauschen? Ein Strahl streut höchstens 0,5, nach L Bildern noch 0,5 / √L. Was klar darüber liegt, bleibt stehen.
      const sA = float(2).div(sqrt(min(B.w, u.hoechstA))).mul(u.sigma).add(0.03).toVar(), sB = float(6).div(sqrt(min(B.w, u.hoechstB))).mul(u.sigma.sqrt()).add(0.08).toVar();
      const bekannt = A.x.greaterThan(-0.5).toVar(), mA = A.xyz.toVar(), mB = hell3(B.xyz).toVar();
      const suA = select(bekannt, mA.mul(4), vec3(0)).toVar(), geA = select(bekannt, 4, 0).toVar(), suB = B.xyz.mul(4).toVar(), geB = float(4).toVar();
      for (const [dx, dy, k] of [[-1, 0, 2], [1, 0, 2], [0, -1, 2], [0, 1, 2], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]]) {
        const t = q.add(ivec2(dx, dy).mul(u.schritt)).toVar();
        If(t.x.greaterThanEqual(0).and(t.y.greaterThanEqual(0)).and(t.x.lessThan(int(u.gross.x))).and(t.y.lessThan(int(u.gross.y))), () => {
          const l = T.vor.load(t).toVar();
          If(da(l), () => {                      // Abstand zur Tangentialebene statt Unterschied der Tiefe, sonst zerfallen schräg gesehene Böden in Streifen
            const w = exp(abs(dot(n, strahl(uvVon(t)).mul(l.a).sub(P))).div(eng).negate()).mul(pow(max(dot(l.xyz, n), 0), 8)).mul(k).toVar();
            const a = T.einA.load(t).toVar(), b = T.einB.load(t).xyz.toVar(), hB = hell3(b);
            const wA = select(a.x.greaterThan(-0.5), w.mul(select(bekannt, exp(dot(abs(a.xyz.sub(mA)), vec3(0.333)).div(sA).negate()), 1)), 0).toVar();
            const wB = w.mul(exp(abs(hB.sub(mB)).div(hB.add(mB).add(1e-5)).div(sB).negate())).toVar();
            suA.addAssign(a.xyz.mul(wA)); geA.addAssign(wA); suB.addAssign(b.mul(wB)); geB.addAssign(wB);
          });
        });
      }
      A.xyz.assign(select(geA.greaterThan(1e-4), suA.div(max(geA, 1e-4)), vec3(-1)));
      B.xyz.assign(suB.div(geB));
    });
    return Paar(A, B);
  });

  /* ---------- Vorpass ---------- */
  const mVor = new THREE.MeshBasicNodeMaterial();
  mVor.name = 'strahlen-vorpass'; mVor.lights = false; mVor.fog = false; mVor.blending = THREE.NoBlending;
  mVor.fragmentNode = vec4(normalWorld, positionView.z.negate());

  function material(name, bau) {
    const m = new THREE.NodeMaterial(), s = Fn(bau)();
    m.name = 'strahlen-' + name.toLowerCase(); m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending;
    m.fragmentNode = outputStruct(s.get('a'), s.get('b'));
    return m;
  }

  /* ---------- Je Bild ---------- */
  const quad = new THREE.QuadMesh(), vp = new THREE.Matrix4();
  let zustand, ergebnis, nr = 0, verlaufDa = false;
  const mass = (voll, skala) => Math.max(1, Math.ceil(voll * skala));
  const male = (renderer, m, t) => { renderer.setRenderTarget(t); quad.material = m; quad.name = m.name; quad.render(renderer); };

  const maleVorpass = renderer => {
    const vorher = szene.overrideMaterial;
    renderer.setClearColor(0x000000, 0);
    szene.overrideMaterial = mVor;
    renderer.setRenderTarget(vor[0]); renderer.render(szene, camera);
    szene.overrideMaterial = vorher;
  };

  return {
    u, get ergebnis() { return ergebnis; }, get vorpass() { return vor[0]; }, get gross() { return u.gross.value; }, neuBeginn() { verlaufDa = false; nr = 0; },
    // Hat sich die Kamera seit dem letzten rechne() bewegt? Vorher camera.updateMatrixWorld() rufen.
    bewegt() { return !verlaufDa || !vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).equals(u.altVP.value); },

    // Ändert sich mit diesem Mass die Grösse der Puffer?
    neueGroesse(voll, skala) { return verlaufDa && (vor[0].width !== mass(voll.x, skala) || vor[0].height !== mass(voll.y, skala)); },

    // o: { voll: Vector2, skala, durchlaeufe, kappung, hoechst: i => [Schatten, Abpraller], stufen }
    rechne(renderer, o) {
      zustand = THREE.RendererUtils.resetRendererState(renderer, zustand);
      const b = mass(o.voll.x, o.skala), h = mass(o.voll.y, o.skala);
      const e = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
      u.auge.value.set(e[12], e[13], e[14]);
      u.rechts.value.set(e[0], e[1], e[2]).multiplyScalar(1 / p[0]); u.oben.value.set(e[4], e[5], e[6]).multiplyScalar(1 / p[5]); u.vorn.value.set(-e[8], -e[9], -e[10]);
      u.gross.value.set(b, h);
      spur.setSize(b, h); sieb.forEach(t => t.setSize(b, h));

      // Vorpass. Der vorige bleibt samt seiner Grösse stehen: So übersteht der Verlauf auch einen Wechsel der Auflösung.
      vor.reverse(); vor[0].setSize(b, h);
      T.vor.value = vor[0].texture; T.vorAlt.value = vor[1].texture;
      maleVorpass(renderer);

      const zaehler = renderer.info.render;
      let stand = null;
      for (let i = 0; i < o.durchlaeufe; i++) {
        const g = a => (nr * a) % 1;                                      // Wurzeln von Primzahlen: gleichmässig und voneinander unabhängig
        nr++;
        u.w1.value.set(g(0.6180339887), g(0.4142135624), g(0.7320508076), g(0.2360679775));
        u.w2.value.set(g(0.6457513111), g(0.3166247904), g(0.6055512755), g(0.1231056256));
        u.w3.value.set(g(0.3588989435), g(0.7958315233), g(0.3851648071), g(0.5677643628));
        u.saat.value = nr % 1024;
        const [hA, hB] = o.hoechst(i);
        u.kappung.value = i ? 1e4 : verlaufDa ? o.kappung : 0; u.hoechstA.value = hA; u.hoechstB.value = hB;
        verlauf.reverse();
        if (i === 0) verlauf[0].setSize(b, h);
        if (i === 1) { verlauf[0].setSize(b, h); T.vorAlt.value = vor[0].texture; u.altVP.value.copy(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
        u.grossAlt.value.set(verlauf[1].width, verlauf[1].height);
        T.altA.value = verlauf[1].textures[0]; T.altB.value = verlauf[1].textures[1];
        male(renderer, mSpur, spur); male(renderer, mSammeln, verlauf[0]);
        if (!stand) stand = { drawCalls: zaehler.drawCalls, triangles: zaehler.triangles };
      }
      Object.assign(zaehler, stand);             // gezählt wird ein Durchlauf, wie im laufenden Betrieb
      let aus = verlauf[0];
      for (let i = 0; i < o.stufen; i++) {
        T.einA.value = aus.textures[0]; T.einB.value = aus.textures[1];
        u.schritt.value = 1 << i; u.sigma.value = Math.pow(0.45, i);
        aus = sieb[i % 2];
        male(renderer, mFilter, aus);
      }
      ergebnis = [vor[0].texture, aus.textures[0], aus.textures[1]];
      u.altVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      verlaufDa = true;
      THREE.RendererUtils.restoreRendererState(renderer, zustand);
    },

    // Je Shader ein Durchgang ins Leere, damit er übersetzt wird, bevor ihn jemand braucht (render/vorwaermen.js)
    proben(renderer) {
      const einer = (m, t) => () => {
        zustand = THREE.RendererUtils.resetRendererState(renderer, zustand);
        try { male(renderer, m, t); } finally { THREE.RendererUtils.restoreRendererState(renderer, zustand); }
      };
      return [() => {
        zustand = THREE.RendererUtils.resetRendererState(renderer, zustand);
        try { maleVorpass(renderer); } finally { THREE.RendererUtils.restoreRendererState(renderer, zustand); }
      }, einer(mSpur, spur), einer(mSammeln, verlauf[0]), einer(mFilter, sieb[0])];
    }
  };
}
