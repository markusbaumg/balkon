// Dach: Untersicht mit Fugen, Blende, Blechabschluss, zurückgesetzte Aufkantung und trockene Gräser darüber.
import { DIM } from '../masse.js';
import { rng } from '../helfer.js';
import { mat } from '../material/index.js';
import { flaechen, quader } from './bausteine.js';

export function dach(gr) {
  untersicht(gr);
  blende(gr);
  graeser(gr);
}

// Die Fugen sind wirkliche Lücken zwischen den Platten; dahinter liegt 6 mm höher eine dunklere Fläche.
function untersicht(gr) {
  const { roofX: W, roofOst: O, roofN: N, slabZ: S, H, deckenfugen: Q, tropfnase: [tx, tz], aptX: A } = DIM;
  const f = flaechen(), quer = 0.005, laengs = 0.0015, rille = 0.01;
  const xs = [W, ...Q, O], zs = [0, 0.45, 0.95, 1.45, 1.95];              // Schalungsfugen in Längsrichtung rund alle 50 cm (S)
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i] + (i ? quer : 0), x1 = xs[i + 1] - (i < xs.length - 2 ? quer : 0);
    zs.forEach((z, k) => f.unten(x0, x1, H, z + (k ? laengs : 0), k < zs.length - 1 ? zs[k + 1] - laengs : tz - rille));
    if (i === 0) { f.unten(W, tx, H, tz - rille, S); f.unten(tx, x1, H, tz + rille, S); }                    // die Rille beginnt 10 cm neben der Dachkante
    else f.unten(x0, x1, H, tz + rille, S);
  }
  for (let z = N; z < -0.01; z += 2.88) f.unten(W, A, H, z + (z > N ? laengs : 0), Math.min(0, z + 2.88 - laengs));     // über Sitzplatz und Reduit
  f.netz(gr, mat('decke'));
  flaechen().unten(W, O, H + 0.006, 0, tz - 0.05).unten(W, A, H + 0.006, N, 0).netz(gr, mat('beton'));
  const dunkel = flaechen().unten(tx, O, H + 0.005, tz - 0.05, tz + 0.05);
  Q.forEach(x => dunkel.unten(x - 0.02, x + 0.02, H + 0.004, 0, S));
  dunkel.netz(gr, mat('kies'));
}

function blende(gr) {
  const { roofX: W, roofOst: O, roofN: N, slabZ: S, aptX: A, blende: [y0, y1, y2, y3], aufkantung: E } = DIM;
  const f = flaechen(), grund = flaechen(), feld = 3, l = 0.004, t = 0.01;                  // senkrechte Fugen rund alle 3 m
  const teile = (a, b) => { const n = Math.round((b - a) / feld), r = []; for (let i = 0; i < n; i++) r.push([a + (b - a) * i / n + (i ? l : 0), a + (b - a) * (i + 1) / n - (i < n - 1 ? l : 0)]); return r; };
  teile(W, O).forEach(([a, b]) => f.viereck([a, y0, S], [b, y0, S], [b, y1, S], [a, y1, S]));
  teile(N, S).forEach(([a, b]) => f.viereck([W, y0, a], [W, y0, b], [W, y1, b], [W, y1, a]));
  f.viereck([A, y0, N], [W, y0, N], [W, y1, N], [A, y1, N]);
  f.netz(gr, mat('beton'));
  grund.viereck([W, y0, S - t], [O, y0, S - t], [O, y1, S - t], [W, y1, S - t]).viereck([W + t, y0, N], [W + t, y0, S], [W + t, y1, S], [W + t, y1, N]);
  grund.oben(W + E, O, y2 + 0.15, N + E, S - E);                                            // Dachfläche hinter der Aufkantung
  grund.netz(gr, mat('kies'));
  // Blechabschluss 3 cm vor der Blende, dahinter die Aufkantung; im Osten unsichtbar, im Norden nur bis zum Turm
  const blech = (x0, x1, ya, yb, z0, z1, name) => quader(gr, x0, x1, ya, yb, z0, z1, mat(name)), v = 0.03, d = E + 0.03;
  blech(W - v, O, y1, y2, S - d, S + v, 'verzinkt');
  blech(W - v, W + d, y1, y2, N - v, S - d, 'verzinkt');
  blech(W + d, A, y1, y2, N - v, N + d, 'verzinkt');
  blech(W + E, O, y2, y3, S - E - 0.04, S - E, 'tuer-grau');
  blech(W + E, W + E + 0.04, y2, y3, N + E, S - E - 0.04, 'tuer-grau');
  blech(W + E + 0.04, A, y2, y3, N + E, N + E + 0.04, 'tuer-grau');
}

function graeser(gr) {                           // trockene Halme, locker, nur entlang der sichtbaren Kanten im Westen und Süden
  const R = rng(31), f = flaechen(), { roofX: W, roofN: N, slabZ: S, blende: b, aufkantung: E } = DIM, y = b[3] - 0.05;
  const halm = (x, z) => {
    const h = 0.12 + 0.28 * R() * R(), a = R() * 3.14, dx = Math.cos(a) * 0.004, dz = Math.sin(a) * 0.004, kx = (R() - 0.5) * 0.14, kz = (R() - 0.5) * 0.14;
    const A = [x - dx, y, z - dz], B = [x + dx, y, z + dz], C = [x + kx + dx * 0.3, y + 0.05 + h, z + kz + dz * 0.3], D = [x + kx - dx * 0.3, y + 0.05 + h, z + kz - dz * 0.3];
    f.viereck(A, B, C, D).viereck(B, A, D, C);
  };
  const bueschel = (x, z) => { const n = 2 + (R() * 5 | 0); for (let i = 0; i < n; i++) halm(x + (R() - 0.5) * 0.18, z + (R() - 0.5) * 0.18); };
  for (let i = 0; i < 26; i++) bueschel(W + E + 0.2 + R() * 0.9, N + 0.5 + R() * (S - N - 1));
  for (let i = 0; i < 14; i++) bueschel(W + E + 0.3 + R() * 9, S - E - 0.2 - R() * 0.5);
  f.netz(gr, mat('graeser'));
}
