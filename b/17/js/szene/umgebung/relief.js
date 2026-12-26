// Höhe des Bodens rund ums Haus, aus den gemessenen Punkten des Lageplans. Die Wiese im Süden liegt rund 3,4 m höher als die Strasse im
// Norden; die Stufe steckt unter der Häuserreihe. In den Lücken und neben der Reihe wird daraus eine Böschung.
import { BODEN } from './plan.js';
import { lerp, smooth } from '../../helfer.js';

const SUED = BODEN.filter(b => b[1] > -6), NORD = BODEN.filter(b => b[1] <= -6), REIHE = [-61, 122];          // Westende und Ostende der Reihe

// Gewogenes Mittel, nahe Punkte zählen viel mehr. Die 30 m² glätten Messfehler zwischen dicht liegenden Punkten.
function mittel(liste, x, z) {
  let s = 0, g = 0;
  for (const [px, pz, y, q] of liste) { const d = (px - x) ** 2 + (pz - z) ** 2 + 30, w = q / (d * d); s += w * y; g += w; }
  return s / g;
}
export function hoehe(x, z) {
  const neben = Math.max(0, REIHE[0] - x, x - REIHE[1]), t = Math.min(1, neben / 40), sued = lerp(-2, 5, t), nord = lerp(-10.5, -35, t);
  if (z >= sued) return mittel(SUED, x, z);
  if (z <= nord) return mittel(NORD, x, z);
  return lerp(mittel(SUED, x, z), mittel(NORD, x, z), smooth(0, 1, (sued - z) / (sued - nord)));
}
// Liegt x, z im Umriss p ([[x, z], …])?
export const innen = (p, x, z) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
