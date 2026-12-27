// Möbel unter dem Dach, von West nach Ost: schwarzer Tisch mit vier Stühlen, weisser Klapptisch mit zwei Stühlen, am Ostende
// Kokosmatte, Beistelltisch, Palettensofa und Regal (docs/aufnahme/winter-2026.md, Abschnitte 3.2 und 3.3; docs/TERRASSE-AUFBAU.md, Abschnitt 3).
import { tuerMitte } from '../../masse.js';
import { mat } from '../../material/index.js';
import { bildort } from '../../material/farbtafel.js';
import { zylinder } from '../bausteine.js';
import { drehkoerper, faerbe, gruppe, kasten, latte, lattenfeld, polster, prisma, rohr, rundeck, tuch } from './werkzeug.js';

export function baue(gr) {
  schwarzerTisch(gruppe(gr, 15.10, 0, 0.81));                       // 25 cm weiter westlich als auf w16: Die westlichen Stühle stehen vor dem Glas (Entscheid 78)
  [[14.53, 1.16, 1], [14.60, 0.42, 1], [15.70, 1.25, -1], [15.75, 0.30, -1]].forEach(([x, z, s]) => stuhl(gruppe(gr, x, 0, z, s * Math.PI / 2)));    // Blick zum Tisch
  schale(gruppe(gr, 14.71, 0.7355, 0.29));
  weisserTisch(gruppe(gr, 17.95, 0, 0.43));
  weisserStuhl(gruppe(gr, 16.97, 0, 0.43, Math.PI / 2));                 // Blick zum Tisch, gerade und mittig davor
  weisserStuhl(gruppe(gr, 18.42, 0, 0.43, -Math.PI / 2));                 // an den Tisch geschoben: weiter östlich stünde er vor der Tür
  const m = tuerMitte(2);                        // Kokosmatte gerade vor dem Türflügel links vom Sofa, bis an die Schwelle in der Leibung (w17)
  kasten(gr, m - 0.35, m + 0.35, 0, 0.016, -0.16, 0.22, mat('kokos'), 0.004);
  beistelltisch(gruppe(gr, 19.85, 0, 0.10));
  sofa(gr);
  regal(gr);
}

// 0,90 × 1,58 × 0,735, lange Seite in z. Die Platte ist Streckmetall als Textur mit Löchern (geflecht() in material/muster.js), der Rand Rundrohr
function schwarzerTisch(g) {
  const S = mat('stahl'), X = 0.435, Z = 0.775, o = 0.72;
  const U = rundeck(-X, X, -Z, Z, 0.10, 4);
  rohr(g, U.map(([x, z]) => [x, o, z]), 0.015, S, { seiten: 7, zu: true });
  tuch(g, U.map(([x, z]) => [x, o + 0.006, z]).reverse(), U.map(([x, z]) => [x, z]).reverse(), mat('geflecht'));
  rohr(g, [[0, o - 0.010, -Z], [0, o - 0.010, Z]], 0.010, S, { seiten: 5 });
  [-0.39, 0, 0.39].forEach(z => rohr(g, [[-X, o - 0.010, z], [X, o - 0.010, z]], 0.010, S, { seiten: 5 }));
  // vier geschwungene Beine: unter der Platte nach innen, dann im Bogen hinaus; je zwei verbindet eine Stange, beide Stangen ein Rohr längs
  [-1, 1].forEach(s => {
    [-1, 1].forEach(q => rohr(g, [[q * 0.36, o - 0.01, s * 0.55], [q * 0.25, 0.42, s * 0.44], [q * 0.31, 0.20, s * 0.56], [q * 0.40, 0.0, s * 0.70]], 0.018, S, { seiten: 6, ecke: 0.16 }));
    rohr(g, [[-0.27, 0.38, s * 0.46], [0.27, 0.38, s * 0.46]], 0.011, S, { seiten: 6 });
  });
  rohr(g, [[0, 0.38, -0.46], [0, 0.38, 0.46]], 0.011, S, { seiten: 6 });
}

// Stuhl, Blick in +z, 0,55 × 0,70 × 0,92: Rohrrahmen mit Armlehnen, Lehne aus Gewebe, hinten gekreuzte Streben, hellgraues geknöpftes Polster
function stuhl(g) {
  const S = mat('stahl'), G = mat('geflecht'), P = mat('polster-grau');
  [-1, 1].forEach(s => {
    const x = s * 0.255, xi = s * 0.222;
    rohr(g, [[x, 0, -0.29], [x, 0.635, -0.235], [x, 0.645, 0.20], [x, 0, 0.30]], 0.0145, S, { ecke: 0.09 });     // Hinterbein, Armlehne und Vorderbein aus einem Stück
    rohr(g, [[xi, 0.405, 0.27], [xi, 0.385, -0.15], [xi, 0.915, -0.325]], 0.013, S, { ecke: 0.10 });             // Sitz und Lehne
  });
  rohr(g, [[-0.222, 0.86, -0.310], [0.222, 0.86, -0.310]], 0.009, S, { seiten: 5 });
  rohr(g, [[-0.222, 0.40, 0.262], [0.222, 0.40, 0.262]], 0.012, S, { seiten: 5 });
  rohr(g, [[-0.255, 0.30, -0.268], [0.255, 0.30, -0.268]], 0.010, S, { seiten: 5 });
  [-1, 1].forEach(s => rohr(g, [[s * 0.215, 0.375, -0.10], [-s * 0.245, 0.05, -0.283 - 0.004 * s]], 0.009, S, { seiten: 5 }));
  // Gewebe: Lehne und Sitz, um die Rohre gelegt
  const web = p => tuch(g, p, p.map(q => [100 + q[0], q[1] - q[2]]), G);
  web([[-0.222, 0.44, -0.180], [0.222, 0.44, -0.180], [0.222, 0.910, -0.336], [-0.222, 0.910, -0.336]]);
  web([[-0.215, 0.392, 0.265], [0.215, 0.392, 0.265], [0.215, 0.376, -0.13], [-0.215, 0.376, -0.13]]);
  const sitz = gruppe(g, 0, 0.432, 0.055); sitz.rotation.x = -0.045;
  const uv = polster(sitz, 0.43, 0.060, 0.44, 3, 3, 0.80, P, 2, 0.62).geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.49 / 0.44);                  // das Material zeichnet die Falten für 0,49 m
  knoepfe(sitz, 0.44);
  const lehne = gruppe(g, 0, 0.695, -0.222); lehne.rotation.x = Math.PI / 2 - 0.318;
  polster(lehne, 0.43, 0.060, 0.49, 3, 3, 0.80, P, 3, 0.62);
  knoepfe(lehne, 0.49);
}

function knoepfe(g, d) {                         // vier Knöpfe in den Kreuzungen der Nähte
  for (const i of [-1, 1]) for (const k of [-1, 1]) {
    const P = Array.from({ length: 6 }, (_, j) => [i * 0.0717 + Math.sin(j * 1.0472) * 0.008, KNOPF_Y, k * d / 6 + Math.cos(j * 1.0472) * 0.008]);
    faerbe(tuch(g, P, P.map(() => [0, 0]), mat('farbtafel'), true), 'polster-knopf');
  }
}
const KNOPF_Y = 0.0025;                          // knapp über dem Grund der Mulde: -0,15 h + 0,65 h · (1 - 0,80) bei h = 0,06

function schale(g) {                             // Keramik mintgrün, darauf ein durchbrochener Bronzedeckel
  const F = mat('farbtafel');
  faerbe(drehkoerper(g, 0, 0, 0, [[0, 0], [0.028, 0], [0.032, 0.006], [0.049, 0.018], [0.050, 0.030], [0.042, 0.040]], F, 14), 'mint');
  faerbe(drehkoerper(g, 0, 0, 0, [[0.040, 0.040], [0.040, 0.044], [0.030, 0.053], [0, 0.060]], F, 10, 0.003), 'bronze');
}

function weisserTisch(g) {
  const W = mat('holz-weiss');
  lattenfeld(g, -0.36, 0.36, -0.36, 0.36, 0.75, 0.022, 11, 0.006, 'z', W);           // Latten längs der Querstreben (Foto 01)
  [-0.27, 0.27].forEach(x => latte(g, [x, 0.715, -0.33], [x, 0.715, 0.33], 0.04, 0.026, W, [1, 0, 0], 0));
  [-0.29, 0.29].forEach((z, i) => {                                       // gekreuzte Klappbeine, die Füsse biegen nach aussen
    const v = i ? -0.024 : 0.024;
    [[-1, 0], [1, v]].forEach(([s, d]) => {
      latte(g, [s * 0.27, 0.72, z + d], [-s * 0.22, 0.12, z + d], 0.04, 0.02, W, [1, 0, 0], 0);
      latte(g, [-s * 0.214, 0.13, z + d], [-s * 0.31, 0, z + d], 0.04, 0.02, W, [1, 0, 0], 0);
    });
  });
  [-1, 1].forEach(s => latte(g, [s * 0.19, 0.16, -0.29], [s * 0.19, 0.16, 0.29], 0.035, 0.018, W, [0, 1, 0], 0));
  // gerippter Topf mit Zweigen
  drehkoerper(g, 0, 0.75, 0, [[0, 0], [0.062, 0], [0.07, 0.16], [0.062, 0.16], [0.058, 0.11], [0, 0.11]], W, 14, 0.005);
  [[0.05, 0.04, 0.30], [-0.07, 0.02, 0.26], [0.02, -0.08, 0.33], [-0.03, 0.07, 0.24], [0.09, -0.03, 0.22], [-0.05, -0.05, 0.28]].forEach(([x, z, h], i) =>
    rohr(g, [[x * 0.3, 0.83, z * 0.3], [x * 0.8 + 0.008, 0.83 + h * 0.6, z * 0.9], [x * 1.1 - 0.01 * (i % 3), 0.85 + h, z * 1.3]], 0.006, mat('holz-verwittert'), { seiten: 4, spitz: 0.5 }));
}

function weisserStuhl(g) {
  const W = mat('holz-weiss');
  [-1, 1].forEach(s => {
    const x = s * 0.205;
    latte(g, [x, 0, 0.215], [x, 0.605, 0.215], 0.035, 0.05, W);                       // Bein vorn bis zur Armlehne
    latte(g, [x, 0, -0.25], [x, 0.42, -0.165], 0.03, 0.055, W);                       // Bein hinten, nach hinten ausgestellt
    latte(g, [x, 0.41, -0.165], [x, 0.86, -0.255], 0.03, 0.05, W);                    // Lehnenpfosten
    latte(g, [x, 0.36, -0.17], [x, 0.36, 0.20], 0.022, 0.07, W, [1, 0, 0], 0);                      // Zarge
    prisma(g, [[-0.24, 0.605], [0.25, 0.605], [0.25, 0.632], [0.05, 0.632], [-0.24, 0.622]], 'x', x - 0.028 + s * 0.006, x + 0.028 + s * 0.006, W);
  });
  // schwarze Schraubenköpfe aussen an Beinen und Pfosten (Foto 01)
  [-1, 1].forEach(s => [[0.36, 0.215, 0.017], [0.80, -0.243, 0.015]].forEach(([y, z, d]) => {
    const k = zylinder(g, s * (0.205 + d), y, z, 0.007, 0.007, 0.006, mat('schwarz-matt'), 6); k.rotation.z = Math.PI / 2;
  }));
  for (let i = 0; i < 8; i++) latte(g, [-0.205, 0.405, -0.166 + i * 0.0554], [0.205, 0.405, -0.166 + i * 0.0554], 0.047, 0.02, W, [0, 0, 1], 0);           // Sitzlatten, unter dem Kissen: ohne Fase
  // Lehne: oben ein geschwungenes Brett, unten ein Steg, dazwischen fünf Latten
  const bogen = (x, vor) => vor - 0.03 * (1 - (x / 0.23) ** 2), brett = (y0, y1, z, d, b = 0.23) => {
    const vorn = [], hinten = [];
    for (let i = 0; i <= 6; i++) { const x = (i / 3 - 1) * b; vorn.push([x, bogen(x, z)]); hinten.unshift([x, bogen(x, z) - d]); }
    prisma(g, vorn.concat(hinten), 'y', y0, y1, W);
  };
  brett(0.785, 0.88, -0.222, 0.022);
  brett(0.52, 0.56, -0.172, 0.02, 0.195);      // endet in den Pfosten
  [-0.14, -0.07, 0, 0.07, 0.14].forEach(x => latte(g, [x, 0.55, bogen(x, -0.18)], [x, 0.80, bogen(x, -0.232)], 0.032, 0.012, W, [1, 0, 0], 0));
  const k = gruppe(g, 0, 0.445, 0.03);
  polster(k, 0.41, 0.065, 0.41, 3, 3, 0.55, mat('polster'), 2, 0.85);
  rohr(k, [[-0.203, -0.008, -0.203], [0.203, -0.008, -0.203], [0.203, -0.008, 0.203], [-0.203, -0.008, 0.203]], 0.0035, mat('polster'), { seiten: 4, zu: true });              // Paspel, Ton in Ton
}

// Kleiner Tisch aus schwarzem Blech, zwei Ebenen. Hinten steht er in der Leibung des Fensters
function beistelltisch(g) {
  const S = mat('stahl'), X = 0.145, Z = 0.185;
  [-1, 1].forEach(s => [-1, 1].forEach(q => kasten(g, s * (X - 0.01) - 0.01, s * (X - 0.01) + 0.01, 0, 0.45, q * (Z - 0.01) - 0.01, q * (Z - 0.01) + 0.01, S, 0)));
  kasten(g, -X, X, 0.448, 0.46, -Z, Z, S);
  kasten(g, -X + 0.004, X - 0.004, 0.265, 0.285, -Z + 0.004, Z - 0.004, S);
}

// Palettensofa x 20,05 bis 21,25, Rücken zur Fassade. Die hinteren 8 cm stehen in der Leibung des dritten Fensters, vor festem Glas
function sofa(gr) {
  const H = mat('holz-verwittert'), S = mat('schwarz-matt'), P = mat('polster-rosa'), x0 = 20.05, x1 = 21.25, z0 = -0.08, z1 = 0.72, f = 0.002;
  [0, 1, 2].forEach(i => latte(gr, [x0 + 0.011, 0.055 + i * 0.103, z0], [x0 + 0.011, 0.055 + i * 0.103, z1], 0.098, 0.022, H, [0, 1, 0], f));       // Verkleidung im Westen
  latte(gr, [x0 + 0.022, 0.261, z1 - 0.011], [x1, 0.261, z1 - 0.011], 0.098, 0.022, H, [0, 1, 0], f);            // Zarge vorn
  latte(gr, [x1 - 0.011, 0.261, z0], [x1 - 0.011, 0.261, z1 - 0.022], 0.098, 0.022, H, [0, 1, 0], f);
  [[x1 - 0.10, z1 - 0.122], [x1 - 0.10, 0.03], [x0 + 0.024, z1 - 0.122]].forEach(([x, z]) => kasten(gr, x, x + 0.085, 0, 0.212, z, z + 0.10, H, f));      // Klotzfüsse
  for (let i = 0; i < 7; i++) { const z = z0 + 0.046 + i * 0.118; latte(gr, [x0 - 0.008, 0.325, z], [x1, 0.325, z], 0.092, 0.028, H, [0, 0, 1], f); }
  kasten(gr, x0 + 0.03, x1 - 0.03, 0.296, 0.306, z0 + 0.01, z1 - 0.03, S, 0);         // dunkel zwischen den Latten
  // schräge Bretterlehne bis y 0,75
  [0, 1, 2].forEach(i => { const y = 0.42 + i * 0.13, z = -0.088 - i * 0.022; latte(gr, [x0 + 0.02, y, z], [x1 - 0.02, y, z], 0.11, 0.020, H, [0, 1, -0.17], f); });
  polster(gruppe(gr, 20.67, 0.425, 0.40), 1.20, 0.17, 0.80, 4, 3, 0.62, P, 4, 0.2);
  const r = gruppe(gr, 20.64, 0.655, 0.015); r.rotation.x = Math.PI / 2 - 0.20;
  polster(r, 1.15, 0.19, 0.41, 4, 2, 0.60, P, 4, 0.2);
}

// Regal aus Rundrohr an der Trennwand, 0,30 × 0,59 × 1,62: fester Teil hinten mit fünf Stäben und flachem Bogen, die vorderen Pfosten
// schwingen oben zurück; der oberste Boden ist nur 0,20 tief. Darauf das Insektenhotel, Front nach Westen
function regal(gr) {
  const S = mat('stahl'), F = mat('farbtafel'), xh = 21.81, xv = 21.53, xo = 21.62, z0 = 0.085, z1 = 0.655, r = 0.010;
  [z0, z1].forEach(z => {
    rohr(gr, [[xh, 0, z], [xh, 1.575, z]], r, S);
    rohr(gr, [[xv, 0, z], [xv, 1.13, z], [xo, 1.27, z], [xo, 1.50, z], [xh, 1.55, z]], r, S, { ecke: 0.09 });
    zylinder(gr, xh, 1.582, z, 0.013, 0.013, 0.016, S, 8);
  });
  const bogen = t => 1.545 + 0.07 * (1 - (2 * t - 1) ** 2);
  rohr(gr, [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => [xh, bogen(t), z0 + (z1 - z0) * t]), r, S);
  for (let i = 1; i <= 5; i++) { const t = i / 6, z = z0 + (z1 - z0) * t; rohr(gr, [[xh, 0.15, z], [xh, bogen(t), z]], 0.004, S, { seiten: 4 }); }
  [[0.15, xv], [0.545, xv], [0.93, xv], [1.30, xo]].forEach(([y, x]) => kasten(gr, x, xh, y - 0.022, y, z0, z1, S));
  // 0,10 × 0,27 × 0,29, Pultdach nach Norden fallend
  const a = 0.385, b = 0.648, u = 1.30, ho = 0.28, hn = 0.225, x = 21.635, U = [[a, u], [b, u], [b, u + ho], [a, u + hn]];
  faerbe(prisma(gr, U, 'x', x, x + 0.10, F, 0), 'kiefer');
  const P = [[a, u], [b, u], [b, u + ho], [a, u + hn]].map(([z, y]) => [x - 0.001, y, z]);
  tuch(gr, P, P.map(p => bildort('insektenhotel', (p[2] - a) / (b - a), (p[1] - u) / ho)), F, true);
  const dach = latte(gr, [x + 0.045, u + hn + 0.002, a - 0.018], [x + 0.045, u + ho + 0.008, b + 0.012], 0.125, 0.010, F, [1, 0, 0], 0.002);
  faerbe(dach, 'kiefer');
}
