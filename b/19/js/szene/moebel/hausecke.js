// Hausecke: Gasgrill, zwei Klapptische mit Pizzaöfen und zwei schwarze Schränke in einer Reihe an der Hausseite, dazu die Fussmatten
// vor dem ersten Fenster und vor der Tür zur Terrasse.
// Plätze und Masse: docs/aufnahme/winter-2026.md, Abschnitt 3.1, und docs/TERRASSE-AUFBAU.md, Abschnitt 3. Keine Schrift auf Geräten und Flaschen.
import { TER, tuerMitte } from '../../masse.js';
import { mat } from '../../material/index.js';
import { bildort } from '../../material/farbtafel.js';
import { zylinder } from '../bausteine.js';
import { drehkoerper, faerbe, gruppe, haut, kasten, latte, lattenfeld, prisma, rohr, rundeck, tuch } from './werkzeug.js';

const bunt = () => mat('farbtafel');

export function baue(gr) {
  grill(gr);
  ofen2(gr);
  ofen1(gr);
  schrank(gr, 9.42, 1);
  schrank(gr, 10.02, -1);
  matte(gr);
  matteTerrasse(gr);
}

// Wagen x 7,14 bis 7,68, Ablage im Osten bis 8,04, Front nach Süden (w02, w14, w15)
function grill(gr) {
  const S = mat('schwarz-matt'), E = mat('edelstahl'), x0 = 7.14, x1 = 7.68, z0 = 0.21, z1 = 0.71;
  [x0 + 0.02, x1 - 0.02].forEach((x, i) => [z0 + 0.02, z1 - 0.02].forEach(z => kasten(gr, x - 0.016, x + 0.016, i ? 0.06 : 0, 0.66, z - 0.016, z + 0.016, S)));
  kasten(gr, x0 + 0.03, x1 - 0.03, 0.14, 0.64, z1 - 0.030, z1 - 0.016, S);             // Tür an der Front
  // Boden mit rundem Ausschnitt: ein Rahmen aus vier Leisten und ein Ring
  [[x0, x1, z0, z0 + 0.07], [x0, x1, z1 - 0.07, z1], [x0, x0 + 0.08, z0 + 0.07, z1 - 0.07], [x1 - 0.08, x1, z0 + 0.07, z1 - 0.07]].forEach(([a, b, c, d]) => kasten(gr, a, b, 0.105, 0.125, c, d, S, 0));
  drehkoerper(gr, (x0 + x1) / 2, 0, (z0 + z1) / 2, [[0.165, 0.112], [0.205, 0.112], [0.205, 0.128], [0.165, 0.128], [0.165, 0.112]], S, 16);
  [z0 + 0.04, z1 - 0.04].forEach(z => {                                   // Räder im Osten
    const rad = zylinder(gr, x1 + 0.005, 0.075, z, 0.075, 0.075, 0.03, S, 16); rad.rotation.x = Math.PI / 2;
    const nabe = zylinder(gr, x1 + 0.005, 0.075, z, 0.028, 0.028, 0.036, E, 8); nabe.rotation.x = Math.PI / 2;
  });
  kasten(gr, x0, x1, 0.66, 0.85, z0, z1, S);                              // Kasten
  prisma(gr, [[z1, 0.665], [z1 + 0.03, 0.675], [z1 + 0.015, 0.85], [z1, 0.85]], 'x', x0, x1, S);                 // Bedienfeld, leicht geneigt
  [7.21, 7.32, 7.43, 7.60].forEach(x => {
    const k = zylinder(gr, x, 0.755, z1 + 0.042, 0.025, 0.028, 0.035, E, 14); k.rotation.x = Math.PI / 2 - 0.09;
    kasten(gr, x - 0.004, x + 0.004, 0.740, 0.770, z1 + 0.05, z1 + 0.064, E, 0);
  });
  // Haube: vorn eine steile Lippe, dann ein flacher Bogen, höchster Punkt weit hinten, dort rund hinunter
  const haube = [[0.708, 0.855], [0.700, 0.905], [0.645, 0.960], [0.575, 1.010], [0.50, 1.047], [0.425, 1.070], [0.35, 1.08], [0.29, 1.070], [0.245, 1.035], [0.222, 0.98], [0.215, 0.855]];
  prisma(gr, haube, 'x', x0 + 0.025, x1 - 0.025, S);
  [[x0 + 0.008, x0 + 0.028], [x1 - 0.028, x1 - 0.008]].forEach(q => prisma(gr, haube.map(p => [0.462 + (p[0] - 0.462) * 1.01, 0.855 + (p[1] - 0.855) * 1.02]), 'x', q[0], q[1], S));   // Wangen
  rohr(gr, [[7.21, 0.885, 0.700], [7.21, 0.90, 0.765], [7.61, 0.90, 0.765], [7.61, 0.885, 0.700]], 0.011, E, { seiten: 8, ecke: 0.03 });
  const t = drehkoerper(gr, 7.41, 0.984, 0.612, [[0.036, 0], [0.036, 0.012], [0.028, 0.016], [0, 0.016]], E, 16); t.rotation.x = 0.62;                       // Thermometer
  const z = drehkoerper(gr, 7.41, 0.998, 0.622, [[0.024, 0], [0.024, 0.0015], [0, 0.0015]], S, 12); z.rotation.x = 0.62;
  kasten(gr, x1, 8.04, 0.775, 0.80, z0 + 0.01, z1 - 0.01, S);             // Ablage im Osten
  kasten(gr, x1, 8.04, 0.72, 0.776, z1 - 0.025, z1 - 0.01, S);
  kasten(gr, 7.72, 7.99, 0.80, 0.806, z0 + 0.06, z1 - 0.10, S);           // Deckel des Seitenbrenners
  [z0 + 0.05, z1 - 0.06].forEach(q => rohr(gr, [[x1, 0.60, q], [7.96, 0.776, q]], 0.009, S));
}

// Gasflasche mit Fussring, Schulter und offenem Kragen
function flasche(gr, x, y, z, r, h, farbe) {
  const s = h / 0.5, F = bunt(), S = mat('schwarz-matt');
  faerbe(drehkoerper(gr, x, y, z, [[r * 0.86, 0], [r * 0.90, 0.008 * s], [r * 0.90, 0.04 * s], [r * 0.86, 0.05 * s], [r, 0.075 * s], [r, 0.31 * s], [r * 0.92, 0.355 * s], [r * 0.66, 0.39 * s], [0.02, 0.405 * s]], F, 18), farbe);
  for (let i = 0; i < 6; i++) kasten(gruppe(gr, x, y, z, i * 1.047 + 0.3), -0.022, 0.022, 0.016 * s, 0.034 * s, r * 0.86, r * 0.905, S, 0);                // Schlitze im Fussring
  // Kragen: offener Ring auf drei breiten Stegen, dazwischen sieht man das Ventil
  const ort = (w, q, b) => [x + Math.sin(w) * r * b, y + q * s, z + Math.cos(w) * r * b];
  faerbe(rohr(gr, Array.from({ length: 12 }, (_, i) => ort(i / 12 * 6.2832, 0.49, 0.62)), 0.010, F, { zu: true, seiten: 5 }), farbe);
  [0.5, 2.6, 4.7].forEach(w => faerbe(tuch(gr, [ort(w - 0.35, 0.37, 0.68), ort(w + 0.35, 0.37, 0.68), ort(w + 0.35, 0.49, 0.62), ort(w - 0.35, 0.49, 0.62)], [[0, 0], [0, 0], [0, 0], [0, 0]], F), farbe));
  zylinder(gr, x, y + 0.42 * s, z, 0.022, 0.022, 0.05, mat('edelstahl'), 8);
}
const schlauch = (gr, weg) => faerbe(rohr(gr, weg, 0.0075, bunt(), { ecke: 0.09, seiten: 6 }), 'schlauch');

// Klapptisch schwarz, Mitte 9,02 / 0,41, Rillen in x; darauf Ofen 1 mit Längsachse in z, Front nach Süden; darunter die grüne Flasche
function ofen1(gr) {
  const S = mat('schwarz-matt'), E = mat('edelstahl'), g = gruppe(gr, 9.02, 0, 0.41), O = mat('ofenblech');
  prisma(g, rundeck(-0.32, 0.32, -0.315, 0.315, 0.06), 'y', 0.688, 0.714, S, 0.007);
  for (let i = -2; i <= 2; i++) kasten(g, -0.295, 0.295, 0.71, 0.72, i * 0.113 - 0.0545, i * 0.113 + 0.0545, S, 0.002);     // Rillen der Platte
  [-0.235, 0.235].forEach((x, i) => {
    const q = x + (i ? -0.024 : 0.024);
    rohr(g, [[x, 0.69, -0.265], [x, 0, 0.24]], 0.011, S);
    rohr(g, [[q, 0.69, 0.265], [q, 0, -0.29]], 0.011, S);
  });
  [[0.07, -0.23], [0.07, 0.19], [0.55, -0.16], [0.55, 0.155]].forEach(([y, z]) => rohr(g, [[-0.235, y, z], [0.235, y, z]], 0.008, S));

  const o = gruppe(gr, 9.06, 0.72, 0.39);
  // Querschnitt gegen den Uhrzeigersinn, von vorn (Süden) gesehen; b und t verjüngen die Enden. Blech: unten gekantet, senkrechte
  // Seiten, runde Schultern, flacher Deckel; vorn läuft die Schulter rund ein, hinten wird der Kasten schmaler
  const ring = (z, b, t) => [[-0.18, 0.105], [0.18, 0.105], [0.20, 0.125], [0.20, 0.205], [0.188, 0.247], [0.157, 0.283], [0.11, 0.308], [0.055, 0.32],
    [-0.055, 0.32], [-0.11, 0.308], [-0.157, 0.283], [-0.188, 0.247], [-0.20, 0.205], [-0.20, 0.125]]
    .map(p => [p[0] * b, 0.105 + (p[1] - 0.105) * t, z]);
  haut(o, [ring(-0.305, 0.70, 0.55), ring(-0.17, 1, 1), ring(0.255, 1, 1), ring(0.29, 0.97, 0.95), ring(0.305, 0.90, 0.86)], O, 0.5);
  haut(o, [ring(0.20, 0.76, 0.70), ring(0.307, 0.76, 0.70)].map(r => r.map(p => [p[0], p[1] + 0.02, p[2]])), S, 0.5);   // Öffnung mit Tür
  [[-0.16, 0.28, -0.12, 0.18], [0.16, 0.28, 0.12, 0.18]].forEach(([x, z, bx, bz]) => bein(o, x, z, bx, bz));
  bein(o, 0.01, -0.26, 0.01, -0.17);
  drehkoerper(o, 0.01, 0.32, 0.215, [[0.052, 0], [0.052, 0.004], [0.044, 0.006], [0.042, 0.002], [0.034, 0.005], [0, 0.005]], O, 20);          // runder Deckel, kein Kamin
  rohr(o, [[-0.10, 0.19, 0.30], [-0.10, 0.19, 0.345]], 0.009, E); rohr(o, [[-0.10, 0.19, 0.34], [-0.10, 0.195, 0.47]], 0.014, S, { seiten: 8 });        // Griff vorn
  rohr(o, [[-0.01, 0.25, -0.24], [-0.01, 0.375, -0.255], [-0.01, 0.38, -0.27]], 0.009, E); rohr(o, [[-0.01, 0.38, -0.25], [-0.01, 0.385, -0.37]], 0.014, S, { seiten: 8 });      // Griff hinten oben
  function bein(o, x, z, bx, bz) {
    haut(o, [[[x - 0.018, 0.012, z - 0.006], [x - 0.018, 0.012, z + 0.006], [x + 0.018, 0.012, z + 0.006], [x + 0.018, 0.012, z - 0.006]],
      [[bx - 0.028, 0.13, bz - 0.006], [bx - 0.028, 0.13, bz + 0.006], [bx + 0.028, 0.13, bz + 0.006], [bx + 0.028, 0.13, bz - 0.006]]], E);
    kasten(o, x - 0.021, x + 0.021, 0, 0.018, z - 0.011, z + 0.011, S);
  }
  flasche(gr, 9.05, 0, 0.30, 0.125, 0.49, 'flasche-gruen');
  // Schlauch: im Bogen neben dem Tisch fast bis zum Boden, an der Wand hinauf zur Rückseite des Ofens
  schlauch(gr, [[9.07, 0.43, 0.30], [9.20, 0.43, 0.28], [9.33, 0.10, 0.20], [9.35, 0.22, 0.07], [9.35, 0.86, 0.045], [9.08, 0.87, 0.05], [9.06, 0.87, 0.10]]);
}

// Klapptisch mit Lattenplatte, Mitte 8,35 / 0,39; darauf Ofen 2, nach Südwesten gedreht, und fünf Scheite. Die Flasche in der weissen Hülle steht westlich davon
function ofen2(gr) {
  const E = mat('edelstahl'), S = mat('schwarz-matt'), F = bunt(), g = gruppe(gr, 8.35, 0, 0.39), R = (p, r) => faerbe(rohr(g, p, r, F, { seiten: 5 }), 'bein-gruen');
  lattenfeld(g, -0.28, 0.28, -0.285, 0.285, 0.70, 0.018, 7, 0.012, 'x', mat('holz-verwittert'));
  [-0.21, 0.21].forEach((z, i) => {
    const q = z + (i ? -0.018 : 0.018);
    R([[-0.23, 0.68, z], [0.23, 0.03, z], [0.26, 0.008, z]], 0.008);
    R([[0.23, 0.68, q], [-0.23, 0.03, q], [-0.26, 0.008, q]], 0.008);
  });
  [-1, 1].forEach(s => { R([[s * 0.19, 0.09, -0.21], [s * 0.19, 0.09, 0.21]], 0.006); R([[s * 0.22, 0.672, -0.26], [s * 0.22, 0.672, 0.26]], 0.009); });

  const o = gruppe(gr, 8.29, 0.70, 0.38, -0.70), D = mat('rahmen');
  // Gehäuse: Rinne aus flach gewölbter Haube mit Kante und senkrechten Seiten, unten eine Platte, hinten zu
  const huelle = d => { const U = [[0.20 - d, 0.115 + d]]; for (let i = 0; i <= 8; i++) { const t = 1 - i / 4; U.push([t * (0.20 - d), 0.205 + (1 - t * t) * 0.095 - d]); } U.push([-0.20 + d, 0.115 + d]); return U; };
  prisma(o, huelle(0).concat(huelle(0.014).reverse()), 'z', -0.25, 0.25, D);
  prisma(o, huelle(0), 'z', -0.252, -0.235, D);
  kasten(o, -0.20, 0.20, 0.113, 0.128, -0.25, 0.25, E);
  prisma(o, huelle(0.0145), 'z', -0.23, -0.06, S, 0);                     // dunkles Inneres
  faerbe(kasten(o, -0.175, 0.175, 0.127, 0.142, -0.06, 0.225, F), 'ofenstein');
  prisma(o, huelle(-0.003).concat(huelle(0.016).reverse()), 'z', 0.244, 0.256, mat('stahl'));                    // hellerer Rand der Öffnung
  [[-0.16, 0.24, -0.13, 0.17], [0.16, 0.24, 0.13, 0.17], [0, -0.21, 0, -0.15]].forEach(([x, z, bx, bz]) => {
    latte(o, [bx, 0.12, bz], [x, 0.008, z], 0.034, 0.010, E); kasten(o, x - 0.019, x + 0.019, 0, 0.014, z - 0.012, z + 0.012, S);
  });
  [[8.14, 0.012, 0.640, 0.20, 1], [8.15, 0.012, 0.600, 0.12, 2], [8.14, 0.012, 0.560, 0.26, 1], [8.15, 0.036, 0.620, 0.06, 2], [8.14, 0.036, 0.585, 0.30, 1]].forEach(([x, y, z, w, f]) =>
    faerbe(kasten(gruppe(gr, x, 0.70 + y, z, w), -0.10, 0.10, -0.012, 0.012, -0.016, 0.016, F), 'scheit-' + f));

  // Flasche mit weisser Hülle, 7,94 / 0,32, am Boden unter der Ablage des Grills; das Blattmuster sind Öffnungen, dahinter hell grüngelb
  const f = gruppe(gr, 7.94, 0, 0.32), r = 0.15;
  faerbe(drehkoerper(f, 0, 0, 0, [[r - 0.006, 0], [r, 0.02], [r - 0.004, 0.05], [r - 0.012, 0.06], [r - 0.004, 0.40], [r - 0.02, 0.44], [0.10, 0.47], [0.03, 0.48]], F, 20), 'huelle-weiss');
  faerbe(rohr(f, Array.from({ length: 10 }, (_, i) => [Math.sin(i * 0.6283) * 0.085, 0.54, Math.cos(i * 0.6283) * 0.085]), 0.010, F, { zu: true, seiten: 5 }), 'huelle-weiss');
  [0.4, 2.5, 4.6].forEach(w => faerbe(rohr(f, [[Math.sin(w) * 0.09, 0.465, Math.cos(w) * 0.09], [Math.sin(w) * 0.085, 0.54, Math.cos(w) * 0.085]], 0.011, F, { seiten: 5 }), 'huelle-weiss'));
  zylinder(f, 0, 0.50, 0, 0.022, 0.022, 0.05, E, 8);
  // Acht Spalten zu fünf Blättern in Fischgrätordnung (w14): lange, spitze Öffnungen, um 40° geneigt, jede zweite Spalte gespiegelt
  for (let q = 0; q < 5; q++) for (let k = 0; k < 8; k++) {
    const n = k % 2 ? 1 : -1, ort = (l, b) => { const u = l * 0.766 + b * 0.643, v = l * 0.643 - b * 0.766, R = r - 0.0095 + (0.055 + q * 0.062 + v) * 0.0235, w = (k + 0.5) * Math.PI / 4 + n * u / r; return [Math.sin(w) * R, 0.115 + q * 0.062 + v, Math.cos(w) * R]; };
    const L = [-0.049, -0.027, 0, 0.027, 0.049], D = [0, 0.012, 0.016, 0.012, 0];
    for (let i = 0; i < 4; i++) {
      const P = [ort(L[i], D[i]), ort(L[i + 1], D[i + 1]), ort(L[i + 1], -D[i + 1]), ort(L[i], -D[i])];
      const E = i === 0 ? P.slice(1) : i === 3 ? [P[0], P[1], P[3]] : P;
      faerbe(tuch(f, n > 0 ? E : E.reverse(), E.map(() => [0, 0]), F, true), 'huelle-blatt');
    }
  }
  schlauch(gr, [[8.44, 0.87, 0.20], [8.47, 0.87, 0.10], [8.42, 0.60, 0.05], [8.16, 0.42, 0.06], [7.99, 0.50, 0.20], [7.95, 0.505, 0.30]]);
}

// Schrank aus gepulvertem Blech, 0,60 × 0,33 × 0,88, halb in der Leibung des ersten Fensters. seite 1: Band links, Griffmulde rechts; -1: gespiegelt.
// Er steht auf vier Füsschen, der Boden des Schranks liegt 4,2 cm hoch
function schrank(gr, x, seite) {
  const B = mat('stahl'), S = mat('schwarz-matt'), g = gruppe(gr, x + 0.30, 0, 0), b = 0.298, z1 = 0.15, u = 0.042, o = 0.88;
  const K = (x0, x1, y0, y1, za, zb, m, f) => kasten(g, seite > 0 ? x0 : -x1, seite > 0 ? x1 : -x0, y0, y1, za, zb, m, f);
  K(-b, b, u, o - 0.026, -0.18, 0.105, B, 0);                             // Korpus
  K(-b, b, o - 0.026, o, -0.18, z1 + 0.002, B, 0.004);                    // Deckel mit gekanteter Vorderkante
  K(-b, -b + 0.03, u, o - 0.026, 0.105, z1, B);                           // Rahmen: aussen, innen, unten
  K(b - 0.05, b, u, o - 0.026, 0.105, z1, B);
  K(-b + 0.03, b - 0.05, u, u + 0.02, 0.105, z1, B);
  K(-b + 0.033, b - 0.088, u + 0.024, o - 0.030, 0.105, z1 - 0.006, B, 0.004);                       // Türblatt
  K(b - 0.088, b - 0.050, u + 0.02, o - 0.026, 0.104, 0.108, S, 0);       // Griffmulde über die ganze Höhe
  [-b + 0.012, b - 0.012].forEach(q => { const k = zylinder(g, seite * q, 0.46, z1 + 0.0005, 0.005, 0.005, 0.003, mat('edelstahl'), 6); k.rotation.x = Math.PI / 2; });
  [-b + 0.03, b - 0.03].forEach(q => [z1 - 0.03, -0.15].forEach(z => zylinder(g, seite * q, u / 2, z, 0.010, 0.010, u, S, 8)));
}

// Fussmatte mit Früchten, gerade vor dem Türflügel des ersten Fensters (w01, w16), bis an die Schwelle in der Leibung
function matte(gr) {
  const g = gruppe(gr, tuerMitte(0), 0, 0.02), b = 0.31, t = 0.18, h = 0.010, ecke = (x, z) => bildort('matte', x / b / 2 + 0.5, 0.5 - z / t / 2);
  const P = [[-b, h, t], [b, h, t], [b, h, -t], [-b, h, -t]];
  tuch(g, P, P.map(p => ecke(p[0], p[2])), bunt(), true);
  faerbe(kasten(g, -b, b, 0, h - 0.0005, -t, t, bunt(), 0), 'kabel');
}

// Dunkle Fussmatte vor dem Türflügel zur Terrasse, 0,58 × 0,87, gerade: hinten an der Schwelle, im Norden neben der hellen Stange, im Süden
// 7 cm über den Pfosten hinaus (w19, w32). Flacher Stoff ohne Glanz
function matteTerrasse(gr) {
  const { z, glasX, pfosten } = TER.tuerWest, x1 = glasX - 0.07, y = TER.paveY;
  faerbe(kasten(gr, x1 - 0.58, x1, y, y + 0.010, z[0] + 0.08, pfosten[1] + 0.07, bunt(), 0.003), 'filz');
}
