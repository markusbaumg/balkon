// Zwei schwarze Laternen auf dem Granitband (Foto 06; docs/TERRASSE-AUFBAU.md, Abschnitt 4). Den leuchtenden Kern zeichnet
// render/licht.js. Die Plätze stehen in TER.laternen. Scheiben gibt es, sobald material/index.js «glas-klar» kennt.
import { TER } from '../../masse.js';
import { mat, NAMEN } from '../../material/index.js';
import { quader } from '../bausteine.js';
import { drehkoerper, gruppe, kasten, rohr } from './werkzeug.js';

const GRANIT = 0.18;

export function baue(gr) { TER.laternen.forEach(([x, , z]) => laterne(gruppe(gr, x, GRANIT, z))); }

function laterne(g) {                            // 0,20 × 0,20, Rahmen 0,46, mit Deckel und Ring 0,54
  const S = mat('schwarz-matt'), a = 0.10, k = 0.015, h = 0.46;
  kasten(g, -a, a, 0, 0.015, -a, a, S);
  kasten(g, -a, a, h - 0.012, h, -a, a, S);
  [-1, 1].forEach(i => [-1, 1].forEach(j => kasten(g, i > 0 ? a - k : -a, i > 0 ? a : k - a, 0.015, h - 0.012, j > 0 ? a - k : -a, j > 0 ? a : k - a, S)));
  for (let s = 0; s < 4; s++) {                                           // je Seite Rahmenleisten, feine Drähte (Foto 06: einer senkrecht, zwei waagrecht) und die Scheibe
    const w = gruppe(g, 0, 0, 0, s * Math.PI / 2), z1 = a, z0 = a - 0.005;
    kasten(w, k - a, a - k, h - 0.027, h - 0.012, a - k, a, S);
    kasten(w, k - a, a - k, 0.015, 0.027, a - k, a, S);
    quader(w, -0.0015, 0.0015, 0.027, h - 0.027, z0, z1, S);
    [0.17, 0.31].forEach(y => quader(w, k - a, a - k, y - 0.0015, y + 0.0015, z0, z1, S));
    if (NAMEN.includes('glas-klar')) quader(w, k - a, a - k, 0.027, h - 0.027, a - 0.010, a - 0.007, mat('glas-klar'));
  }
  drehkoerper(g, 0, h, 0, [[0.045, 0], [0.045, 0.028], [0.052, 0.030], [0.052, 0.045], [0.046, 0.050], [0, 0.052]], S, 20);
  const r = []; for (let i = 0; i < 14; i++) { const w = i / 14 * 2 * Math.PI; r.push([Math.cos(w) * 0.032, h + 0.047 + Math.sin(w) * 0.030, 0.012]); }
  rohr(g, r, 0.0035, S, { seiten: 5, zu: true });
}
