// Kleinere Dinge des Lageplans: Hecken und Mauern, Hochbeete, Tore, Spielplatz, parkierte Autos, Kran, Masten, Silo.
import { DINGE, REIHEN } from './plan.js';
import { LAMPEN } from './lampen.js';
import { hoehe } from './relief.js';
import { C, GLAS, R, auf, baum, bueschel, feld, kanten, kasten, mal, paare, platte, rauh, stab, umriss, versetzt, viereck, wand, warnlicht, zuUns } from './netz.js';
import { lerp } from '../../helfer.js';

const ding = id => DINGE.find(d => d.id === id), k0 = ding('kran-suedwest');
const RUCK = [-0.703, -0.711], ARM = k0.l;       // Richtung des Kranauslegers: quer zur Blickachse von der Terrasse, nach rechts (Foto w10); Länge in Metern
export const KRAN = [k0.p[0], k0.o + 0.4, k0.p[1]];                       // Warnlicht auf der Spitze

// Körper auf beliebigem Umriss, folgt mit dem Fuss dem Boden
function klotz(p, hoch, f, breit = 9) { const y0 = Math.min(...p.map(q => hoehe(...q))) - 0.4; kanten(p).forEach(k => wand(k, y0, hoch, f, breit)); platte(p, hoch, f); }

export function dinge() {
  for (const o of REIHEN) {
    if (o.id === 'hecke-block-ost') { buschhecke(o); continue; }
    const f = mal(C(o.f), o.o - o.u > 1.2 && o.id !== 'gartenmauer' ? 0.75 : 0.6), p = paare(o.p), h = o.o - o.u;
    if (o.id === 'hecken-gartensitze') { p.forEach(([x, z]) => { const y = hoehe(x, z); kasten(x - o.b / 2, x + o.b / 2, y - 0.4, y + h, z - o.l / 2, z + o.l / 2, mal(f, 0.7)); if (Math.abs(x - 6) < 48) laub(x - o.b / 2, x + o.b / 2, y, y + h, z - o.l / 2, z + o.l / 2, mal(f, 1.35)); }); continue; }
    for (let i = 0; i + 1 < p.length; i++) {     // entlang der Linie in Stücken, die Oberkante folgt dem Boden
      const [a, b] = [p[i], p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 8)), q = [-(b[1] - a[1]) / l * o.b / 2, (b[0] - a[0]) / l * o.b / 2];
      for (let j = 0; j < n; j++) {
        const s = [j / n, (j + 1) / n].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), y = s.map(e => hoehe(...e)), E = (m, seite, oben) => [s[m][0] + q[0] * seite, oben && o.fest ? o.o : y[m] + (oben ? h : -0.5), s[m][1] + q[1] * seite];
        viereck(E(0, 1), E(1, 1), E(1, 1, 1), E(0, 1, 1), f); viereck(E(1, -1), E(0, -1), E(0, -1, 1), E(1, -1, 1), f); viereck(E(0, 1, 1), E(1, 1, 1), E(1, -1, 1), E(0, -1, 1), f);
        if (!j) viereck(E(0, -1), E(0, 1), E(0, 1, 1), E(0, -1, 1), f);
        if (j === n - 1) viereck(E(1, 1), E(1, -1), E(1, -1, 1), E(1, 1, 1), f);
      }
    }
  }
  const kiste = ding('holzkisten'), rand = mal(C(kiste.f), 0.7);
  paare(kiste.p).forEach(([x, z]) => {
    const quer = Math.abs(x + 2.9) < 1 || Math.abs(x - 60.3) < 1, a = (quer ? kiste.b : kiste.l) / 2, b = (quer ? kiste.l : kiste.b) / 2, y = hoehe(x, z) + kiste.o - kiste.u;
    kasten(x - a, x + a, y - 1.2, y, z - b, z + b, rand); platte([[x - a + 0.18, z + b - 0.18], [x + a - 0.18, z + b - 0.18], [x + a - 0.18, z - b + 0.18], [x - a + 0.18, z - b + 0.18]], y + 0.03, C(0x3a3a2c));
  });
  for (const id of ['becken-tuerkis', 'trampolin', 'zelt-dunkel', 'gestell-west']) { const d = ding(id); klotz(umriss(d.p), hoehe(d.p[0], d.p[1]) + d.o - d.u, mal(C(d.f), 0.65)); }
  { // Betonkasten mit zwei Holzrahmen am Garten des nächsten Blocks (Foto w04, unten rechts angeschnitten)
    const d = ding('beet-beton'), p = umriss(d.p), x1 = Math.max(...p.map(q => q[0])), z0 = Math.min(...p.map(q => q[1])), holz = C(0x7d5f42); klotz(p, d.o, mal(C(d.f), 0.65)); platte(versetzt(p, 0.25), d.o + 0.03, C(0x3f4030));
    for (const [x, a, b] of [[x1 - 0.15, z0 + 0.3, z0 + 2], [x1 - 1.5, z0 + 0.3, z0 + 2]]) { for (const z of [a, b]) stab([x, d.o - 0.1, z], [x, d.o + 1.05, z], 0.09, holz); stab([x, d.o + 1.05, a], [x, d.o + 1.05, b], 0.09, holz); }
  }
  const s = ding('schirm-weiss'), ps = umriss(s.p), ys = hoehe(s.p[0], s.p[1]) + 2.4; platte(ps, ys, C(0xb9b6ae)); kanten(ps).forEach(k => viereck(auf(k, 0, ys - 0.25), auf(k, k.l, ys - 0.25), auf(k, k.l, ys), auf(k, 0, ys), C(0xa8a59d)));
  spielfeld(); spielplatz(); autos();
  for (const [x, y, z] of LAMPEN) if (Math.hypot(x - 8, z) < 100) stab([x, hoehe(x, z) - 0.2, z], [x, y - 0.1, z], 0.12, C(0x55585c));          // Masten der Strassenlampen, nur wo man sie sieht
  kran(); fern();
}

// Baukran mit Gittermast: die Spitze steht auf der Höhe des Plans, der Ausleger läuft fast waagrecht nach rechts
function kran() {
  const [kx, , kz] = KRAN, oben = k0.o - 3, f = mal(C(k0.f), 0.6), m = 0.9;
  [[-m, -m], [m, -m], [m, m], [-m, m]].forEach(([a, b]) => stab([kx + a, k0.u, kz + b], [kx + a, oben, kz + b], 0.24, f));
  for (let y = 2, i = 0; y < oben - 1; y += 3, i++) { const s = i % 2 ? m : -m; stab([kx - s, y, kz + m], [kx + s, y + 3, kz + m], 0.15, f); stab([kx + m, y, kz - s], [kx + m, y + 3, kz + s], 0.15, f); }
  const arm = (t, h = 0) => [kx + RUCK[0] * t, oben + Math.max(0, t) * 0.03 + h, kz + RUCK[1] * t];
  stab(arm(-6), arm(0), 0.4, f); stab(arm(0), arm(ARM), 0.28, f); stab(arm(1.5, 1.3), arm(ARM - 3, 1.3), 0.2, f);
  for (let t = 0; t < ARM - 4; t += 4) { stab(arm(t), arm(t + 2, 1.3), 0.13, f); stab(arm(t + 2, 1.3), arm(t + 4), 0.13, f); }
  stab(arm(0), arm(0, 3), 0.4, f); stab(arm(0, 3), arm(ARM * 0.6, 1.3), 0.1, f); stab(arm(0, 3), arm(-6), 0.1, f);
  const g = arm(-5); kasten(g[0] - 0.9, g[0] + 0.9, g[1] - 2, g[1], g[2] - 0.9, g[2] + 0.9, f, { unten: f });
  warnlicht(KRAN[0], KRAN[1], KRAN[2], 0.5, -1);
}

// Masten, Stab, Kran und Silo im Norden. Nur der Mast auf der Halle ist gemessen; er wird nach oben dünner. Vom Rest kennt man die Richtung
// (Fotos 04, 07 und 09). Die Körper des Silos stehen im Plan
function fern() {
  for (const d of DINGE.filter(o => /^mast-[34]/.test(o.id))) stab([d.p[0], d.u, d.p[1]], [d.p[0], d.o, d.p[1]], 0.7, mal(C(d.f), 0.6));
  const m1 = ding('mast-1'), F = ding('stab-nord'), K = ding('kran-nord'), stahl = C(0x8b8d8f);
  const [mx1, mz1] = m1.p, mh = m1.u + (m1.o - m1.u) * 0.55; stab([mx1, m1.u, mz1], [mx1, mh, mz1], 0.13, stahl); stab([mx1, mh, mz1], [mx1, m1.o, mz1], 0.075, stahl);
  stab([F.p[0], F.u, F.p[1]], [F.p[0], F.o, F.p[1]], 0.16, stahl);
  const [kx, kz] = K.p, orange = C(K.f); stab([kx, K.u, kz], [kx, K.o, kz], 1.6, orange); stab([kx + 3, K.o, kz + 1], [kx - 17, K.o, kz + 7], 1.2, orange);
  for (const S of DINGE.filter(d => /^silo-/.test(d.id) && d.id !== 'silo-mast')) {
    const p = umriss(S.p), f = mal(C(S.f), 0.8); kanten(p).forEach(k => wand(k, S.u, S.o, f, 9)); platte(p, S.o, f);
    if (S.id === 'silo-weiss') kanten(p).forEach(k => { if (k.l > 5) for (let i = 0; i < 3; i++) feld(k, 1, k.l - 1, S.o - 2 - i * 3, S.o - 1.3 - i * 3, mal(GLAS, 2), 0.3); });
  }
  const M = ding('silo-mast'), [mx, mz] = M.p; stab([mx, M.u, mz], [mx, M.o, mz], 0.3, stahl); warnlicht(mx, M.o + 0.2, mz, 0.35, -2);
}

/* ---------- Kleines auf der Wiese und an der Strasse ---------- */
// Hecke am Garten des nächsten Blocks: Büsche in ungleicher Grösse statt eines Balkens, vorn mit Laub
function buschhecke(o) {
  const [[x0, z0], [x1, z1]] = paare(o.p), n = 17, f = mal(C(o.f), 0.62);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 + (rauh(i, 71) - 0.5) * 0.5) / n, x = lerp(x1, x0, t) + (rauh(i, 72) - 0.5) * 0.9, z = lerp(z1, z0, t), y = hoehe(x, z), r = (z0 - z1 > 0 ? z0 - z1 : z1 - z0) / n * (0.55 + 0.25 * rauh(i, 73));
    baum(x, z, r, y - 0.2, y + (o.o - o.u) * (0.75 + 0.6 * rauh(i, 74)), mal(f, 0.85 + 0.4 * rauh(i, 75)), i < 5 ? 1 : 0, { busch: true });
  }
}
// Laub auf den Flächen einer Hecke
function laub(x0, x1, y0, y1, z0, z1, f) {
  for (let i = 0; i < 125; i++) {
    const s = R(), u = R(), v = R(), oben = s < 0.45, n = oben ? [0, 1, 0] : s < 0.7 ? [u < 0.5 ? -1 : 1, 0.3, 0] : [0, 0.3, v < 0.5 ? -1 : 1];
    const p = [n[0] ? (n[0] < 0 ? x0 : x1) : lerp(x0, x1, u), oben ? y1 : lerp(y0, y1, R()), n[2] ? (n[2] < 0 ? z0 : z1) : lerp(z0, z1, v)];
    if (zuUns(p, n, -0.1)) bueschel(p, n, 0.30, f, oben ? 0.95 : 0.7);
  }
}
// Tore mit Netz, dahinter der Ballfang (Foto w04)
function spielfeld() {
  const T = ding('tore'), Z = ding('zaun-spielfeld'), weiss = C(0xc9c9c5), stahl = mal(C(Z.f), 0.7), netz = C(0x8d938f);
  paare(T.p).forEach(([x, z], i) => {
    const y = hoehe(x, z), h = 2.1, a = z - T.l / 2, b = z + T.l / 2, t = i ? 1.5 : -1.5;                  // t: Tiefe nach hinten
    stab([x, y, a], [x, y + h, a], 0.12, weiss); stab([x, y, b], [x, y + h, b], 0.12, weiss); stab([x, y + h, a], [x, y + h, b], 0.12, weiss);
    for (const s of [a, b]) { stab([x, y + h, s], [x + t * 0.5, y + h, s], 0.05, netz); stab([x + t * 0.5, y + h, s], [x + t, y, s], 0.05, netz); }
    for (let s = 0; s <= 5; s++) stab([x + t * 0.5, y + h, lerp(a, b, s / 5)], [x + t, y, lerp(a, b, s / 5)], 0.02, netz); for (const s of [0.3, 0.65]) stab([x + t * (0.5 + 0.5 * s), y + h * (1 - s), a], [x + t * (0.5 + 0.5 * s), y + h * (1 - s), b], 0.02, netz);
  });
  const p = paare(Z.p);
  for (let i = 0; i < p.length; i += 2) {
    const [a, b] = [p[i], p[i + 1]], n = 5, O = j => { const x = lerp(a[0], b[0], j / n), z = lerp(a[1], b[1], j / n); return [x, hoehe(x, z), z]; }, h = Z.o - Z.u;
    for (let j = 0; j <= n; j++) { const q = O(j); stab([q[0], q[1] - 0.2, q[2]], [q[0], q[1] + h, q[2]], 0.09, stahl); }
    for (const v of [0.05, 1.3, 2.6, h - 0.05]) { const u = O(0), w = O(n); stab([u[0], u[1] + v, u[2]], [w[0], w[1] + v, w[2]], 0.025, stahl); }
    for (const [j, d] of [[0, 2.6], [n, -2.6]]) { const q = O(j); stab([q[0], q[1] + 2.6, q[2]], [q[0], q[1], q[2] + d], 0.07, stahl); }
  }
}
function spielplatz() {
  const y = hoehe(68, 54), rohr = (id, d = 0.09) => { const o = ding(id), f = mal(C(o.f), 0.7); return { o, p: paare(o.p), h: o.o - o.u, s: (a, b) => stab(a, b, d, f), f }; };
  { const { p: [a, b], h, s } = rohr('schaukel'); for (const q of [a, b]) for (const d of [-0.9, 0.9]) s([q[0] + d, y, q[1] - d * 0.7], [q[0], y + h, q[1]]); s([a[0], y + h, a[1]], [b[0], y + h, b[1]]); }
  { const { p, h, s } = rohr('klettergeruest'); p.forEach((q, i) => { const n = p[(i + 1) % 4]; s([q[0], y, q[1]], [q[0], y + h, q[1]]); for (const v of [0.5, 1]) s([q[0], y + h * v, q[1]], [n[0], y + h * v, n[1]]); }); }
  { const { p: [a, b], h, s, o, f } = rohr('rutsche'), w = o.b; viereck([a[0], y + 0.2, a[1] + w], [a[0] + w, y + 0.2, a[1]], [b[0] + w, y + h, b[1]], [b[0], y + h, b[1] + w], f); s([b[0], y, b[1]], [b[0], y + h + 0.7, b[1]]); s([b[0] + w, y, b[1] + w], [b[0] + w, y + h + 0.7, b[1] + w]); }
  { const o = ding('sandkasten'), p = umriss(o.p), i = versetzt(p, 0.35), h = o.o - o.u, f = mal(C(o.f), 0.7); klotz(p, y + h, f); platte(i, y + h + 0.03, C(0x8d8060)); }
  for (const [x, z] of [[57, 49.4], [64, 49.6], [71, 49.6]]) { kasten(x, x + 1.9, y + 0.42, y + 0.5, z, z + 0.45, C(0x6b5d4c)); kasten(x + 0.2, x + 0.3, y, y + 0.42, z, z + 0.4, stahlgrau); kasten(x + 1.6, x + 1.7, y, y + 0.42, z, z + 0.4, stahlgrau); }             // Bänke
}
const stahlgrau = C(0x55595c);

// Parkierte Autos: Unterbau und Kabine. Wo eines steht, ist erfunden; die Parkfelder sind gemessen.
const LACK = [0x1f2226, 0x8f9396, 0xb9bbbb, 0x35404f, 0x4a2224, 0x9da1a2, 0x2b2f33, 0x6f7679].map(C);
let wagen = 0;                                   // Lack der Reihe nach, damit nicht drei gleiche nebeneinander stehen
function auto(x, z, w) {
  const y = hoehe(x, z), f = LACK[(wagen++ * 5 + 3) % LACK.length], c = Math.cos(w), s = Math.sin(w), l = 2.05 + R() * 0.25, P = (u, v, h) => [x + u * c - v * s, y + h, z + u * s + v * c];
  const ring = (u0, u1, b, h) => [P(u0, b, h), P(u1, b, h), P(u1, -b, h), P(u0, -b, h)], um = (a, b, fa) => { for (let i = 0; i < 4; i++) viereck(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i], fa(i)); };
  const u = ring(-l, l, 0.84, 0.25), g = ring(-l + 0.08, l - 0.12, 0.88, 0.80), h = ring(-l + 0.15, l - 1.15, 0.84, 0.94), k0 = ring(-l + 0.18, l - 1.2, 0.83, 0.94), k1 = ring(-l + 0.6, l - 2.0, 0.64, 1.46), dunkel = C(0x1c2126);
  um(ring(-l + 0.2, l - 0.2, 0.8, 0), u, () => C(0x15161a)); um(u, g, () => f); viereck(...g, mal(f, 1.1)); um(g, h, () => f); um(k0, k1, () => dunkel); viereck(...k1, mal(f, 1.05));
}
function autos() {
  for (let x = 15.4; x < 100; x += 2.65) if (R() < 0.62) auto(x, -24.6 - (x - 14) * 0.012, 1.5708 + (R() < 0.5 ? 0 : 3.1416) + (R() - 0.5) * 0.06);        // Reihe vor unserem Haus
  for (let x = 70; x < 106; x += 2.7) if (R() < 0.5) auto(x, -47.6, 1.5708);
  for (let x = 64; x < 110; x += 2.8) if (R() < 0.6) auto(x, -126 - (x - 60) * 0.2, 1.4);
  for (let x = -70; x < -48; x += 2.8) if (R() < 0.55) auto(x, -50, 1.5708);
  for (const [x, z, w] of [[-20, -25.3, 0.02], [20, -17.2, 3.16], [-106, 6, 1.5], [-104.6, -14, 4.6], [33.9, -60, 1.5]]) auto(x, z, w);              // unterwegs
}
