// Alle Bäume und Büsche des Lageplans, dazu erfundene ausserhalb des vermessenen Gebiets.
import { BAEUME, DINGE } from './plan.js';
import { hoehe } from './relief.js';
import { GIEBEL, HAUSPLAETZE } from './haeuser.js';
import { C, R, baum, mal, mix3 } from './netz.js';

const LAUB = 0.62;                               // Laub im Plan ist aus sonnigen Luftbildern abgelesen
// Wie fein: 3 nur der grosse Baum vor dem Balkon, 2 auf der Wiese, 1 weiter weg; ohne Eintrag eine einfache Krone
const FEIN = [[/^baum-gross$/, 3], [/^(baum-rotbraun|baum-s(5|6|10|12|13)|baum-gabelung|baum-jung|busch-s7|baumgruppe-west-[12])$/, 2], [/^(busch-s|baum-s|baum-platz|baum-garten|buesche-garten-a3|baum-nw|baum-nord|baum-hinter-halle|gehoelz|baum-west-hoch|baumgruppe-west-3|baum-sued|baumreihe-strasse-west|baum-lb)/, 1]];
const nah = (id, x) => (/^baumreihe-strasse-west/.test(id) && x > -15 ? 2 : /^baumreihe-hauptstrasse/.test(id) && x > -8 ? 1 : /^baumreihe-strasse-ost/.test(id) ? (x < 70 ? 1 : 0) : (FEIN.find(f => f[0].test(id)) || [0, 0])[1]);

export function baeume() {
  for (const [id, x, z, r, , spitze, f] of BAEUME) {
    const fein = nah(id, x), farbe = mix3(mal(C(f), id === 'baum-rotbraun' ? 0.5 : LAUB), id === 'baum-rotbraun' ? C(0x3a2a1c) : C(0x4b6426), fein ? 0.45 : 0.25);
    baum(x, z, r, hoehe(x, z), spitze, fein ? mal(farbe, 1.35) : farbe, fein, { busch: /^(busch|buesche|gehoelz|baumgruppe-west)/.test(id) });
  }
  const laub = [C(0x2f3d22), C(0x38472a), C(0x2a3820), C(0x414a2a)];
  const west = DINGE.filter(d => d.gebiet).length ? 28 : 0;              // zwischen den Giebelhäusern im Westen
  for (let i = 0, n = 0; i < 500 && n < west; i++) { const x = -210 + R() * 85, z = -45 + R() * 210; if (Math.hypot(x - GIEBEL[0], z - GIEBEL[1]) < 17 || (x > -134 && z < 32) || (x > -128 && z > 32) || !frei(x, z, 4)) continue; n++; baum(x, z, 2.6 + R() * 2.2, hoehe(x, z), hoehe(x, z) + 7 + R() * 6, laub[(R() * 4) | 0]); }
  for (let i = 0, n = 0; i < 500 && n < 30; i++) {
    const w = R() * 6.2832, r = 165 + 125 * R(), x = 8 + Math.cos(w) * r, z = Math.sin(w) * r;
    if ((z > 95 && x > -160 && x < 170) || (x > -165 && x < 160 && z > -165) || (x > 160 && z > 0 && z < 140) || !frei(x, z, 4)) continue;
    n++; baum(x, z, 3 + R() * 2.5, hoehe(x, z), hoehe(x, z) + 8 + R() * 6, laub[(R() * 4) | 0]);
  }
}
const frei = (x, z, r) => !HAUSPLAETZE.some(h => Math.hypot(h[0] - x, h[1] - z) < h[2] + r);
