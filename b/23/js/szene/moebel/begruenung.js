// Begrünung: Feuerschale, Gartenbank, Töpfe, vier Olivenbäume, Blutgras, Teppich aus Hauswurz, Pflanzen im Steingarten
// (docs/aufnahme/winter-2026.md, Abschnitte 3.4 bis 3.6; docs/TERRASSE-AUFBAU.md, Abschnitt 3; Entscheide 63, 66, 67, 69). Die Figuren stehen in
// figuren.js, die Solarlichter in solar.js. Boden, Steingarten und Trittplatten baut terrasse.js. Hier ist Sommer.
import { DIM, TER, gruenY, kiesAbstand, sedumWaechst } from '../../masse.js';
import { rng } from '../../helfer.js';
import { PFLANZE, mat, teppich } from '../../material/index.js';
import * as figuren from './figuren.js';
import * as solar from './solar.js';
import { blaetter, bluetenkarten, drehkoerper, grasbueschel, gruppe, haut, kasten, kugel, latte, prisma, rohr, topf, werk, zweigwerk } from './werkzeug.js';

const GRANIT = 0.18, ERDE = 0.158;               // Oberkante des Betonbands, der Erde am Nordgeländer
const TIEF = -0.03;                              // so tief stecken Füsse im Bewuchs, damit nichts schwebt

export function baue(gr) {
  const [fx, , fz] = TER.feuer, { y: rand, dreh } = TER.schale;
  feuerschale(gruppe(gr, fx, rand - 0.50, fz, dreh * Math.PI / 180));
  gartenbank(gruppe(gr, 0.17, gruenY(0.3, -8.65), -8.65, Math.PI / 2));   // Rücken zum Westgeländer, Blick nach Osten zu Schale und Wohnung
  toepfe(gr);
  olive(gruppe(gr, -0.12, GRANIT, -0.55));
  // Drei in der Südwestecke des Balkonstreifens, mit eigenen Netzen: In einem mit dem Garten zusammen würde vom Balkon aus beides gezeichnet,
  // sobald eines im Bild ist. Im Spiegelbild sind sie dabei: Das Glas der Tür zur Terrasse zeigt genau diese Ecke
  const ecke = gruppe(gr, 0, 0, 0);
  ecke.userData.teil = 'oliven';
  olive(gruppe(ecke, 0.14, 0, 1.93, 2.1), { m: 0.90, breit: 1.12, zweige: 38, ton: true, samen: 11 });
  oliveGross(gruppe(ecke, 0.27, 0, 1.16));
  olive(gruppe(ecke, 0.14, 0, 0.31, 4.0), { m: 1.15, breit: 0.95, zweige: 36, ton: true, samen: 17 });
  figuren.baue(gr);
  solar.baue(gr);
  segel(gr);
  blutgras(gr);
  steingarten(gr);
  karten(gr);
}

// Rand auf TER.schale, hier y 0,50; Schale 8 cm tief, Fuss als Pyramidenstumpf 0,45 → 0,36, seine Kante steckt im Bewuchs. Flammen und Glut
// zeichnet render/licht.js.
function feuerschale(g) {
  const C = mat('corten'), S = mat('schwarz-rau'), k = 0.008, { rand: r, fuss } = TER.schale;
  const q = (a, y) => [[-a + k, a], [a - k, a], [a, a - k], [a, k - a], [a - k, -a], [k - a, -a], [-a, k - a], [-a, a - k]].map(p => [p[0], y, p[1]]);      // Kanten 8 mm gebrochen
  haut(g, [q(fuss / 2, 0.18), q(0.180, 0.440)], C);
  drehkoerper(g, 0, 0, 0, [[0.10, 0.412], [0.20, 0.442], [r, 0.494], [r, 0.50], [r - 0.008, 0.50], [0.20, 0.452], [0.10, 0.424], [0, 0.42]], C, 36);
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
  scheit([-0.12, 0.47, -0.12], [0.12, 0.485, 0.13], 0.030, R);
}

// Dreisitzer, 1,60 × 0,65 × 1,00: 17 senkrechte Latten, Oberholz leicht gewölbt, Sitz vorn geschwungen, breite, nach innen gebogene Armlehnen
// (w05, w07). Unter jedem Fuss eine kleine Betonplatte
function gartenbank(g) {
  const H = mat('holz-bank'), X = 0.765, stein = mat('figurenstein');
  [-1, 1].forEach(s => {
    const x = s * X, y0 = 0.012;
    latte(g, [x, y0, 0.265], [x, 0.655, 0.265], 0.062, 0.062, H);
    latte(g, [x, y0, -0.235], [x, 0.43, -0.215], 0.062, 0.062, H);
    latte(g, [x, 0.41, -0.214], [x, 0.985, -0.322], 0.062, 0.052, H);
    latte(g, [x, 0.375, -0.20], [x, 0.375, 0.25], 0.085, 0.036, H, [0, 1, 0]);
    latte(g, [x, 0.14, -0.21], [x, 0.14, 0.25], 0.045, 0.030, H, [0, 1, 0]);
    prisma(g, [[-0.035, -0.27], [0.035, -0.27], [0.042, 0.05], [0.050, 0.20], [0.046, 0.30], [0.020, 0.345], [-0.030, 0.345], [-0.068, 0.30], [-0.070, 0.20], [-0.042, 0.05]].map(([a, z]) => [x + s * a, z]), 'y', 0.655, 0.683, H, 0.004);
    [0.265, -0.235].forEach(z => figuren.stein(kasten(g, x - 0.09, x + 0.09, -0.03, y0, z - 0.09, z + 0.09, stein, 0), 2));
  });
  latte(g, [-X, 0.375, 0.262], [X, 0.375, 0.262], 0.085, 0.030, H, [0, 1, 0]);
  latte(g, [-X, 0.14, 0.02], [X, 0.14, 0.02], 0.045, 0.030, H, [0, 1, 0]);
  [[0.265, 0.436], [0.185, 0.444], [0.105, 0.441], [0.025, 0.434], [-0.055, 0.427], [-0.135, 0.422]].forEach(([z, y]) => latte(g, [-0.735, y - 0.010, z], [0.735, y - 0.010, z], 0.068, 0.020, H, [0, 0, 1]));
  latte(g, [-X, 0.490, -0.232], [X, 0.490, -0.232], 0.060, 0.030, H, [0, 1, 0]);
  const oben = x => 0.935 + 0.040 * (1 - (x / X) ** 2), tief = y => -0.214 - (y - 0.41) * 0.188, ring = x => { const y = oben(x), z = tief(y); return [[x, y - 0.042, z - 0.018], [x, y - 0.042, z + 0.018], [x, y + 0.040, z + 0.013], [x, y + 0.046, z], [x, y + 0.040, z - 0.020]].reverse(); };
  haut(g, Array.from({ length: 9 }, (_, i) => ring(-X + i * X / 4)), H);
  for (let i = 0; i < 17; i++) { const x = -0.688 + i * 0.086, y = oben(x) - 0.035; latte(g, [x, 0.510, tief(0.510)], [x, y, tief(y)], 0.052, 0.014, H, undefined, 0); }
}

// Schwarze Töpfe an beiden Enden der Bank, der Lavendel auf den dunklen Platten im Nordosten (Entscheid 63)
function toepfe(gr) {
  const S = mat('schwarz-rau'), T = mat('terrakotta'), E = mat('erde'), Z = werk('rinde', 'holz-natur'), f = rng(9);
  const sued = gruppe(gr, 0.02, gruenY(0.02, -7.48), -7.48), nord = gruppe(gr, 0, gruenY(0, -10), -10), ost = gruppe(gr, 7.47, TER.dunkelY, -9.89);

  // Süd: Strauch mit dunkelroten Blättern, bis y 1,25
  topf(sued, 0, 0, 0, 0.155, 0.25, S, E);
  const rot = [];
  for (let i = 0; i < 9; i++) {
    const w = i * 2.4 + f(), aus = 0.07 + 0.15 * f(), h = 0.62 + 0.42 * f(), P = t => [Math.sin(w) * aus * (0.15 + t * t * 0.85), 0.20 + (h - 0.20) * t, Math.cos(w) * aus * (0.15 + t * t * 0.85)];
    rohr(sued, [0, 0.35, 0.7, 1].map(P), 0.006, Z, { seiten: 4, spitz: 0.4 });
    for (let k = 0; k < 15; k++) { const t = 0.30 + 0.70 * (k + f()) / 15, a = k * 2.4 + i, d = [Math.sin(a), 0.35 + 0.5 * f(), Math.cos(a)]; rot.push({ p: P(Math.min(t, 1)), r: d, l: 0.055 + 0.025 * f(), b: 0.034, n: [d[0], 0.9, d[2]], hell: 0.45 + 0.55 * t }); }
  }
  blaetter(sued, rot, PFLANZE.rot);

  // Nord: junges Laubbäumchen, 1,10 m
  topf(nord, 0, 0, 0, 0.19, 0.25, S, E);
  const stamm = [[0, 0.20, 0], [0.01, 0.45, 0.005], [-0.005, 0.70, 0.01], [0.005, 1.04, 0]];
  rohr(nord, stamm, 0.011, Z, { seiten: 6, spitz: 0.45 });
  const laub = [];
  for (let i = 0; i < 13; i++) {
    const t = i / 12, y = 0.48 + 0.50 * t, w = i * 2.4, l = 0.24 * (1 - 0.65 * t) + 0.05 * f(), e = s => [Math.sin(w) * l * s, y + 0.55 * l * s, Math.cos(w) * l * s];
    rohr(nord, [e(0), e(1)], 0.004, Z, { seiten: 3, spitz: 0.4 });
    for (let k = 0; k < 13; k++) { const a = f() * 6.28, d = [Math.sin(a), 0.1 + 0.5 * f(), Math.cos(a)]; laub.push({ p: e(0.25 + 0.75 * (k + f()) / 13), r: d, l: 0.055 + 0.025 * f(), b: 0.036, n: [Math.sin(w) + d[0], 1.1, Math.cos(w) + d[2]], hell: 0.55 + 0.45 * f() }); }
  }
  blaetter(nord, laub, PFLANZE.gruen);

  // Nordost: grosser Topf mit breitem Rand und Untersatz, Lavendel
  drehkoerper(ost, 0, 0, 0, [[0.205, 0], [0.25, 0.055], [0.25, 0.06], [0.238, 0.06], [0.195, 0.012], [0, 0.012]], T, 24);
  drehkoerper(ost, 0, 0.012, 0, [[0.192, 0], [0.214, 0.31], [0.255, 0.318], [0.265, 0.332], [0.262, 0.350], [0.250, 0.358], [0.232, 0.356], [0.214, 0.30]], T, 24);
  drehkoerper(ost, 0, 0, 0, [[0.218, 0.325], [0, 0.340]], E, 12);
  const kraut = [], blau = [];
  for (let i = 0; i < 150; i++) {
    const w = i * 2.39996, q = Math.sqrt((i + 0.5) / 150), neig = 0.62 * q, d = [Math.sin(w) * neig, 1, Math.cos(w) * neig], p = [Math.sin(w) * q * 0.17, 0.325, Math.cos(w) * q * 0.17], l = 0.17 + 0.06 * f();
    kraut.push({ p, r: d, l, b: 0.022, n: [d[0], 0.6, d[2]], hell: 0.35 + 0.5 * f() });
    if (i % 2) continue;
    const h = 0.30 + 0.09 * f() - 0.07 * q, k = Math.hypot(...d), e = d.map((v, j) => p[j] + v / k * (h - 0.075));
    kraut.push({ p: e.map((v, j) => v - d[j] / k * 0.12), r: d, l: 0.14, b: 0.006, n: [d[0], 0.6, d[2]], hell: 0.8 });
    for (const s of [0, 1]) blau.push({ p: e, r: d, l: 0.075, b: 0.018, n: [d[0] + s - 0.5, 0.8, d[2]], hell: 0.75 + 0.25 * f() });
  }
  blaetter(ost, kraut, PFLANZE.graugruen); blaetter(ost, blau, PFLANZE.violett);
}

// Olivenbäumchen: dünner Stamm, runde Krone. Vorgabe ist das am Granitband: Topf ⌀ 0,37, H 0,28; Krone ⌀ 0,50, y 0,90 bis 1,28 über dem Balkonboden.
// m: Mitte der Krone über dem Fuss; breit: ihr Radius im Vergleich zur Vorgabe; ton: Terrakottatopf ⌀ 0,32, H 0,26 auf Untersatz
function olive(g, { m = 1.09 - GRANIT, breit = 1, zweige = 54, ton = false, samen = 5 } = {}) {
  const Z = werk('rinde', 'holz-natur'), L = mat('laub'), E = ton ? Z : mat('erde'), k = 0.17 * breit;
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

// Der grosse Olivenbaum in der Südwestecke (Skizze des Bauherrn): Topf ⌀ 0,52, H 0,39, knorriger Stamm, fünf Äste.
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

// Mobile aus drei Segeln an der Westwand des Reduits (Foto 09). Auf den Winterfotos fehlt es, im Sommerbild hängt es wieder (Entscheid 76)
function segel(gr) {
  const x = TER.reduit[0] - 0.02, S = mat('schwarz-matt'), W = mat('holz-weiss'), segel = (z, y, b, h, m) => prisma(gr, [[z - b / 2, y], [z, y + 0.02], [z + b / 2, y], [z + 0.012, y + h], [z - 0.012, y + h]], 'x', x - 0.004, x + 0.004, m, 0);
  segel(-6.89, 1.42, 0.21, 0.25, W); segel(-6.98, 0.99, 0.15, 0.19, W); segel(-6.79, 1.17, 0.13, 0.14, mat('laub'));
  [[-6.89, 1.93, -6.89, 1.66], [-6.98, 1.42, -6.98, 1.17], [-6.79, 1.42, -6.79, 1.30]].forEach(([a, b, c, d]) => rohr(gr, [[x, b, a], [x, d, c]], 0.0025, S, { seiten: 3 }));       // das grüne hängt an der Spitze des grossen
  rohr(gr, [[TER.reduit[0] + 0.005, 1.93, -6.89], [x - 0.006, 1.93, -6.89]], 0.004, S, { seiten: 4 });      // Stift in der Wand, daran hängt der oberste Stab
}

// Japanisches Blutgras (Entscheid 66), 0,40 bis 0,60 m hoch: fünf Felder am Westgeländer mit Hauswurz dazwischen (Umrisse aus der Aufnahme, Abschnitt 3.6)
// und eine lockere Reihe hinter dem Steingarten (w22). Der Vogel steckt bis zum unteren Drittel darin, Schnecke und Frosch stehen frei vor ihren Feldern.
// Im Spiegelbild der Fenster fehlt es (render/spiegel.js).
const FELDER = [
  [[-0.30, -0.95], [1.30, -0.95], [1.75, -1.30], [1.85, -1.85], [1.50, -2.30], [1.45, -3.00], [1.10, -3.70], [-0.25, -3.20]],                // A
  [[1.95, -2.50], [3.10, -2.50], [3.45, -2.85], [3.35, -3.30], [2.70, -3.45], [1.95, -3.05]],                                               // B
  [[0.40, -3.80], [1.00, -3.75], [1.30, -3.95], [1.25, -4.60], [1.10, -4.90], [0.45, -5.20], [-0.10, -5.20], [-0.15, -4.60]],                 // C
  [[0.10, -5.60], [0.80, -5.45], [1.25, -5.70], [1.25, -6.20], [0.80, -6.50], [0.10, -6.30]],                                               // D
  [[0.10, -6.60], [0.70, -6.55], [0.90, -6.90], [0.60, -7.25], [0.10, -7.20]]                                                               // E
];
const REIHE = [                                  // hinter dem Steingarten und an seiner Ostseite: x, z, Radius, Höhe
  [3.46, -10.08, 0.13, 0.40], [3.74, -10.08, 0.17, 0.44], [4.02, -10.03, 0.16, 0.48], [4.34, -10.03, 0.20, 0.50], [4.65, -10.07, 0.18, 0.48], [4.92, -10.06, 0.15, 0.45], [5.17, -10.08, 0.15, 0.44],
  [5.60, -10.04, 0.17, 0.48], [6.09, -9.99, 0.25, 0.55], [6.56, -10.05, 0.18, 0.50], [6.68, -9.62, 0.13, 0.42]
];
function amRand(P, x, z) {                       // Abstand zum Umriss, positiv = darin
  let d = Infinity, drin = false;
  P.forEach(([ax, az], i) => {
    const [bx, bz] = P[(i + 1) % P.length], ux = bx - ax, uz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - t * ux, z - az - t * uz));
    if (az > z !== bz > z && x < (z - az) / uz * ux + ax) drin = !drin;
  });
  return drin ? d : -d;
}
const BUESCHEL = (() => {                        // Büschel in versetzten Reihen; der Rand der Felder bleibt unregelmässig
  const f = rng(77), liste = [], [vogel, frosch, schnecke] = figuren.FIGUREN;
  FELDER.forEach((P, feld) => {
    const A = feld < 2 ? 0.235 : 0.27, xs = P.map(p => p[0]), zs = P.map(p => p[1]);
    for (let z = Math.min(...zs), i = 0; z < Math.max(...zs); z += A * 0.87, i++) for (let x = Math.min(...xs) + (i % 2) * A / 2; x < Math.max(...xs); x += A) {
      const px = x + (f() - 0.5) * 0.12, pz = z + (f() - 0.5) * 0.12, r = 0.155 + 0.045 * f(), h = 0.47 + 0.13 * f();
      if (amRand(P, px, pz) < 0.10 || Math.hypot(px - vogel.x, pz - vogel.z) < 0.07 + r) continue;
      if ([...frosch.frei, ...schnecke.frei].some(([fx, fz, fr]) => Math.hypot(px - fx, pz - fz) < fr + r * 0.9)) continue;
      liste.push([px, pz, r, h]);
    }
  });
  return liste;
})();
function blutgras(gr) {                          // hinten am Westgeländer etwas dünner, dort steht das übrige Gras davor
  const liste = BUESCHEL.map(([x, z, r, h]) => ({ x, y: gruenY(x, z) - 0.02, z, r, h, n: Math.round((x < 0.45 ? 1250 : 1700) * r * r) + 12, breit: 1.35, triebe: 52 })).concat(REIHE.map(([x, z, r, h]) => ({ x, y: ERDE - 0.02, z, r, h, n: Math.round(2300 * r * r) + 26 })));
  grasbueschel(gr, liste, mat('graeser')).userData.ohneSpiegel = true;
}

// Im Steingarten (w08, w22): sechs flache Kissen zwischen den Kieseln und ein farnartig feiner Bodendecker in der Nordostecke
function steingarten(gr) {
  const f = rng(19), gruen = [], grau = [];
  [[4.26, -8.69, 0.14, 0.10], [4.66, -8.91, 0.17, 0.13], [5.11, -8.79, 0.12, 0.05], [5.69, -8.93, 0.155, 0.13], [4.91, -9.57, 0.12, 0.08], [6.01, -9.28, 0.18, 0.16]].forEach(([x, z, r, h], i) => {
    const kern = kugel(gr, x, TER.kiesY - 0.01, z, r * 0.84, h * 0.80, r * 0.84, mat('graeser'), 10), uv = kern.geometry.attributes.uv;      // dicht: innen dunkelgrün
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % 3 === 2 ? PFLANZE.graugruen : PFLANZE.gruen) + 50, 0.02);
    kern.userData.ohneSpiegel = true;
    const n = Math.round(3600 * r * r + 25), ziel = i % 3 === 2 ? grau : gruen;
    for (let k = 0; k < n; k++) {
      const w = k * 2.39996, q = Math.sqrt((k + 0.5) / n), hoch = Math.sqrt(Math.max(0, 1 - q * q)), s = Math.sin(w), c = Math.cos(w), uneben = 0.85 + 0.25 * f();
      ziel.push({ p: [x + s * q * r * uneben, TER.kiesY - 0.012 + hoch * h * 0.8, z + c * q * r * uneben], r: [s * (0.3 + q) + (f() - 0.5) * 1.1, 0.55 - 0.35 * q, c * (0.3 + q) + (f() - 0.5) * 1.1], l: 0.036 + 0.016 * f(), b: 0.021, n: [s * q, 0.4 + hoch, c * q], hell: 0.15 + 0.45 * hoch * f() + 0.2 * f() });
    }
  });
  for (let i = 0, n = 0; i < 500 && n < 80; i++) {                        // feine Wedel
    const x = 6.12 + 0.74 * f(), z = -10.02 + 0.80 * f();
    if (kiesAbstand(x, z) < 0.02) continue;
    n++;
    for (let k = 0; k < 7; k++) { const w = k * 0.898 + i, d = [Math.sin(w), 0.5 + 0.5 * f(), Math.cos(w)]; gruen.push({ p: [x + 0.02 * d[0], ERDE, z + 0.02 * d[2]], r: d, l: 0.055 + 0.03 * f(), b: 0.016, n: [d[0] * 0.5, 1, d[2] * 0.5], hell: 0.35 + 0.6 * f() }); }
  }
  blaetter(gr, gruen, PFLANZE.gruen); blaetter(gr, grau, PFLANZE.graugruen);
}

// Der Teppich, was über den Boden ragt: Kärtchen mit Rosetten der Hauswurz auf den Polstern, 1 bis 3 cm hoch, und mit gelben Dolden auf wenigen
// Inseln, 4 bis 6 cm. Wo was wächst, sagt teppich() in material/index.js. Frei bleibt alles, wo sedumWaechst() in masse.js Nein sagt, der Platz der
// Figuren und Töpfe, das Innere der Grasbüschel und eine Handbreit am Rand.
const KARTE = 0.13;                              // Kantenlänge, 4 Felder
function karten(gr) {
  const { wX: W, nZ: N, plantS: S } = TER, f = rng(83), liste = [], w = KARTE * 0.72;
  const besetzt = figuren.FIGUREN.flatMap(e => e.frei).concat([[0.02, -7.48, 0.14], [0, -10, 0.17]]);
  const frei = (x, z) => z < S - 0.07 && sedumWaechst(x, z, 0.03) && !besetzt.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.05) && !BUESCHEL.some(([gx, gz, r]) => Math.hypot(gx - x, gz - z) < r * 0.85);
  for (let z = N; z < S; z += w) for (let x = W + 0.08; x < DIM.aptX - 0.08; x += w) {
    const px = x + (f() - 0.5) * 0.09, pz = z + (f() - 0.5) * 0.09, T = teppich(px, pz), hoch = f(), dreh = f() * 6.2832, neig = [f() - 0.5, f() - 0.5].map(v => v * 0.3), los = f();
    if (!frei(px, pz)) continue;
    const y = gruenY(px, pz);
    if (T.gelb > 0.2) liste.push({ x: px, y: y + 0.038 + 0.024 * hoch, z: pz, dreh, neig, dichte: Math.min(7, 1 + Math.floor(T.gelb * 7)) });
    else if (T.insel < 0.3 && T.offen < 0.4 && T.polster + 0.25 * los > 0.55) liste.push({ x: px, y: y + 0.016 + 0.018 * hoch + 0.02 * Math.max(0, T.polster - 0.5), z: pz, dreh, neig, dichte: 4 + Math.floor(los * 4), wurz: true });
  }
  bluetenkarten(gr, liste, KARTE, mat('sedumbluete')).userData.ohneSpiegel = true;
}
