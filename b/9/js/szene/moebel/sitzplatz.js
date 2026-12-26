// Sitzplatz: Lounge über Eck, Couchtisch, Hochbeet auf Beinen (Fotos 04, 09, 10; docs/TERRASSE-AUFBAU.md, Abschnitt 3).
import { mat } from '../../material/index.js';
import { blattwerk, drehkoerper, gruppe, kasten, kissen, latte, lattenfeld, rohr, werk } from './werkzeug.js';

const BODEN = 0.09;                              // Oberkante der Platten

export function baue(gr) {
  const g = gruppe(gr, 0, BODEN, 0);
  podest(g, 5.95, 7.55, -2.00, -1.20, 0.22, 'x');
  podest(g, 7.55, 8.34, -3.60, -1.20, 0.22, 'z');
  podest(g, 6.25, 7.15, -3.05, -2.40, 0.27, 'x');                         // Couchtisch, gleiche Bauart

  // Sitzpolster; am Westende bleibt wie auf Foto 04 etwas Holz frei
  const P = werk('polster-hell', 'stein-weiss');
  [[6.42, -1.68, 0.71, 0.63], [7.15, -1.68, 0.71, 0.63], [7.87, -1.60, 0.70, 0.79], [7.87, -2.40, 0.70, 0.77], [7.87, -3.19, 0.70, 0.77]].forEach(([x, z, w, d]) => {
    kissen(gruppe(g, x, 0.29, z), w, 0.14, d, 0.035, 0.012, P);
  });
  // Lehnen: Süd mit Blick nach Norden, West mit Blick nach Westen; der Eckplatz hat beide (Foto 04)
  [6.42, 7.15, 7.88].forEach(x => lehne(gruppe(g, x, 0, -1.24, Math.PI), P));
  [-2.40, -3.19].forEach(z => lehne(gruppe(g, 8.30, 0, z, -Math.PI / 2), P));
  lehne(gruppe(g, 8.30, 0, -1.70, -Math.PI / 2), P, 0.62);

  drehkoerper(g, 6.52, 0.27, -2.60, [[0, 0], [0.048, 0], [0.052, 0.004], [0.052, 0.176], [0.047, 0.184], [0.040, 0.18], [0, 0.17]], mat('holz-weiss'), 20);   // weisses Gefäss auf dem Couchtisch (Foto 04)
  kasten(gr, 7.80, 8.28, BODEN, BODEN + 0.012, -4.80, -4.00, mat('schwarz-matt'));       // Matte vor der Schiebetür (Foto 04)

  hochbeet(gruppe(gr, 6.825, BODEN, -7.30));
}

// Lattenrost 6 cm auf schwarzen Kufen; laengs: Richtung der langen Seite, die Latten liegen quer dazu
function podest(g, x0, x1, z0, z1, h, laengs) {
  const H = mat('holz-natur'), S = mat('schwarz-matt'), L = laengs === 'x', lang = L ? x1 - x0 : z1 - z0;
  const u = h - 0.06, ort = (a, b, y) => L ? [x0 + a, y, z0 + b] : [x0 + b, y, z0 + a], tief = L ? z1 - z0 : x1 - x0;
  [0.0125, tief - 0.0125].forEach(b => latte(g, ort(0, b, u + 0.03), ort(lang, b, u + 0.03), 0.06, 0.025, H, [0, 1, 0]));
  [0.0125, lang - 0.0125].forEach(a => latte(g, ort(a, 0.025, u + 0.03), ort(a, tief - 0.025, u + 0.03), 0.06, 0.025, H, [0, 1, 0]));
  const n = Math.round((lang - 0.05) / 0.095);
  if (L) lattenfeld(g, x0 + 0.028, x1 - 0.028, z0 + 0.025, z1 - 0.025, h, 0.022, n, 0.007, 'z', H);
  else lattenfeld(g, x0 + 0.025, x1 - 0.025, z0 + 0.028, z1 - 0.028, h, 0.022, n, 0.007, 'x', H);
  const kufen = lang > 2 ? 3 : 2;
  for (let i = 0; i < kufen; i++) {                                       // flacher Rahmen quer unter dem Podest
    const a = 0.16 + i * (lang - 0.32) / (kufen - 1), b0 = 0.06, b1 = tief - 0.06, q = L ? [1, 0, 0] : [0, 0, 1];
    latte(g, ort(a, b0, 0.006), ort(a, b1, 0.006), 0.05, 0.012, S, q);
    latte(g, ort(a, b0, u - 0.006), ort(a, b1, u - 0.006), 0.05, 0.012, S, q);
    [b0, b1].forEach(b => latte(g, ort(a, b, 0), ort(a, b, u), 0.05, 0.012, S, q));
  }
}

// Rückenlehne, Blick in +z: Rohrrahmen mit vier waagrechten Streben, davor das Polster
function lehne(g, P, breite = 0.70) {
  const S = mat('schwarz-matt'), b = breite / 2 - 0.012, z = y => -0.055 + (0.75 - y) * 0.24, p = (x, y) => [x, y, z(y)];
  rohr(g, [p(-b, 0.22), p(-b, 0.745), p(b, 0.745), p(b, 0.22)], 0.012, S, { seiten: 8, ecke: 0.05 });
  [0.30, 0.41, 0.52, 0.63].forEach(y => rohr(g, [p(-b, y), p(b, y)], 0.008, S));
  const k = gruppe(g, 0, 0.548, z(0.548) + 0.098);  // Oberkante des Polsters auf Höhe des Rahmens (Foto 04)
  k.rotation.x = -0.235;
  kissen(k, breite + 0.02, 0.43, 0.15, 0.05, 0.004, P);
}

function hochbeet(g) {                           // 0,45 × 0,70 × 0,85
  const H = werk('holz-rot', 'holz-natur'), X = 0.225, Z = 0.35;
  [-1, 1].forEach(i => [-1, 1].forEach(j => latte(g, [i * (X - 0.045), 0, j * (Z - 0.045)], [i * (X - 0.045), 0.84, j * (Z - 0.045)], 0.06, 0.06, H)));
  [0.66, 0.787].forEach(y => {
    [-1, 1].forEach(i => latte(g, [i * (X - 0.0075), y, -Z], [i * (X - 0.0075), y, Z], 0.122, 0.015, H, [0, 1, 0]));
    [-1, 1].forEach(j => latte(g, [0.015 - X, y, j * (Z - 0.0075)], [X - 0.015, y, j * (Z - 0.0075)], 0.122, 0.015, H, [0, 1, 0]));
  });
  [-1, 1].forEach(j => latte(g, [0.03 - X, 0.17, j * (Z - 0.045)], [X - 0.03, 0.17, j * (Z - 0.045)], 0.05, 0.025, H, [0, 1, 0]));
  lattenfeld(g, 0.02 - X, X - 0.02, 0.02 - Z, Z - 0.02, 0.21, 0.018, 6, 0.012, 'z', H);
  kasten(g, 0.015 - X, X - 0.015, 0.62, 0.80, 0.015 - Z, Z - 0.015, werk('erde', 'lava'));
  [[-0.05, -0.22, 0.12], [0.06, -0.02, 0.15], [-0.04, 0.20, 0.13]].forEach(([x, z, h], i) => blattwerk(g, x, 0.80 + h * 0.6, z, 0.13, h, 0.13, 90, 0.05, 0.022, mat('laub'), 20 + i));
}
