// Boden mit seinem Relief, darauf Wiesen, Gärten, Plätze, Strassen und Wege als farbige Flächen. Nichts liegt obenauf: Jedes Dreieck des
// Bodens wird entlang der Ränder zerschnitten, jedes Stück bekommt eine Farbe. So flimmert nichts, auch nicht im Spiegelbild.
import * as THREE from 'three/webgpu';
import { FLAECHEN, WEGE } from './plan.js';
import { hoehe } from './relief.js';
import { schein } from './lampen.js';
import { C, R, dreieck, mal, paare, rauh, umriss, weich } from './netz.js';
import { lerp, smooth } from '../../helfer.js';

// Rasterlinien: dicht bei der Wiese und an der Stufe unter der Reihe, weit draussen grob. Ab 300 m steigen die Hügel aus dem Boden.
const X = [-360, -300, -250, -205, -170, -142, -124, -110, -98, -87, -76, -66, -58, -48, -42, -36, -30.5, -25, -19.5, -14, -8.5, -4, 0.5, 5, 9.5, 14, 18.5, 23, 28, 33, 38, 44, 49, 54, 62, 72, 83, 94, 105, 116, 126, 138, 154, 180, 215, 255, 300, 360];
const Z = [-360, -300, -250, -205, -170, -142, -120, -104, -90, -76, -64, -54, -46, -39, -33, -27, -21, -15.5, -11, -7.5, -4, -1, 3, 5.5, 8, 10.5, 13, 15.5, 18, 20.5, 23, 28, 35, 44, 53, 62, 73, 86, 99, 112, 128, 150, 180, 215, 255, 300, 360];

const HELL = 0.62;                               // die Farben des Plans stammen aus sonnigen Luftbildern; als Reflexion sind sie dunkler

/* ---------- Zuschneiden: alle Umrisse sind konvex und laufen wie in netz.js ---------- */
const aussen = (p, a, b) => (p[0] - a[0]) * -(b[1] - a[1]) + (p[1] - a[1]) * (b[0] - a[0]);      // > 0: p liegt ausserhalb der Kante a–b
function teile(stueck, a, b) {                   // trennt ein Stück an einer Geraden: [innen, aussen]
  const innen = [], raus = [];
  for (let i = 0; i < stueck.length; i++) {
    const p = stueck[i], q = stueck[(i + 1) % stueck.length], dp = aussen(p, a, b), dq = aussen(q, a, b);
    if (dp <= 0) innen.push(p); if (dp >= 0) raus.push(p);
    if (dp * dq < 0) { const t = dp / (dp - dq), s = [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; innen.push(s); raus.push(s); }
  }
  return [innen, raus].map(s => gross(s) ? s : null);
}
const gross = s => { let f = 0; for (let i = 1; i + 1 < s.length; i++) f += (s[i][0] - s[0][0]) * (s[i + 1][1] - s[0][1]) - (s[i + 1][0] - s[0][0]) * (s[i][1] - s[0][1]); return Math.abs(f) > 1e-3; };
const kasten = p => [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))];
const beruehrt = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];

// Vieleck in möglichst wenige konvexe Stücke: erst Dreiecke, dann zusammenlegen, was zusammen konvex bleibt
function konvex(p) {
  const st = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []).map(t => umriss(t.map(i => p[i])));
  const rund = s => s.every((q, i) => aussen(s[(i + 2) % s.length], q, s[(i + 1) % s.length]) <= 1e-6);
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = st[i], b = st[j], n = a.findIndex((q, k) => b.some((r, m) => r === a[(k + 1) % a.length] && b[(m + 1) % b.length] === q));
    if (n < 0) continue;
    const m = b.indexOf(a[n]), neu = [...a.slice(n + 1), ...a.slice(0, n + 1), ...Array.from({ length: b.length - 2 }, (_, k) => b[(m + 1 + k) % b.length])];
    if (rund(neu)) { st[i] = neu; st.splice(j, 1); i = -1; break; }
  }
  return st;
}
// Band entlang einer Linie, an den Ecken auf Gehrung
function band(p, breite) {
  const n = p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], r = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; };
    const u = i ? r(a, q) : r(q, b), v = i < p.length - 1 ? r(q, b) : u, c = 1 + u[0] * v[0] + u[1] * v[1];
    return [(u[0] + v[0]) / c * breite / 2, (u[1] + v[1]) / c * breite / 2];
  });
  return p.slice(1).map((q, i) => umriss([[p[i][0] + n[i][0], p[i][1] + n[i][1]], [q[0] + n[i + 1][0], q[1] + n[i + 1][1]], [q[0] - n[i + 1][0], q[1] - n[i + 1][1]], [p[i][0] - n[i][0], p[i][1] - n[i][1]]]));
}
const kreis = (x, z, r, n = 16) => umriss(Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.2832), z + r * Math.sin(i / n * 6.2832)]));

/* ---------- Was auf dem Boden liegt, das Oberste zuerst ---------- */
const RANG = { wiese: 0, feld: 1, platz: 2, parkplatz: 2 };
function belag() {
  const l = [], dazu = (stuecke, f, fleckig) => stuecke.forEach(p => l.push({ p, k: kasten(p), f: mal(C(f), HELL), fleckig }));
  FLAECHEN.slice().sort((a, b) => RANG[a.art] - RANG[b.art]).forEach(o => dazu(konvex(umriss(o.p)), o.f, RANG[o.art] < 2 ? 1 : 0.4));
  WEGE.slice().sort((a, b) => (b.art === 'strasse') - (a.art === 'strasse')).forEach(o => dazu(o.r ? [kreis(o.p[0], o.p[1], o.r)] : band(paare(o.p), o.b), o.f, 0.3));
  dazu([kreis(-112, -86, 7)], 0x66704a, 1);      // Insel im Kreisel
  return l.reverse();
}

// Hohes Gras auf der Wiese vor dem Balkon (Foto 02): einzelne Halme als schmale Dreiecke, in Flecken dichter und gelber, neben dem Weg keine
function halme() {
  const weg = paare(WEGE.find(w => w.id === 'weg-wiese').p), ast = paare(WEGE.find(w => w.id === 'weg-ast').p), fern = (l, x, z) => l.slice(1).every((b, i) => { const a = l[i], u = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (z - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2))); return Math.hypot(x - a[0] - u[0] * t, z - a[1] - u[1] * t) > 1.7; });
  const gruen = C(0x7f9348), stroh = C(0x9a9553);
  for (let i = 0, x0 = 0, z0 = 0; i < 4800; i++) {                        // immer vier in einem Büschel
    if (i % 4 === 0) { x0 = -48 + 104 * R(); z0 = 4.5 + 21.5 * R(); }
    const x = x0 + (R() - 0.5) * 0.35, z = z0 + (R() - 0.5) * 0.35, d = weich(x * 0.22, z * 0.3), d2 = weich(x * 0.7 + 9, z * 0.7);
    if (rauh(x0, z0) > smooth(0.25, 0.75, d) * 0.75 * smooth(60, 20, Math.abs(x0 - 8)) || !fern(weg, x, z) || !fern(ast, x, z)) continue;
    const y = hoehe(x, z), h = 0.22 + 0.4 * R() * d, b = 0.05 + 0.07 * R(), w = Math.atan2(8 - x, -z) + (R() - 0.5), c = Math.cos(w), s = -Math.sin(w), n = (R() - 0.5) * 0.35;     // Breitseite zum Balkon
    const f = mal([0, 1, 2].map(k => lerp(gruen[k], stroh[k], smooth(0.35, 0.8, d2) * (0.4 + 0.6 * R()))), HELL * (0.92 + 0.3 * R()));
    dreieck([x - b * c, y, z - b * s], [x + b * c, y, z + b * s], [x + n * c, y + h, z + n * s], [mal(f, 0.85), mal(f, 0.85), mal(f, 1.12)], 0, [[0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  }
}

export function boden() {
  const gruen = [C(0x43522f), C(0x4a5a35), C(0x3d4a2c), C(0x55603c)], rasen = Array.from({ length: 256 }, () => gruen[(R() * 4) | 0]);
  const wiese = (x, z) => {                      // unbekannter Boden: Farbe alle 45 m, dazwischen weich
    const a = x / 45, b = z / 45, i = Math.floor(a), j = Math.floor(b), t = (u, v) => rasen[(u & 15) * 16 + (v & 15)], u = a - i, v = b - j;
    return [0, 1, 2].map(c => lerp(lerp(t(i, j)[c], t(i + 1, j)[c], u), lerp(t(i, j + 1)[c], t(i + 1, j + 1)[c], u), v));
  };
  const ecken = X.map(x => Z.map(z => {
    const y = hoehe(x, z), nx = hoehe(x - 2, z) - hoehe(x + 2, z), nz = hoehe(x, z - 2) - hoehe(x, z + 2), l = Math.hypot(nx, 4, nz);
    return { x, z, y, n: [nx / l, 4 / l, nz / l], w: wiese(x, z), k: 1.5 * (weich(x * 0.09 + 20, z * 0.09 + 20) - 0.5) + 1.5 * (weich(x * 0.24 + 7, z * 0.3 + 31) - 0.5), s: schein(x, y, z) };
  }));
  halme();
  const liste = belag();
  const flicken = (a, b, c) => {                 // ein Dreieck des Bodens; alles daran ist über das Dreieck hinweg linear, darum passen die Stücke aneinander
    const D = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z), im = p => {
      const u = ((p[0] - a.x) * (c.z - a.z) - (c.x - a.x) * (p[1] - a.z)) / D, v = ((b.x - a.x) * (p[1] - a.z) - (p[0] - a.x) * (b.z - a.z)) / D, m = (q, r, s) => q + (r - q) * u + (s - q) * v;
      return { p: [p[0], m(a.y, b.y, c.y), p[1]], n: a.n.map((q, i) => m(q, b.n[i], c.n[i])), w: a.w.map((q, i) => m(q, b.w[i], c.w[i])), k: m(a.k, b.k, c.k), s: m(a.s, b.s, c.s) };
    };
    const legen = (s, o) => {
      const e = s.map(im), f = e.map(q => o ? mal(o.f, 1 + 0.24 * q.k * o.fleckig) : mal(q.w, 1 + 0.16 * q.k));
      for (let i = 1; i + 1 < e.length; i++) dreieck(e[0].p, e[i].p, e[i + 1].p, [f[0], f[i], f[i + 1]], 0, [e[0].n, e[i].n, e[i + 1].n], [e[0].s, e[i].s, e[i + 1].s]);
    };
    let offen = [[[a.x, a.z], [b.x, b.z], [c.x, c.z]]];
    const k = kasten(offen[0]);
    for (const o of liste) {
      if (!beruehrt(k, o.k)) continue;
      const weiter = [];
      for (const s of offen) {
        if (!beruehrt(kasten(s), o.k)) { weiter.push(s); continue; }
        let rest = s; const raus = [];
        for (let i = 0; i < o.p.length && rest; i++) { const [innen, r] = teile(rest, o.p[i], o.p[(i + 1) % o.p.length]); if (r) raus.push(r); rest = innen; }
        if (rest) { legen(rest, o); weiter.push(...raus); } else weiter.push(s);
      }
      offen = weiter;
    }
    offen.forEach(s => legen(s, null));
  };
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) {
    const a = ecken[i][j + 1], b = ecken[i + 1][j + 1], c = ecken[i + 1][j], d = ecken[i][j];
    flicken(a, b, c); flicken(a, c, d);
  }
  // Ein Blatt darunter: Zwischen zwei Stücken kann ein Spalt unter einem Bildpunkt bleiben, durch den sonst der Himmel schiene
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) {
    const p = (u, v) => [u * 60, -21, v * 60]; dreieck(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), gruen[1]); dreieck(p(i, j + 1), p(i + 1, j), p(i, j), gruen[1]);
  }
}
