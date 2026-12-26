// Strassenlampen entlang der Strassen und Wege des Lageplans. Es gibt kein Nachtfoto: Abstand und Höhe sind geschätzt, der Ort folgt der
// Strasse. Die Lichtpunkte zeichnet umgebung.js, den Schein am Boden und an den Hauswänden rechnet schein() je Eckpunkt; wie hell er ist,
// bestimmt laufend die Uniform «strasse» (gelaende.js).
import { HAEUSER, WEGE } from './plan.js';
import { hoehe, innen } from './relief.js';

const ART = { strasse: { alle: 32, hoch: 7 }, weg: { alle: 24, hoch: 1.1 } };
// weg-nord: Lage unsicher. Am geschwungenen Weg und an seinem Abzweiger stehen keine Lampen (Foto w04), an den geraden Wegen niedrige Poller
const OHNE = ['weg-nord', 'kreisel', 'weg-wiese', 'weg-ast'];

// Kein Mast in einem Haus und keiner auf einem anderen Weg
const neben = (p, x, z) => { let d = Infinity; for (let i = 0; i + 3 < p.length; i += 2) { const u = p[i + 2] - p[i], v = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * u + (z - p[i + 1]) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - p[i] - u * t, z - p[i + 1] - v * t)); } return d; };
const steht = (x, z, w) => !HAEUSER.some(h => innen(Array.from({ length: h.p.length / 2 }, (_, i) => h.p.slice(i * 2, i * 2 + 2)), x, z)) && !WEGE.some(o => o !== w && (o.r ? Math.hypot(x - o.p[0], z - o.p[1]) < o.r : neben(o.p, x, z) < o.b / 2 + 0.2));

export const LAMPEN = [];                        // [x, y, z]
for (const w of WEGE) {
  if (OHNE.includes(w.id)) continue;
  const a = ART[w.art || 'weg'];
  let rest = a.alle * 0.4;                       // Meter bis zur nächsten Lampe
  for (let i = 0; i + 3 < w.p.length; i += 2) {
    const [x0, z0, x1, z1] = w.p.slice(i, i + 4), l = Math.hypot(x1 - x0, z1 - z0), t = [(x1 - x0) / l, (z1 - z0) / l], d = w.b / 2 + 0.6;
    for (; rest < l; rest += a.alle) { const x = x0 + t[0] * rest - t[1] * d, z = z0 + t[1] * rest + t[0] * d; if (steht(x, z, w)) LAMPEN.push([x, hoehe(x, z) + a.hoch, z]); }
    rest -= l;
  }
}

// Anteil des Lampenlichts an einem Ort: 0,02 überall (Streulicht), unter einer Lampe rund 1
const FELD = 20, WEIT = 45, netz = new Map();
LAMPEN.forEach(l => {
  for (let i = Math.floor((l[0] - WEIT) / FELD); i <= (l[0] + WEIT) / FELD; i++) for (let j = Math.floor((l[2] - WEIT) / FELD); j <= (l[2] + WEIT) / FELD; j++) {
    const k = i * 4096 + j;
    if (netz.has(k)) netz.get(k).push(l); else netz.set(k, [l]);
  }
});
export function schein(x, y, z) {
  let s = 0.02;
  for (const l of netz.get(Math.floor(x / FELD) * 4096 + Math.floor(z / FELD)) || []) {
    const dy = Math.max(0, y - l[1] + 1), d = ((x - l[0]) ** 2 + (z - l[2]) ** 2 + 4 * dy * dy) / 60;                // oberhalb der Lampe bleibt es dunkel
    s += Math.max(0, 0.95 * (1 + d) ** -1.5 - 0.005);
  }
  return Math.min(s, 1.3);
}
