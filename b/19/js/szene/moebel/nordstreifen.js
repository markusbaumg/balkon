// Niedriges Gras auf der Erde am Nordgeländer und in der Nordostecke des Steingartens (w05, w08, w11). Die Erde selbst liegt in
// szene/terrasse.js, die hohen Büschel setzt moebel/begruenung.js. Dasselbe Material wie dort, in frischem Grün.
import { TER, kiesAbstand } from '../../masse.js';
import { rng } from '../../helfer.js';
import { PFLANZE, mat } from '../../material/index.js';
import { grasbueschel } from './werkzeug.js';

const ERDE = 0.155;

export function baue(gr) {
  const f = rng(37), liste = [], { nZ, nordstreifen: S, dunkel, dunkelY } = TER;
  for (let i = 0; i < 3000 && liste.length < 130; i++) {
    const x = S.x0 + 0.05 + f() * (dunkel[0] - S.x0 - 0.12), z = nZ + 0.08 + f() * (i % 4 ? 0.52 : 1.0), r = 0.08 + 0.06 * f();
    if (kiesAbstand(x, z) < 0.04 || liste.some(b => Math.hypot(b.x - x, b.z - z) < 0.085)) continue;
    liste.push({ x, y: ERDE, z, r, h: 0.07 + 0.07 * f(), n: 16, farbe: PFLANZE.gruen + 50 });
  }
  grasbueschel(gr, liste, mat('graeser'), 43).userData.ohneSpiegel = true;
}
