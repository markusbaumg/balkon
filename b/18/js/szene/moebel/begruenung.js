// Begrünung: Feuerschale, Gartenbank, Hochbeet, Töpfe, vier Olivenbäume, Skulptur, Leuchtstäbe, Gräser
// (Fotos 04, 06, 07, 13; docs/TERRASSE-AUFBAU.md, Abschnitt 3). Sedum, Lava, Kies und Trittplatten sind Boden (terrasse.js).
import { DIM, TER, gruenY } from '../../masse.js';
import { rng, smooth } from '../../helfer.js';
import { bluetenanteil, mat } from '../../material/index.js';
import { zylinder } from '../bausteine.js';
import { blattwerk, bluetenkarten, drehkoerper, grasbueschel, gruppe, haut, kasten, kugel, latte, lattenfeld, prisma, rohr, rundeck, topf, werk, zweigwerk } from './werkzeug.js';

const BODEN = 0.17, GRANIT = 0.18;               // Bewuchs liegt zwischen 0,15 und 0,18
const TIEF = -0.03;                              // so tief stecken Füsse im Bewuchs, damit nichts schwebt

export function baue(gr) {
  const [fx, , fz] = TER.feuer;
  feuerschale(gruppe(gr, fx, 0, fz));
  gartenbank(gruppe(gr, 0.06, BODEN, -8.45, Math.PI / 2));                // Rücken zum Westgeländer, Blick nach Osten zu Schale und Wohnung
  hochbeet(gr);
  toepfe(gr);
  olive(gruppe(gr, -0.12, GRANIT, -0.55));
  // Drei in der Südwestecke des Balkonstreifens, mit eigenen Netzen: In einem mit dem Garten zusammen würde vom Balkon aus beides gezeichnet,
  // sobald eines im Bild ist. Im Spiegelbild sind sie dabei: Das Glas der Schiebetür West zeigt genau diese Ecke
  const ecke = gruppe(gr, 0, 0, 0);
  ecke.userData.teil = 'oliven';
  olive(gruppe(ecke, 0.14, 0, 1.93, 2.1), { m: 0.90, breit: 1.12, zweige: 38, ton: true, samen: 11 });
  oliveGross(gruppe(ecke, 0.27, 0, 1.16));
  olive(gruppe(ecke, 0.14, 0, 0.31, 4.0), { m: 1.15, breit: 0.95, zweige: 36, ton: true, samen: 17 });
  skulptur(gruppe(gr, -0.07, BODEN, -3.50));
  [[3.06, -1.90], [2.36, -5.39], [1.05, -4.68], [3.15, -1.38], [2.48, -9.60]].forEach(([x, z], i) => leuchtstab(gruppe(gr, x, BODEN, z, i * 1.7)));
  segel(gr);
  graeser(gr);
  sedumblueten(gr);
}

// Rand ⌀ 0,62 auf y 0,50, Schale 8 cm tief, Fuss als Pyramidenstumpf 0,46 → 0,30. Flammen und Glut zeichnet render/licht.js.
function feuerschale(g) {
  const C = mat('corten'), S = mat('schwarz-matt'), k = 0.008;
  const q = (a, y) => [[-a + k, a], [a - k, a], [a, a - k], [a, k - a], [a - k, -a], [k - a, -a], [-a, k - a], [-a, a - k]].map(p => [p[0], y, p[1]]);      // Kanten 8 mm gebrochen
  haut(g, [q(0.23, 0.14), q(0.15, 0.435)], C);
  drehkoerper(g, 0, 0, 0, [[0.10, 0.412], [0.20, 0.442], [0.31, 0.494], [0.31, 0.50], [0.302, 0.50], [0.20, 0.452], [0.10, 0.424], [0, 0.42]], C, 36);
  drehkoerper(g, 0, 0, 0, [[0.13, 0.4335], [0.08, 0.436], [0, 0.44]], S, 14);                         // Asche
  // vier gekreuzte Scheite, je 0,35 lang: gespalten, mit Rinde
  const R = werk('rinde', 'holz-natur');
  const scheit = (a, b, w, m) => {
    const s = gruppe(g, 0, 0, 0), A = [...a], B = [...b], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    const ring = p => [[-w, -0.4 * w], [0.2 * w, -0.9 * w], [w, -0.2 * w], [0.7 * w, 0.7 * w], [-0.3 * w, 0.8 * w]].map(e => [p[0] + nx * e[0], p[1] + e[1], p[2] + nz * e[0]]).reverse();
    haut(s, [ring(A), ring(B)], m);
  };
  scheit([-0.17, 0.485, -0.05], [0.16, 0.475, 0.06], 0.040, R);
  scheit([-0.06, 0.475, 0.17], [0.09, 0.545, -0.14], 0.042, R);
  scheit([0.14, 0.475, -0.12], [-0.13, 0.56, 0.09], 0.034, R);
  scheit([-0.12, 0.47, -0.12], [0.12, 0.485, 0.13], 0.030, S);            // verkohlt
}

function gartenbank(g) {                         // 1,20 × 0,60 × 0,90
  const H = mat('holz-natur');
  [-1, 1].forEach(s => {
    const x = s * 0.565;
    latte(g, [x, TIEF, 0.25], [x, 0.63, 0.25], 0.055, 0.055, H);
    latte(g, [x, TIEF, -0.25], [x, 0.42, -0.21], 0.055, 0.055, H);
    latte(g, [x, 0.40, -0.21], [x, 0.90, -0.275], 0.055, 0.045, H);
    latte(g, [x, 0.645, -0.25], [x, 0.645, 0.30], 0.075, 0.028, H);                   // Armlehne
    latte(g, [x, 0.37, -0.20], [x, 0.37, 0.24], 0.07, 0.03, H, [0, 1, 0]);
    latte(g, [x, 0.13, -0.23], [x, 0.13, 0.24], 0.04, 0.03, H, [0, 1, 0]);
  });
  [0.245, -0.18].forEach(z => latte(g, [-0.54, 0.37, z], [0.54, 0.37, z], 0.07, 0.03, H, [0, 1, 0]));
  lattenfeld(g, -0.54, 0.54, -0.19, 0.29, 0.43, 0.02, 6, 0.012, 'x', H);
  latte(g, [-0.54, 0.865, -0.27], [0.54, 0.865, -0.27], 0.09, 0.028, H, [0, 1, 0]);
  latte(g, [-0.54, 0.50, -0.223], [0.54, 0.50, -0.223], 0.05, 0.028, H, [0, 1, 0]);
  for (let i = 0; i < 10; i++) { const x = -0.47 + i * 0.94 / 9; latte(g, [x, 0.51, -0.225], [x, 0.84, -0.268], 0.05, 0.014, H); }
}

function hochbeet(gr) {                          // x 4,55 bis 6,50, z −9,95 bis −8,90, H 0,68; steht praktisch auf dem Sedum (Foto 09)
  const H = werk('holz-rot', 'holz-natur'), g = gruppe(gr, 5.525, BODEN, -9.425), X = 0.975, Z = 0.525, b = 0.132;
  for (let i = 0; i < 5; i++) {
    const y = 0.01 + b / 2 + i * (b + 0.0025);
    [-1, 1].forEach(s => {
      latte(g, [-X, y, s * (Z - 0.0125)], [X, y, s * (Z - 0.0125)], b, 0.025, H, [0, 1, 0]);
      latte(g, [s * (X - 0.0125), y, 0.025 - Z], [s * (X - 0.0125), y, Z - 0.025], b, 0.025, H, [0, 1, 0]);
    });
  }
  [-1, 1].forEach(i => [-1, 1].forEach(j => latte(g, [i * (X - 0.06), TIEF, j * (Z - 0.06)], [i * (X - 0.06), 0.66, j * (Z - 0.06)], 0.07, 0.07, H)));
  kasten(g, 0.025 - X, X - 0.025, 0.07, 0.60, 0.025 - Z, Z - 0.025, werk('erde', 'lava'));       // Erde
  const f = rng(41);
  for (let i = 0; i < 12; i++) {
    const x = -0.80 + (i % 6) * 0.32 + (f() - 0.5) * 0.1, z = (i < 6 ? -0.25 : 0.25) + (f() - 0.5) * 0.12, h = 0.08 + f() * 0.09;
    blattwerk(g, x, 0.60 + h * 0.8, z, 0.15, h, 0.15, 60, 0.08, 0.04, mat('laub'), 50 + i);
  }
}

function toepfe(gr) {
  const T = mat('terrakotta'), E = werk('erde', 'lava'), L = mat('laub'), Z = mat('holz-natur');
  [[4.36, -9.60, 0.15], [4.36, -9.19, 0.13], [4.79, -8.72, 0.12], [5.15, -8.65, 0.11]].forEach(([x, z, r], i) => {
    topf(gr, x, BODEN - 0.01, z, r, 0.21, T, E);
    if (i < 2) {                                                          // kahle Bäumchen wie auf Foto 09
      rohr(gr, [[x, 0.34, z], [x + 0.02, 0.62, z - 0.01], [x - 0.01, 0.88, z]], 0.009, Z, { seiten: 5, spitz: 0.6 });
      [[0.10, 0.18, 0.04], [-0.09, 0.15, 0.05], [0.02, 0.2, -0.09]].forEach(a => rohr(gr, [[x, 0.80, z], [x + a[0], 0.80 + a[1], z + a[2]]], 0.005, Z, { seiten: 4, spitz: 0.4 }));
      blattwerk(gr, x, 0.98, z, 0.13, 0.11, 0.13, 40, 0.045, 0.016, L, 70 + i);
    } else blattwerk(gr, x, 0.47, z, 0.17, 0.15, 0.17, 130, 0.09, 0.010, L, 70 + i);    // Lavendel, Kräuter
  });
  // Topf mit Untersatz auf dem Granitband
  drehkoerper(gr, 3.25, GRANIT, -0.56, [[0, 0], [0.105, 0], [0.12, 0.025], [0.112, 0.025], [0.10, 0.012], [0, 0.012]], T, 20);
  topf(gr, 3.25, GRANIT + 0.012, -0.56, 0.135, 0.228, T, E);
  const f = rng(9);
  for (let i = 0; i < 13; i++) {                                          // kahle Zweige, Foto 06
    const w = i * 0.7 + f(), a = 0.06 + f() * 0.12, h = 0.17 + f() * 0.16;
    rohr(gr, [[3.25, 0.38, -0.56], [3.25 + Math.sin(w) * a * 0.5, 0.38 + h * 0.6, -0.56 + Math.cos(w) * a * 0.5], [3.25 + Math.sin(w) * a, 0.38 + h, -0.56 + Math.cos(w) * a]], 0.005, Z, { seiten: 4, spitz: 0.4 });
  }
}

// Olivenbäumchen: dünner Stamm, runde Krone. Vorgabe ist das am Granitband: Topf ⌀ 0,37, H 0,28; Krone ⌀ 0,50, y 0,90 bis 1,28 über dem Balkonboden.
// m: Mitte der Krone über dem Fuss; breit: ihr Radius im Vergleich zur Vorgabe; ton: Terrakottatopf ⌀ 0,32, H 0,26 auf Untersatz
function olive(g, { m = 1.09 - GRANIT, breit = 1, zweige = 54, ton = false, samen = 5 } = {}) {
  const Z = werk('rinde', 'holz-natur'), L = mat('laub'), E = ton ? Z : werk('erde', 'lava'), k = 0.17 * breit;
  if (ton) {
    drehkoerper(g, 0, 0, 0, [[0.125, 0], [0.14, 0.022], [0.128, 0.022], [0.115, 0.012]], mat('terrakotta'), 16);
    topf(g, 0, 0.01, 0, 0.16, 0.25, mat('terrakotta'), E);
  }
  else weisserTopf(g, 1, E);
  rohr(g, [[0, ton ? 0.22 : 0.24, 0], [0.015, 0.45, 0.01], [-0.01, Math.min(0.66, m - 0.18), 0], [0, m, 0]], 0.012, Z, { seiten: 6, spitz: 0.6 });
  [[0.15, 0.08, 0.06], [-0.14, 0.05, 0.10], [-0.06, 0.10, -0.15], [0.10, 0.13, -0.10], [0.02, 0.14, 0.12]].forEach(a =>
    rohr(g, [[0, m - 0.16, 0], [a[0] * 0.6 * breit, m - 0.06, a[2] * 0.6 * breit], [a[0] * breit, m + a[1] * breit, a[2] * breit]], 0.006, Z, { seiten: 4, spitz: 0.4 }));
  zweigwerk(g, 0, m, 0, 0.23 * breit, k, 0.23 * breit, zweige, 8, 0.056, 0.016, L, samen);       // dichte Krone (Foto 07)
}
function weisserTopf(g, f, E) {                  // f = 1: ⌀ 0,37, H 0,28
  drehkoerper(g, 0, 0, 0, [[0, 0], [0.11, 0], [0.165, 0.07], [0.185, 0.16], [0.175, 0.25], [0.16, 0.28], [0.145, 0.28], [0.15, 0.24]].map(p => [p[0] * f, p[1] * f]), mat('holz-weiss'), 24);
  drehkoerper(g, 0, 0, 0, [[0.155 * f, 0.24 * f], [0, 0.25 * f]], E, 12);
}

// Der grosse Olivenbaum in der Südwestecke (Skizze von Markus): Topf ⌀ 0,52, H 0,39, knorriger Stamm, fünf Äste.
// Die Krone besteht aus Büscheln an den Zweigenden und in der Mitte: ⌀ 0,90, y 0,75 bis 1,95, der Umriss ist unregelmässig und lässt Licht durch.
function oliveGross(g) {
  const Z = werk('rinde', 'holz-natur'), L = mat('laub'), gabel = [0.02, 0.80, 0.01];
  weisserTopf(g, 1.4, Z);                        // Rindenmulch statt Erde: ein Zeichenaufruf weniger
  rohr(g, [[0, 0.33, 0], [0.025, 0.48, 0.015], [-0.015, 0.64, 0.02], gabel], 0.036, Z, { seiten: 9, ecke: 0.09, spitz: 0.75 });
  const f = rng(23), aeste = [];
  for (let i = 0; i < 5; i++) {                  // Hauptäste: zuerst hinaus, dann steil hinauf
    const w = i * 1.2566 + 0.4 + (f() - 0.5) * 0.4, q = [Math.sin(w), Math.cos(w)], A = [gabel[0] + q[0] * 0.13, 0.98 + 0.05 * f(), gabel[2] + q[1] * 0.14], B = [q[0] * 0.19, 1.24 + 0.08 * f(), q[1] * 0.21], C = [q[0] * 0.15, 1.52 + 0.06 * f(), q[1] * 0.17];
    rohr(g, [[gabel[0], gabel[1] - 0.05, gabel[2]], A, B, C], 0.019, Z, { seiten: 6, ecke: 0.07, spitz: 0.35 });
    aeste.push([w, A, B, C]);
  }
  rohr(g, [[gabel[0], gabel[1] - 0.05, gabel[2]], [-0.02, 1.15, 0.02], [0.02, 1.45, -0.02], [0, 1.78, 0]], 0.020, Z, { seiten: 6, ecke: 0.08, spitz: 0.3 });
  const bueschel = [[0, 1.74, 0, 0.19], [0.03, 1.08, -0.04, 0.20], [-0.05, 1.34, 0.03, 0.21], [0.04, 1.56, 0.02, 0.21], [0.05, 1.22, 0.06, 0.20], [-0.03, 1.46, -0.07, 0.20]];           // x, y, z, Radius
  aeste.forEach(([w, A, B, C], i) => [[A, 0.27, 0.94, 0.17], [B, 0.27, 1.24, 0.19], [C, 0.20, 1.54, 0.18]].forEach(([von, r, y, gr], k) => {
    const v = w + (f() - 0.5) * 0.7 + k * 0.5, p = [Math.sin(v) * r, y + (f() - 0.5) * 0.10, Math.cos(v) * r * 1.12];
    rohr(g, [von, [(von[0] + p[0]) / 2, (von[1] + p[1]) / 2 + 0.03, (von[2] + p[2]) / 2], p], 0.007, Z, { seiten: 4, spitz: 0.4 });
    bueschel.push([...p, gr * (0.9 + 0.2 * f())]);
  }));
  bueschel.forEach(([x, y, z, r], i) => zweigwerk(g, x, y, z, r, r * 0.92, r, 15, 5, 0.054, 0.014, L, 200 + i));
}

// Schlanker Torso, Blick nach Osten zum Sitzplatz: unten schmal, am breitesten unter der Schulter, der geneigte Kopf wächst
// ohne Hals aus dem Rücken; nur vorn eine Kerbe unter dem Kinn (Foto 06). Ringe [y, rx, rz, vx]
function skulptur(g) {
  const n = 18;
  const ring = ([y, rx, rz, vx]) => { const R = []; for (let k = 0; k < n; k++) { const w = k / n * 2 * Math.PI; R.push([vx + Math.sin(w) * rx, y, Math.cos(w) * rz]); } return R; };
  haut(g, [[TIEF, 0.044, 0.046, 0], [0.11, 0.050, 0.056, 0], [0.25, 0.067, 0.076, 0.004], [0.37, 0.081, 0.094, 0.002], [0.48, 0.089, 0.106, 0], [0.55, 0.087, 0.104, -0.004], [0.61, 0.078, 0.088, -0.013], [0.66, 0.067, 0.070, -0.025],
    [0.695, 0.063, 0.063, -0.032], [0.725, 0.069, 0.064, -0.027], [0.76, 0.079, 0.066, -0.019], [0.79, 0.078, 0.064, -0.021], [0.82, 0.067, 0.056, -0.030], [0.845, 0.047, 0.040, -0.042], [0.86, 0.016, 0.014, -0.050]].map(ring), mat('stein-weiss'));
}

function leuchtstab(g) {                         // schwarze Drähte mit acht weissen Kugeln, ohne Licht
  const S = mat('schwarz-matt'), W = mat('holz-weiss');
  rohr(g, [[0, TIEF, 0], [0, 0.22, 0]], 0.004, S, { seiten: 4 });
  for (let i = 0; i < 8; i++) {
    const w = i / 8 * 2 * Math.PI, a = 0.09 + 0.05 * (i % 3), h = 0.45 - 0.035 * (i % 3), e = [Math.sin(w) * a, h - 0.01, Math.cos(w) * a];
    rohr(g, [[0, 0.21, 0], [e[0] * 0.45, 0.21 + (h - 0.21) * 0.75, e[2] * 0.45], e], 0.0022, S, { seiten: 3 });
    kugel(g, ...e, 0.01, 0.01, 0.01, W, 7);
  }
}

// Mobile aus drei Segeln an der Westwand des Reduits (Foto 09)
function segel(gr) {
  const x = TER.reduit[0] - 0.02, S = mat('schwarz-matt'), W = mat('stein-weiss'), segel = (z, y, b, h, m) => prisma(gr, [[z - b / 2, y], [z, y + 0.02], [z + b / 2, y], [z + 0.012, y + h], [z - 0.012, y + h]], 'x', x - 0.004, x + 0.004, m, 0);
  segel(-6.89, 1.42, 0.21, 0.25, W); segel(-6.98, 0.99, 0.15, 0.19, W); segel(-6.77, 1.17, 0.13, 0.14, mat('gasflasche-gruen'));
  [[-6.89, 1.93, -6.89, 1.66], [-6.98, 1.42, -6.98, 1.17], [-6.77, 1.42, -6.77, 1.30]].forEach(([a, b, c, d]) => rohr(gr, [[x, b, a], [x, d, c]], 0.0025, S, { seiten: 3 }));
}

// Rote Gräser. Im Südwesten am Westgeländer ein geschlossener Bestand (Fotos 06 und 07), nördlich davon breite Horste mit Sedum dazwischen
// (Fotos 04 und 12), dazu einige kleine am Granitband und sechs im weissen Kies am Nordgeländer. Um die Skulptur bleibt frei.
// Im Spiegelbild der Fenster fehlen sie (render/spiegel.js).
const HORSTE = [                                 // x, z, Radius, Höhe
  [2.02, -2.28, 0.27, 0.58], [2.34, -1.36, 0.15, 0.44], [1.72, -3.42, 0.27, 0.57], [0.62, -4.28, 0.30, 0.60], [0.98, -4.10, 0.24, 0.55],
  [2.46, -3.72, 0.17, 0.46], [1.86, -4.62, 0.25, 0.53], [0.24, -4.86, 0.24, 0.55], [1.22, -5.62, 0.15, 0.43], [0.18, -5.60, 0.18, 0.47],
  [3.42, -1.12, 0.12, 0.42], [3.34, -2.86, 0.17, 0.50], [3.46, -4.22, 0.10, 0.36], [3.36, -5.34, 0.14, 0.44], [3.44, -6.68, 0.12, 0.40],
  [0.95, -9.94, 0.11, 0.35], [1.75, -9.90, 0.10, 0.32], [2.60, -9.96, 0.12, 0.37], [3.35, -9.92, 0.10, 0.33], [6.95, -9.95, 0.11, 0.36], [7.75, -9.90, 0.10, 0.33]
];
function bestand() {                             // überlappende Büschel, versetzte Reihen; der Rand zum Sedum verläuft unregelmässig
  const f = rng(77), liste = [], A = 0.32;
  for (let i = 0; i < 7; i++) for (let k = 0; k < 6; k++) {
    const x = 0.12 + (k + (i % 2) * 0.5) * A + (f() - 0.5) * 0.14, z = -1.16 - i * A + (f() - 0.5) * 0.14, rand = 1.50 + 0.22 * Math.sin(i * 1.9);
    if (x < rand && Math.hypot(x + 0.07, z + 3.50) > 0.42) liste.push([x, z, 0.23, 0.50 + 0.14 * f()]);
  }
  return liste;
}
function graeser(gr) {
  const g = grasbueschel(gr, bestand().concat(HORSTE).map(([x, z, r, h]) => ({ x, y: BODEN - 0.02, z, r, h, n: Math.round(1650 * r * r) + 28 })), mat('graeser'));
  g.userData.ohneSpiegel = true;
}

// Blüte des Sedums: Kärtchen mit Dolden 4 bis 6 cm über den Blättchen, dicht, wo auch das Material des Bodens blüht (bluetenanteil()).
// Frei bleiben Trittplatten, Lava, Kies, Hochbeet und Töpfe, das Innere der Grasbüschel und eine Handbreit am Rand.
const KARTE = 0.13;                              // Kantenlänge, 4 Felder
function sedumblueten(gr) {
  const { wX: W, nZ: N, plantX: X, plantS: S, plantN: PN, splittN, lava: L, tritte } = TER, f = rng(83), gras = bestand().concat(HORSTE), liste = [], w = KARTE * 0.72;
  const frei = (x, z) => {
    if (z < N + splittN + 0.20 || Math.hypot(x - L.x, z - L.z) < L.r + 0.16) return false;
    if (z > (x > X - 0.07 ? PN : S) - 0.07) return false;
    if (x > 4.05 && x < 6.62 && z < -8.55) return false;                  // Hochbeet, Töpfe
    if (tritte.some(t => Math.abs(t[0] - x) < 0.26 && Math.abs(t[1] - z) < 0.21)) return false;
    const kahl = smooth(-6.2, -7.4, z) * smooth(5.2, 3.9, x) * (0.5 + 0.5 * Math.sin(x * 4.3 + 1.2 + Math.sin(z * 2.1)) * Math.sin(z * 5.2 + x));        // Kiesflecken: dieselbe Formel wie begruenung() in terrasse.js
    if (kahl > 0.5) return false;
    return !gras.some(([gx, gz, r]) => Math.hypot(gx - x, gz - z) < r * 0.85);
  };
  for (let z = N; z < S; z += w) for (let x = W + 0.08; x < DIM.aptX - 0.08; x += w) {
    const px = x + (f() - 0.5) * 0.09, pz = z + (f() - 0.5) * 0.09, a = bluetenanteil(px, pz), hoch = f(), dreh = f(), neig = [f() - 0.5, f() - 0.5];
    if (a > 0.2 && frei(px, pz)) liste.push({ x: px, y: gruenY(px, pz) + 0.038 + 0.024 * hoch, z: pz, dreh: dreh * 6.2832, neig: neig.map(v => v * 0.3), dichte: Math.min(7, 1 + Math.floor(a * 7)) });
  }
  bluetenkarten(gr, liste, KARTE, mat('sedumbluete')).userData.ohneSpiegel = true;
}
