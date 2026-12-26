// Hausecke: Gasgrill, Pizzaofen 2 und Pizzaofen 1 in einer Reihe an der Hausseite, unter dem Dach und westlich des ersten Fensters.
// Alle Fronten nach Süden. Geräte nach Foto 03, Plätze nach Markus; docs/TERRASSE-AUFBAU.md, Abschnitt 3.
import { mat } from '../../material/index.js';
import { zylinder } from '../bausteine.js';
import { drehkoerper, gruppe, haut, kasten, lattenfeld, prisma, rohr, rundeck, werk } from './werkzeug.js';

export function baue(gr) {
  const F = werk('gasflasche-gruen', 'laub');
  grill(gr, F);
  ofen1(gr);
  ofen2(gr, F);
}

// Wagen x 6,92 bis 7,60, Ablage bis 8,02, z 0,17 bis 0,83, Front nach Süden
function grill(gr, F) {
  const S = mat('schwarz-matt'), E = mat('edelstahl');
  [6.94, 7.58].forEach(x => [0.20, 0.76].forEach(z => kasten(gr, x - 0.02, x + 0.02, x > 7.5 ? 0.06 : 0, 0.72, z - 0.02, z + 0.02, S)));
  kasten(gr, 6.96, 7.56, 0.43, 0.71, 0.755, 0.775, S);                    // Front: zwei Felder mit Fuge
  kasten(gr, 6.96, 7.56, 0.13, 0.42, 0.755, 0.775, S);
  kasten(gr, 6.93, 7.59, 0.10, 0.125, 0.19, 0.77, S);                     // Boden, darauf die Flasche
  [0.25, 0.73].forEach(z => {                                             // Räder im Osten
    const rad = zylinder(gr, 7.62, 0.08, z, 0.08, 0.08, 0.03, S, 18); rad.rotation.x = Math.PI / 2;
    const nabe = zylinder(gr, 7.62, 0.08, z, 0.03, 0.03, 0.036, E, 10); nabe.rotation.x = Math.PI / 2;
  });
  kasten(gr, 6.92, 7.60, 0.72, 0.90, 0.19, 0.77, S);                      // Kasten
  prisma(gr, [[0.77, 0.72], [0.80, 0.73], [0.785, 0.90], [0.77, 0.90]], 'x', 6.92, 7.60, S);                   // Bedienfeld, leicht geneigt
  [7.01, 7.14, 7.27, 7.49].forEach(x => {
    const k = zylinder(gr, x, 0.805, 0.812, 0.025, 0.028, 0.035, E, 16); k.rotation.x = Math.PI / 2 - 0.09;
    kasten(gr, x - 0.004, x + 0.004, 0.79, 0.82, 0.82, 0.834, E);
  });
  // Haube nach den Fotos 02 und 03: vorn eine steile Lippe, dann ein flacher Bogen, hinten rund hinunter
  const haube = [[0.768, 0.905], [0.758, 0.952], [0.69, 0.986], [0.61, 1.014], [0.52, 1.036], [0.43, 1.048], [0.35, 1.05], [0.275, 1.045], [0.225, 1.025], [0.205, 0.99], [0.20, 0.905]];
  prisma(gr, haube, 'x', 6.95, 7.57, S);
  [[6.935, 6.955], [7.565, 7.585]].forEach(q => prisma(gr, haube.map(p => [0.484 + (p[0] - 0.484) * 1.008, 0.90 + (p[1] - 0.90) * 1.02]), 'x', q[0], q[1], S));   // Wangen
  rohr(gr, [[7.02, 0.93, 0.745], [7.02, 0.945, 0.81], [7.50, 0.945, 0.81], [7.50, 0.93, 0.745]], 0.011, E, { seiten: 8, ecke: 0.03 });
  const t = drehkoerper(gr, 7.26, 0.998, 0.67, [[0.036, 0], [0.036, 0.012], [0.028, 0.016], [0, 0.016]], E, 18); t.rotation.x = 0.55;                          // Thermometer
  const z = drehkoerper(gr, 7.26, 1.012, 0.679, [[0.024, 0], [0.024, 0.0015], [0, 0.0015]], S, 14); z.rotation.x = 0.55;
  kasten(gr, 7.60, 8.02, 0.855, 0.88, 0.22, 0.76, S);                     // Ablage im Osten
  kasten(gr, 7.60, 8.02, 0.80, 0.86, 0.745, 0.76, S);
  kasten(gr, 8.005, 8.02, 0.82, 0.86, 0.22, 0.76, S);
  kasten(gr, 7.64, 7.96, 0.88, 0.884, 0.27, 0.71, S);                     // Deckel des Seitenbrenners
  [0.26, 0.72].forEach(q => rohr(gr, [[7.59, 0.66, q], [7.94, 0.85, q]], 0.009, S));
  flasche(gr, 7.40, 0.125, 0.47, 0.12, 0.44, F);                      // nach Foto 03 schlanker als in der Bauanleitung (⌀ 0,30)
  rohr(gr, [[7.42, 0.56, 0.47], [7.52, 0.60, 0.50], [7.52, 0.68, 0.56], [7.42, 0.73, 0.56]], 0.007, werk('schlauch-orange', 'terrakotta'), { ecke: 0.04 });
}

function flasche(gr, x, y, z, r, h, F) {
  const s = h / 0.5;
  drehkoerper(gr, x, y, z, [[0, 0], [r * 0.85, 0], [r * 0.88, 0.03 * s], [r, 0.05 * s], [r, 0.30 * s], [r * 0.9, 0.345 * s], [r * 0.6, 0.375 * s], [0.02, 0.385 * s], [0.02, 0.42 * s], [0, 0.42 * s]], F, 20);
  // Tragbügel: offener Ring auf drei Stegen, dazwischen sieht man das Ventil (Foto 03)
  const ort = (w, h, q = 0.62) => [x + Math.sin(w) * r * q, y + h * s, z + Math.cos(w) * r * q];
  rohr(gr, Array.from({ length: 12 }, (_, i) => ort(i / 12 * 6.2832, 0.50)), 0.009, F, { zu: true });
  [0.5, 2.6, 4.7].forEach(w => rohr(gr, [ort(w, 0.36, 0.68), ort(w, 0.50)], 0.010, F, { seiten: 5 }));
  zylinder(gr, x, y + 0.43 * s, z, 0.022, 0.022, 0.04, mat('edelstahl'), 8);
  zylinder(gr, x, y + 0.47 * s, z, 0.03, 0.03, 0.02, mat('schwarz-matt'), 8);
}

// Klapptisch schwarz, Mitte 8,96 / 0,45; darauf Ofen 1 mit Längsachse in z, Öffnung nach Süden. Er steht 6 cm westlich der Tischmitte:
// So bleibt die obere Steckdose (x 8,99) neben dem Kamin sichtbar, die untere sieht man zwischen den Tischbeinen
function ofen1(gr) {
  const S = mat('schwarz-matt'), E = mat('edelstahl'), g = gruppe(gr, 8.96, 0, 0.45);
  prisma(g, rundeck(-0.31, 0.31, -0.33, 0.33, 0.05), 'y', 0.662, 0.694, S, 0.007);
  for (let i = -2; i <= 2; i++) kasten(g, i * 0.114 - 0.055, i * 0.114 + 0.055, 0.69, 0.70, -0.30, 0.30, S, 0.002);         // Rillen der Platte (Foto 03)
  [-0.25, 0.25].forEach((x, i) => {
    const q = x + (i ? -0.024 : 0.024);
    rohr(g, [[x, 0.67, -0.29], [x, 0, 0.29]], 0.011, S);
    rohr(g, [[q, 0.67, 0.29], [q, 0, -0.29]], 0.011, S);
  });
  [[0.06, -0.24], [0.06, 0.24], [0.50, -0.143], [0.50, 0.143]].forEach(([y, z]) => rohr(g, [[-0.25, y, z], [0.25, y, z]], 0.008, S));

  const o = gruppe(gr, 8.90, 0.70, 0.43);
  // Querschnitt gegen den Uhrzeigersinn, von vorn (Süden) gesehen; b und t verjüngen das hintere Ende
  // Blech: unten gekantet, senkrechte Seiten, runde Schultern, flacher Deckel (Foto 03)
  const ring = (z, b, t) => [[-0.18, 0.10], [0.18, 0.10], [0.20, 0.12], [0.20, 0.205], [0.188, 0.247], [0.157, 0.283], [0.11, 0.308], [0.055, 0.32],
    [-0.055, 0.32], [-0.11, 0.308], [-0.157, 0.283], [-0.188, 0.247], [-0.20, 0.205], [-0.20, 0.12]]
    .map(p => [p[0] * b, 0.10 + (p[1] - 0.10) * t, z]);
  haut(o, [ring(-0.30, 0.72, 0.52), ring(-0.20, 1, 1), ring(0.275, 1, 1), ring(0.30, 0.96, 0.96)], E, 0.5);
  haut(o, [ring(0.18, 0.80, 0.76), ring(0.303, 0.80, 0.76)].map(r => r.map(p => [p[0], p[1] + 0.02, p[2]])), S, 0.5);   // Öffnung mit Tür
  [[-0.16, 0.28, -0.12, 0.18], [0.16, 0.28, 0.12, 0.18]].forEach(([x, z, bx, bz]) => bein(o, x, z, bx, bz));
  bein(o, 0.01, -0.26, 0.01, -0.17);
  drehkoerper(o, -0.04, 0, 0.19, [[0.075, 0.315], [0.075, 0.326], [0.046, 0.328], [0.045, 0.70], [0.041, 0.70], [0.041, 0.60], [0, 0.60]], E, 20);      // Kamin bis y 1,40
  rohr(o, [[-0.10, 0.19, 0.30], [-0.10, 0.19, 0.345]], 0.009, E); rohr(o, [[-0.10, 0.19, 0.34], [-0.10, 0.195, 0.47]], 0.014, S, { seiten: 8 });        // Griff vorn
  rohr(o, [[0.04, 0.25, -0.24], [0.04, 0.37, -0.265], [0.04, 0.37, -0.28]], 0.009, E); rohr(o, [[0.04, 0.37, -0.275], [0.04, 0.375, -0.40]], 0.014, S, { seiten: 8 });   // Griff hinten
  function bein(o, x, z, bx, bz) {
    haut(o, [[[x - 0.018, 0.012, z - 0.006], [x - 0.018, 0.012, z + 0.006], [x + 0.018, 0.012, z + 0.006], [x + 0.018, 0.012, z - 0.006]],
      [[bx - 0.028, 0.125, bz - 0.006], [bx - 0.028, 0.125, bz + 0.006], [bx + 0.028, 0.125, bz + 0.006], [bx + 0.028, 0.125, bz - 0.006]]], E);
    kasten(o, x - 0.021, x + 0.021, 0, 0.018, z - 0.011, z + 0.011, S);
  }
}

// Klapptisch mit Lattenplatte, Mitte 8,33 / 0,49; darunter die Flasche in der weissen Hülle, darauf Ofen 2, Öffnung nach Süden
function ofen2(gr, F) {
  const E = mat('edelstahl'), S = mat('schwarz-matt'), W = mat('holz-weiss'), H = mat('holz-natur'), g = gruppe(gr, 8.33, 0, 0.49);
  lattenfeld(g, -0.26, 0.26, -0.275, 0.275, 0.70, 0.018, 7, 0.012, 'z', H);
  [-0.21, 0.21].forEach((z, i) => {
    const q = z + (i ? -0.018 : 0.018);
    rohr(g, [[-0.22, 0.68, z], [0.22, 0.03, z], [0.25, 0.008, z]], 0.008, F);
    rohr(g, [[0.22, 0.68, q], [-0.22, 0.03, q], [-0.25, 0.008, q]], 0.008, F);
  });
  [-1, 1].forEach(s => { rohr(g, [[s * 0.18, 0.09, -0.21], [s * 0.18, 0.09, 0.21]], 0.006, F); rohr(g, [[s * 0.21, 0.675, -0.23], [s * 0.21, 0.675, 0.23]], 0.008, F); });
  drehkoerper(g, 0, 0, 0, [[0, 0], [0.135, 0], [0.14, 0.05], [0.128, 0.055], [0.138, 0.33], [0.10, 0.34]], W, 24);
  drehkoerper(g, 0, 0, 0, [[0.142, 0.33], [0.142, 0.365], [0.136, 0.37], [0.13, 0.41], [0.08, 0.44], [0, 0.45]], F, 24);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 12; k++) {              // Blattmuster der Hülle
    const w = (k + 0.5) / 12 * 2 * Math.PI, y = 0.12 + r * 0.075, n = k % 2 ? 1 : -1, b = gruppe(g, Math.sin(w) * 0.1315, y, Math.cos(w) * 0.1315, w);
    prisma(b, [[-0.024, -0.022 * n], [0.004, -0.014 * n], [0.024, 0.022 * n], [-0.004, 0.014 * n]], 'z', -0.004, 0.0035 + r * 0.0025, F);
  }
  const o = gruppe(gr, 8.33, 0.70, 0.50), D = mat('rahmen');
  o.scale.set(0.9, 0.88, 0.88);                 // Foto 03: 0,36 × 0,44 × 0,26, kleiner als die Schätzung
  // Gehäuse: Rinne aus flach gewölbter Haube mit Kante und senkrechten Seiten (Foto 03), unten eine Platte, hinten zu
  const huelle = d => { const U = [[0.20 - d, 0.085 + d]]; for (let i = 0; i <= 10; i++) { const t = 1 - i / 5; U.push([t * (0.20 - d), 0.20 + (1 - t * t) * 0.10 - d]); } U.push([-0.20 + d, 0.085 + d]); return U; };
  prisma(o, huelle(0).concat(huelle(0.014).reverse()), 'z', -0.25, 0.25, D);
  prisma(o, huelle(0), 'z', -0.252, -0.235, D);
  kasten(o, -0.20, 0.20, 0.085, 0.10, -0.25, 0.25, D);
  prisma(o, huelle(0.0145), 'z', -0.23, 0.02, S);                         // dunkles Inneres
  kasten(o, -0.17, 0.17, 0.098, 0.112, 0.02, 0.21, mat('tuer-grau')); // Backstein
  prisma(o, huelle(-0.002).concat(huelle(0.012).reverse()), 'z', 0.246, 0.254, E);        // heller Rand der Öffnung
  [[-0.15, 0.24, -0.13, 0.17], [0.15, 0.24, 0.13, 0.17], [0, -0.21, 0, -0.15]].forEach(([x, z, bx, bz]) => {
    rohr(o, [[bx, 0.09, bz], [x, 0.01, z]], 0.013, E); kasten(o, x - 0.016, x + 0.016, 0, 0.014, z - 0.016, z + 0.016, S);
  });
  // Gasschlauch: hinten am Ofen heraus, zwischen Tisch und Wand hinunter, zur Flasche
  rohr(gr, [[8.22, 0.85, 0.30], [8.20, 0.87, 0.20], [8.19, 0.76, 0.17], [8.19, 0.56, 0.18], [8.24, 0.42, 0.28], [8.31, 0.44, 0.44]], 0.009, werk('schlauch-orange', 'terrakotta'), { ecke: 0.08 });
}
