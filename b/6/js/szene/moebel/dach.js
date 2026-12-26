// Möbel unter dem Dach: weisser Tisch mit zwei Stühlen, grauer Tisch mit Bank, Fussmatte (docs/TERRASSE-AUFBAU.md, Abschnitt 3).
import { mat } from '../../material/index.js';
import { quader } from '../bausteine.js';
import { drehkoerper, gruppe, kissen, latte, lattenfeld, prisma, rohr } from './werkzeug.js';

export function baue(gr) {
  weisserTisch(gruppe(gr, 17.84, 0, 0.92));
  // Foto 01: Blick nach Südwesten zum Tisch. Die Bauanleitung nennt 0,93; damit kehrte der Stuhl dem Tisch die Seite zu.
  weisserStuhl(gruppe(gr, 18.47, 0, 0.47, -0.62));
  weisserStuhl(gruppe(gr, 16.78, 0, 0.45, 1.17));                         // Blick zum Tisch
  grauesMoebel(gruppe(gr, 13.70, 0, 0.92), 1.60, 0.90, 0.74, 0.08, 9);
  grauesMoebel(gruppe(gr, 13.60, 0, 0.20), 1.40, 0.32, 0.45, 0.06, 4);
  quader(gr, 18.68, 19.38, 0, 0.012, 0.01, 0.39, mat('kokos'));           // Fussmatte vor der Schlafzimmertür
}

function weisserTisch(g) {
  const W = mat('holz-weiss');
  lattenfeld(g, -0.36, 0.36, -0.36, 0.36, 0.72, 0.022, 11, 0.006, 'z', W);           // Latten längs der Querstreben (Foto 01)
  [-0.27, 0.27].forEach(x => latte(g, [x, 0.685, -0.33], [x, 0.685, 0.33], 0.04, 0.026, W));
  [-0.29, 0.29].forEach((z, i) => {                                       // gekreuzte Klappbeine, die Füsse biegen nach aussen
    const v = i ? -0.024 : 0.024;
    [[-1, 0], [1, v]].forEach(([s, d]) => {
      latte(g, [s * 0.27, 0.69, z + d], [-s * 0.22, 0.12, z + d], 0.04, 0.02, W);
      latte(g, [-s * 0.214, 0.13, z + d], [-s * 0.31, 0, z + d], 0.04, 0.02, W);
    });
  });
  [-1, 1].forEach(s => latte(g, [s * 0.19, 0.16, -0.29], [s * 0.19, 0.16, 0.29], 0.035, 0.018, W, [0, 1, 0]));
  // gerippter Topf mit Zweigen
  drehkoerper(g, 0, 0.72, 0, [[0, 0], [0.062, 0], [0.07, 0.16], [0.062, 0.16], [0.058, 0.11], [0, 0.11]], W, 22, 0.004);
  [[0.05, 0.04, 0.30], [-0.07, 0.02, 0.26], [0.02, -0.08, 0.33], [-0.03, 0.07, 0.24], [0.09, -0.03, 0.22], [-0.05, -0.05, 0.28]].forEach(([x, z, h], i) =>
    rohr(g, [[x * 0.3, 0.80, z * 0.3], [x * 0.8 + 0.008, 0.80 + h * 0.6, z * 0.9], [x * 1.1 - 0.01 * (i % 3), 0.82 + h, z * 1.3]], 0.006, mat('holz-natur'), { seiten: 4, spitz: 0.5 }));
}

function weisserStuhl(g) {
  const W = mat('holz-weiss');
  [-1, 1].forEach(s => {
    const x = s * 0.205;
    latte(g, [x, 0, 0.215], [x, 0.605, 0.215], 0.035, 0.05, W);                       // Bein vorn bis zur Armlehne
    latte(g, [x, 0, -0.25], [x, 0.42, -0.165], 0.03, 0.055, W);                       // Bein hinten, nach hinten ausgestellt
    latte(g, [x, 0.41, -0.165], [x, 0.86, -0.255], 0.03, 0.05, W);                    // Lehnenpfosten
    latte(g, [x, 0.36, -0.17], [x, 0.36, 0.20], 0.022, 0.07, W);                      // Zarge
    prisma(g, [[-0.24, 0.605], [0.25, 0.605], [0.25, 0.632], [0.05, 0.632], [-0.24, 0.622]], 'x', x - 0.028 + s * 0.006, x + 0.028 + s * 0.006, W);
  });
  lattenfeld(g, -0.205, 0.205, -0.19, 0.245, 0.415, 0.02, 8, 0.008, 'x', W);
  // Lehne: oben ein geschwungenes Brett, unten ein Steg, dazwischen fünf Latten
  const bogen = (x, vor) => vor - 0.03 * (1 - (x / 0.23) ** 2), brett = (y0, y1, z, d) => {
    const vorn = [], hinten = [];
    for (let i = 0; i <= 6; i++) { const x = -0.23 + i * 0.46 / 6; vorn.push([x, bogen(x, z)]); hinten.unshift([x, bogen(x, z) - d]); }
    prisma(g, vorn.concat(hinten), 'y', y0, y1, W);
  };
  brett(0.785, 0.88, -0.222, 0.022);
  brett(0.52, 0.56, -0.172, 0.02);
  [-0.14, -0.07, 0, 0.07, 0.14].forEach(x => latte(g, [x, 0.55, bogen(x, -0.18)], [x, 0.80, bogen(x, -0.232)], 0.032, 0.012, W));
  const k = gruppe(g, 0, 0.445, 0.03);
  kissen(k, 0.41, 0.05, 0.41, 0.02, 0.012, mat('polster'));
  [-0.021, 0.021].forEach(y => rohr(k, [[-0.203, y, -0.203], [0.203, y, -0.203], [0.203, y, 0.203], [-0.203, y, 0.203]], 0.003, W, { seiten: 4, ecke: 0.03, zu: true }));  // Paspel
}

// Tisch und Bank gleicher Bauart: Rahmen und Beine Aluminium, Latten der Länge nach (Fotos 01 und 02)
function grauesMoebel(g, w, d, h, bein, n) {
  const A = mat('tuer-grau'), H = mat('holz-grau'), zarge = h > 0.6 ? 0.08 : 0.055, u = h - 0.026;
  [-1, 1].forEach(i => [-1, 1].forEach(j => {
    const x = i * (w - bein) / 2, z = j * (d - bein) / 2;
    quader(g, x - bein / 2, x + bein / 2, 0, u, z - bein / 2, z + bein / 2, A);
  }));
  [-1, 1].forEach(j => {
    const z = j * (d / 2 - 0.015), x = i => i * (w / 2 - 0.015);
    quader(g, -w / 2 + bein, w / 2 - bein, u - zarge, u, z - 0.015, z + 0.015, A);
    quader(g, x(j) - 0.015, x(j) + 0.015, u - zarge, u, -d / 2 + bein, d / 2 - bein, A);
  });
  lattenfeld(g, -w / 2, w / 2, -d / 2, d / 2, h, 0.024, n, 0.007, 'x', H);
}
