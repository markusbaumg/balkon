// Westfront vor der Tür zur Terrasse: Kräuterwagen, Hängelaterne, Matte am Reduit, Wasserhahn, Girlande unter der Markise. Die Matte vor dem Türflügel liegt in hausecke.js. Alles auf Fotos ausgemessen
// (docs/TERRASSE-AUFBAU.md, Abschnitt 3, «Westfront»). Die Lage des festen Glases kommt aus TER.tuerWest: Die Laterne folgt ihr.
import * as THREE from 'three/webgpu';
import { floor, fract, fwidth, mix, smoothstep, texture, uv, vec2 } from 'three/tsl';
import { DIM, TER } from '../../masse.js';
import { rng } from '../../helfer.js';
import { PFLANZE, mat } from '../../material/index.js';
import { FlaechenMaterial } from '../../material/muster.js';
import { himmelssicht } from '../umgebung/himmelssicht.js';
import { flaechen, quader, stab, zylinder } from '../bausteine.js';
import { drehkoerper, gruppe, kugel, rohr, tuch } from './werkzeug.js';

const BODEN = TER.paveY, WAND = DIM.aptX, { licht = [-5.84, -3.93], pfosten = [-5.07, -4.995] } = TER.tuerWest;
const SCHEIBE = (pfosten[1] + licht[1]) / 2;     // Mitte des festen Glases (z)

/* ---------- Farben ---------- */
// Ein Material für alle kleinen einfarbigen Teile von Westfront und Abstellecke, also ein Zeichenaufruf. Name: Farbe (sRGB), Rauheit
const FARBEN = {
  'creme': [0xc6b89f, 0.5], 'creme-fuge': [0x6d6458, 0.8], 'knopf': [0xb9b3a8, 0.35], 'rohr-dunkel': [0x3f4045, 0.5], 'fuss-schwarz': [0x30333d, 0.55], 'gestell-weiss': [0xd3d6da, 0.45],
  'blech-dunkel': [0x484d56, 0.5], 'blech-innen': [0x2c2f35, 0.7], 'schraube': [0xb4b6b8, 0.35], 'reifen': [0x1c1c1e, 0.8], 'nabe': [0xa9abad, 0.5],
  'laternenmetall': [0x2a2a2c, 0.65], 'haken': [0xdedfdc, 0.5],
  'matte-schwarz': [0x272526, 0.95], 'matte-rippe': [0x343233, 0.95],
  'chrom': [0xb7b9bb, 0.25], 'hahn-blau': [0x416588, 0.45], 'sitzkante': [0x242527, 0.6], 'luecke': [0x0b0b0c, 0.95], 'erde': [0x2d231b, 1],
  'solarzelle': [0x1c2230, 0.6], 'schnur': [0xc9bda5, 0.9], 'wimpel-blau': [0xa9bdd8, 0.9], 'wimpel-gelb': [0xe2bd6a, 0.9], 'wimpel-pink': [0xd9688f, 0.9], 'wimpel-rosa': [0xe6a3b6, 0.9], 'wimpel-lila': [0xdcc3da, 0.9], 'wimpel-gruen': [0x82c0ab, 0.9]
};
const NAMEN = Object.keys(FARBEN);
function reihe(liste) {                          // n × 1 Punkte: [Farbe, Alphawert]
  const d = new Uint8Array(liste.flatMap(([hex, a]) => [hex >> 16, hex >> 8 & 255, hex & 255, Math.round(a * 255)])), t = new THREE.DataTexture(d, liste.length, 1);
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;              // ohne Filter: jede Ecke trifft die Mitte ihres Punkts
  return t;
}
let klein = null;
function kleinteile() {
  if (klein) return klein;
  const bild = texture(reihe(Object.values(FARBEN)));
  klein = new FlaechenMaterial(0.7);
  klein.name = 'kleinteile'; klein.colorNode = bild.rgb; klein.roughnessNode = bild.a; klein.aoNode = himmelssicht;
  return klein;
}
// bau: Funktion, die mit dem Material ein Netz anlegt; alle seine Ecken bekommen die genannte Farbe
export function farbig(name, bau) {
  const i = NAMEN.indexOf(name), netz = bau(kleinteile()), t = netz.geometry.attributes.uv;
  if (i < 0) throw new Error('Unbekannte Farbe: ' + name);
  for (let k = 0; k < t.count; k++) t.setXY(k, (i + 0.5) / NAMEN.length, 0.5);
  return netz;
}
export const klotz = (g, x0, x1, y0, y1, z0, z1, name, fase = 0) => farbig(name, m => quader(g, x0, x1, y0, y1, z0, z1, m, fase));

export function baue(gr) {
  matteReduit(gr);
  kraeuterwagen(gruppe(gr, 8.235, BODEN, -4.425));
  laterne(gr);
  girlande(gr);
  wasserhahn(gruppe(gr, WAND, 1.065, -6.195, -Math.PI / 2));
}

/* ---------- Matte vor der Tür des Reduits, gerippt ---------- */
function matteReduit(gr) {
  const x0 = 7.42, x1 = 8.07, z0 = TER.reduit[3] + 0.01, z1 = z0 + 0.24, y = BODEN + 0.012, f = flaechen();
  klotz(gr, x0, x1, BODEN, y, z0, z1, 'matte-schwarz');
  for (let i = 0; i < 7; i++) f.oben(x0 + 0.02, x1 - 0.02, y + 0.001, z0 + 0.02 + i * 0.03, z0 + 0.036 + i * 0.03);
  farbig('matte-rippe', m => f.netz(gr, m));
}

/* ---------- Kräuterwagen ---------- */
// 0,83 lang (z), 0,375 tief (x), Oberkante 0,815 über den Platten; Räder am Südende, Griff am Nordende
function kraeuterwagen(g) {
  const X = 0.1875, Z = 0.415, o = 0.815, u = 0.59, w = 0.035, b = 0.012;
  const aussen = flaechen(), innen = flaechen();
  // Wanne: aussen und innen je vier Bleche, oben ein schmaler Rand, unten geschlossen
  const wand = (f, x, z, y0, y1) => { const e = [[-x, z], [x, z], [x, -z], [-x, -z]]; e.forEach((p, i) => { const q = e[(i + 1) % 4]; f.viereck([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }); };
  wand(aussen, X, Z, u, o); wand(innen, b - X, Z - b, o - 0.06, o);       // vertauschte Seiten: schaut nach innen
  aussen.oben(-X, X, o, -Z, b - Z).oben(-X, X, o, Z - b, Z).oben(-X, b - X, o, b - Z, Z - b).oben(X - b, X, o, b - Z, Z - b).unten(-X, X, u, -Z, Z);
  farbig('blech-dunkel', m => aussen.netz(g, m)); farbig('blech-innen', m => innen.netz(g, m));
  farbig('erde', m => flaechen().oben(b - X, X - b, o - 0.045, b - Z, Z - b).netz(g, m));
  const schrauben = flaechen();
  [-1, 1].forEach(i => [-1, 1].forEach(j => {    // Beine, bündig mit der Wanne; am Südende enden sie über den Rädern
    const x = i * X, z = j * Z, x0 = Math.min(x, x - i * w) + i * 0.001, z0 = Math.min(z, z - j * w) + j * 0.001;
    klotz(g, x0, x0 + w, j > 0 ? 0.05 : 0, o - 0.002, z0, z0 + w, 'blech-dunkel');
    if (i < 0) [u + 0.03, o - 0.03].forEach(y => { const r = 0.006, m = z - j * w / 2, a = x - 0.003; schrauben.viereck([a, y - r, m], [a, y, m + r], [a, y + r, m], [a, y, m - r]); });
    if (j < 0) [u + 0.03, o - 0.03].forEach(y => { const r = 0.006, m = x - i * w / 2, a = z - 0.003; schrauben.viereck([m, y - r, a], [m - r, y, a], [m, y + r, a], [m + r, y, a]); });
  }));
  farbig('schraube', m => schrauben.netz(g, m));
  // Ablage: Streckmetall in einem schmalen Rahmen, hier als Gitter aus Stäben. Mit dem Material «geflecht» wäre es im Spiegelbild der Tür ein Aufruf mehr
  const y = 0.205, netz = flaechen();
  for (let i = 0; i < 12; i++) netz.oben(-X, X, y, -Z + 0.005 + i * 0.07, -Z + 0.045 + i * 0.07);
  farbig('blech-innen', m => netz.netz(g, m));
  const rahmen = flaechen(); wand(rahmen, X, Z, y - 0.022, y + 0.003);
  farbig('blech-dunkel', m => rahmen.netz(g, m));
  // Räder ⌀ 11 cm, Achse 7 cm über dem Boden gemessen, hier so tief, dass sie aufstehen
  [-1, 1].forEach(i => {
    const r = gruppe(g, i * (X + 0.028), 0.055, Z - 0.03); r.rotation.z = Math.PI / 2;
    farbig('reifen', m => zylinder(r, 0, 0, 0, 0.055, 0.055, 0.03, m, 10));
  });
  const nabe = flaechen(), a = -X - 0.0445, k = 0.026, mz = Z - 0.03;   // Nabe nur am vorderen Rad, das hintere sieht man nie von aussen
  const n6 = i => [a, 0.055 + k * Math.cos(i * Math.PI / 3), mz - k * Math.sin(i * Math.PI / 3)];
  nabe.viereck(n6(0), n6(1), n6(2), n6(3)).viereck(n6(0), n6(3), n6(4), n6(5));
  farbig('nabe', m => nabe.netz(g, m));
  // Griff quer am Nordende
  farbig('schraube', m => stab(g, [-0.10, 0.77, -Z - 0.04], [0.10, 0.77, -Z - 0.04], 0.007, m, 4));
  const halter = flaechen();
  [-0.07, 0.07].forEach(x => halter.oben(x - 0.005, x + 0.005, 0.773, -Z - 0.04, -Z).viereck([x - 0.005, 0.767, -Z], [x - 0.005, 0.767, -Z - 0.04], [x - 0.005, 0.773, -Z - 0.04], [x - 0.005, 0.773, -Z]));
  farbig('schraube', m => halter.netz(g, m));
  kraeuter(g, o - 0.045);
}

// Kräuter im Sommer: im Norden Rosmarin, aufrechte Triebe dicht mit Nadeln; im Süden ein rundes Kissen Thymian aus kleinen Blättern. Ein Blatt
// ist ein Dreieck, das Material «graeser» zeigt es von beiden Seiten. Innen steht je ein dunkler Kern, damit man nicht bis auf die Erde durchsieht
function kraeuter(g, y) {
  const f = rng(61), pos = [], nor = [], tex = [], V = (x, y1, z) => new THREE.Vector3(x, y1, z), zufall = () => V(f() - 0.5, f() - 0.5, f() - 0.5);
  const blatt = (a, richtung, l, b, n, farbe, hell) => {                   // hell: 0 tief im Busch, 1 aussen
    const q = zufall().cross(richtung).normalize().multiplyScalar(b / 2);
    [a.clone().sub(q), a.clone().add(q), a.clone().addScaledVector(richtung, l)].forEach(p => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); tex.push(farbe + 50, 0.02 + 0.23 * hell); });
  };
  const eigen = gruppe(g, 0, 0, 0); eigen.userData.teil = 'kraeuter';      // eigenes Netz: Das Gras fehlt im Spiegelbild, die Kräuter stehen direkt vor dem Glas
  const kern = (z, profil, n) => { const u = drehkoerper(eigen, 0, y, z, profil, mat('graeser'), n).geometry.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, PFLANZE.gruen + 50, 0); };
  const R = V(0, y, -0.225);                     // Rosmarin: z −0,375 bis −0,075, bis 0,27 über den Rand
  kern(R.z, [[0.045, 0], [0.045, 0.05], [0.024, 0.12], [0, 0.16]], 7);
  for (let i = 0; i < 36; i++) {
    const w = i * 2.39996, s = Math.sqrt((i + 0.5) / 36), dx = Math.sin(w) * s, dz = Math.cos(w) * s, h = 0.31 - 0.13 * s * s - 0.05 * f(), fuss = V(R.x + dx * 0.085, y, R.z + dz * 0.095);
    const spitze = V(dx * 0.045 + (f() - 0.5) * 0.04, h, dz * 0.05 + (f() - 0.5) * 0.04), n = V(dx, 0.7, dz).normalize(), hoch = spitze.clone().normalize();
    blatt(fuss, hoch, h, 0.005, n, PFLANZE.graugruen, 0.2);
    for (let k = 0; k < 42; k++) {
      const t = 0.03 + 0.97 * k / 42, u = k * 2.4 + i, r = V(Math.sin(u), 0.35 + 0.7 * t + 0.7 * f(), Math.cos(u)).normalize();
      blatt(fuss.clone().addScaledVector(spitze, t), r, 0.022 + 0.008 * f(), 0.0045, n, k % 4 ? PFLANZE.gruen : PFLANZE.graugruen, 0.25 + 0.55 * t + 0.2 * f());
    }
  }
  const M = V(0, y, 0.20), rx = 0.135, ry = 0.185, rz = 0.175;
  kern(M.z, [[0.82, 0], [0.74, 0.36], [0.46, 0.62], [0, 0.72]].map(([r, h]) => [r * rx, h * ry]), 9);
  for (let i = 0; i < 1500; i++) {                // Thymian: Blätter 15 × 10 mm in einer Schicht auf der Halbkugel, einzelne Triebe ragen heraus
    const h = 0.02 + 0.98 * (i + f()) / 1500, w = i * 2.39996, s = Math.sqrt(1 - h * h), n = V(s * Math.sin(w), h, s * Math.cos(w)), t = 0.74 + 0.30 * f();
    blatt(V(M.x + n.x * rx * t, M.y + n.y * ry * t, M.z + n.z * rz * t), n.clone().add(V(0, 0.4, 0)).addScaledVector(zufall(), 1.6).normalize(), 0.014 + 0.006 * f(), 0.009, n, i % 5 ? PFLANZE.gruen : PFLANZE.graugruen, (t - 0.74) / 0.30);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  eigen.add(new THREE.Mesh(geo, mat('graeser')));
}

/* ---------- Hängelaterne ---------- */
// Achtseitig, 0,39 hoch, am Haken in der Decke, mitten vor dem festen Glas. Die Scheiben sind ein eigenes Netz «laterne-glas» mit einem
// Material desselben Namens; leuchten lässt sie der Schalter «Solarlichter», hier sind sie nur farbiges Glas.
// Höhen y wie gemessen, bei einer Decke auf 2,40; hängt die Decke höher (DIM.H), wandert die ganze Laterne mit.
const MESSDECKE = 2.40;                          // auf diese lichte Höhe beziehen sich die gemessenen Höhen von Laterne und Girlande; gebaut wird ab DIM.H
const ORT = [7.84, DIM.H, SCHEIBE], KANTEN = 8;
const ecke = (r, y, k) => { const w = (k + 0.5) / KANTEN * 2 * Math.PI; return [Math.sin(w) * r, y - MESSDECKE, Math.cos(w) * r]; };
// Scheibenreihen: [r unten, y unten, r oben, y oben]
const OBEN = [0.095, 2.215, 0.055, 2.245], MITTE = [0.098, 2.108, 0.098, 2.195], UNTEN = [0.057, 2.025, 0.098, 2.078];

function laterne(gr) {
  const g = gruppe(gr, ...ORT), metall = (profil, n = KANTEN) => { const m = farbig('laternenmetall', q => drehkoerper(g, 0, 0, 0, profil.map(([r, y]) => [r, y - MESSDECKE]), q, n)); m.rotation.y = Math.PI / KANTEN; };
  metall([[0.057, 2.243], [0.050, 2.268], [0.014, 2.290], [0.014, 2.333], [0, 2.333]]);                   // Haube und Hals
  metall([[0.096, 2.194], [0.106, 2.205], [0.093, 2.217]]); metall([[0.096, 2.077], [0.107, 2.093], [0.096, 2.109]]);               // die zwei Wülste
  metall([[0, 1.940], [0.0175, 1.960], [0.037, 1.976], [0.053, 1.995], [0.0585, 2.010], [0.057, 2.027]]);                         // bauchige Schale, zuletzt eine Spitze
  const f = flaechen(), nach = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);        // Stege: über jede Kante zwei schmale Streifen auf den angrenzenden Seiten
  for (const [r0, y0, r1, y1] of [OBEN, MITTE, UNTEN]) for (let k = 0; k < KANTEN; k++) {
    const u = ecke(r0 + 0.002, y0, k), v = ecke(r1 + 0.002, y1, k), t = 0.006 / 0.074, streifen = n => [nach(u, ecke(r0 + 0.002, y0, n), t), nach(v, ecke(r1 + 0.002, y1, n), t)], [a, b] = streifen(k + 1), [c, d] = streifen(k - 1);
    f.viereck(u, a, b, v).viereck(c, u, v, d);
  }
  farbig('laternenmetall', m => f.netz(g, m));
  // Haken und Schlaufe; die dünnen Schnüre zu den Schultern fehlen
  farbig('haken', m => stab(g, [0, 0, 0], [0, -0.025, 0], 0.004, m, 4)); farbig('laternenmetall', m => stab(g, [0, -0.02, 0], [0, -0.07, 0], 0.006, m, 4));
  // dünnes Kabel zum Vierkantrohr der Markise, dort ein kleiner schwarzer Kasten
  const { x: [, mx], y: [my] } = DIM.markiseWest, z = -4.19 - ORT[2], x = mx - 0.05 - ORT[0], y = my + 0.02 - ORT[1], P = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4; P.push([x * t, -0.067 + (y + 0.067) * t - 0.10 * t * (1 - t), z * t]); }
  farbig('laternenmetall', m => rohr(g, P, 0.002, m, { seiten: 3 }));
  klotz(g, x - 0.03, x + 0.03, y - 0.05, y, z - 0.04, z + 0.04, 'laternenmetall');
}

// Farbe und Deckkraft der Gläser; «loch» sind die durchbrochenen Stellen im Metall
const GLAS = { bernstein: [0x9a6e10, 0.85], klar: [0x2c302f, 0.45], gruen: [0x2a6229, 0.85], rot: [0x8a2530, 0.85], loch: [0x0c0c0c, 0.95] };
const REIHEN = { mitte: ['bernstein', 'klar', 'gruen', 'rot'], oben: ['gruen', 'klar', 'rot', 'klar'], unten: ['bernstein', 'klar', 'gruen', 'klar'] };

export function scheiben() {                     // das Netz «laterne-glas»; steht für sich, moebel.js fasst es nicht mit anderen zusammen
  const pos = [], nor = [], tex = [], idx = [], namen = Object.keys(GLAS), a = new THREE.Vector3(), b = new THREE.Vector3();
  const alle = [];                               // je Scheibe [Name, vier Ecken von aussen gegen den Uhrzeigersinn]
  for (let k = 0; k < KANTEN; k++) {
    const feld = ([r0, y0, r1, y1], name) => alle.push([name, [ecke(r0 - 0.002, y0, k - 1), ecke(r0 - 0.002, y0, k), ecke(r1 - 0.002, y1, k), ecke(r1 - 0.002, y1, k - 1)]]);
    feld(OBEN, REIHEN.oben[k % 4]); feld(MITTE, REIHEN.mitte[k % 4]); feld(UNTEN, REIHEN.unten[k % 4]);
    const w = k / KANTEN * 2 * Math.PI, s = Math.sin(w), c = Math.cos(w), kern = Math.cos(Math.PI / KANTEN);
    // Rauten auf Haube, Wülsten und Schale: [Radius über Eck, y, halbe Breite, halbe Höhe, Neigung nach aussen je Meter Höhe]
    [[0.0525, 2.262, 0.007, 0.007, -0.55], [0.1055, 2.205, 0.012, 0.0035, 0], [0.1065, 2.093, 0.014, 0.005, 0], [0.0535, 1.996, 0.008, 0.009, 0.60]].forEach(([r, y, h, v, n]) => {
      const p = (u, t) => { const q = r * kern + 0.0015 + n * t; return [s * q + c * u, y + t - MESSDECKE, c * q - s * u]; };
      alle.push(['loch', [p(0, -v), p(h, 0), p(0, v), p(-h, 0)]]);
    });
  }
  // erst alle Rückseiten, dann alle Vorderseiten: So liegt beim Mischen immer die hintere Scheibe unter der vorderen, mit einem einzigen Aufruf
  for (const vorn of [false, true]) for (const [name, E] of alle) {
    if (!vorn && name === 'loch') continue;
    const n = pos.length / 3, i = namen.indexOf(name);
    a.fromArray(E[1]).sub(b.fromArray(E[0])); b.fromArray(E[3]).sub(new THREE.Vector3(...E[0])); a.cross(b).normalize().multiplyScalar(vorn ? 1 : -1);
    E.forEach((p, k) => { pos.push(...p); nor.push(a.x, a.y, a.z); tex.push(i + [0.01, 0.99, 0.99, 0.01][k], [0, 0, 1, 1][k]); });
    idx.push(...(vorn ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2]));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); geo.setIndex(idx);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.25, transparent: true, depthWrite: false }), bild = texture(reihe(Object.values(GLAS)), vec2(floor(uv().x).add(0.5).div(namen.length), 0.5));
  // gepresstes Blumenmuster: vier Blütenblätter in der Mitte, Bögen in den Ecken
  const q = vec2(fract(uv().x), uv().y).sub(0.5).toVar(), r = q.length(), w = q.y.atan(q.x), blume = smoothstep(0.05, -0.05, r.sub(w.mul(4).cos().mul(0.11).add(0.24)).abs().sub(0.03)), bogen = smoothstep(0.04, -0.02, q.abs().sub(0.5).length().sub(0.24).abs().sub(0.02));
  const nah = smoothstep(0.12, 0.03, fwidth(uv().y));
  m.colorNode = bild.rgb.mul(mix(1, blume.max(bogen).mul(0.45).add(0.75), nah)); m.opacityNode = bild.a; m.aoNode = himmelssicht.mul(0.12);        // innen ist es dunkel: wenig Himmel im Glas, sonst wirkt es am Tag milchig
  m.name = 'laterne-glas';
  const netz = new THREE.Mesh(geo, m);
  netz.name = 'laterne-glas'; netz.position.set(...ORT);
  return netz;
}

/* ---------- Girlande ---------- */
// Am Vierkantrohr der Markise (w19, w33): 20 gerippte weisse Papierkugeln ⌀ 7,8 cm an einem dunklen Kabel in flachen Bögen, davor 12 Wimpel an
// einer Schnur, gerade und mit der Spitze nach unten (Entscheid 67). Lage z / y der Kugelmitten und der Wimpel-Oberkanten gemessen; die südliche
// Hälfte stammt aus einem einzigen Foto. Die Kugeln sind das Netz «girlande-kugeln»: Der Schalter «Solarlichter» lässt sie glimmen (Entscheid 70)
const KUGELN = [[-5.66, 2.08], [-5.51, 2.16], [-5.33, 2.11], [-5.15, 2.06], [-4.94, 2.07], [-4.76, 2.135], [-4.62, 2.06], [-4.42, 2.04], [-4.23, 2.05], [-4.06, 2.11],
  [-3.81, 2.14], [-3.62, 2.09], [-3.41, 2.08], [-3.21, 2.13], [-3.03, 2.11], [-2.83, 2.055], [-2.62, 2.05], [-2.41, 2.10], [-2.22, 2.155], [-2.05, 2.14]];
const WIMPEL = [[-5.12, 2.145, 'blau'], [-4.83, 2.115, 'gelb'], [-4.51, 2.09, 'pink'], [-4.29, 2.075, 'rosa'], [-4.03, 2.065, 'lila'], [-3.75, 2.06, 'gruen'], [-3.59, 2.06, 'blau'], [-3.36, 2.07, 'gelb'],
  [-3.23, 2.07, 'pink'], [-2.97, 2.08, 'rosa'], [-2.74, 2.11, 'lila'], [-2.45, 2.13, 'gruen']];
function girlande(gr) {
  const hoch = DIM.H - MESSDECKE, x = z => 7.15 - 0.10 * (z + 5.66) / 3.61, M = mat('girlande-kugeln'), r = 0.039;             // im Norden 7,15, im Süden 7,05
  KUGELN.forEach(([z, y]) => kugel(gr, x(z), y + hoch, z, r, r, r, M, 10));
  const kabel = [[-5.80, 2.21], ...KUGELN.map(([z, y]) => [z, y + r + 0.004]), [-1.93, 2.21]];
  farbig('laternenmetall', m => rohr(gr, kabel.map(([z, y]) => [x(z), y + hoch, z]), 0.002, m, { seiten: 3 }));
  const vor = 0.045, schnur = [[-5.55, 2.17], ...WIMPEL, [-2.25, 2.15]];     // vor: so weit hängen die Wimpel vor den Kugeln, gegen die Terrasse
  farbig('schnur', m => rohr(gr, schnur.map(([z, y]) => [x(z) - vor, y + hoch, z]), 0.002, m, { seiten: 3 }));
  WIMPEL.forEach(([z, y, farbe], i) => {
    const s = i % 2 ? 0.012 : -0.010, P = [[x(z) - vor, y + hoch, z - 0.0625], [x(z) - vor, y + hoch, z + 0.0625], [x(z) - vor + s, y + hoch - 0.165, z]];
    farbig('wimpel-' + farbe, m => tuch(gr, P, [[0, 0], [0, 0], [0, 0]], m));
  });
}

/* ---------- Wasserhahn ---------- */
function wasserhahn(g) {                         // Blick in +z: Rosette, Auslauf nach vorn unten, blaues Rad auf der Nordseite; kein Schlauch
  const scheibe = (x, y, z, r, tief, name, n) => { const d = gruppe(g, x, y, z); d.rotation.x = Math.PI / 2; farbig(name, m => zylinder(d, 0, 0, 0, r, r, tief, m, n)); };
  scheibe(0, 0, 0.005, 0.047, 0.010, 'chrom', 8);
  farbig('chrom', m => rohr(g, [[0, 0, 0.008], [0, 0, 0.065], [0, -0.07, 0.075]], 0.012, m, { seiten: 4 }));
  scheibe(-0.040, -0.015, 0.075, 0.035, 0.012, 'hahn-blau', 6);
}
