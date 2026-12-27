// Verdeckung aus den Stellvertretern, geschlossen gerechnet: kein Zufall, kein Rauschen, kein Verlauf über die Zeit.
//   sicht.lampe(p, L, r, zelle, platz, w0) Anteil der Lampe (Kugel L, Radius r), der von p aus zu sehen ist, 0 bis 1
//   sicht.umgebung(p, n)              Anteil des Halbraums über p, den die nahen Stellvertreter frei lassen
//   sicht.ort(p)                      Raumzelle von p in den Tabellen, Eingang «zelle» der beiden anderen
// Herleitung: docs/r188/ersatzweg.md, Halbschatten und Vergleich mit Zufallsstrahlen: docs/spuren/s-schatten.md. Läuft auf WebGL 2 und WebGPU: nur Uniform-Felder und zwei kleine RGBA8-Texturen, gelesen mit textureLoad.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, Break, abs, clamp, cross, dot, float, int, inverseSqrt, ivec2, length, max, min, mix, select, smoothstep, sqrt, step, texture, uniformArray, vec2, vec3, vec4 } from 'three/tsl';
import { GLAS, STEIL } from '../../szene/umgebung/himmelssicht.js';
import { MIN, UNTER_DECKE, ZELLE, baueRaster, huelle } from './raster.js';

export const MAX_STELLVERTRETER = 40;

// Anteil einer Lampe, der hinter einer Umrisskante verschwindet. s: Winkel des Strahls zur Kante (Sinus, innen positiv), w: halber
// Öffnungswinkel der Lampe. smoothstep trifft die Abdeckung einer Kreisscheibe auf 2 % genau.
const kante = (s, w) => smoothstep(w.negate(), w, s);

// Zwei Kanten zusammen; a, b: Anteile, g: Kosinus zwischen ihren Normalen. Gleiche Richtung: die engere gilt. Quer: das Produkt.
// Gegenläufig: der Streifen dazwischen. Ohne diese Unterscheidung zählt eine Kante doppelt, und im Halbschatten entsteht eine Stufe.
const zusammen = (a, b, g) => mix(a.mul(b), select(g.greaterThan(0), min(a, b), max(a.add(b).sub(1), 0)), g.mul(g));

// Rechteck in einer Ebene, vom Nullpunkt aus gesehen: seine beiden äussersten Ecken begrenzen den Schatten.
// lo, hi: Ecken; d: Richtung zur Lampe in dieser Ebene (nicht normiert); w0: kleinste halbe Breite des Halbschattens am Punkt in m. Ergebnis: Anteil und Normale der engeren Kante.
const rechteck = /*@__PURE__*/ Fn(([lo, hi, d, w, w0]) => {
  const e = vec3(1, 0, 0).toVar();
  const rechts = lo.x.greaterThan(0).toVar(), links = hi.x.lessThan(0).toVar(), oben = lo.y.greaterThan(0).toVar(), unten = hi.y.lessThan(0).toVar();
  If(rechts.or(links).or(oben).or(unten), () => {
    const nx = select(rechts, lo.x, hi.x), ny = select(oben, lo.y, hi.y);
    const A = vec2(select(oben, hi.x, select(unten, lo.x, nx)), select(rechts, lo.y, select(links, hi.y, ny))).toVar();
    const C = vec2(select(oben, lo.x, select(unten, hi.x, nx)), select(rechts, hi.y, select(links, lo.y, ny))).toVar();
    const l1 = inverseSqrt(max(dot(A, A), 1e-8)).toVar(), l2 = inverseSqrt(max(dot(C, C), 1e-8)).toVar();
    const n1 = vec2(A.y.negate(), A.x).mul(l1).toVar(), n2 = vec2(C.y, C.x.negate()).mul(l2).toVar();
    const f1 = kante(dot(n1, d), w.add(w0.mul(l1))).toVar(), f2 = kante(dot(n2, d), w.add(w0.mul(l2))).toVar();
    e.assign(vec3(zusammen(f1, f2, dot(n1, n2)), select(f1.lessThan(f2), n1, n2)));
  });
  return e;
}).setLayout({ name: 'svRechteck', type: 'vec3', inputs: [{ name: 'lo', type: 'vec2' }, { name: 'hi', type: 'vec2' }, { name: 'd', type: 'vec2' }, { name: 'w', type: 'float' }, { name: 'w0', type: 'float' }] });

// Achsparalleler Quader. Ein Strahl trifft ihn genau dann, wenn er in allen drei Hauptebenen das Rechteck trifft; dazu muss die Lampe
// hinter der zugewandten Fläche liegen. v: Weg zur Lampe, d: v normiert.
const quader = /*@__PURE__*/ Fn(([o, v, d, D, rad, w0, bMin, bMax]) => {
  const lo = bMin.sub(o).toVar(), hi = bMax.sub(o).toVar(), c = float(0).toVar();
  const vor = step(vec3(0), lo).toVar(), nach = step(hi, vec3(0)).toVar(), aussen = vor.add(nach).toVar();
  If(aussen.x.add(aussen.y).add(aussen.z).greaterThan(0.5), () => {
    // Wie weit die Lampe hinter der zugewandten Fläche liegt; Achsen, in denen der Punkt neben dem Quader liegt, zählen nicht
    const tief = mix(vec3(1e3), mix(hi.sub(v), v.sub(lo), vor), min(aussen, 1)).toVar();
    const t = min(tief.x, min(tief.y, tief.z)).toVar();
    If(t.greaterThan(rad.negate()), () => {
      const w = rad.div(D).toVar();
      const seite = mix(vec3(-1), vec3(1), vor).mul(select(tief.x.lessThanEqual(t), vec3(1, 0, 0), select(tief.y.lessThanEqual(t), vec3(0, 1, 0), vec3(0, 0, 1))));
      const f = kante(t, rad.add(w0)).toVar(), n = seite.toVar();
      const dazu = (e, m) => { const E = e.toVar(), M = m(E).toVar(), g = dot(n, M).toVar(), enger = E.x.lessThan(f).toVar(); f.assign(zusammen(f, E.x, g)); n.assign(select(enger, M, n)); };
      dazu(rechteck(lo.xy, hi.xy, d.xy, w, w0), E => vec3(E.y, E.z, 0));
      dazu(rechteck(lo.yz, hi.yz, d.yz, w, w0), E => vec3(0, E.y, E.z));
      dazu(rechteck(lo.zx, hi.zx, d.zx, w, w0), E => vec3(E.z, 0, E.y));
      c.assign(f);
    });
  }).Else(() => {
    // Der Punkt steckt im Stellvertreter. Dann zählt dieser nicht; so beschattet sich ein Möbel nicht selbst.
    // Ausnahme: Liegt noch mehr als ein guter Meter Mauerwerk vor dem Punkt (Fensterleibung, Tür zur Terrasse), kommt nichts hindurch.
    const weg = max(hi.mul(step(vec3(0), d)), lo.mul(step(d, vec3(0))).negate()).div(max(abs(d), 1e-5));
    c.assign(smoothstep(1.2, 1.7, min(min(weg.x, min(weg.y, weg.z)), D)));
  });
  return c;
}).setLayout({ name: 'svQuader', type: 'float', inputs: [{ name: 'o', type: 'vec3' }, { name: 'v', type: 'vec3' }, { name: 'd', type: 'vec3' }, { name: 'D', type: 'float' }, { name: 'rad', type: 'float' }, { name: 'w0', type: 'float' }, { name: 'bMin', type: 'vec3' }, { name: 'bMax', type: 'vec3' }] });

// Stehender Zylinder: ein Streifen im Grundriss (Breite = Durchmesser) mal das Rechteck in der senkrechten Ebene durch die Lampe.
const zylinder = /*@__PURE__*/ Fn(([o, v, d, D, rad, w0, bMin, bMax]) => {
  const R = bMax.x.sub(bMin.x).mul(0.5).toVar(), q = bMin.xz.add(bMax.xz).mul(0.5).sub(o.xz).toVar();
  const rl = max(length(d.xz), 1e-4).toVar(), u = d.xz.div(rl).toVar();
  const laengs = dot(q, u).toVar(), quer = abs(q.x.mul(u.y).sub(q.y.mul(u.x))).toVar();
  const h = sqrt(max(R.mul(R).sub(quer.mul(quer)), 0)).toVar();
  const lo = vec2(laengs.sub(h), bMin.y.sub(o.y)).toVar(), hi = vec2(laengs.add(h), bMax.y.sub(o.y)).toVar(), c = float(0).toVar();
  const innen = lo.x.lessThan(0).and(hi.x.greaterThan(0)).and(lo.y.lessThan(0)).and(hi.y.greaterThan(0));
  const L = vec2(rl.mul(D), v.y);
  const tief = min(select(lo.x.greaterThan(0), L.x.sub(lo.x), 1e3), select(lo.y.greaterThan(0), L.y.sub(lo.y), select(hi.y.lessThan(0), hi.y.sub(L.y), 1e3))).toVar();
  If(innen.not().and(hi.x.greaterThan(0)).and(tief.greaterThan(rad.negate())), () => {
    const w = rad.div(D).toVar(), b = clamp(laengs.div(rl), 0, D).mul(rad.div(D)).add(w0).toVar();
    const breit = max(kante(R.sub(quer), b).add(kante(R.add(quer), b)).sub(1), 0);
    c.assign(breit.mul(min(rechteck(lo, hi, vec2(rl, d.y), w, w0).x, kante(tief, rad.add(w0)))));
  });
  return c;
}).setLayout({ name: 'svZylinder', type: 'float', inputs: [{ name: 'o', type: 'vec3' }, { name: 'v', type: 'vec3' }, { name: 'd', type: 'vec3' }, { name: 'D', type: 'float' }, { name: 'rad', type: 'float' }, { name: 'w0', type: 'float' }, { name: 'bMin', type: 'vec3' }, { name: 'bMax', type: 'vec3' }] });

// Beitrag einer Kante zum Vektor-Formfaktor eines Vielecks (Näherung von Heitz und Hill, wie bei den Flächenlichtern in Three.js).
const kantenfaktor = /*@__PURE__*/ Fn(([v1, v2]) => {
  const x = dot(v1, v2).toVar(), y = abs(x).toVar();
  const a = y.mul(0.0145206).add(0.4965155).mul(y).add(0.8543985), b = y.add(4.1616724).mul(y).add(3.4175940);
  const v = a.div(b).toVar();
  return cross(v1, v2).mul(select(x.greaterThan(0), v, inverseSqrt(max(float(1).sub(x.mul(x)), 1e-7)).mul(0.5).sub(v)));
}).setLayout({ name: 'svKante', type: 'vec3', inputs: [{ name: 'v1', type: 'vec3' }, { name: 'v2', type: 'vec3' }] });

// Anteil des Halbraums über p (kosinusgewichtet), den ein Quader verdeckt: Formfaktor der bis zu drei sichtbaren Flächen,
// der Horizont über die Kugelnäherung aus «Real-Time Area Lighting» (Hill, Heitz 2016).
const quaderHalbraum = /*@__PURE__*/ Fn(([p, n, bMin, bMax]) => {
  const h = bMax.sub(bMin).mul(0.5).toVar(), rel = p.sub(bMin.add(bMax).mul(0.5)).toVar();
  const s = vec3(select(rel.x.lessThan(0), -1, 1), select(rel.y.lessThan(0), -1, 1), select(rel.z.lessThan(0), -1, 1)).toVar();
  const P = rel.mul(s).toVar();                  // gespiegelt: Der Punkt liegt immer auf der Plusseite
  const v = step(h, P).toVar();                  // sichtbare Flächen +x, +y, +z
  const e = (x, y, z) => h.mul(vec3(x, y, z)).sub(P).normalize().toVar();
  const T = e(1, 1, 1), X = e(-1, 1, 1), Y = e(1, -1, 1), Z = e(1, 1, -1), A = e(1, -1, -1), B = e(-1, 1, -1), C = e(-1, -1, 1);
  const F = kantenfaktor(T, X).mul(v.y.sub(v.z))
    .add(kantenfaktor(T, Y).mul(v.z.sub(v.x)))
    .add(kantenfaktor(T, Z).mul(v.x.sub(v.y)))
    .add(kantenfaktor(Y, A).add(kantenfaktor(A, Z)).mul(v.x.negate()))
    .add(kantenfaktor(Z, B).add(kantenfaktor(B, X)).mul(v.y.negate()))
    .add(kantenfaktor(X, C).add(kantenfaktor(C, Y)).mul(v.z.negate())).toVar();
  const l = length(F).toVar();
  // Kugelnäherung für den Horizont: (l² + z) / (l + 1), z = Anteil von F längs der Normalen (F nicht normieren)
  const z = dot(F, n.mul(s));
  return clamp(max(l.mul(l).add(z), 0).div(l.add(1)), 0, 1);
}).setLayout({ name: 'svHalbraum', type: 'float', inputs: [{ name: 'p', type: 'vec3' }, { name: 'n', type: 'vec3' }, { name: 'bMin', type: 'vec3' }, { name: 'bMax', type: 'vec3' }] });

export function baueVerdeckung(liste, quellen) {
  if (liste.length > MAX_STELLVERTRETER) throw new Error('Zu viele Stellvertreter: ' + liste.length);
  const r = baueRaster(liste, quellen), A = [], B = [];
  for (let i = 0; i < MAX_STELLVERTRETER; i++) {
    const o = liste[i], h = o ? huelle(o) : { min: [0, -99, 0], max: [0, -99, 0] };
    A.push(new THREE.Vector4(...h.min, o ? 1 - o.durchlass : 0));                          // w: wie dicht
    B.push(new THREE.Vector4(...h.max, o ? (o.form === 'zylinder' ? 1 : 0) + Math.min(0.9, o.saum || 0) : 0));          // w: ab 1 ein Zylinder, dazu der Saum in m
  }
  const uA = uniformArray(A, 'vec4'), uB = uniformArray(B, 'vec4');
  const tafel = (daten, b, h, name) => {
    const t = new THREE.DataTexture(daten, b, h, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; t.name = name;
    return texture(t);
  };
  const tLampe = tafel(r.daten, r.breite, r.hoehe, 'vorauswahl-lampen'), tNah = tafel(r.nah, r.breite, r.ny * 2, 'vorauswahl-nah');
  const ort = p => {
    const c = clamp(p.sub(vec3(...MIN)).div(vec3(...ZELLE)).floor(), vec3(0), vec3(r.nx - 1, r.ny - 2, r.nz - 1)).toVar();
    return ivec2(int(c.x.add(c.z.mul(r.nx))), int(select(p.y.greaterThan(UNTER_DECKE), r.ny - 1, c.y)));
  };
  // Nahe an einem Stellvertreter mit Saum zählt er weniger, an seiner Oberfläche nichts, wie im Innern: Teile eines Möbels, die
  // herausragen, bekommen so keine harte Linie dort, wo der grobe Umriss sie schneidet.
  const saum = (fern, w) => smoothstep(0, max(w.fract(), 1e-4), fern);
  const abstand = (p, a, b) => {
    const m = a.xz.add(b.xz).mul(0.5), hoch = max(max(a.y.sub(p.y), p.y.sub(b.y)), 0);
    return select(b.w.greaterThan(0.95), length(vec2(max(length(p.xz.sub(m)).sub(b.x.sub(a.x).mul(0.5)), 0), hoch)), length(max(max(a.xyz.sub(p), p.sub(b.xyz)), 0)));
  };
  const nummern = (t, x, y) => t.load(ivec2(x, y)).mul(255).add(0.5).floor();

  const lampe = Fn(([p, L, rad, zelle, platz, w0]) => {
    const s = float(1).toVar(), ids = nummern(tLampe, zelle.x, zelle.y.add(platz.mul(r.ny))).toVar();
    If(ids.x.greaterThan(0.5), () => {
      const v = L.sub(p).toVar(), D = length(v).toVar(), d = v.div(D).toVar();
      Loop(4, ({ i }) => {
        const id = ids.element(i).toVar();
        If(id.lessThan(0.5).or(s.lessThan(0.004)), () => { Break(); });
        const k = int(id).sub(1).toVar(), a = uA.element(k).toVar(), b = uB.element(k).toVar(), c = float(0).toVar();
        If(b.w.greaterThan(0.95), () => { c.assign(zylinder(p, v, d, D, rad, w0, a.xyz, b.xyz)); }).Else(() => { c.assign(quader(p, v, d, D, rad, w0, a.xyz, b.xyz)); });
        If(c.greaterThan(0).and(b.w.fract().greaterThan(0)), () => { c.mulAssign(saum(abstand(p, a, b), b.w)); });
        s.mulAssign(float(1).sub(c.mul(a.w)));
      });
    });
    return s;
  }).setLayout({ name: 'svLampe', type: 'float', inputs: [{ name: 'p', type: 'vec3' }, { name: 'L', type: 'vec3' }, { name: 'rad', type: 'float' }, { name: 'zelle', type: 'ivec2' }, { name: 'platz', type: 'int' }, { name: 'w0', type: 'float' }] });

  // Die Leibungen der Fenster und Türen liegen im Quader «haus», und wer in einem Stellvertreter steckt, dem verdeckt er nichts. Der Boden würde
  // darum an der Fassadenlinie auf einen Schlag heller. Punkte bis LEIBUNG hinter der Fassade zählen deshalb wie Punkte unmittelbar davor.
  // Und was zum Haus hin schaut (Rückseiten von Schränken, Sofa, Kräuterwagen), sieht dort Glas und Raum, keine dichte Wand: Vom Glas bis RUECKEN vor der Fassade
  // fällt der Anteil der Normalen zum Haus hin weg. Eine solche Fläche steht damit so frei wie der Boden daneben. Von aussen sieht man sie nie: Man steht weiter weg.
  const haus = liste.findIndex(o => o.name === 'haus'), LEIBUNG = 0.31, VOR = 0.002, RUECKEN = [0.3, 0.4];
  const ohne = (zumHaus, vor) => smoothstep(...STEIL, zumHaus).mul(smoothstep(...GLAS, vor)).mul(smoothstep(...RUECKEN, vor).oneMinus());
  const nahe = (k, p, n) => {
    const a4 = uA.element(k).toVar(), a = a4.xyz.toVar(), b = uB.element(k).toVar(), P = p.toVar(), N = n.toVar();
    If(k.equal(int(haus)).and(p.y.lessThan(b.y)), () => {
      const sued = p.z.sub(b.z).toVar(), west = a.x.sub(p.x).toVar();     // so weit vor der Fassade, negativ: dahinter
      If(west.lessThan(0).and(sued.greaterThan(-LEIBUNG)).and(sued.lessThan(RUECKEN[1])), () => {
        If(sued.lessThan(0), () => { P.z.assign(b.z.add(VOR)); });
        N.z.subAssign(n.z.mul(ohne(n.z.negate(), sued)));
      }).ElseIf(sued.lessThan(0).and(west.greaterThan(-LEIBUNG)).and(west.lessThan(RUECKEN[1])), () => {
        If(west.lessThan(0), () => { P.x.assign(a.x.sub(VOR)); });
        N.x.subAssign(n.x.mul(ohne(n.x, west)));
      });
    });
    const aussen = saum(abstand(P, a4, b), b.w).toVar();
    If(b.w.greaterThan(0.95), () => {             // Zylinder: Quader gleicher Grundfläche, dem Punkt zugedreht; so verdeckt er sich nicht selbst
      const m = a.xz.add(b.xz).mul(0.5).toVar(), R = b.x.sub(a.x).mul(0.443).toVar(), q = p.xz.sub(m).toVar(), l = max(length(q), 1e-4).toVar(), u = q.div(l).toVar();
      P.assign(vec3(l, p.y, 0)); N.assign(vec3(dot(n.xz, u), n.y, n.z.mul(u.x).sub(n.x.mul(u.y))));
      a.assign(vec3(R.negate(), a.y, R.negate())); b.assign(vec4(R, b.y, R, b.w));
    });
    const fern = length(max(max(a.sub(P), P.sub(b.xyz)), 0));
    return float(1).sub(quaderHalbraum(P, N, a, b.xyz).mul(float(1).sub(smoothstep(0, r.reichweite, fern))).mul(a4.w).mul(aussen));
  };
  const umgebung = Fn(([p, n, zelle]) => {
    const s = float(1).toVar();
    Loop({ start: int(0), end: int(2), name: 'tafel' }, ({ tafel: j }) => {
      const ids = nummern(tNah, zelle.x, zelle.y.add(j.mul(r.ny))).toVar();
      If(ids.x.lessThan(0.5), () => { Break(); });
      Loop(4, ({ i }) => {
        const id = ids.element(i).toVar();
        If(id.lessThan(0.5), () => { Break(); });
        s.mulAssign(nahe(int(id).sub(1), p, n));
      });
    });
    return s;
  }).setLayout({ name: 'svUmgebung', type: 'float', inputs: [{ name: 'p', type: 'vec3' }, { name: 'n', type: 'vec3' }, { name: 'zelle', type: 'ivec2' }] });

  // Für die Strahlen (render/strahlen): dieselben Körper und dieselbe Vorauswahl
  const kandidaten = (zelle, platz) => nummern(tLampe, zelle.x, zelle.y.add(platz.mul(r.ny)));
  return { raster: r, ort, lampe, umgebung, kandidaten, abstand, uA, uB, zahl: liste.length };
}
