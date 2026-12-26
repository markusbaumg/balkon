// Südwestecke: Holztisch mit drei Sesseln (Fotos 03, 04, 12; docs/TERRASSE-AUFBAU.md, Abschnitt 3).
import { mat } from '../../material/index.js';
import { gruppe, latte, lattenfeld, prisma, rohr } from './werkzeug.js';

export function baue(gr) {
  tisch(gruppe(gr, 2.40, 0, 1.08));
  sessel(gruppe(gr, 3.55, 0, 1.15, -Math.PI / 2));                        // Ost, Blick zum Tisch
  sessel(gruppe(gr, 2.35, 0, 0.50, 0));                                   // Nord, Blick nach Süden
  sessel(gruppe(gr, 1.50, 0, 1.10, Math.PI / 2));                         // West, an den Tisch geschoben: weiter westlich fände die Wegsuche der Karte neben dem grossen Olivenbaum nicht mehr durch
}

function tisch(g) {
  const H = mat('holz-alt'), S = mat('schwarz-matt'), X = 0.575, Z = 0.32, o = 0.72, d = 0.026, r = 0.06, m = o - d / 2;
  [-1, 1].forEach(s => {
    latte(g, [-X, m, s * (Z - r / 2)], [X, m, s * (Z - r / 2)], r, d, H, [0, 0, 1]);                  // Rahmen
    latte(g, [s * (X - r / 2), m, r - Z], [s * (X - r / 2), m, Z - r], r, d, H);
    lattenfeld(g, s < 0 ? r - X + 0.004 : 0.034, s < 0 ? -0.034 : X - r - 0.004, r - Z + 0.006, Z - r - 0.006, o - 0.003, 0.018, 8, 0.007, 'x', H);
  });
  latte(g, [0, m, r - Z], [0, m, Z - r], r, d, H);                                                    // Steg in der Mitte
  [-0.40, 0.40].forEach((x, i) => {                                       // gekreuzte Beine, unten ausgestellt
    [[-1, 0], [1, i ? -0.026 : 0.026]].forEach(([s, v]) =>
      rohr(g, [[x + v, 0.69, s * 0.25], [x + v, 0.14, -s * 0.17], [x + v, 0.012, -s * 0.28]], 0.012, S, { ecke: 0.12 }));
  });
  [[0.20, -0.125], [0.20, 0.125], [0.68, -0.24], [0.68, 0.24]].forEach(([y, z]) => rohr(g, [[-0.40, y, z], [0.40, y, z]], 0.008, S));
}

function sessel(g) {                             // Blick in +z; 0,60 × 0,65 × 1,05
  const A = mat('stahl'), T = mat('stoff-taupe');
  [-1, 1].forEach(s => {
    const x = s * 0.275, xi = s * 0.232;
    // Vorderbein und Armlehne aus einem Stück, dazu das Hinterbein
    rohr(g, [[x, 0, 0.27], [x, 0.60, 0.235], [x, 0.655, 0.08], [x, 0.61, -0.20]], 0.016, A, { ecke: 0.09, seiten: 8 });
    rohr(g, [[x, 0.625, -0.13], [x, 0.36, -0.13], [x, 0, -0.27]], 0.015, A, { ecke: 0.08 });
    rohr(g, [[xi, 0.40, 0.29], [xi, 0.375, -0.12], [xi, 1.05, -0.32]], 0.013, A, { ecke: 0.10 });     // Sitz und Rücken
  });
  rohr(g, [[-0.232, 1.045, -0.318], [0.232, 1.045, -0.318]], 0.013, A);
  rohr(g, [[-0.232, 0.40, 0.285], [0.232, 0.40, 0.285]], 0.013, A);
  rohr(g, [[-0.275, 0.35, -0.135], [0.275, 0.35, -0.135]], 0.010, A);
  rohr(g, [[-0.275, 0.35, 0.248], [0.275, 0.35, 0.248]], 0.010, A);
  // gespanntes Gewebe: eine Bahn über Sitz und Rücken
  const bahn = [[0.29, 0.408], [0.10, 0.388], [-0.06, 0.383], [-0.125, 0.41], [-0.155, 0.47], [-0.235, 0.75], [-0.318, 1.045]];
  prisma(g, bahn.concat(bahn.map(p => [p[0] - 0.006, p[1] - 0.006]).reverse()), 'x', -0.225, 0.225, T);
}
