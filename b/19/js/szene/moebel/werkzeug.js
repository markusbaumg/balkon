// Formen für Möbel und Pflanzen, die quader() und zylinder() nicht hergeben. Texturkoordinaten in Metern (1 = 1 m).
// Regel für Holz: Bei latte() läuft v der Länge nach, die Maserung gehört also in Richtung v. Jede Latte bekommt einen
// eigenen Versatz, damit benachbarte Latten nicht dasselbe Stück Muster zeigen.
import * as THREE from 'three/webgpu';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../helfer.js';
import { mat, NAMEN } from '../../material/index.js';
import { farbort } from '../../material/farbtafel.js';
import { quader, rundkiste } from '../bausteine.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const punkt = p => Array.isArray(p) ? V(...p) : p;
const KNICK = 0.7;                               // bis 40° wird die Kante weich schattiert
const FASE = 0.003;                              // so breit sind gebrochene Kanten, wenn nichts anderes steht

// Quader wie quader(), mit gebrochenen Kanten
export const kasten = (eltern, x0, x1, y0, y1, z0, z1, material, fase = FASE) => quader(eltern, x0, x1, y0, y1, z0, z1, material, fase);

// Wunschmaterial, sonst ein vorhandenes. So greift ein neuer Name in material/index.js von selbst.
export const werk = (wunsch, ersatz) => mat(NAMEN.includes(wunsch) ? wunsch : ersatz);

export function gruppe(eltern, x, y, z, dreh = 0) {                       // Blick in +z bei dreh = 0, Drehung um y
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = dreh;
  eltern.add(g);
  return g;
}

// Sammelt Dreiecke. Gegen den Uhrzeigersinn von aussen gesehen.
class Netzbau {
  constructor() { this.p = []; this.u = []; this.n = []; }
  dreieck(a, b, c, ua, ub, uc) {
    if (V(0, 0, 0).crossVectors(V().subVectors(b, a), V().subVectors(c, a)).lengthSq() < 1e-16) return;
    for (const q of [a, b, c]) this.p.push(q.x, q.y, q.z);
    for (const q of [ua, ub, uc]) this.u.push(q[0], q[1]);
  }
  viereck(a, b, c, d, ua, ub, uc, ud) { this.dreieck(a, b, c, ua, ub, uc); this.dreieck(a, c, d, ua, uc, ud); }
  fertig(eltern, material, knick = KNICK) {      // ohne eigene Normalen: aus den Flächen, weich bis knick (Radiant)
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.n.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    else g = toCreasedNormals(g, knick);
    const m = new THREE.Mesh(g, material);
    eltern.add(m);
    return m;
  }
}

let versatz = 0;
// Latte von a nach b: breite quer in Richtung von «quer», dicke senkrecht dazu, Kanten gebrochen
export function latte(eltern, a, b, breite, dicke, material, quer = [1, 0, 0], fase = FASE) {
  a = punkt(a); b = punkt(b);
  const l = a.distanceTo(b), y = V().subVectors(b, a).divideScalar(l);
  const x = punkt(quer).clone().addScaledVector(y, -punkt(quer).dot(y)).normalize(), z = V().crossVectors(x, y);
  const g = rundkiste(breite, l, dicke, fase), uv = g.attributes.uv;
  versatz = (versatz + 0.377) % 1;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + versatz, uv.getY(i) + versatz * 2.3);
  const m = new THREE.Mesh(g, material);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  m.position.addVectors(a, b).multiplyScalar(0.5);
  eltern.add(m);
  return m;
}

// n Latten nebeneinander als waagrechtes Feld von (x0, z0) bis (x1, z1), Oberkante y. laengs: 'x' oder 'z'
export function lattenfeld(eltern, x0, x1, z0, z1, y, dicke, n, fuge, laengs, material) {
  const von = laengs === 'x' ? z0 : x0, bis = laengs === 'x' ? z1 : x1, b = (bis - von - fuge * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const m = von + b / 2 + i * (b + fuge), h = y - dicke / 2;
    if (laengs === 'x') latte(eltern, [x0, h, m], [x1, h, m], b, dicke, material, [0, 0, 1]);
    else latte(eltern, [m, h, z0], [m, h, z1], b, dicke, material, [1, 0, 0]);
  }
}

// Rohr durch eine Punktfolge. ecke: Radius, mit dem Knicke gerundet werden; zu: geschlossener Ring
export function rohr(eltern, punkte, r, material, { seiten = 6, ecke = 0, zu = false, spitz = 1 } = {}) {
  let P = punkte.map(punkt);
  if (ecke) {
    const Q = [];
    P.forEach((p, i) => {
      const v = P[i - 1] || (zu && P[P.length - 1]), n = P[i + 1] || (zu && P[0]);
      if (!v || !n) { Q.push(p); return; }
      const d1 = V().subVectors(v, p), d2 = V().subVectors(n, p), e = Math.min(ecke, d1.length() * 0.49, d2.length() * 0.49);
      const A = p.clone().addScaledVector(d1.normalize(), e), B = p.clone().addScaledVector(d2.normalize(), e);
      for (const t of [0, 0.33, 0.67, 1]) Q.push(A.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(B, t * t));
    });
    P = Q;
  }
  const N = P.length, bau = new Netzbau(), ringe = [];
  let quer = null, lang = 0;
  for (let i = 0; i < N; i++) {
    const v = P[i - 1] || (zu ? P[N - 1] : null), n = P[i + 1] || (zu ? P[0] : null);
    const t = V();
    if (v) t.add(V().subVectors(P[i], v).normalize());
    if (n) t.add(V().subVectors(n, P[i]).normalize());
    t.normalize();
    if (!quer) quer = Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    quer = quer.clone().addScaledVector(t, -quer.dot(t)).normalize();
    const b = V().crossVectors(t, quer), rr = r * (1 + (spitz - 1) * i / (N - 1));
    if (i) lang += P[i].distanceTo(P[i - 1]);
    const ring = [];
    for (let k = 0; k <= seiten; k++) {
      const w = k / seiten * 2 * Math.PI, o = quer.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w));
      ring.push({ p: P[i].clone().addScaledVector(o, rr), n: o, u: [k / seiten * 2 * Math.PI * r, lang] });
    }
    ringe.push(ring);
  }
  if (zu) ringe.push(ringe[0].map(q => ({ ...q, u: [q.u[0], lang + P[N - 1].distanceTo(P[0])] })));
  const ecken = (...q) => { bau.p.push(...q.flatMap(e => [e.p.x, e.p.y, e.p.z])); bau.n.push(...q.flatMap(e => [e.n.x, e.n.y, e.n.z])); bau.u.push(...q.flatMap(e => e.u)); };
  for (let i = 0; i + 1 < ringe.length; i++) for (let k = 0; k < seiten; k++) {
    const a = ringe[i][k], b = ringe[i][k + 1], c = ringe[i + 1][k + 1], d = ringe[i + 1][k];
    ecken(a, b, c); ecken(a, c, d);
  }
  if (!zu) [[0, -1], [N - 1, 1]].forEach(([i, s]) => {                    // Enden schliessen
    const t = V().subVectors(P[i], P[i ? i - 1 : 1]).normalize();
    for (let k = 1; k + 1 < seiten; k++) {
      const q = [ringe[i][0], ringe[i][s > 0 ? k : k + 1], ringe[i][s > 0 ? k + 1 : k]].map(e => ({ ...e, n: t }));
      ecken(...q);
    }
  });
  return bau.fertig(eltern, material);
}

// Drehkörper um die senkrechte Achse. profil: [[r, y], …] von unten nach oben, Aussenseite; innen wieder hinunter gibt ein Gefäss.
// welle: Tiefe der Rippen in m bei doppelter Seitenzahl
export function drehkoerper(eltern, x, y, z, profil, material, seiten = 20, welle = 0) {
  const bau = new Netzbau(), n = welle ? seiten * 2 : seiten;
  const ort = (p, k) => { const w = k / n * 2 * Math.PI, r = Math.max(0, p[0] - (welle && k % 2 && p[0] > welle ? welle : 0)); return V(Math.sin(w) * r, p[1], Math.cos(w) * r); };
  let lang = 0;
  for (let i = 0; i + 1 < profil.length; i++) {
    const p = profil[i], q = profil[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), um = 2 * Math.PI * Math.max(p[0], q[0]) / n;
    for (let k = 0; k < n; k++) bau.viereck(ort(p, k), ort(p, k + 1), ort(q, k + 1), ort(q, k), [k * um, lang], [(k + 1) * um, lang], [(k + 1) * um, lang + l], [k * um, lang + l]);
    lang += l;
  }
  const m = bau.fertig(eltern, material);
  m.position.set(x, y, z);
  return m;
}

// Umriss, gerade verlängert. achse 'x': Punkte [z, y]; 'y': [x, z]; 'z': [x, y]. Von c0 bis c1 entlang der Achse.
// Alle Kanten über 40° sind um «fase» gebrochen und rund schattiert; fase 0 lässt sie scharf.
export function prisma(eltern, umriss, achse, c0, c1, material, fase = FASE) {
  if (c0 > c1) [c0, c1] = [c1, c0];
  const U = umriss.map(p => new THREE.Vector2(p[0], p[1])), N = U.length, f = Math.min(fase, (c1 - c0) * 0.3);
  if (THREE.ShapeUtils.area(U) < 0) U.reverse();
  const nach = { x: (a, b, c) => V(c, b, a), y: (a, b, c) => V(a, c, b), z: (a, b, c) => V(a, b, c) }[achse], links = achse !== 'z';
  const bau = new Netzbau(), ecke = (p, c, n, nc, u) => ({ p: nach(p.x, p.y, c), n: nach(n.x, n.y, nc), u });
  const drei = (a, b, c) => { for (const q of links ? [a, c, b] : [a, b, c]) { bau.p.push(q.p.x, q.p.y, q.p.z); bau.n.push(q.n.x, q.n.y, q.n.z); bau.u.push(...q.u); } };
  const vier = (a, b, c, d) => { drei(a, b, c); drei(a, c, d); };
  // je Ecke des Umrisses ein weicher oder zwei harte Punkte p mit Normale n; m: um die Fase nach innen gerückt
  const normale = i => { const a = U[(i + N) % N], b = U[(i + 1) % N]; return new THREE.Vector2(b.y - a.y, a.x - b.x).normalize(); };
  const ring = [], innen = [];
  let l = 0;
  U.forEach((c, i) => {
    const n1 = normale(i - 1), n2 = normale(i), k = n1.dot(n2), m = c.clone().addScaledVector(n1.clone().add(n2), -f / Math.max(0.3, 1 + k));
    innen.push(m);
    if (k > Math.cos(KNICK)) ring.push({ p: c, n: n1.add(n2).normalize(), m, l });
    else if (n1.cross(n2) > 0 && f) ring.push({ p: m.clone().addScaledVector(n1, f), n: n1, m, l: l - f / 2 }, { p: m.clone().addScaledVector(n2, f), n: n2, m, l: l + f / 2 });
    else ring.push({ p: c, n: n1, m, l }, { p: c, n: n2, m, l });
    l += c.distanceTo(U[(i + 1) % N]);
  });
  const o = new THREE.Vector2(0, 0);
  ring.forEach((a, i) => {
    const b = ring[i + 1] || { ...ring[0], l: ring[0].l + l };
    if (a.p.distanceToSquared(b.p) > 1e-12) vier(ecke(a.p, c0 + f, a.n, 0, [a.l, c0]), ecke(b.p, c0 + f, b.n, 0, [b.l, c0]), ecke(b.p, c1 - f, b.n, 0, [b.l, c1]), ecke(a.p, c1 - f, a.n, 0, [a.l, c1]));
    if (!f || (a.p === b.p && a.m === b.m)) return;
    const e = (q, c, s) => ecke(q, c, o, s, [q.x, q.y]);
    for (const [c, s] of [[c1, 1], [c0, -1]]) {
      const A = ecke(a.p, c - s * f, a.n, 0, [a.p.x, a.p.y]), B = ecke(b.p, c - s * f, b.n, 0, [b.p.x, b.p.y]);
      if (s > 0) drei(A, B, e(b.m, c, s)); else drei(B, A, e(b.m, c, s));
      if (a.m !== b.m) { if (s > 0) drei(A, e(b.m, c, s), e(a.m, c, s)); else drei(e(b.m, c, s), A, e(a.m, c, s)); }
    }
  });
  for (const t of THREE.ShapeUtils.triangulateShape(innen, [])) {
    const e = c => t.map(i => ecke(innen[i], c, o, c === c1 ? 1 : -1, [innen[i].x, innen[i].y]));
    drei(...e(c1)); drei(...e(c0).reverse());
  }
  return bau.fertig(eltern, material);
}

// Haut über Ringe mit gleich vielen Punkten [x, y, z], Enden geschlossen. Die Ringe laufen von aussen gesehen (vom letzten
// Ring her) gegen den Uhrzeigersinn. knick: bis zu diesem Winkel weich schattiert; klein für gekantetes Blech
export function haut(eltern, ringe, material, knick = KNICK) {
  const R = ringe.map(r => r.map(punkt)), n = R[0].length, bau = new Netzbau();
  let v = 0;
  for (let i = 0; i + 1 < R.length; i++) {
    let u = 0; const dv = R[i][0].distanceTo(R[i + 1][0]);
    for (let k = 0; k < n; k++) {
      const a = R[i][k], b = R[i][(k + 1) % n], c = R[i + 1][(k + 1) % n], d = R[i + 1][k], du = Math.max(a.distanceTo(b), d.distanceTo(c));
      bau.viereck(a, b, c, d, [u, v], [u + du, v], [u + du, v + dv], [u, v + dv]);
      u += du;
    }
    v += dv;
  }
  [[R[0], true], [R[R.length - 1], false]].forEach(([r, um]) => {
    const m = r.reduce((s, p) => s.add(p), V()).divideScalar(n);
    for (let k = 0; k < n; k++) {
      const a = r[k], b = r[(k + 1) % n], ua = [a.x - m.x, a.y - m.y + a.z - m.z], ub = [b.x - m.x, b.y - m.y + b.z - m.z];
      if (um) bau.dreieck(m, b, a, [0, 0], ub, ua); else bau.dreieck(m, a, b, [0, 0], ua, ub);
    }
  });
  return bau.fertig(eltern, material, knick);
}

// Umriss eines Rechtecks mit runden Ecken, für prisma()
export function rundeck(x0, x1, y0, y1, r, stufen = 3) {
  const U = [];
  [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]].forEach(([cx, cy, q]) => {
    for (let i = 0; i <= stufen; i++) { const w = (q + i / stufen) * Math.PI / 2; U.push([cx + Math.cos(w) * r, cy + Math.sin(w) * r]); }
  });
  return U;
}

// Polster: Quader w × h × d um den Ursprung, Kanten rund, Ober- und Unterseite um «bauch» gewölbt. knopf: Tiefe von vier
// eingezogenen Knöpfen auf beiden Seiten (Foto 01); dafür ist das Netz feiner
export function kissen(eltern, w, h, d, r, bauch, material, knopf = 0) {
  const n = knopf ? 12 : 4, g = new THREE.BoxGeometry(2, 2, 2, n, 4, n), p = g.attributes.position, no = g.attributes.normal, uv = g.attributes.uv;
  const stufe = (t, halb, k) => { const s = Math.round(t * k / 2), a = Math.abs(s); return Math.sign(s) * (a === k / 2 ? halb : a / (k / 2 - 1) * (halb - r)); };
  const mulde = (x, z) => { let s = 0; for (const i of [-1, 1]) for (const j of [-1, 1]) s += Math.exp(-(((x - i * w * 0.22) ** 2 + (z - j * d * 0.22) ** 2) / 0.0014)); return knopf * s; };
  const hoehe = (x, z) => bauch * (1 - (2 * x / w) ** 2) * (1 - (2 * z / d) ** 2) - mulde(x, z);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(no.getX(i)) > 0.5, ny = Math.abs(no.getY(i)) > 0.5;
    const q = V(stufe(p.getX(i), w / 2, n), stufe(p.getY(i), h / 2, 4), stufe(p.getZ(i), d / 2, n));
    const kern = V(THREE.MathUtils.clamp(q.x, r - w / 2, w / 2 - r), THREE.MathUtils.clamp(q.y, r - h / 2, h / 2 - r), THREE.MathUtils.clamp(q.z, r - d / 2, d / 2 - r));
    const o = q.clone().sub(kern).normalize();
    q.copy(kern).addScaledVector(o, r);
    uv.setXY(i, nx ? q.z : q.x, ny ? q.z : q.y);
    if (ny) { const e = 0.004, x = q.x, z = q.z; o.x -= (hoehe(x + e, z) - hoehe(x - e, z)) / (2 * e); o.z -= (hoehe(x, z + e) - hoehe(x, z - e)) / (2 * e); o.normalize(); q.y += Math.sign(q.y) * hoehe(x, z); }
    p.setXYZ(i, q.x, q.y, q.z); no.setXYZ(i, o.x, o.y, o.z);
  }
  const m = new THREE.Mesh(g, material);
  eltern.add(m);
  return m;
}

export function kugel(eltern, x, y, z, rx, ry, rz, material, seiten = 12, hoch = Math.max(4, seiten * 0.6 | 0)) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seiten, hoch), material);
  m.scale.set(rx, ry, rz); m.position.set(x, y, z);
  eltern.add(m);
  return m;
}

// Grasbüschel: gebogene Halme, je zwei Dreiecke; das Material «graeser» zeigt sie von beiden Seiten. Am Fuss 7 bis 12, in der Mitte 9 bis 16 mm breit: Ein Halm steht für
// zwei bis drei echte, aus Augenhöhe sieht das Büschel gleich dicht aus. v ist die Höhe ab Boden in Metern, damit das Material
// unten grün und oben rot färben kann; u läuft quer über den Halm. Normalen zeigen nach oben und aussen.
export function grasbueschel(eltern, liste, material, samen = 7) {        // liste: [{ x, y, z, r, h, n, breit, farbe }], breit: Halme so viel breiter; farbe: ohne Angabe Blutgras, sonst PFLANZE aus material/index.js; triebe: so viele kurze junge Triebe am Fuss
  const z = rng(samen), jung = rng(samen + 1), bau = new Netzbau();
  // Breite Halme laufen am Fuss schmal zu, sonst schneidet der Boden sie von nahem in geraden Kanten ab. Junge Triebe, je ein Dreieck, verdecken den Rest
  for (const b of liste) for (let i = 0; i < (b.triebe || 0); i++) {
    const w = jung() * 6.2832, a = b.r * (0.25 + 0.8 * Math.sqrt(jung())), q = w + 1.5708 + (jung() - 0.5), h = 0.05 + 0.11 * jung(), aus = h * (0.25 + 0.75 * jung()), br = 0.004 + 0.004 * jung(), v = 0.08 + 0.10 * jung();
    const x = b.x + Math.sin(w) * a, y = b.y, y1 = b.y + 0.015 + h, Z = b.z + Math.cos(w) * a, d = w + (jung() - 0.5) * 1.6;
    bau.p.push(x - Math.sin(q) * br, y, Z - Math.cos(q) * br, x + Math.sin(q) * br, y, Z + Math.cos(q) * br, x + Math.sin(d) * aus, y1, Z + Math.cos(d) * aus);
    for (let k = 0; k < 3; k++) bau.n.push(Math.sin(w) * 0.5, 0.866, Math.cos(w) * 0.5);
    bau.u.push(0.002 + (b.farbe || 0), v, 0.009 + (b.farbe || 0), v, 0.005 + (b.farbe || 0), v + h);
  }
  for (const b of liste) for (let i = 0; i < b.n; i++) {
    const fuss = b.breit ? 0.2 : 0.75, w = z() * 6.2832, a = Math.sqrt(z()) * b.r, q = z() * 6.2832, rand = a / b.r, neig = 0.02 + 0.10 * z() + 0.12 * rand * z(), h = b.h * (0.5 + 0.5 * Math.sqrt(z())) * (1 - 0.28 * rand * rand), br = (0.0045 + 0.0035 * z()) * (b.breit || 1);
    const aus = w + (z() - 0.5) * 1.5, rx = Math.sin(aus), rz = Math.cos(aus), bx = Math.cos(q) * br, bz = Math.sin(q) * br;
    const fx = b.x + Math.sin(w) * a * 0.92, fz = b.z + Math.cos(w) * a * 0.92;                        // die Halme stehen fast senkrecht (Fotos 06, 07, 12)
    const stelle = (t, s) => V(fx + rx * neig * h * t * t + bx * s, b.y + h * t * (1 - 0.15 * neig * t), fz + rz * neig * h * t * t + bz * s);
    const m = 0.35 + 0.2 * z(), P = [stelle(0, -fuss), stelle(0, fuss), stelle(m, 1), stelle(1, 0)], u = [[0.002, 0], [0.009, 0], [0.01, m * h], [0.005, h]].map(([a, v]) => [a + (b.farbe || 0), v]);
    const nn = V(Math.sin(w) * 0.7, 0.7, Math.cos(w) * 0.7).normalize();
    [[0, 1, 2], [0, 2, 3]].forEach(t => t.forEach(k => { bau.p.push(P[k].x, P[k].y, P[k].z); bau.n.push(nn.x, nn.y, nn.z); bau.u.push(...u[k]); }));
  }
  return bau.fertig(eltern, material);
}

// Kärtchen mit Blütenständen oder Rosetten, je zwei Lagen im Abstand von 12 mm. Aufbau der Texturkoordinaten: sedumbluete() in material/index.js.
// Man sieht sie nur von oben: Normalen nach oben, keine Rückseite. liste: [{ x, y, z, dreh, neig: [in x, in z], dichte: 0 bis 7, wurz: true für Rosetten }]
export function bluetenkarten(eltern, liste, kante, material, samen = 84) {
  const bau = new Netzbau(), k = kante / 2, z0 = rng(samen);
  liste.forEach(({ x, y, z, dreh, neig, dichte, wurz }, i) => {
    const c = Math.cos(dreh), s = Math.sin(dreh), n = V(-neig[0], 1, -neig[1]).normalize(), u0 = 8 * (i % 251), schief = Array.from({ length: 8 }, () => 0.82 + 0.36 * z0());      // schiefe Vierecke, sonst sieht man die Reihen
    for (const lage of [1, 0]) {
      const ecke = ([a, b]) => { const dx = (a * c + b * s) * k, dz = (b * c - a * s) * k; return [x + dx, y - 0.012 * lage + dx * neig[0] + dz * neig[1], z + dz]; };
      const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]], U = P.map(([a, b]) => [u0 + 2 + a * 1.999, 8 * dichte + 64 * lage + (wurz ? 128 : 0) + 2 + b * 1.999]), Q = P.map(([a, b], j) => ecke([a * schief[2 * j], b * schief[2 * j + 1]]));
      [0, 1, 2, 0, 2, 3].forEach(j => { bau.p.push(...Q[j]); bau.n.push(n.x, n.y, n.z); bau.u.push(...U[j]); });
    }
  });
  return bau.fertig(eltern, material);
}

// Blattwerk: kleine Rauten in einem Ellipsoid um (x, y, z), von beiden Seiten sichtbar, Normalen nach aussen
export function blattwerk(eltern, x, y, z, rx, ry, rz, anzahl, laenge, breite, material, samen = 3) {
  const f = rng(samen), bau = new Netzbau();
  for (let i = 0; i < anzahl; i++) {
    const o = V(f() - 0.5, f() - 0.5, f() - 0.5).normalize(), t = 0.45 + 0.55 * Math.cbrt(f()), c = V(x + o.x * rx * t, y + o.y * ry * t, z + o.z * rz * t);
    const a = V(f() - 0.5, f() * 0.8 - 0.1, f() - 0.5).add(o.clone().multiplyScalar(0.6)).normalize(), q = V(f() - 0.5, f() - 0.5, f() - 0.5).cross(a).normalize(), l = laenge * (0.7 + 0.6 * f());
    const P = [c.clone().addScaledVector(a, -l / 2), c.clone().addScaledVector(q, breite / 2), c.clone().addScaledVector(a, l / 2), c.clone().addScaledVector(q, -breite / 2)];
    const n = o.clone().add(V(0, 0.5, 0)).normalize(), u = [[breite / 2, 0], [breite, l / 2], [breite / 2, l], [0, l / 2]];
    [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]].forEach(d => d.forEach(k => { bau.p.push(P[k].x, P[k].y, P[k].z); bau.n.push(n.x, n.y, n.z); bau.u.push(...u[k]); }));
  }
  return bau.fertig(eltern, material);
}

// Belaubte Zweige in einem Ellipsoid um (x, y, z): Von innen wachsen «zweige» dünne Triebe nach aussen, daran sitzen schmale Blätter paarweise
// gegenüber, jedes Paar um 90° gedreht wie bei der Olive, an der Spitze eines allein. Ein Blatt ist ein schiefes Dreieck, die breiteste Stelle
// in der Mitte: halb so viele Dreiecke wie eine Raute, aus der Nähe wirkt es leicht gebogen. Von beiden Seiten sichtbar, Normalen nach aussen
export function zweigwerk(eltern, x, y, z, rx, ry, rz, zweige, paare, laenge, breite, material, samen = 3) {
  const f = rng(samen), bau = new Netzbau(), zufall = () => V(f() - 0.5, f() - 0.5, f() - 0.5);
  const blatt = (a, b, c, n, l) => [[a, b, c], [a, c, b]].forEach(d => d.forEach(p => { bau.p.push(p.x, p.y, p.z); bau.n.push(n.x, n.y, n.z); bau.u.push(p === c ? breite : 0, p === b ? l : p === c ? l / 2 : 0); }));
  for (let i = 0; i < zweige; i++) {
    const h = 1 - 2 * (i + f()) / zweige, w = i * 2.39996 + f(), s = Math.sqrt(1 - h * h), o = V(s * Math.sin(w), h, s * Math.cos(w));      // gleichmässig in alle Richtungen
    const ort = t => V(x + o.x * rx * t, y + o.y * ry * t, z + o.z * rz * t), von = ort(0.05 + 0.3 * f()), bis = ort(0.74 + 0.26 * f()).add(zufall().multiplyScalar(0.3 * ry));
    const d = bis.clone().sub(von), lang = d.length(), bogen = 0.10 * lang, n = o.clone().add(V(0, 0.5, 0)).normalize();
    d.divideScalar(lang);
    const q = zufall().cross(d).normalize(), r = V().crossVectors(d, q), stelle = t => von.clone().addScaledVector(d, lang * t).add(V(0, 4 * bogen * t * (1 - t), 0));
    blatt(von, bis, stelle(0.5).addScaledVector(q, 0.003), n, lang);      // der Trieb selbst
    for (let k = 0; k <= paare; k++) for (const seite of k < paare ? [1, -1] : [0]) {
      const a = stelle((k + 0.6) / (paare + 0.6)), l = laenge * (0.75 + 0.5 * f()), quer = k % 2 ? q : r;
      const v = d.clone().multiplyScalar(seite ? 0.30 + 0.45 * f() : 1).addScaledVector(quer, seite * 0.8).addScaledVector(zufall(), 0.5).normalize(), b = V().crossVectors(v, n.clone().addScaledVector(zufall(), 1.2)).normalize();
      blatt(a, a.clone().addScaledVector(v, l), a.clone().addScaledVector(v, l * 0.45).addScaledVector(b, breite * (f() < 0.5 ? 1 : -1)), n.clone().addScaledVector(zufall(), 1.1).normalize(), l);
    }
  }
  return bau.fertig(eltern, material);
}

// Topf mit Rand und Erde; r: Radius am Rand, h: Höhe
export function topf(eltern, x, y, z, r, h, material, erde) {
  drehkoerper(eltern, x, y, z, [[0, 0], [r * 0.68, 0], [r * 0.88, h * 0.8], [r, h * 0.8], [r, h], [r * 0.86, h], [r * 0.82, h * 0.86]], material, 18);
  drehkoerper(eltern, x, y, z, [[r * 0.84, h * 0.86], [0, h * 0.9]], erde, 10);
}

// Farbtafel (material/farbtafel.js): gibt einem Teil aus mat('farbtafel') eine einzige Farbe
export function faerbe(netz, name) {
  const uv = netz.geometry.attributes.uv, [u, v] = farbort(name);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return netz;
}

// Dünnes, ebenes Stück durch die Punkte [x, y, z], von beiden Seiten sichtbar: Wimpel, Blatt, Gewebe, Streckmetall.
// uv: je Punkt [u, v]. einseitig: nur von dort zu sehen, wo die Punkte gegen den Uhrzeigersinn laufen
export function tuch(eltern, punkte, uv, material, einseitig = false) {
  const P = punkte.map(punkt), bau = new Netzbau(), n = V().crossVectors(V().subVectors(P[1], P[0]), V().subVectors(P[2], P[0])).normalize();
  for (const s of einseitig ? [1] : [1, -1]) for (let i = 1; i + 1 < P.length; i++) for (const k of s > 0 ? [0, i, i + 1] : [0, i + 1, i]) {
    bau.p.push(P[k].x, P[k].y, P[k].z); bau.n.push(n.x * s, n.y * s, n.z * s); bau.u.push(...uv[k]);
  }
  return bau.fertig(eltern, material);
}

// Geknöpftes Polster w × h × d um den Ursprung, Oberseite +y: nx × nz Felder mit eingezogenen Nähten dazwischen. tief: Anteil der Höhe, um
// den die Nähte einsinken; knopf: 0 = durchgehende Nähte, 1 = nur die Knöpfe an ihren Kreuzungen; fein: Vierecke je Feld und Richtung, 2 bis 4. Sparsamer als kissen(): die Unterseite ist flach und hat zwei Dreiecke.
export function polster(eltern, w, h, d, nx, nz, tief, material, fein = 4, knopf = 0.35) {
  const I = nx * fein, K = nz * fein, p = [], u = [], ix = [];
  const naht = (t, n) => { const a = t * n, i = Math.round(a), q = i <= 0 || i >= n ? 0.5 : Math.min(0.5, Math.abs(a - i)); return Math.sqrt(1 - (1 - 2 * q) ** 2); };
  const rand = t => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** 6), 0.5);
  // Stützstellen je Feld dicht an die Nähte gerückt, sonst zeichnen sie sich nicht ab
  const teile = { 2: [0, 0.5], 3: [0, 0.2, 0.8], 4: [0, 0.14, 0.5, 0.86] }[fein], stelle = (j, n) => (Math.floor(j / fein) + teile[j % fein]) / n;
  for (let k = 0; k <= K; k++) for (let i = 0; i <= I; i++) {
    const s = stelle(i, nx), t = stelle(k, nz), a1 = naht(s, nx), b1 = naht(t, nz), g = (1 - knopf) * a1 * b1 + knopf * (1 - (1 - a1) * (1 - b1)), y = -0.15 * h + 0.65 * h * rand(s) * rand(t) * (1 - tief * (1 - g));
    p.push((s - 0.5) * w, y, (t - 0.5) * d); u.push(s * w, t * d);
    if (i < I && k < K) { const a = k * (I + 1) + i, b = a + 1, c = a + I + 1, e = c + 1; if ((i + k) % 2) ix.push(a, c, b, b, c, e); else ix.push(a, c, e, a, e, b); }
  }
  const um = [];                                 // Rand gegen den Uhrzeigersinn von oben gesehen
  for (let i = 0; i < I; i++) um.push(K * (I + 1) + i);
  for (let k = K; k > 0; k--) um.push(k * (I + 1) + I);
  for (let i = I; i > 0; i--) um.push(i);
  for (let k = 0; k < K; k++) um.push(k * (I + 1));
  const ab = p.length / 3, n = um.length;
  um.forEach(o => { p.push(p[o * 3] * 0.97, -h / 2, p[o * 3 + 2] * 0.97); u.push(u[o * 2], u[o * 2 + 1] + h); });
  for (let j = 0; j < n; j++) { const a = um[j], b = um[(j + 1) % n], c = ab + j, e = ab + (j + 1) % n; ix.push(a, c, b, b, c, e); }
  const e = p.length / 3, W = w * 0.485, D = d * 0.485;
  [[-W, -D], [W, -D], [W, D], [-W, D]].forEach(([x, z]) => { p.push(x, -h / 2, z); u.push(x, z); });
  ix.push(e, e + 1, e + 2, e, e + 2, e + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  eltern.add(m);
  return m;
}

// Lose Blätter für das Material «graeser», je eine Raute aus zwei Dreiecken, von beiden Seiten sichtbar. farbe: PFLANZE aus material/index.js.
// liste: [{ p: Ansatz, r: Richtung, l: Länge, b: Breite, n: Normale, hell: 0 (tief im Laub) bis 1 }]
export function blaetter(eltern, liste, farbe, samen = 5) {
  const f = rng(samen), bau = new Netzbau();
  for (const { p, r, l, b, n, hell = 1 } of liste) {
    const a = punkt(p), d = punkt(r).clone().normalize(), q = V(f() - 0.5, f() * 0.6, f() - 0.5).cross(d).normalize(), nn = punkt(n || r).clone().normalize(), v = 0.02 + 0.23 * hell;
    const m = a.clone().addScaledVector(d, l * 0.45).add(V(0, l * 0.06, 0)), P = [a, m.clone().addScaledVector(q, b / 2), a.clone().addScaledVector(d, l), m.clone().addScaledVector(q, -b / 2)];
    [0, 1, 2, 0, 2, 3].forEach(k => { bau.p.push(P[k].x, P[k].y, P[k].z); bau.n.push(nn.x, nn.y, nn.z); bau.u.push(farbe + 50, v); });
  }
  const m = bau.fertig(eltern, mat('graeser'));
  m.userData.ohneSpiegel = true;                 // wie das Gras: sonst käme das ganze Netz ins Spiegelbild
  return m;
}

// Gehauene Figur aus einer Abstandsfunktion dist(x, y, z), aussen positiv: Von aussen wird die Haut Strahl für Strahl gesucht. Die Strahlen
// stehen auf der Strecke a → b, an ihren Enden rund herum wie bei einer Kapsel. teile: Schritte entlang der Strecke (Zahl oder Liste von 0 bis 1),
// kappe: Ringe je Ende. Die Normalen kommen aus der Funktion selbst: So wirken Rundungen auch mit wenigen Dreiecken weich
export function figur(eltern, dist, a, b, { seiten = 16, teile = 8, kappe = 3, weit = 0.4 } = {}, material) {
  const A = punkt(a), B = punkt(b), ax = V().subVectors(B, A).normalize(), e2 = Math.abs(ax.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1), e1 = V().crossVectors(ax, e2).normalize();
  e2.crossVectors(e1, ax);
  const stufen = Array.isArray(teile) ? teile : Array.from({ length: teile + 1 }, (_, i) => i / teile), ringe = [], w0 = k => (k + 0.02) / (kappe + 0.02) * Math.PI / 2;
  for (let k = 0; k < kappe; k++) ringe.push([0, w0(k) - Math.PI / 2]);
  stufen.forEach(t => ringe.push([t, 0]));
  for (let k = kappe - 1; k >= 0; k--) ringe.push([1, Math.PI / 2 - w0(k)]);
  const m = haut(eltern, ringe.map(([t, hoch]) => Array.from({ length: seiten }, (_, i) => {
    const w = i / seiten * 2 * Math.PI, o = A.clone().lerp(B, t), d = e1.clone().multiplyScalar(Math.sin(w) * Math.cos(hoch)).addScaledVector(e2, Math.cos(w) * Math.cos(hoch)).addScaledVector(ax, Math.sin(hoch));
    let s = weit;
    for (let k = 0; k < 90 && s > 0.001; k++) { const h = dist(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s); if (h < 0.0004) break; s -= h * 0.8; }
    return o.addScaledVector(d, Math.max(s, 0.001));
  })), material), P = m.geometry.attributes.position, N = m.geometry.attributes.normal, e = 0.003, n = V();
  for (let i = 0; i < P.count; i++) {
    const [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)];
    n.set(dist(x + e, y, z) - dist(x - e, y, z), dist(x, y + e, z) - dist(x, y - e, z), dist(x, y, z + e) - dist(x, y, z - e)).normalize();
    N.setXYZ(i, n.x, n.y, n.z);
  }
  return m;
}
// Bausteine für dist: Ellipsoid (angenähert), Kapsel mit zwei Radien, weiche Vereinigung
export const eiform = (x, y, z, m, r) => { const a = (x - m[0]) / r[0], b = (y - m[1]) / r[1], c = (z - m[2]) / r[2], k = Math.hypot(a, b, c), g = Math.hypot(a / r[0], b / r[1], c / r[2]); return g < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; };
export const kapsel = (x, y, z, a, b, ra, rb) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [x - a[0], y - a[1], z - a[2]], t = Math.min(1, Math.max(0, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - ra - (rb - ra) * t; };
export const weich = (k, ...d) => d.reduce((a, b) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; });
