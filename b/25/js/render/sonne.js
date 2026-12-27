// Die Sonne der Szene «Abendsonne» (Entscheid 48): ein Licht aus dem Vorrat von render/licht.js, mit eigenem Schatten.
// Sie steht 3000 m weit weg in derselben Lichtschleife wie die Lampen (render/lichterfeld.js). Ihr Schatten läuft auf einem eigenen Weg: Der
// Schattenpuffer der Lampen und die Strahlen wissen nichts von ihr, sie wissen nichts von ihm. So dunkelt sie keine Lampe ab und umgekehrt.
//   Vorpass (der eigene oder der der Strahlen) → Sonnenpuffer (R8, gleich gross: Anteil der Sonnenscheibe, den der Punkt sieht) → im Material
//   hochgerechnet mit denselben Gewichten wie die Lampenschatten, Eintrag «sonnenSicht» im Kontext des Durchgangs. Kein Zufall, also kein Rauschen.
// Drei Wege, gewählt einmal beim Start (?sonne=karte, formel, 0):
//   karte    Tiefenbild der wirklichen Geometrie, von der Sonne aus, einmal gezeichnet: Weder Sonne noch Szene bewegen sich. Das Lochblech fehlt
//            darin und wird geschlossen gerechnet (blechsicht), denn eine Karte kennt nur ja und nein
//   formel   dieselben geschlossenen Schatten wie bei den Lampen, aus den 40 Stellvertretern: nur die grossen Formen, ohne Tiefentextur. Gilt von
//            selbst, wenn die Karte nicht entsteht oder beim Start falsch gelesen wird (probe())
//   aus      Sonne ohne Schatten
// Wer nicht im Vorpass steht (Halme, Laub, Geflecht) oder nicht durch die Hauptkamera gesehen wird (Spiegelbild), fragt am eigenen Ort: an(ort).
// Gezeichnet und gelesen wird nur, solange die Sonne scheint; übersetzt ist alles vom Start an, ein Wechsel der Szene kostet keinen Shader.
//   ctx.sonne = { weg, grund, licht, bild, scheint, zahlen, rechne(…), zeichneKarte(), info() }
// Die Türflügel (ctx.fronttueren) und was an ihnen hängt stehen nicht in der Karte: Sie gehen in den Raum auf, und die Sonne kommt von aussen. Zu oder offen
// fiele ihr Schatten in die Wohnung, dazu auf den Nachbarflügel samt dem mittleren Stab der Doppeltür. Das fehlt mit Absicht (Entscheid 83): An der Doppeltür
// scheint die Sonne darum durch den geschlossenen Westflügel auf den Ostflügel und seinen Stab. Beschienen werden die Flügel wie alles andere.
// Bewegt sich etwas anderes, das Schatten wirft, ruft man danach ctx.sonne.zeichneKarte(). Heute ruft das niemand. Es kostet 70 Aufrufe und rund 262 000
// Dreiecke im nächsten Bild; schwere Ansichten liegen damit über der Grenze von 400 000. Also nie in jedem Bild einer Bewegung.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, context, dot, float, floor, int, ivec2, max, min, mix, positionWorld, screenCoordinate, select, smoothstep, sqrt, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { DIM, TER } from '../masse.js';
import { SONNE, quellen, wirftSchatten } from '../lichtquellen.js';
import { S } from '../zustand.js';
import { ohneVorpassListe } from '../material/index.js';
import { sonnenlicht } from '../szene/umgebung/himmel.js';

const FERN = 3000, SCHEIBE = SONNE.scheibe, R = SONNE.richtung;
const PLATZ = quellen(S).filter(wirftSchatten).length;                    // ihre Nummer in der Vorauswahl der geschlossenen Schatten: nach allen Lampen
const VERTEILT = 0.02;                           // was der besonnte Streifen der Südfassade unter dem Dach verteilt, geschätzt; mit Strahlen rechnen sie es
const WEIT = 40;                                 // m, wie in schatten/puffer.js
const PROBEN = 12, WENIGER = 6;                  // im Filter; WENIGER ab Schritt 2 der Leiter (last.js)
const FRIST = 6000;                              // ms: So lange darf die Probe beim Start auf die Grafikkarte warten

// scheint: 1, solange die Sonne Licht gibt. staerke: Beleuchtungsstärke je Farbkanal in lx, quer zum Strahl
export const u = { scheint: uniform(0), staerke: uniform(new THREE.Vector3()), proben: uniform(PROBEN, 'int'), spiegel: uniform(1) };
// Eintrag für die Vorauswahl der geschlossenen Schatten (schatten/raster.js), nur auf dem Weg «formel». ohne: Diese Stellvertreter wirft sie nicht, die
// Geländer rechnet blechsicht(). In vollen Zellen fielen sie sonst als Erste weg, und auf dem Boden lagen helle Keile
export const quelle = { id: 'sonne', art: 'sonne', pos: [10 + R[0] * FERN, 1 + R[1] * FERN, -4 + R[2] * FERN], radius: SCHEIBE * FERN, lumen: 0, farbe: SONNE.farbe, an: true, ohne: /^gelaender/ };

/* ---------- Lochblech ---------- */
// Offener Anteil 0,3 (material/muster.js). Davon geht ab, was die Dicke des Blechs bei schrägem Licht verdeckt. Kantungen, Pfosten und das
// geschlossene untere Feld stehen in der Karte. Einzelne Löcher gibt es nicht: Ab 1 m ist der Halbschatten der Sonne breiter als ein Loch.
const offen = quer => { const q = Math.min(1, Math.hypot(quer, R[1]) / Math.sqrt(1 - quer * quer - R[1] * R[1]) * 2 / 9.27); return 0.3 * (1 - q * (1.25 - 0.25 * q)); };
const DURCH = { west: offen(R[2]), sued: offen(R[0]) };
const BLECHE = [                                 // Achse, Lage, von bis auf der anderen Achse, unten, oben, Durchlass
  { achse: 0, bei: TER.wX, von: TER.nZ, bis: TER.versatzZ, unten: 0, oben: TER.gelaender.blech, durch: DURCH.west },
  { achse: 0, bei: DIM.westX, von: TER.versatzZ, bis: DIM.railZ, unten: 0, oben: DIM.railY, durch: DURCH.west },
  { achse: 2, bei: DIM.railZ, von: DIM.westX, bis: DIM.len, unten: 0, oben: DIM.railY, durch: DURCH.sued }
];
// Auf dem Weg «formel» stehen die Geländer nur hier und nicht unter den Stellvertretern, samt dem geschlossenen unteren Feld im Westen
const BLECHE_FORMEL = [...BLECHE, { achse: 0, bei: TER.wX, von: TER.nZ, bis: TER.versatzZ, unten: 0, oben: TER.gelaender.zu, durch: 0 }];
const blechsicht = (p, bleche = BLECHE) => {
  const s = float(1).toVar();
  for (const b of bleche) {
    const x = b.achse === 0, t = float(b.bei).sub(x ? p.x : p.z).div(R[b.achse]).toVar();              // Weg bis zum Blech in m
    const l = (x ? p.z.add(t.mul(R[2])) : p.x.add(t.mul(R[0]))).toVar(), y = p.y.add(t.mul(R[1])).toVar(), w = max(t.mul(SCHEIBE), 0.004).toVar();
    const rand = (v, a, e) => smoothstep(w.negate(), w, v.sub(a)).mul(smoothstep(w.negate(), w, float(e).sub(v)));
    s.mulAssign(float(1).sub(select(t.greaterThan(0.001), rand(l, b.von, b.bis).mul(rand(y, b.unten, b.oben)).mul(1 - b.durch), 0)));
  }
  return s;
};

// Grobe Antwort für das Spiegelbild: zwei Quader (Dach mit Aufkantung, Haus) und die Bleche. Eine Karte kostete dort jedes Material eine Textur
// mehr. Ab Schritt 1 der Leiter noch einfacher: Unter dem Dach des Balkonstreifens scheint sie nicht, sonst überall.
const KOERPER = [[[DIM.roofX, DIM.blende[0], DIM.roofN], [DIM.roofOst, DIM.blende[3], DIM.slabZ]], [[DIM.aptX, 0, DIM.roofN], [DIM.len, DIM.H, 0]]];
const grob = ort => Fn(() => {
  const p = vec3(ort).toVar(), s = float(1).toVar();
  If(u.scheint.greaterThan(0.5), () => {
    If(u.spiegel.greaterThan(0.5), () => {
      s.assign(blechsicht(p));
      for (const [a, b] of KOERPER) {
        const t0 = vec3(...a).sub(p).div(vec3(...R)).toVar(), t1 = vec3(...b).sub(p).div(vec3(...R)).toVar(), n = min(t0, t1).toVar(), f = max(t0, t1).toVar(), ein = max(n.x, max(n.y, n.z)).toVar();
        s.mulAssign(select(ein.lessThan(min(f.x, min(f.y, f.z)).sub(0.001)).and(ein.greaterThan(-0.005)), 0, 1));
      }
    }).Else(() => {
      s.assign(float(1).sub(smoothstep(DIM.roofX, DIM.roofX + 1.5, p.x).mul(step(p.y, DIM.H + 0.05)).mul(step(-0.35, p.z))));
    });
  });
  return s;
})();

/* ---------- Karte ---------- */
// Blickfeld: der Kasten der Terrasse, von der Sonne aus gesehen. Weil sie tief steht, ist er rund 22 m breit und nur 8 m hoch. In der Höhe ist die Karte
// trotzdem gleich fein aufgelöst wie in der Breite, also fast dreimal dichter: Die langen Kanten von Dach und Markise liegen fast waagrecht und liefen mit
// 1024 Zeilen in sichtbaren Treppenstufen über die Wand. Darüber ein Streifen mit zwei Prüftafeln in bekannter Tiefe, siehe probe().
const BREITE = 2048, HOEHE = 2048, STREIFEN = 0.12, TAFELN = [[0.3, 1], [1.3, 5]], TAFEL = 0.3;       // m; je Tafel Mitte ab dem linken Rand und Tiefe; Breite
function karte(ctx) {
  const kamera = new THREE.OrthographicCamera(), M = new THREE.Matrix4(), k = new THREE.Box3(), v = new THREE.Vector3(), mitte = new THREE.Vector3(10, 1, -4);
  kamera.position.fromArray(R).multiplyScalar(60).add(mitte); kamera.lookAt(mitte); kamera.updateMatrixWorld();
  M.copy(kamera.matrixWorld).invert();
  for (const x of [-0.75, 21.97]) for (const y of [-0.06, 4]) for (const z of [-10.6, 2.52]) k.expandByPoint(v.set(x, y, z).applyMatrix4(M));
  Object.assign(kamera, { left: k.min.x, right: k.max.x, bottom: k.min.y, top: k.max.y + STREIFEN, near: 0.1, far: -k.min.z + 0.1 });
  kamera.updateProjectionMatrix(); kamera.updateMatrixWorld();
  const weite = kamera.far - kamera.near, breitM = kamera.right - kamera.left, hochM = kamera.top - kamera.bottom;

  // Eine einzige kleine Farbe je Bildpunkt: Gebraucht wird nur die Tiefe, ganz ohne Farbbild geht es in Three.js nicht
  const ziel = new THREE.RenderTarget(BREITE, HOEHE, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: new THREE.DepthTexture(BREITE, HOEHE, THREE.UnsignedIntType), generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  ziel.texture.name = 'sonnenkarte-farbe'; ziel.depthTexture.name = 'sonnenkarte'; ziel.depthTexture.minFilter = ziel.depthTexture.magFilter = THREE.NearestFilter;

  // Werfer: alles Deckende samt Halmen und Nachbarhäusern, ohne Lochblech, Glas, Leuchtkörper und die Kärtchen des Teppichs, die fast nur aus Löchern bestehen
  const stoff = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), glas = new Set(ctx.glas.map(g => g.mesh)), zahlen = { breite: BREITE, hoehe: HOEHE, breitM, hochM, weite, netze: 0, dreiecke: 0, ms: 0 };
  stoff.name = 'sonnenkarte'; stoff.lights = false; stoff.fog = false; stoff.fragmentNode = vec4(1);
  const abbilder = new Map();                    // Netz der Szene → sein Werfer; behalten, sonst sammelte jedes Neuzeichnen neue an
  const zeichne = () => {
    const t = performance.now(), szene = new THREE.Scene();
    ctx.scene.updateMatrixWorld(true);
    zahlen.netze = zahlen.dreiecke = 0;
    const tueren = new Set(); ctx.fronttueren.forEach(t => t.gruppe.traverse(o => tueren.add(o)));
    const bereiche = new Map();                  // szene/zellen.js lässt je Kamera Teile weg; die Karte braucht alles
    ctx.scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || glas.has(o) || tueren.has(o) || Array.isArray(o.material) || o.material.transparent) return;
      if (/^(gelaender|sedumbluete)/.test(o.material.name) || (o.material.lights === false && o.name !== 'gelaende')) return;
      const g = o.geometry, n = abbilder.get(o) || new THREE.Mesh(g, stoff), zahl = g.index ? g.index.count : g.attributes.position.count;
      n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.matrixWorld.copy(o.matrixWorld); n.frustumCulled = false;
      abbilder.set(o, n); szene.add(n);
      if (!bereiche.has(g)) bereiche.set(g, { ...g.drawRange });
      g.setDrawRange(0, Infinity);
      zahlen.netze++; zahlen.dreiecke += zahl / 3;
    });
    const form = new THREE.PlaneGeometry(TAFEL, STREIFEN * 0.8);
    for (const [x, tief] of TAFELN) {
      const n = new THREE.Mesh(form, stoff);
      n.position.set(kamera.left + x, kamera.top - STREIFEN / 2, -tief); n.updateMatrix();
      n.matrixAutoUpdate = false; n.matrix.premultiply(kamera.matrixWorld); n.matrixWorld.copy(n.matrix); n.frustumCulled = false; szene.add(n);
    }
    szene.matrixWorldAutoUpdate = false;
    const r = ctx.renderer, war = r.getRenderTarget();
    try { r.setRenderTarget(ziel); r.render(szene, kamera); } finally { r.setRenderTarget(war); bereiche.forEach((b, g) => g.setDrawRange(b.start, b.count)); form.dispose(); }
    zahlen.ms = Math.round(performance.now() - t);
  };
  zeichne();

  const tief = texture(ziel.depthTexture), P = uniform(new THREE.Matrix4().multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse)), sicht = uniform(new THREE.Matrix3().setFromMatrix4(kamera.matrixWorldInverse));
  const mass = vec2(BREITE, HOEHE), jeM = vec2(BREITE / breitM, HOEHE / hochM), webgl = !ctx.renderer.backend.isWebGPUBackend;
  const lies = t => tief.load(ivec2(min(max(t, vec2(0)), mass.sub(1)))).x;                             // t: Texel, von oben links gezählt. Ergebnis 0 (Sonne) bis 1
  const ort = p => {
    const c = P.mul(vec4(p, 1)).xyz.toVar();
    return { t: vec2(c.x.mul(0.5).add(0.5), c.y.mul(-0.5).add(0.5)).mul(mass).toVar(), z: (webgl ? c.z.mul(0.5).add(0.5) : c.z).toVar() };
  };
  // Ausserhalb der Karte und im Streifen der Prüftafeln steht nichts im Weg
  const drin = t => t.x.greaterThan(0).and(t.x.lessThan(BREITE)).and(t.y.greaterThan(STREIFEN / hochM * HOEHE + 1)).and(t.y.lessThan(HOEHE));

  // Zwei Schritte: Wie weit weg steht, was im Weg ist? Danach so weich filtern, wie die Sonnenscheibe es dort macht (0,53°: vom Dachrand 3 cm, vom
  // Nachbarhaus 20 cm). Als Schleife, nicht ausgeschrieben: 48 ausgeschriebene Zugriffe brachten den Software-Renderer der Tests zum Absturz.
  const stich = (i, n) => { const w = i.mul(2.39996); return vec2(w.cos(), w.sin()).mul(sqrt(i.add(0.5).div(n))); };
  const SUCHE = 0.05;                            // m: Halbschatten von allem bis gut 10 m Abstand. Weiter gesucht verfehlten die Proben dünne Stäbe wie den Handlauf, und ihr Schatten bekam Löcher
  const weich = (p, n, w0) => {
    const { t, z } = ort(p), v = float(1).toVar(), zahl = float(u.proben).toVar();
    If(drin(t), () => {
      // Die Fläche selbst ist kein Hindernis: Am Boden trifft die Sonne so flach auf, dass 1 cm daneben in der Karte schon 7 cm näher bei ihr liegt. Die
      // Grenze jeder Probe folgt darum der Ebene durch den Punkt, aber nur zur Sonne hin; dahinter kann nichts Schatten auf ihn werfen.
      const m = sicht.mul(n).toVar(), steil = m.xy.mul(vec2(1, -1)).div(max(m.z, 0.1)).div(jeM).div(weite).toVar(), knapp = z.sub(0.012 / weite).toVar();
      const grenze = weg => min(knapp, knapp.add(dot(steil, weg)));       // weg: von der Mitte in Texeln
      const treffer = float(0).toVar(), summe = float(0).toVar();
      Loop({ start: int(0), end: u.proben, type: 'int', condition: '<', name: 'j' }, ({ j }) => {
        const weg = stich(float(j), zahl).mul(jeM).mul(SUCHE).toVar(), a = lies(t.add(weg)).toVar(), da = step(a, grenze(weg)).toVar();
        treffer.addAssign(da); summe.addAssign(da.mul(a));
      });
      If(treffer.greaterThan(0.5), () => {
        const radius = max(z.sub(summe.div(treffer)).mul(weite * SCHEIBE), max(w0, 0.012)).toVar(), f = float(0).toVar();
        Loop({ start: int(0), end: u.proben, type: 'int', condition: '<', name: 'i' }, ({ i }) => {      // je Probe vier Nachbarn, dazwischen gemittelt: sonst sieht man bei zwölf Proben Stufen
          const q = t.add(stich(float(i), zahl).mul(radius).mul(jeM)).sub(0.5).toVar(), g = floor(q).toVar(), r = q.sub(g).toVar();
          const e = (x, y) => { const s = g.add(vec2(x, y)).toVar(); return step(grenze(s.add(0.5).sub(t)), lies(s)); };
          f.addAssign(mix(mix(e(0, 0), e(1, 0), r.x), mix(e(0, 1), e(1, 1), r.x), r.y));
        });
        v.assign(f.div(zahl));
      });
    });
    return v;
  };
  const hart = (p, abstand) => { const { t, z } = ort(p); return select(drin(t).and(lies(t).lessThan(z.sub(abstand / weite))), 0, 1); };       // eine Probe, ohne weichen Rand

  // Stimmt, was die Shader aus der Karte lesen? Eine Tiefentextur als gewöhnliches Bild zu lesen, ist auf dem Handy unerprobt. Gelesen wird auf
  // demselben Weg wie später: die Mitten der zwei Tafeln in bekannter Tiefe, leerer Himmel daneben und die Stelle, wo die erste Tafel läge, stünde das Bild
  // auf dem Kopf. Dazu ein Ort im Schatten des Dachrands.
  const probe = async falsch => {
    const texel = (x, y) => [x / breitM * BREITE, y / hochM * HOEHE], oben = STREIFEN / 2, stellen = [
      ...TAFELN.map(([x, t]) => [...texel(x, oben), (t - kamera.near) / weite + (falsch ? 0.1 : 0)]), [...texel(breitM / 2, oben), 1], [...texel(TAFELN[0][0], hochM - oben), -1]];
    const m = new THREE.NodeMaterial(), q = new THREE.QuadMesh(m), t = new THREE.RenderTarget(5, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    m.name = q.name = 'sonnenprobe';
    m.fragmentNode = Fn(() => {
      const i = floor(screenCoordinate.x), gut = hart(vec3(18, 2, 0.6), 0.03).oneMinus().toVar();
      stellen.forEach(([x, y, soll], n) => { If(i.equal(n), () => { const a = lies(vec2(x, y)).toVar(); gut.assign(soll < 0 ? step(2 / weite, abs(a.sub((TAFELN[0][1] - kamera.near) / weite))) : step(abs(a.sub(soll)), 0.0005)); }); });
      return vec4(gut, float(1), gut, float(1));
    })();
    const r = ctx.renderer, war = r.getRenderTarget();
    try {
      r.setRenderTarget(t); q.render(r); r.setRenderTarget(war);
      const d = await Promise.race([r.readRenderTargetPixelsAsync(t, 0, 0, 5, 1), new Promise((_, nein) => setTimeout(() => nein(new Error('keine Antwort')), FRIST))]);
      const falsche = [0, 1, 2, 3, 4].filter(i => d[i * 4] < 128 || d[i * 4 + 1] < 128);
      if (falsche.length) throw new Error('falsch gelesen an Stelle ' + falsche.join(', '));
    } finally { r.setRenderTarget(war); t.dispose(); m.dispose(); }
  };
  return { ziel, zeichne, weich, hart, probe, zahlen };
}

/* ---------- Aufbau ---------- */
let bild = null, kam = null;

// Die Karte gilt nicht mehr. Gezeichnet wird sie erst in folge(), also innerhalb eines Bilds: Zwischen zwei Bildern gerufen, fehlten ihre Dreiecke in
// ctx.bild, denn Three.js beginnt mit jedem Bild neu zu zählen. Mehrere Rufe geben so auch nur eine Karte, und ohne Sonne wartet sie, bis sie scheint.
let veraltet = false, neuZeichnen = null;        // neuZeichnen: nur auf dem Weg «karte» gesetzt
export function zeichneKarte() { if (neuZeichnen) { veraltet = true; neuZeichnen(); } }

export async function init(ctx, p) {
  kam = ctx.camera;
  const wunsch = ctx.param.get('sonne'), versagen = ctx.param.get('sonnenprobe');                     // sonnenprobe=falsch oder fehler: nur zum Prüfen des Ausweichens
  let weg = wunsch === '0' ? 'aus' : wunsch === 'formel' ? 'formel' : 'karte', grund = wunsch ? 'Adresse' : '', k = null;
  if (weg === 'karte') {
    try {
      if (versagen === 'fehler') throw new Error('Probe: Karte nicht erstellt');
      k = karte(ctx);
      await k.probe(versagen === 'falsch');
    } catch (e) {                                // ohne Warnung in der Konsole: Der Ausweg ist vorgesehen, das Fach «Anzeige» und SIM.info() nennen ihn
      if (k) { k.ziel.depthTexture.dispose(); k.ziel.dispose(); }
      k = null; weg = 'formel'; grund = e.message;
    }
  }
  if (k) neuZeichnen = ctx.neuZeichnen;
  const { userData } = p;
  Object.assign(userData, { richtung: 0, radius: 0, kegel: 0, balkon: true, abprall: VERTEILT, sonne: true });       // ohne platz: Schattenpuffer und Strahlen übergehen sie
  p.position.set(...quelle.pos); p.color.setRGB(...SONNE.farbe); p.visible = false;

  // Sicht auf die Sonne an einem beliebigen Ort, für alles, was nicht aus dem Sonnenpuffer liest. abstand: m, um die eine Fläche nicht sich selbst beschattet
  const an = (ort, abstand = 0.03) => {
    if (weg === 'aus') return float(1);
    if (weg === 'formel') return grob(ort);
    return Fn(() => { const s = float(1).toVar(); If(u.scheint.greaterThan(0.5), () => { const o = vec3(ort).toVar(); s.assign(k.hart(o, abstand).mul(blechsicht(o))); }); return s; })();
  };
  bild = new THREE.RenderTarget(1, 1, { depthBuffer: false, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  bild.texture.name = 'sonnenpuffer'; ctx.renderer.initRenderTarget(bild);
  if (weg !== 'aus') ohneVorpassListe.forEach(m => { m.contextNode = context({ ...m.contextNode.value, sonnenSicht: an(positionWorld) }); });

  ctx.sonne = {
    weg, grund, licht: p, bild, karte: k, zahlen: k ? k.zahlen : null, quelle, platz: PLATZ, u, an,
    get scheint() { return u.scheint.value > 0; },
    bleche: p => blechsicht(p, BLECHE_FORMEL),   // für den Abpraller auf dem Weg «formel» (render/strahlen)
    grob: weg === 'aus' ? null : grob,
    zeichneKarte,
    rechne: null,                                // setzt schatten/index.js über baue()
    // für SIM.info() und das Fach «Anzeige»
    info: () => ({ weg, grund, scheint: u.scheint.value > 0, lux: Math.round(sonnenlicht.lux), schritt: ctx.last.sonnenschritt(), proben: u.proben.value, schattenImSpiegel: u.spiegel.value > 0, karte: k ? { ...k.zahlen } : null })
  };
  if (weg !== 'aus') ctx.last.beiWechsel(werte => {
    const proben = werte.sonne > 1 ? WENIGER : PROBEN, spiegel = werte.sonne > 0 ? 0 : 1;
    if (proben !== u.proben.value || spiegel !== u.spiegel.value) { u.proben.value = proben; u.spiegel.value = spiegel; ctx.neuZeichnen(); }
  }, ['sonne']);
}

// Der Durchgang für den Sonnenpuffer. tief: Knoten mit dem Vorpass, sicht: geschlossene Schatten (schatten/verdeckung.js), camera: Hauptkamera.
// Ergebnis: male(renderer, breite, hoehe). Rechnet einmal auch ohne Sonne, damit der Shader beim Start entsteht.
export function baue(ctx, tief, sicht, uPunkt) {
  const { weg, karte: k } = ctx.sonne;
  if (weg === 'aus') return () => {};
  const uInv = uniform(kam.projectionMatrixInverse), uWelt = uniform(kam.matrixWorld), m = new THREE.NodeMaterial(), quad = new THREE.QuadMesh(m);
  m.name = quad.name = 'sonnenpuffer'; m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending;
  m.fragmentNode = Fn(() => {
    const g = tief.sample(uv()).toVar(), s = float(0).toVar();
    If(g.a.greaterThan(0.01).and(g.a.lessThan(WEIT)).and(dot(g.xyz, vec3(...R)).greaterThan(-0.05)), () => {
      const c = uInv.mul(vec4(uv().x.mul(2).sub(1), float(1).sub(uv().y).mul(2).sub(1), 0.5, 1)).xyz.toVar(), n = g.xyz.normalize().toVar();
      const p = uWelt.mul(vec4(c.div(c.z.negate()).mul(g.a), 1)).xyz.add(n.mul(g.a.mul(0.001).add(0.008))).toVar(), w0 = g.a.mul(uPunkt).add(0.001).toVar();       // der Abstand kommt in halber Genauigkeit: weiter weg mehr Luft
      s.assign(blechsicht(p, k ? BLECHE : BLECHE_FORMEL));
      If(s.greaterThan(0.004), () => { s.mulAssign(k ? k.weich(p, n, w0) : sicht.lampe(p, vec3(...quelle.pos), float(quelle.radius), sicht.ort(p), int(PLATZ), w0)); });
    });
    return vec4(s, 0, 0, 1);
  })();
  let zustand, probe = true;
  return (renderer, breite, hoehe) => {
    if (!probe && !u.scheint.value) return;
    probe = false;
    bild.setSize(Math.max(1, breite), Math.max(1, hoehe));
    zustand = THREE.RendererUtils.resetRendererState(renderer, zustand);
    renderer.setRenderTarget(bild); quad.render(renderer);
    THREE.RendererUtils.restoreRendererState(renderer, zustand);
  };
}

// Vor jedem Bild (render/licht.js): Stärke nach dem Himmel
export function folge(p, ctx) {
  const lux = sonnenlicht.lux;
  p.visible = lux > 0; p.intensity = lux * FERN * FERN;
  u.scheint.value = lux > 0 ? 1 : 0; u.staerke.value.set(...SONNE.farbe).multiplyScalar(lux);
  if (veraltet && lux > 0) { veraltet = false; ctx.sonne.karte.zeichne(); ctx.neuZeichnen(); }
}
