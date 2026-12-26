// Baukasten für das Gelände: sammelt Dreiecke in Listen und macht am Schluss ein einziges Netz daraus. Dazu Farben, Rauschen, Wände,
// Fenster, Stäbe und Bäume. Farbe je Eckpunkt: r, g, b = Reflexion; w = Leuchten: 0 keines, > 0 erleuchtetes Fenster, −1 Warnlicht am
// Kran, −2 Warnlicht am Silo. «schein» je Eckpunkt: wie viel vom Licht der Strassenlampen ankommt (lampen.js).
// Umrisse laufen immer so, dass die Aussenseite rechts liegt, von oben gesehen; umriss() dreht falsche um.
import * as THREE from 'three/webgpu';
import { lerp, rng, smooth } from '../../helfer.js';
import { schein } from './lampen.js';

const pos = [], nor = [], far = [], sch = [];
export const R = rng(23);
export const C = f => { const c = new THREE.Color(f); return [c.r, c.g, c.b]; };
export const mal = (c, f) => c.map(v => v * f);
export const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/* ---------- Rauschen ---------- */
export const rauh = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
// Weiches Rauschen 0 bis 1. um: nach so vielen Einheiten in a beginnt es von vorn, für alles, was rundum läuft
export const weich = (a, b, um = 0) => {
  const i = Math.floor(a), j = Math.floor(b), u = smooth(0, 1, a - i), v = smooth(0, 1, b - j), h = (x, y) => rauh(um ? ((x % um) + um) % um : x, y);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
};

/* ---------- Flächen ---------- */
// f: eine Farbe oder je Ecke eine; nn: Normalen je Ecke, sonst gilt die der Fläche; s: Schein je Ecke, sonst rechnet ihn fertig()
export function dreieck(a, b, c, f, w = 0, nn = null, s = null) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  pos.push(...a, ...b, ...c);
  for (let i = 0; i < 3; i++) { const q = f[0].length ? f[i] : f; if (nn) nor.push(...nn[i]); else nor.push(n[0] / l, n[1] / l, n[2] / l); far.push(q[0], q[1], q[2], w); sch.push(s ? s[i] : -1); }
}
export function viereck(a, b, c, d, f, w, nn, s = null) {                 // gegen den Uhrzeigersinn von aussen; s: ein Schein für alle Ecken
  const e = (v, i, j, k) => v && v[0].length ? [v[i], v[j], v[k]] : v;
  const S = s === null ? null : [s, s, s];
  dreieck(a, b, c, e(f, 0, 1, 2), w, e(nn, 0, 1, 2), S); dreieck(a, c, d, e(f, 0, 2, 3), w, e(nn, 0, 2, 3), S);
}
// Quader mit eigenen Farben: dach, dazu n, o, s, w je Seite. Die Unterseite entfällt, ausser unten ist gesetzt.
export function kasten(x0, x1, y0, y1, z0, z1, f, mehr = {}) {
  viereck([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], mehr.dach || f);
  viereck([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mehr.s || f);
  viereck([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], mehr.n || f);
  viereck([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], mehr.o || f);
  viereck([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], mehr.w || f);
  if (mehr.unten) viereck([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mehr.unten);
}

/* ---------- Umrisse ---------- */
export const paare = p => { const r = []; for (let i = 0; i < p.length; i += 2) r.push([p[i], p[i + 1]]); return r; };
const inhalt = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
export const umriss = p => { const q = Array.isArray(p[0]) ? p : paare(p); return inhalt(q) > 0 ? q.slice().reverse() : q; };
export const rechteck = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export const mitte = p => [p.reduce((s, a) => s + a[0], 0) / p.length, p.reduce((s, a) => s + a[1], 0) / p.length];
// Die Kanten eines Umrisses: a und b, Länge l, Richtung t, Normale n nach aussen, seite 0 Nord, 1 Ost, 2 Süd, 3 West
export function kanten(p) {
  return p.map((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-t[1], t[0]];
    return { a, b, l, t, n, seite: Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? 1 : 3) : (n[1] > 0 ? 2 : 0) };
  });
}
// Umriss um d nach innen (negativ: nach aussen) versetzt
export function versetzt(p, d) {
  const k = kanten(p);
  return p.map((q, i) => { const a = k[(i + p.length - 1) % p.length].n, b = k[i].n, c = 1 + a[0] * b[0] + a[1] * b[1]; return [q[0] - (a[0] + b[0]) / c * d, q[1] - (a[1] + b[1]) / c * d]; });
}
export function platte(p, y, f) {                                         // waagrechte Fläche, nach oben
  const v = p.map(q => new THREE.Vector2(q[0], q[1]));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) {
    const t = [p[a], p[b], p[c]], q = inhalt(t) > 0 ? [t[0], t[2], t[1]] : t;
    dreieck(...q.map(e => [e[0], y, e[1]]), f);
  }
}

/* ---------- Wände ---------- */
// Ort auf einer Kante: m Meter von a, Höhe y, d vor der Wand
export const auf = (k, m, y, d = 0) => [k.a[0] + k.t[0] * m + k.n[0] * d, y, k.a[1] + k.t[1] * m + k.n[1] * d];
// Stück einer Wand von m0 bis m1, y0 bis y1
export const feld = (k, m0, m1, y0, y1, f, d = 0, w = 0) => viereck(auf(k, m0, y0, d), auf(k, m1, y0, d), auf(k, m1, y1, d), auf(k, m0, y1, d), f, w);
// Wand in Feldern: Der Putz ist nie überall gleich hell, unter dem Dach und am Boden etwas dunkler (Fotos 07 und 12). f: Farbe oder
// Funktion des Anteils 0 bis 1 entlang der Kante; breit: Länge der Felder in Metern
export function wand(k, y0, y1, f, breit = 5) {
  const nx = Math.max(1, Math.ceil(k.l / breit)), ny = Math.max(1, Math.round((y1 - y0) / breit)), farbe = typeof f === 'function' ? f : () => f;
  const ecke = (i, j) => {
    const p = auf(k, k.l * i / nx, lerp(y0, y1, j / ny));
    return { p, f: mal(farbe(i / nx), (0.90 + 0.20 * weich(p[0] * 0.23 + p[2] * 0.31, p[1] * 0.27 + p[2] * 0.11)) * (j === ny ? 0.92 : 1) * (0.92 + 0.08 * smooth(y0, y0 + 5, p[1]))) };
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const e = [ecke(i, j), ecke(i + 1, j), ecke(i + 1, j + 1), ecke(i, j + 1)]; viereck(...e.map(q => q.p), e.map(q => q.f)); }
}

export const STORE = C(0x8d9093);
const RAHMEN = C(0xa9a59b);
export const warm = [C(0xffb765), C(0xffc583), C(0xffa850), C(0xffe0b0)];
export const GLAS = C(0x2a323c), LICHT = () => 0.5 + R() * 0.7;                  // LICHT: Helligkeit eines erleuchteten Fensters
// Fenster auf einer Kante: m ist die Mitte in Metern ab a, y die Höhe der Mitte. Sie stehen 25 cm vor der Wand (nah: 8 cm), sonst reicht im
// Spiegelbild der Fensterscheiben die Tiefengenauigkeit nicht, und die Wand schneidet Ecken weg.
// an: erleuchtet. nah: ohne Storen. rahmen: heller Rahmen rundum, oben im Schatten des Sturzes, unten die Fensterbank
export function fenster(k, m, y, br, ho, { an = false, nah = false, rahmen = false } = {}) {
  const e = nah ? 0.08 : 0.25, f = an ? warm[(R() * 4) | 0] : GLAS, w = an ? 0.5 + R() * 0.7 : 0, y0 = y - ho / 2, y1 = y + ho / 2, u0 = m - br / 2, u1 = m + br / 2;
  const wurf = rauh((k.a[0] + m) * 3.1 + y, y * 1.7 + br), zu = an || nah || wurf > 0.3 ? 0 : wurf < 0.1 ? 1 : 0.45, ym = lerp(y1, y0, zu), hell = mal(GLAS, nah ? 1 : 1.9);
  if (zu < 1) feld(k, u0, u1, y0, ym, an ? f : [GLAS, GLAS, hell, hell], e, w);
  if (zu > 0) feld(k, u0, u1, ym, y1, STORE, e);
  if (!rahmen) return;
  const g = 0.09, P = (u, v) => auf(k, u, v, e), i = [P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1)], a = [P(u0 - g, y0 - g), P(u1 + g, y0 - g), P(u1 + g, y1 + g), P(u0 - g, y1 + g)];
  for (let n = 0; n < 4; n++) viereck(a[n], a[(n + 1) % 4], i[(n + 1) % 4], i[n], mal(RAHMEN, [1.25, 0.8, 0.35, 0.8][n]));
}

// Wand mit Öffnungen. spalten: [von, bis] in Metern ab a, reihen: [unten, oben], beide aufsteigend. f: Farbe oder Funktion des Orts. loch(m0, m1,
// y0, y1, spalte, reihe) baut, was in der Öffnung steckt. Alle Ecken liegen auf einem Raster, darum bleiben keine Fugen.
export function lochwand(k, y0, y1, f, spalten, reihen, loch) {
  const grenzen = (von, bis, l) => [...new Set([von, ...l.flat(), bis])], ms = grenzen(0, k.l, spalten), ys = grenzen(y0, y1, reihen), farbe = typeof f === 'function' ? f : () => f;
  const ecke = (m, y) => { const p = auf(k, m, y); return { p, f: mal(farbe(p), (0.92 + 0.16 * weich(p[0] * 0.23 + p[2] * 0.31, y * 0.27 + p[2] * 0.11)) * (0.92 + 0.08 * smooth(y0, y0 + 5, y))) }; };
  for (let i = 0; i + 1 < ms.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const s = spalten.findIndex(q => q[0] === ms[i]), r = reihen.findIndex(q => q[0] === ys[j]);
    if (s >= 0 && r >= 0) { loch(ms[i], ms[i + 1], ys[j], ys[j + 1], s, r); continue; }
    const e = [ecke(ms[i], ys[j]), ecke(ms[i + 1], ys[j]), ecke(ms[i + 1], ys[j + 1]), ecke(ms[i], ys[j + 1])]; viereck(...e.map(q => q.p), e.map(q => q.f));
  }
}
// Laibung einer Öffnung: vier Flächen bis t Meter hinter die Wand
export function laibung(k, m0, m1, y0, y1, t, seite, boden, sturz) {
  const P = (m, y, d) => auf(k, m, y, d);
  viereck(P(m0, y0, -t), P(m0, y1, -t), P(m0, y1, 0), P(m0, y0, 0), seite); viereck(P(m1, y0, -t), P(m1, y0, 0), P(m1, y1, 0), P(m1, y1, -t), seite);
  viereck(P(m0, y0, -t), P(m0, y0, 0), P(m1, y0, 0), P(m1, y0, -t), boden); viereck(P(m0, y1, -t), P(m1, y1, -t), P(m1, y1, 0), P(m0, y1, 0), sturz);
}

/* ---------- Stäbe, Kugeln, Bäume ---------- */
export function stab(a, b, d, f) {                                        // dünner Vierkant zwischen zwei Punkten
  const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(), g = new THREE.BoxGeometry(d, l, d);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(l))).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  const p = g.toNonIndexed().attributes.position.array;
  for (let i = 0; i < p.length; i += 9) if (i < 36 || i >= 72) dreieck([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]], f);                // ohne die beiden Enden
}
const ico = n => new THREE.IcosahedronGeometry(1, n).attributes.position.array, kronen = [0, 1].map(ico);
export function warnlicht(x, y, z, r, w) {
  const k = kronen[1], p = i => [x + k[i] * r, y + k[i + 1] * r, z + k[i + 2] * r];
  for (let i = 0; i < k.length; i += 9) dreieck(p(i), p(i + 3), p(i + 6), [1, 0.05, 0.02], w);
}
// Sieht jemand auf Balkon oder Terrasse die Seite, die nach n schaut? Gerechnet gegen die Ecken eines Kastens um alle Standorte, Auge bis
// 3,2 m. Auch die Spiegelbilder der Kamera in den beiden Fensterfronten liegen darin. ab: so weit darf die Fläche schon weggedreht sein.
const ORTE = [-0.4, 22].flatMap(x => [-0.2, 3.2].flatMap(y => [-10.4, 2.3].map(z => [x, y, z])));
export const zuUns = (p, n, ab = 0) => ORTE.some(o => { const d = [o[0] - p[0], o[1] - p[1], o[2] - p[2]]; return d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > ab * Math.hypot(...d); });

// Baumkrone. fein 0: eine unregelmässige Kugel, für die Ferne. Sonst mehrere Ballen aus Laub, dunkel im Kern, darauf einzelne Blattbüschel (je
// ein Dreieck), die den Rand auflösen. BALLEN: [Zahl der Ballen, Feinheit des Kerns, Büschel, die man sieht]. Farbe und Normale gehören zur Ecke.
// busch: Laub bis zum Boden, kein Stamm
const BALLEN = [null, [5, 0, 190], [7, 1, 510], [13, 1, 3000]];
export function baum(x, z, r, fuss, spitze, f, fein = 0, { busch = false } = {}) {
  const h = Math.min((spitze - fuss) * (busch ? 1.05 : 0.86), r * 3), y = spitze - h / 2, a = R() * 6.28;
  if (!busch && y - h * 0.4 > fuss + 0.3) {
    const d = Math.min(0.32, 0.05 + r * 0.05), oben = y - h * 0.1;
    kanten(rechteck(x - d, x + d, z - d, z + d)).forEach(s => feld(s, 0, s.l, fuss - 0.5, oben, STAMM));
    if (fein) for (let i = 0; i < 4; i++) { const w = a + i * 1.57; stab([x, lerp(fuss, y - h / 2, 0.75), z], [x + Math.cos(w) * r * 0.5, y - h * 0.2, z + Math.sin(w) * r * 0.5], d * 0.8, STAMM); }
  }
  if (!fein) { ballen([x, y, z], [r, h / 2, r], f, 1, a); return; }
  const [zahl, kern, voll] = BALLEN[fein], menge = fein < 3 ? voll * Math.min(1.2, Math.max(0.45, r / 3)) : voll, B = [{ m: [x, y - h * 0.04, z], q: [r * 0.74, h * 0.40, r * 0.74] }];
  for (let i = 1; i < zahl; i++) {               // der erste sitzt oben, die übrigen laufen als Spirale nach unten
    const t = (i - 1) / (zahl - 1), v = 1 - 1.35 * t, u = Math.sqrt(1 - Math.min(1, v * v)), w = a + i * 2.4, k = 0.44 + 0.13 * R(), aus = i === 1 ? 0 : 1.04 - k;
    B.push({ m: [x + Math.cos(w) * u * aus * r, y + v * (1 - k) * h / 2, z + Math.sin(w) * u * aus * r], q: [r * k, h / 2 * k * (i === 1 ? 1 : 0.92), r * k] });
  }
  const innen = (p, ohne, eng) => B.some((b, i) => i !== ohne && ((p[0] - b.m[0]) / b.q[0]) ** 2 + ((p[1] - b.m[1]) / b.q[1]) ** 2 + ((p[2] - b.m[2]) / b.q[2]) ** 2 < eng);
  B.forEach((b, i) => ballen(b.m, b.q.map(v => v * 0.97), mal(f, 0.66), kern, a + i, 0.35, p => innen(p, i, 0.72)));
  const flaeche = B.map(b => b.q[0] * b.q[1]), summe = flaeche.reduce((s, v) => s + v, 0), gr = Math.sqrt(2 * r * h * (fein === 3 ? 1.9 : 1.5) / menge);
  for (let n = 0, v = 0; n < menge && v < menge * 14; v++) {
    let i = 0; for (let w = R() * summe; i < B.length - 1 && (w -= flaeche[i]) > 0;) i++;
    const b = B[i], ny = 2 * R() - 1, w = R() * 6.2832, u = Math.sqrt(1 - ny * ny), aus = 0.89 + 0.17 * R(), q = [Math.cos(w) * u, ny, Math.sin(w) * u], p = q.map((c, k) => b.m[k] + c * b.q[k] * aus);
    let nn = q.map((c, k) => c / b.q[k] + 0.35 * [(p[0] - x) / r, (p[1] - y) / (h / 2), (p[2] - z) / r][k] / b.q[k]); const l = Math.hypot(...nn); nn = nn.map(c => c / l);
    if (!zuUns(p, nn, -0.25) || innen(p, i, 0.86)) continue;
    const hoch = (p[1] - (y - h / 2)) / h;
    bueschel(p, nn, gr * (0.65 + 0.7 * R()), f, 0.46 + 0.36 * smooth(-0.5, 0.9, q[1]) + 0.20 * hoch); n++;
  }
}
// Büschel Blätter: ein schiefes Dreieck, ungefähr quer zur Richtung nn, Ton und Gelbanteil zufällig
export function bueschel(p, nn, s, f, ton) {
  let e = nn.map(c => c + (R() - 0.5) * 1.5); const le = Math.hypot(...e); e = e.map(c => c / le);
  const t1 = Math.abs(e[1]) < 0.9 ? [e[2], 0, -e[0]] : [0, -e[2], e[1]], l1 = Math.hypot(...t1), t = t1.map(c => c / l1), g = [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]], w0 = R() * 6.2832;
  const E = [0, 2.0 + 0.4 * R(), 4.1 + 0.4 * R()].map(o => { const c = Math.cos(w0 + o) * s * 0.66, d = Math.sin(w0 + o) * s * 0.72; return p.map((m, k) => m + t[k] * c + g[k] * d); });
  const h = ton * (0.86 + 0.26 * R()), gelb = 0.22 * R(), N = nn.map((c, k) => 0.8 * c + 0.2 * e[k]), l = Math.hypot(...N), M = N.map(c => c / l);
  dreieck(E[0], E[1], E[2], [f[0] * h * (1 + gelb), f[1] * h * (1 + 0.3 * gelb), f[2] * h], 0, [M, M, M]);
}
// Ein Ballen Laub: unregelmässige Kugel, innen, in den Mulden und unten dunkler. wild: wie unregelmässig, 0 bis 1. weg(p): Ecken, die in einem anderen Ballen stecken
function ballen(m, q, f, fein, a, wild = 1, weg = () => false) {
  const k = kronen[fein];
  const ecke = i => {
    const e = [k[i], k[i + 1], k[i + 2]], grob = Math.sin(e[0] * 5 + a) * Math.sin(e[1] * 6 + a * 2) + 0.7 * Math.sin(e[2] * 8 + e[0] * 5 + a), zack = rauh(Math.round(e[0] * 97) + a, Math.round(e[1] * 89) + Math.round(e[2] * 83) * 1.7) - 0.5;
    const g = 0.90 + (0.10 * grob + 0.20 * zack) * wild, hoch = e[1] > 0.6 ? lerp(g, 0.98, smooth(0.6, 1, e[1])) : g, l = Math.hypot(e[0] / q[0], e[1] / q[1], e[2] / q[2]);
    return { p: [m[0] + e[0] * q[0] * g, m[1] + e[1] * q[1] * hoch, m[2] + e[2] * q[2] * g], n: e.map((c, i) => c / q[i] / l), f: mal(f, Math.max(0.3, 0.92 + (0.26 * grob + 1.1 * zack) * wild + 0.28 * e[1])) };
  };
  for (let i = 0; i < k.length; i += 9) {
    const e = [ecke(i), ecke(i + 3), ecke(i + 6)]; if (e.every(v => weg(v.p))) continue;
    const t = wild < 1 ? 0.82 + 0.36 * rauh(i, a) : 1; dreieck(e[0].p, e[1].p, e[2].p, e.map(v => mal(v.f, t)), 0, e.map(v => v.n));      // Kern eines Baums: jedes Dreieck ein eigener Ton, sonst sähe man glatte Kugeln
  }
}
const STAMM = C(0x3a2f26);

/* ---------- Fertiges Netz ---------- */
// szene/zellen.js legt Dreiecke, die in zwei Kanten zusammen über 60 m messen, in ein eigenes Netz mit 16-Bit-Index: Sie müssen vorn stehen.
// Dreiecke, die von keinem Standort der Wohnung aus ihre Vorderseite zeigen, fallen weg: Rückseiten von Häusern und Bäumen, hohe Dächer. Das
// spart rund die Hälfte. ganz: alles behalten, für Bilder von oben und zum Nachmessen.
export function geometrie(ganz = false) {
  const lang = [], rest = [];
  const strecke = (i, j) => Math.hypot(pos[i] - pos[j], pos[i + 1] - pos[j + 1], pos[i + 2] - pos[j + 2]);
  const vorn = t => {
    const o = t * 9, u = [pos[o + 3] - pos[o], pos[o + 4] - pos[o + 1], pos[o + 5] - pos[o + 2]], v = [pos[o + 6] - pos[o], pos[o + 7] - pos[o + 1], pos[o + 8] - pos[o + 2]];
    return zuUns([pos[o], pos[o + 1], pos[o + 2]], [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  };
  for (let t = 0; t < pos.length / 9; t++) if (ganz || vorn(t)) (strecke(t * 9, t * 9 + 3) + strecke(t * 9 + 6, t * 9 + 3) > 59 ? lang : rest).push(t);
  const n = lang.length + rest.length, P = new Float32Array(n * 9), N = new Float32Array(n * 9), F = new Float32Array(n * 12), S = new Float32Array(n * 3);
  lang.concat(rest).forEach((t, i) => {
    for (let k = 0; k < 9; k++) { P[i * 9 + k] = pos[t * 9 + k]; N[i * 9 + k] = nor[t * 9 + k]; }
    for (let k = 0; k < 12; k++) F[i * 12 + k] = far[t * 12 + k];
    for (let k = 0; k < 3; k++) { const s = sch[t * 3 + k], p = t * 9 + k * 3; S[i * 3 + k] = s < 0 ? schein(pos[p], pos[p + 1], pos[p + 2]) : s; }
  });
  [pos, nor, far, sch].forEach(l => { l.length = 0; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(F, 4)); g.setAttribute('schein', new THREE.BufferAttribute(S, 1));
  return g;
}
