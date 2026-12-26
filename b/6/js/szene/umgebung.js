// Himmel, Sterne, Hügel, Boden unten, Nachbarhäuser, Lichter der Stadt, Kran. Alles folgt S.night über Uniforms.
// Die Umgebung rechnet ohne Lampen (lights = false): Die Kette erreicht sie nicht, und die Lichtschleife bleibt gespart.
// Helligkeiten in cd/m², passend zu den Lampen in Lumen; die Farben stammen aus v1.
import * as THREE from 'three/webgpu';
import { attribute, exp, float, mix, normalLocal, positionLocal, uniform, vec2, vec3 } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { lerp, rng, smooth } from '../helfer.js';

const C = hex => new THREE.Color(hex);           // sRGB-Angabe, intern linear
const GX = -0.8, GZ = 0.6;                       // Richtung des Abendrots: Westen, leicht zum Geländer hin
const GROUND = -12.5;                            // Gelände unter der Dachterrasse
const HIMMEL_CD = 3;                             // Leuchtdichte des Himmels bei Farbwert 1
const FENSTER_CD = 2.5;                          // erleuchtete Fenster der Nachbarn

const SKY = [
  { top: C(0x3c6fb5), hor: C(0xf0b48a), glow: C(0xff9550), g: 0.9 },      // früher Abend
  { top: C(0x10244f), hor: C(0x4a5e96), glow: C(0xd9703c), g: 0.55 },     // blaue Stunde
  { top: C(0x02040a), hor: C(0x0b1122), glow: C(0x2a3350), g: 0.25 }      // Nacht
];
const HILL0 = C(0x2c3854), HILL1 = C(0x04060b);

// Farben des Himmels bei t = S.night, in cd/m². licht: Farbton des Umgebungslichts (grösster Kanal 1). Auch für render/licht.js.
export function himmelsfarben(t) {
  const a = t < 0.5 ? SKY[0] : SKY[1], b = t < 0.5 ? SKY[1] : SKY[2], u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  const top = a.top.clone().lerp(b.top, u), hor = a.hor.clone().lerp(b.hor, u);
  const glut = a.glow.clone().lerp(b.glow, u).multiplyScalar(lerp(a.g, b.g, u));
  const licht = top.clone().lerp(hor, 0.45);
  licht.multiplyScalar(1 / Math.max(licht.r, licht.g, licht.b, 1e-4)).lerp(C(0xffffff), 0.45);
  [top, hor, glut].forEach(c => c.multiplyScalar(HIMMEL_CD));
  return { top, hor, glut, licht };
}
export const umgebungslicht = t => 0.35 + 4.5 * Math.pow(1 - t, 1.8);     // Beleuchtungsstärke von oben in lx

const u = {
  top: uniform(new THREE.Color()), hor: uniform(new THREE.Color()), glut: uniform(new THREE.Color()),
  huegel: uniform(new THREE.Color()), licht: uniform(new THREE.Color()),
  sterne: uniform(0), stadt: uniform(0), blink: uniform(1)
};
function unbeleuchtet(farbe, mehr) {
  const m = new THREE.MeshBasicNodeMaterial(mehr);
  m.colorNode = farbe;
  m.lights = false; m.fog = false;
  return m;
}

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'umgebung';
  ctx.scene.add(gr);
  const R = rng(7);
  himmel(gr);
  sterne(gr, R);
  huegel(gr, R);
  nachbarschaft(gr, R);
  stadt(gr, R);
  const warnlicht = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), unbeleuchtet(vec3(6, 0.25, 0.12).mul(u.blink)));   // auf dem Kran
  warnlicht.position.set(-10, 29.6, 92);
  gr.add(warnlicht);
  anwenden();
  beiAenderung(anwenden, ['night']);
}

let uhr = 0;
export function update(ctx, dt) {                // Warnlicht am Kran blinkt; nur dafür wird im Ruhezustand neu gezeichnet
  uhr += dt;
  const v = uhr % 2.2 < 1.1 ? 1 : 0.12;
  if (v !== u.blink.value) { u.blink.value = v; ctx.neuZeichnen(); }
}

function anwenden() {
  const t = S.night, h = himmelsfarben(t);
  u.top.value.copy(h.top); u.hor.value.copy(h.hor); u.glut.value.copy(h.glut);
  u.huegel.value.copy(HILL0).lerp(HILL1, t).multiplyScalar(HIMMEL_CD);
  u.licht.value.copy(h.licht).multiplyScalar(umgebungslicht(t) / Math.PI);
  u.sterne.value = 1.6 * smooth(0.45, 0.95, t);
  u.stadt.value = 2 * smooth(0.15, 0.6, t);
}

function himmel(gr) {
  const d = positionLocal.normalize(), y = d.y;
  const k = float(1).sub(y.max(0)).pow(3);
  const w = vec2(d.x, d.z).normalize().dot(vec2(GX, GZ)).max(1e-4).pow(2.2).mul(exp(y.abs().mul(-9)));
  const unten = mix(1, 0.3, y.mul(-5).clamp(0, 1));                       // unter dem Horizont dunkler
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), unbeleuchtet(mix(u.top, u.hor, k).add(u.glut.mul(w)).mul(unten), { side: THREE.BackSide, depthWrite: false }));
  m.name = 'himmel'; m.renderOrder = -2; m.frustumCulled = false;
  gr.add(m);
}

// Lichtpunkte als kleine Vierecke, die zum Balkon schauen. Punkte (THREE.Points) sind auf WebGPU immer 1 Pixel gross.
function punkte(orte, groesse, farbe) {
  const pos = [], idx = [], p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
  orte.forEach((o, i) => {
    p.set(o[0], o[1], o[2]);
    const s = p.length() * groesse / 2;
    a.crossVectors(OBEN, p).normalize().multiplyScalar(s); b.crossVectors(p, a).normalize().multiplyScalar(s);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => pos.push(p.x + a.x * i + b.x * j, p.y + a.y * i + b.y * j, p.z + a.z * i + b.z * j));
    const n = i * 4; idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, unbeleuchtet(farbe, { side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false;
  return m;
}
function sterne(gr, R) {
  const p = [];
  for (let i = 0; i < 700; i++) {
    const a = R() * 6.2832, y = 0.04 + R() * 0.96, r = Math.sqrt(1 - y * y);
    p.push([Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800]);
  }
  const m = punkte(p, 0.0017, vec3(u.sterne)); m.name = 'sterne'; gr.add(m);
}
function stadt(gr, R) {                          // Strassenlampen in der Ferne
  const p = [], c = C(0xffc98a);
  for (let i = 0; i < 150; i++) {
    const a = R() * 6.2832, r = 45 + R() * 330;
    p.push([Math.cos(a) * r, GROUND + 3 + R() * 5, Math.sin(a) * r]);
  }
  const m = punkte(p, 0.0024, vec3(c.r, c.g, c.b).mul(u.stadt)); m.name = 'stadt'; gr.add(m);
}

function huegel(gr, R) {                         // Hügelkette am Horizont
  const n = 96, r = 520, hs = [], pos = [], idx = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832; hs.push(6 + 13 * (0.5 + 0.5 * Math.sin(a * 3 + 1.3)) + 9 * (0.5 + 0.5 * Math.sin(a * 7 + 0.4)) + 5 * R()); }
  for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, -40, z, x, hs[i % n], z); }
  for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, unbeleuchtet(u.huegel, { side: THREE.DoubleSide }));
  m.name = 'huegel'; m.frustumCulled = false; gr.add(m);
}

function nachbarschaft(gr, R) {                  // Gelände, Häuser, Kran in einem Netz; erleuchtete Fenster in einem zweiten
  const BLD = [   // x0, x1, z0, z1, Dachhöhe, Farbe
    [-8, 26, 42, 55, 1.4, 0xd8a12a], [-34, -12, 46, 58, 0.2, 0xd8a12a], [30, 52, 38, 52, -1.5, 0xb9b4a8],
    [-52, -26, -8, 10, 2.9, 0xc9c9c6], [-70, -45, 22, 40, -4.5, 0xa8a094], [-95, -70, -30, -8, -5.5, 0x9a9488],
    [-40, -20, 70, 90, -3, 0xb0a898], [10, 40, 80, 100, -2, 0xa39c90], [60, 90, 10, 40, -3.5, 0xb2aca0],
    [40, 70, -40, -15, -1, 0xaaa59b], [-30, 0, -45, -28, -2.5, 0xa9a399], [-120, -98, 30, 60, -6, 0x98928a]
  ];
  const teile = { pos: [], nor: [], col: [] };
  const dazu = (geo, farbe) => {
    const g = geo.toNonIndexed(), n = g.attributes.position.count;
    teile.pos.push(...g.attributes.position.array); teile.nor.push(...g.attributes.normal.array);
    for (let i = 0; i < n; i++) teile.col.push(farbe.r, farbe.g, farbe.b);
  };
  const kasten = (x0, x1, y0, y1, z0, z1, farbe) => dazu(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), farbe);
  dazu(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2).translate(0, GROUND, 0), C(0x2b3229));

  const pos = [], col = [], toene = [C(0xffd9a0), C(0xffc57a), C(0xfff0d2), C(0xffe2b0), C(0xcfe0ff)];
  const fenster = (ax, ay, az, bx, by, bz, c) => {                        // Rechteck zwischen zwei Ecken, steht senkrecht
    pos.push(ax, ay, az, bx, ay, bz, bx, by, bz, ax, ay, az, bx, by, bz, ax, by, az);
    for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
  };
  const ton = () => toene[(R() * toene.length) | 0], e = 0.06;
  BLD.forEach(b => {
    kasten(b[0], b[1], GROUND, b[4], b[2], b[3], C(b[5]));
    for (let y = b[4] - 1.5; y > GROUND + 2; y -= 2.9) {
      for (let x = b[0] + 1.6; x < b[1] - 1.6; x += 3.2) {
        if (R() < 0.34) fenster(x - 0.7, y - 0.65, b[2] - e, x + 0.7, y + 0.65, b[2] - e, ton());
        if (R() < 0.34) fenster(x - 0.7, y - 0.65, b[3] + e, x + 0.7, y + 0.65, b[3] + e, ton());
      }
      for (let z = b[2] + 1.6; z < b[3] - 1.6; z += 3.2) {
        if (R() < 0.34) fenster(b[0] - e, y - 0.65, z - 0.7, b[0] - e, y + 0.65, z + 0.7, ton());
        if (R() < 0.34) fenster(b[1] + e, y - 0.65, z - 0.7, b[1] + e, y + 0.65, z + 0.7, ton());
      }
    }
  });
  kasten(-10.6, -9.4, GROUND, 28, 91.4, 92.6, C(0xc7a234));               // Baukran hinter dem gelben Block
  kasten(-19, 20, 28, 28.8, 91.7, 92.3, C(0xc7a234));

  const farbe = attribute('color', 'vec3');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(teile.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(teile.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(teile.col, 3));
  const haeuser = new THREE.Mesh(g, unbeleuchtet(farbe.mul(u.licht).mul(normalLocal.y.mul(0.325).add(0.675))));      // Licht von oben, Wände zwei Drittel davon
  haeuser.name = 'nachbarschaft'; haeuser.frustumCulled = false; gr.add(haeuser);

  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const licht = new THREE.Mesh(f, unbeleuchtet(farbe.mul(FENSTER_CD), { side: THREE.DoubleSide }));
  licht.name = 'nachbarfenster'; licht.frustumCulled = false; gr.add(licht);
}
