// Südwestecke: grauer Tisch mit zwei Bänken, gerade (Entscheid 67), rund einen halben Meter neben den Olivenbäumen (Entscheid 74), und die
// Terrakottaschale auf dem Splitt neben dem Bordstein (docs/aufnahme/winter-2026.md, Abschnitt 3.8; docs/TERRASSE-AUFBAU.md, Abschnitt 3).
import { TER } from '../../masse.js';
import { rng } from '../../helfer.js';
import { mat } from '../../material/index.js';
import { bildort, farbort } from '../../material/farbtafel.js';
import { drehkoerper, faerbe, gruppe, kasten, kugel, lattenfeld, rohr, tuch } from './werkzeug.js';

export function baue(gr) {
  grauesMoebel(gruppe(gr, 2.00, 0, 1.08), 1.67, 1.00, 0.75, 0.08, 11);
  grauesMoebel(gruppe(gr, 2.20, 0, 0.345), 1.31, 0.365, 0.42, 0.06, 4);      // aufgenommen z 0,36: dort steckte das Tischbein 7 mm in der Bank
  grauesMoebel(gruppe(gr, 2.03, 0, 1.67), 1.28, 0.36, 0.42, 0.06, 4);
  const g = gruppe(gr, SCHALE[0], TER.kies.y, SCHALE[1]);
  schale(g); geranien(g);
}

// Tisch und Bänke gleicher Bauart: Rahmen und Beine Aluminium, Bretter der Länge nach (w13)
function grauesMoebel(g, w, d, h, bein, n) {
  const A = mat('tuer-grau'), H = mat('holz-sand'), zarge = h > 0.6 ? 0.07 : 0.055, u = h - 0.026;
  [-1, 1].forEach(i => [-1, 1].forEach(j => {
    const x = i * (w - bein) / 2, z = j * (d - bein) / 2;
    kasten(g, x - bein / 2, x + bein / 2, 0.006, u, z - bein / 2, z + bein / 2, A, 0.004);
    kasten(g, x - bein / 2 + 0.006, x + bein / 2 - 0.006, 0, 0.006, z - bein / 2 + 0.006, z + bein / 2 - 0.006, mat('schwarz-matt'), 0);  // Gleiter
  }));
  [-1, 1].forEach(j => {
    const z = j * (d / 2 - 0.015), x = j * (w / 2 - 0.015);
    kasten(g, -w / 2 + bein, w / 2 - bein, u - zarge, u, z - 0.015, z + 0.015, A, 0);           // ohne Fase: liegt im Schatten der Bretter
    kasten(g, x - 0.015, x + 0.015, u - zarge, u, -d / 2 + bein, d / 2 - bein, A, 0);
  });
  lattenfeld(g, -w / 2, w / 2, -d / 2, d / 2, h, 0.024, n, 0.007, 'x', H);
}

const SCHALE = [0.68, -0.18], RAND = 0.235, HOCH = 0.40;
// Schale aus verwitterter Terrakotta, Rand ⌀ 0,47, Fuss 0,30
function schale(g) {
  const R = RAND, h = HOCH, seiten = 22, P = [[0.145, 0], [0.150, 0.012], [0.166, 0.09], [0.194, 0.17], [0.219, 0.26], [0.229, 0.345], [R, 0.352], [R, h - 0.008], [R - 0.008, h], [R - 0.022, h], [R - 0.030, h - 0.012], [R - 0.034, h - 0.07]];
  const uv = drehkoerper(g, 0, 0, 0, P, mat('farbtafel'), seiten).geometry.attributes.uv, um = [0, 1, 1, 0, 1, 0], auf = [0, 0, 1, 0, 1, 1];           // je Viereck zwei Dreiecke, siehe Netzbau in werkzeug.js
  for (let i = 0, p = 0; p + 1 < P.length; p++) for (let k = 0; k < seiten; k++) for (let e = 0; e < 6; e++, i++) uv.setXY(i, ...bildort('terrakotta', (k + um[e]) / seiten, P[p + auf[e]][1] / h));
}
// Darin rote Geranien (Entscheid 63): runde Blätter in drei Grüntönen, darüber die Blütenbälle auf kurzen Stielen
function geranien(g) {
  const F = mat('farbtafel'), z = rng(63), R = RAND, h = HOCH;
  faerbe(drehkoerper(g, 0, 0, 0, [[R - 0.032, h - 0.055], [0, h - 0.04]], F, 14), 'erde');
  for (let i = 0; i < 64; i++) {                 // Blatt: Siebeneck, zum Rand hin hängend
    const w = i * 2.39996, q = Math.sqrt((i + 0.5) / 64), a = q * 0.27, y = h + 0.02 + 0.145 * (1 - q * q) + (z() - 0.5) * 0.05, r = 0.034 + 0.014 * z(), n = 0.25 + 0.75 * q + (z() - 0.5) * 0.6;
    const b = gruppe(g, Math.sin(w) * a, y, Math.cos(w) * a, w), P = [], U = [];
    b.rotation.order = 'YXZ'; b.rotation.x = n;
    for (let k = 0; k < 7; k++) { const v = k * 0.8976, e = k ? 0.9 + 0.1 * z() : 0.55, x = Math.sin(v) * e, t = -Math.cos(v) * e; P.push([x * r, 0, t * r]); U.push(bildort('blatt-' + (1 + i % 3), 0.5 + x / 2, 0.5 + t / 2)); }
    tuch(b, P, U, F);
  }
  for (let i = 0; i < 14; i++) {                 // Dolde: kleine, ungleich lange Blüten, jede Facette in einem von drei Rottönen
    const w = i * 2.39996 + 0.7, q = Math.sqrt((i + 0.4) / 14), a = q * 0.225, y = h + 0.215 - 0.10 * q * q + (z() - 0.5) * 0.05, r = 0.028 + 0.011 * z(), x = Math.sin(w) * a, t = Math.cos(w) * a;
    const m = kugel(g, x, y, t, r, r * 0.75, r, F, 6), o = m.geometry.toNonIndexed(), p = o.attributes.position, uv = o.attributes.uv;
    for (let k = 0; k < p.count; k += 3) {
      const f = farbort('geranie-' + (1 + Math.floor(z() * 3)));
      for (let e = k; e < k + 3; e++) { const s = 0.80 + 0.34 * z(); p.setXYZ(e, p.getX(e) * s, p.getY(e) * s, p.getZ(e) * s); uv.setXY(e, ...f); }
    }
    o.computeVertexNormals(); m.geometry = o;
    faerbe(rohr(g, [[x * 0.7, h, t * 0.7], [x, y, t]], 0.0025, F, { seiten: 3 }), 'stiel');
  }
}
