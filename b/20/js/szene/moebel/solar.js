// Solarlichter als Gegenstände: vier Wegleuchten neben den Trittplatten und fünf Bogenlichter (docs/aufnahme/winter-2026.md, Abschnitt 6). Alle
// weissen Kugeln tragen das Material «solar-kugeln», alle weissen Unterseiten «solar-linsen»: Nur diese zwei Netze leuchten, wenn der Schalter an ist (render/solar.js).
// Die Orte der Wegleuchten stehen in masse.js, weil auch ihr Licht dort steht (lichtquellen.js).
// Umgefallen oder schief wie auf den Fotos steht hier nichts (Entscheid 67).
import { TER, gruenY, kiesAbstand } from '../../masse.js';
import { rng } from '../../helfer.js';
import { mat } from '../../material/index.js';
import { farbig } from './westfront.js';
import { drehkoerper, gruppe, kugel, prisma, rohr } from './werkzeug.js';

// B1 bis B5: Fuss x, z; Mitte der Kugeln x, z; ihre Höhe über dem Boden. Ohne Ziel fallen die Drähte nach allen Seiten
export const BOGENLICHTER = [
  { x: 1.02, z: -7.09, zu: [0.88, -6.90], h: 0.58 }, { x: 2.37, z: -9.27, zu: [2.14, -9.09], h: 0.56 }, { x: 3.37, z: -5.11, zu: [3.44, -5.51], h: 0.42 },
  { x: 3.10, z: -1.36, h: 0.33 }, { x: 5.40, z: -9.80, zu: [5.60, -9.50], h: 0.55 }
];
export const boden = (x, z) => x > TER.nordstreifen.x0 && z < -8.6 ? (kiesAbstand(x, z) < 0 ? TER.kiesY : 0.158) : gruenY(x, z);

// Im Spiegelbild der Fenster fehlen Kugeln und Linsen: zu klein, um sie dort zu vermissen
export function baue(gr) {
  TER.wegleuchten.forEach(([x, z]) => wegleuchte(gruppe(gr, x, boden(x, z), z)));
  BOGENLICHTER.forEach((b, i) => bogenlicht(gruppe(gr, b.x, boden(b.x, b.z), b.z), b, 50 + i));
}

function wegleuchte(g) {                         // flacher runder Kopf ⌀ 0,115 auf dünnem Stab, 0,33 hoch
  const S = mat('schwarz-rau');
  rohr(g, [[0, -0.03, 0], [0, 0.288, 0]], 0.006, S, { seiten: 6 });
  drehkoerper(g, 0, 0, 0, [[0, 0.281], [0.030, 0.281], [0.046, 0.290], [0.052, 0.303]], mat('solar-linsen'), 12).userData.ohneSpiegel = true;
  drehkoerper(g, 0, 0, 0, [[0.052, 0.302], [0.0575, 0.307], [0.0575, 0.319], [0.049, 0.330]], S, 12);                 // Ring mit Kanten
  farbig('solarzelle', m => drehkoerper(g, 0, 0, 0, [[0.049, 0.3295], [0, 0.329]], m, 12));
}

// Ein Büschel dünner schwarzer Drähte, das sich im Bogen zur Seite neigt; an jedem Ende eine weisse Kugel ⌀ 2 cm. Heller Spiess, auf 0,25 m
// ein kleines ovales Solarpanel
function bogenlicht(g, { x, z, zu, h }, samen) {
  const S = mat('schwarz-rau'), K = mat('solar-kugeln'), f = rng(samen), n = 8, dx = zu ? zu[0] - x : 0, dz = zu ? zu[1] - z : 0, weit = Math.hypot(dx, dz), w0 = Math.atan2(dx, dz), y0 = 0.16;
  rohr(g, [[0, -0.03, 0], [0, y0, 0]], 0.005, mat('verzinkt'), { seiten: 5 });
  rohr(g, [[0, y0 - 0.02, 0], [0, y0 + 0.05, 0]], 0.008, S, { seiten: 6 });
  const p = gruppe(g, 0, 0.215, 0, zu ? w0 + Math.PI : 0.6), oval = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 6 * Math.PI) * 0.042, Math.sin(i / 6 * Math.PI) * 0.026]);
  p.rotation.order = 'YXZ'; p.rotation.x = 0.5;
  farbig('solarzelle', m => prisma(p, oval.map(([a, b]) => [a, b + 0.024]), 'y', 0, 0.012, m, 0));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5, w = zu ? w0 + t * 0.55 : i / n * 6.2832 + 0.3 * f(), l = (zu ? weit : 0.13) * (0.80 + 0.40 * f()), hoch = h + (f() - 0.5) * 0.10, sx = Math.sin(w), sz = Math.cos(w);
    const e = [sx * l, hoch, sz * l], steil = hoch - y0;
    rohr(g, [[0, y0 + 0.04, 0], [sx * l * 0.20, y0 + steil * 0.58, sz * l * 0.20], [sx * l * 0.65, y0 + steil * 0.98, sz * l * 0.65], e], 0.0018, S, { seiten: 3 });
    kugel(g, ...e, 0.01, 0.01, 0.01, K, 5).userData.ohneSpiegel = true;
  }
}
