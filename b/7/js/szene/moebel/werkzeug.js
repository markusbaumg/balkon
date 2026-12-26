// Formen für Möbel und Pflanzen, die quader() und zylinder() nicht hergeben. Texturkoordinaten in Metern (1 = 1 m).
// Regel für Holz: Bei latte() läuft v der Länge nach, die Maserung gehört also in Richtung v. Jede Latte bekommt einen
// eigenen Versatz, damit benachbarte Latten nicht dasselbe Stück Muster zeigen.
import * as THREE from 'three/webgpu';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../helfer.js';
import { mat, NAMEN } from '../../material/index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const punkt = p => Array.isArray(p) ? V(...p) : p;
const KNICK = 0.7;                               // bis 40° wird die Kante weich schattiert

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
// Latte von a nach b: breite quer in Richtung von «quer», dicke senkrecht dazu
export function latte(eltern, a, b, breite, dicke, material, quer = [1, 0, 0]) {
  a = punkt(a); b = punkt(b);
  const l = a.distanceTo(b), y = V().subVectors(b, a).divideScalar(l);
  const x = punkt(quer).clone().addScaledVector(y, -punkt(quer).dot(y)).normalize(), z = V().crossVectors(x, y);
  const g = new THREE.BoxGeometry(breite, l, dicke), uv = g.attributes.uv;
  const s = [[dicke, l], [dicke, l], [breite, dicke], [breite, dicke], [breite, l], [breite, l]];
  versatz = (versatz + 0.377) % 1;
  for (let i = 0; i < 24; i++) { const f = s[i >> 2]; uv.setXY(i, uv.getX(i) * f[0] + versatz, uv.getY(i) * f[1] + versatz * 2.3); }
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

// Umriss, gerade verlängert. achse 'x': Punkte [z, y]; 'y': [x, z]; 'z': [x, y]. Von c0 bis c1 entlang der Achse
export function prisma(eltern, umriss, achse, c0, c1, material) {
  if (c0 > c1) [c0, c1] = [c1, c0];
  let U = umriss.map(p => new THREE.Vector2(p[0], p[1]));
  if (THREE.ShapeUtils.area(U) < 0) U.reverse();
  const nach = { x: (a, b, c) => V(c, b, a), y: (a, b, c) => V(a, c, b), z: (a, b, c) => V(a, b, c) }[achse], links = achse !== 'z';
  const bau = new Netzbau(), D = (a, b, c, ua, ub, uc) => links ? bau.dreieck(a, c, b, ua, uc, ub) : bau.dreieck(a, b, c, ua, ub, uc);
  for (const t of THREE.ShapeUtils.triangulateShape(U, [])) {
    const [a, b, c] = t.map(i => U[i]), uv = [a, b, c].map(q => [q.x, q.y]);
    D(nach(a.x, a.y, c1), nach(b.x, b.y, c1), nach(c.x, c.y, c1), ...uv);
    D(nach(c.x, c.y, c0), nach(b.x, b.y, c0), nach(a.x, a.y, c0), uv[2], uv[1], uv[0]);
  }
  let l = 0;
  U.forEach((a, i) => {
    const b = U[(i + 1) % U.length], m = l + a.distanceTo(b);
    const p = [nach(a.x, a.y, c0), nach(b.x, b.y, c0), nach(b.x, b.y, c1), nach(a.x, a.y, c1)], u = [[l, c0], [m, c0], [m, c1], [l, c1]];
    D(p[0], p[1], p[2], u[0], u[1], u[2]); D(p[0], p[2], p[3], u[0], u[2], u[3]);
    l = m;
  });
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

// Polster: Quader w × h × d um den Ursprung, Kanten rund, Ober- und Unterseite um «bauch» gewölbt
export function kissen(eltern, w, h, d, r, bauch, material) {
  const g = new THREE.BoxGeometry(2, 2, 2, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const stufe = (t, halb) => { const s = Math.round(t * 2); return s === 2 ? halb : s === -2 ? -halb : s * (halb - r); };
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)) > 0.5, ny = Math.abs(n.getY(i)) > 0.5;
    const q = V(stufe(p.getX(i), w / 2), stufe(p.getY(i), h / 2), stufe(p.getZ(i), d / 2));
    const kern = V(THREE.MathUtils.clamp(q.x, r - w / 2, w / 2 - r), THREE.MathUtils.clamp(q.y, r - h / 2, h / 2 - r), THREE.MathUtils.clamp(q.z, r - d / 2, d / 2 - r));
    const o = q.clone().sub(kern).normalize();
    q.copy(kern).addScaledVector(o, r);
    uv.setXY(i, nx ? q.z : q.x, ny ? q.z : q.y);
    if (ny) { const fx = 1 - (2 * q.x / w) ** 2, fz = 1 - (2 * q.z / d) ** 2; q.y += Math.sign(q.y) * bauch * fx * fz; o.x += 4 * bauch / w * (2 * q.x / w) * fz; o.z += 4 * bauch / d * (2 * q.z / d) * fx; o.normalize(); }
    p.setXYZ(i, q.x, q.y, q.z); n.setXYZ(i, o.x, o.y, o.z);
  }
  const m = new THREE.Mesh(g, material);
  eltern.add(m);
  return m;
}

export function kugel(eltern, x, y, z, rx, ry, rz, material, seiten = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, seiten, Math.max(4, seiten * 0.6 | 0)), material);
  m.scale.set(rx, ry, rz); m.position.set(x, y, z);
  eltern.add(m);
  return m;
}

// Grasbüschel: schmale, leicht gebogene Halme, von beiden Seiten sichtbar. v ist die Höhe ab Boden in Metern, damit das
// Material unten grün und oben rot färben kann; u läuft quer über den Halm. Normalen zeigen nach oben und aussen.
export function grasbueschel(eltern, liste, material, samen = 7) {        // liste: [{ x, y, z, r, h, n }]
  const z = rng(samen), bau = new Netzbau();
  for (const b of liste) for (let i = 0; i < b.n; i++) {
    const w = z() * 6.2832, a = Math.sqrt(z()) * b.r, q = z() * 6.2832, rand = a / b.r, neig = 0.04 + 0.18 * z() + 0.26 * rand * z(), h = b.h * (0.45 + 0.55 * Math.sqrt(z())) * (1 - 0.28 * rand * rand), br = 0.004 + 0.003 * z();
    const rx = Math.sin(w + (z() - 0.5) * 1.5), rz = Math.cos(w + (z() - 0.5) * 1.5), bx = Math.cos(q) * br, bz = Math.sin(q) * br;
    const fx = b.x + Math.sin(w) * a, fz = b.z + Math.cos(w) * a;
    const stelle = (t, s) => V(fx + rx * neig * h * t * t + bx * s, b.y + h * t * (1 - 0.15 * neig * t), fz + rz * neig * h * t * t + bz * s);
    const P = [stelle(0, -1), stelle(0, 1), stelle(0.55, 0.9), stelle(0.55, -0.9), stelle(1, 0)], u = [[0, 0], [0.01, 0], [0.01, 0.55 * h], [0, 0.55 * h], [0.005, h]];
    const nn = V(Math.sin(w) * 0.7, 0.7, Math.cos(w) * 0.7).normalize();
    [[0, 1, 2], [0, 2, 3], [3, 2, 4], [0, 2, 1], [0, 3, 2], [3, 4, 2]].forEach(t => t.forEach(k => { bau.p.push(P[k].x, P[k].y, P[k].z); bau.n.push(nn.x, nn.y, nn.z); bau.u.push(...u[k]); }));
  }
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

// Topf mit Rand und Erde; r: Radius am Rand, h: Höhe
export function topf(eltern, x, y, z, r, h, material, erde) {
  drehkoerper(eltern, x, y, z, [[0, 0], [r * 0.68, 0], [r * 0.88, h * 0.8], [r, h * 0.8], [r, h], [r * 0.86, h], [r * 0.82, h * 0.86]], material, 18);
  drehkoerper(eltern, x, y, z, [[r * 0.84, h * 0.86], [0, h * 0.9]], erde, 10);
}
