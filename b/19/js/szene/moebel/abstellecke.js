// Abstellecke in der Nische nördlich des Reduits: Schrank aus zwei gleichen Teilen an der Turmwand, Stapel aus vier Gartenstühlen, zusammengeklapptes
// weisses Gestell an der Nordwand des Reduits, Schirmfuss. Auf zwei Fotos ausgemessen (docs/TERRASSE-AUFBAU.md, Abschnitt 3). Man sieht die Ecke
// nur von weitem, darum wenige Dreiecke. Den grossen Topf setzt moebel/begruenung.js.
import { DIM, TER } from '../../masse.js';
import { flaechen } from '../bausteine.js';
import { drehkoerper, gruppe, prisma, rohr, rundeck, werk } from './werkzeug.js';
import { farbig, klotz } from './westfront.js';

const Y = TER.dunkelY, WAND_N = TER.reduit[2];   // Boden: Platten der Ecke; Nordwand des Reduits

export function baue(gr) {
  schrank(gruppe(gr, DIM.aptX - 0.005, Y, -9.59, -Math.PI / 2));
  stuhlstapel(...[gr, gr.parent].map(e => gruppe(e, 7.63, Y, -8.89, -Math.PI / 2)));                                  // zweite Gruppe für das Streckmetall: Die Hauptgruppe hat es schon an den Stühlen des Balkons
  gestell(gruppe(gr, 7.95, Y, WAND_N - 0.12));
  schirmfuss(gruppe(gr, 7.63, Y, -8.83));
}

// 0,81 breit, 0,37 tief, 1,66 hoch; Rücken bei z 0, Blick in +z. Der obere Teil steht mit seinen Beinen auf dem unteren, dazwischen sieht man durch
function schrank(g) {
  const B = 0.405, T = 0.365, fuge = flaechen(), tuer = flaechen(), vorn = (f, x0, x1, y0, y1, z) => f.viereck([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  [0, 0.83].forEach(u => {
    klotz(g, -B, B, u + 0.16, u + 0.83, 0, T, 'creme', 0.012);
    [-1, 1].forEach(s => (u ? [0.002, T - 0.042] : [T - 0.042]).forEach(z => klotz(g, s > 0 ? B - 0.04 : -B, s > 0 ? B : 0.04 - B, u, u + 0.17, z, z + 0.04, 'creme')));
    vorn(fuge, -0.368, 0.368, u + 0.197, u + 0.793, T + 0.001);           // dunkle Fuge rund um die zwei Türen
    vorn(tuer, -0.365, -0.002, u + 0.20, u + 0.79, T + 0.003); vorn(tuer, 0.002, 0.365, u + 0.20, u + 0.79, T + 0.003);
    klotz(g, 0.015, 0.033, u + 0.486, u + 0.504, T, T + 0.018, 'knopf');
  });
  farbig('creme-fuge', m => fuge.netz(g, m)); farbig('creme', m => tuer.netz(g, m));
}

// Vier gleiche Stühle, je 6 cm höher; Blick in +z. Sitz und Lehne aus feinem Streckmetall trägt nur der oberste ganz, die anderen sind verdeckt
function stuhlstapel(g, haupt) {
  const G = werk('geflecht', 'schwarz-matt'), blech = flaechen(), kanten = flaechen(), D = 'rohr-dunkel';
  for (let i = 0; i < 4; i++) {
    const y = i * 0.06, z = -0.014 * i, bein = i ? [] : [0];                                 // die vorderen Beine liegen aufeinander: nur der unterste hat sie ganz
    [-1, 1].forEach(s => farbig(D, m => rohr(g, [...bein.map(() => [s * 0.266, 0, 0.335]), [s * 0.266, y + 0.60, z + 0.275], [s * 0.266, y + 0.665, z + 0.215], [s * 0.262, y + 0.665, z - 0.20]], 0.018, m, { seiten: 4 })));
    blech.viereck([-0.255, y + 0.398, z + 0.235], [0.255, y + 0.398, z + 0.235], [0.255, y + 0.410, z + 0.235], [-0.255, y + 0.410, z + 0.235]);     // Querstrebe unter dem Sitz
    kanten.viereck([-0.215, y + 0.418, z + 0.280], [0.215, y + 0.418, z + 0.280], [0.215, y + 0.432, z + 0.284], [-0.215, y + 0.432, z + 0.284]);    // Vorderkante des Sitzes: ein dünner Wulst
    kanten.viereck([-0.215, y + 0.432, z + 0.284], [0.215, y + 0.432, z + 0.284], [0.215, y + 0.440, z + 0.262], [-0.215, y + 0.440, z + 0.262]);
  }
  farbig('sitzkante', m => kanten.netz(g, m));
  farbig('luecke', m => flaechen().viereck([-0.215, 0.41, 0.19], [0.215, 0.41, 0.19], [0.215, 0.615, 0.19], [-0.215, 0.615, 0.19]).netz(g, m));        // dunkel zwischen den Sitzen
  [-1, 1].forEach(s => klotz(g, s * 0.245 - 0.012, s * 0.245 + 0.012, 0, 0.66, -0.31, -0.285, D));                       // hintere Beine
  const y = 0.18, z = -0.042, netz = flaechen(), beide = (a, b, c, d, du = 0) => netz.viereck(a, b, c, d, du).viereck(b, a, d, c, du);
  blech.oben(-0.215, 0.215, y + 0.38, z - 0.17, z + 0.262);               // Sitz des zweiten Stuhls: dunkel unter den Maschen
  farbig(D, m => blech.netz(g, m));
  beide([-0.215, y + 0.44, z + 0.262], [0.215, y + 0.44, z + 0.262], [0.215, y + 0.44, z - 0.17], [-0.215, y + 0.44, z - 0.17]);
  const zurueck = h => z - 0.17 - (h - 0.44) * 0.30, p = (x, h) => [x, y + h, zurueck(h)];                               // Lehne 17° geneigt, oben flacher Bogen
  beide(p(-0.205, 0.44), p(0.205, 0.44), p(0.215, 0.90), p(-0.215, 0.90));
  beide(p(-0.215, 0.90), p(0.215, 0.90), p(0.215, 0.97), p(-0.215, 0.97), 60); beide(p(-0.215, 0.97), p(0.215, 0.97), p(0.13, 1.015), p(-0.13, 1.015), 60);         // Kopfband, dichter
  netz.netz(haupt, G);
  farbig(D, m => rohr(g, [p(-0.205, 0.44), p(-0.215, 0.96), p(-0.14, 1.015), p(0, 1.03), p(0.14, 1.015), p(0.215, 0.96), p(0.205, 0.44)], 0.011, m, { seiten: 4 }));
}

// Zwei Rahmen aus Flachstäben, 0,50 breit, zusammengeklappt: Der lange steht am Boden, der kurze reicht vom oberen Ende bis 0,80 herunter.
// Das Ganze lehnt gut 3° schräg, oben an der Wand
function gestell(g) {
  const haken = flaechen();
  g.rotation.x = 0.057;
  [[0, 0.03], [0.80, 0]].forEach(([u, z]) => {
    [-0.25, 0.22].forEach(x => klotz(g, x, x + 0.03, u, 1.31, z - 0.012, z + 0.012, 'gestell-weiss'));
    klotz(g, -0.22, 0.22, 1.26, 1.29, z - 0.008, z + 0.008, 'gestell-weiss');
  });
  // drei Haken am kurzen Rahmen, von der Wand weg nach Norden, die Spitze nach oben gebogen
  const beide = (x, z0, z1, y0, y1) => haken.viereck([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]).viereck([x + 0.001, y0, z1], [x + 0.001, y0, z0], [x + 0.001, y1, z0], [x + 0.001, y1, z1]);
  [0.86, 0.95, 1.04].forEach(y => { beide(-0.25, -0.042, -0.012, y, y + 0.012); beide(-0.25, -0.050, -0.040, y, y + 0.032); });
  farbig('gestell-weiss', m => haken.netz(g, m));
}

function schirmfuss(g) {                         // 0,50 × 0,46 × 0,12, darin ein kurzes Rohr
  farbig('fuss-schwarz', m => prisma(g, rundeck(-0.25, 0.25, -0.23, 0.23, 0.06, 1), 'y', 0, 0.12, m, 0.025));
  farbig('fuss-schwarz', m => drehkoerper(g, 0, 0.12, 0, [[0.055, 0], [0.055, 0.03], [0.025, 0.035], [0.025, 0.18]], m, 6));
}
