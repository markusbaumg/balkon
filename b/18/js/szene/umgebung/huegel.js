// Hügelkette rund ums Haus: Silhouette aus den Fotos (KAMM im Lageplan). Der Hang ist ein Netz aus Feldern mit je einer Farbe und scharfen
// Rändern; Wälder, Hecken und Höfe stehen als eigene kleine Körper darauf (Fotos 04, 07 und 12).
import { KAMM, WALD } from './plan.js';
import { hoehe } from './relief.js';
import { giebelhaus } from './haeuser.js';
import { C, mal, rauh, rechteck, viereck, weich } from './netz.js';
import { clamp, lerp, smooth } from '../../helfer.js';

const AUGE = [8, 1.6, 0], GRAD = Math.PI / 180;  // von hier aus gelten die Winkel der Hügelkette
const NA = 216, NR = 8, R0 = 300, R1 = 820;      // Felder rundum und den Hang hinauf, Beginn und Kamm in Metern
const FELD = [0x71893f, 0x879a4b, 0x60803c, 0x9a9f58, 0x7b9445, 0x557338, 0x8d8152].map(C), LAUB = [C(0x2c3b22), C(0x3a4a29), C(0x33442b), C(0x445330)];
const UNSICHTBAR = yaw => yaw > -96 && yaw < -76;                         // dort steht unser eigenes Haus davor

const kamm = yaw => {                            // Höhe der Hügelkette in Grad, weich zwischen den Stützwerten
  for (let i = 1; i < KAMM.length; i++) if (yaw <= KAMM[i][0]) { const a = KAMM[i - 1], b = KAMM[i]; return lerp(a[1], b[1], smooth(0, 1, clamp((yaw - a[0]) / (b[0] - a[0]), 0, 1))); }
  return KAMM[KAMM.length - 1][1];
};
const bewaldet = yaw => WALD.reduce((m, w) => Math.max(m, smooth(w[0] - 1.5, w[0] + 1.5, yaw) * smooth(w[1] + 1.5, w[1] - 1.5, yaw)), 0);
const innerhalb = (w, yaw) => yaw > w[0] && yaw < w[1];
const rund = yaw => yaw > 180 ? yaw - 360 : yaw <= -180 ? yaw + 360 : yaw;

// Ort am Hang: Richtung in Grad, t von 0 (Fuss) bis 1 (Kamm), h Grad darüber. Wo der Kamm bewaldet ist, liegt er um die Bäume tiefer
function ort(yaw, t, h = 0) {
  const w = rund(yaw), g = w * GRAD, r = R0 + (R1 - R0) * t, x = AUGE[0] - Math.sin(g) * r, z = AUGE[2] - Math.cos(g) * r;
  const fuss = hoehe(AUGE[0] - Math.sin(g) * R0, AUGE[2] - Math.cos(g) * R0) - 0.3, oben = AUGE[1] + Math.tan((kamm(w) - 0.55 * bewaldet(w)) * GRAD) * R1;
  return [x, lerp(fuss, oben, Math.pow(t, 1.15)) + (weich((w + 180) / 10, t * 4.5, 36) - 0.5) * 20 * t * (1 - t) + Math.tan(h * GRAD) * r, z];
}

// Waldstück von einer Richtung zur andern: Reihen gezackter Kronen hintereinander, scharf gegen das Feld davor
function wald(von, bis, t, h, reihen, nr) {
  const n = Math.max(3, Math.round((bis - von) / 0.55)), yaw = i => bis - (bis - von) * i / n;
  for (let r = reihen - 1; r >= 0; r--) {
    const mitte = 0.5 + 0.3 * (rauh(r, nr) - 0.5), rand = reihen > 1 ? 0.25 * r / reihen : 0, da = i => { const u = i / n; return u >= rand * mitte * 2 - 1e-6 && u <= 1 - rand * (1 - mitte) * 2 + 1e-6; };        // hinten kürzer: runder Rand
    const lage = i => Math.min(1, t + r * 0.045 + 0.05 * (weich(yaw(i) * 0.4 + 200, nr) - 0.5)), hoch = i => i === 0 || i === n ? h * 0.35 : h * (0.55 + 0.9 * rauh(i * 1.7 + r * 5, nr));
    for (let i = 0; i < n; i++) {
      if (!da(i) || !da(i + 1)) continue;
      const f = mal(LAUB[(rauh(i, nr + 5 + r) * 4) | 0], 0.8 + 0.35 * rauh(i, nr + 9 + r)), g = mal(f, 0.62);
      viereck(ort(yaw(i), lage(i), -0.08), ort(yaw(i + 1), lage(i + 1), -0.08), ort(yaw(i + 1), lage(i + 1), hoch(i + 1)), ort(yaw(i), lage(i), hoch(i)), [g, g, f, f]);
    }
  }
}

export function huegel() {
  // Felder: jedes setzt sich nach rechts oder den Hang hinauf fort oder beginnt neu
  const linie = Array.from({ length: NR + 1 }, (_, j) => Array.from({ length: NA + 1 }, (_, k) => { const i = k % NA, innen = j > 0 && j < NR; return ort(180 - (k + (innen ? 1.6 * (weich(i / 6, j * 3.7, 36) - 0.5) : 0)) / NA * 360, (j + (innen ? 1.1 * (weich(i / 9, j * 2.3, 24) - 0.5) : 0)) / NR); }));
  let unten = [];
  for (let j = 0; j < NR; j++) {
    const reihe = [];
    for (let i = 0; i < NA; i++) {
      const w = rauh(i, j + 50), f = j && w < 0.34 ? unten[i] : i && w < 0.80 ? reihe[i - 1] : mal(FELD[(rauh(i, j + 60) ** 1.2 * 7) | 0], 0.48 + 0.18 * rauh(i, j + 70));
      const grund = WALD.some(q => q[2] && innerhalb(q, 180 - (i + 0.5) / NA * 360) && (j + 0.5) / NR > q[2]) ? mal(LAUB[(w * 4) | 0], 0.8) : f;             // unter dichtem Wald dunkel
      reihe.push(f); viereck(linie[j][i], linie[j][i + 1], linie[j + 1][i + 1], linie[j + 1][i], grund);
    }
    unten = reihe;
  }
  WALD.forEach(([a, b, ab], n) => { const lagen = ab ? 7 : 2; for (let k = 0; k < lagen; k++) wald(a, b, lerp(ab || 0.93, 0.97, k / (lagen - 1)), 0.55, 1, 300 + n * 9 + k); });
  for (let k = 0; k < 62; k++) {                 // Wälder und Baumgruppen am Hang
    const yaw = -180 + (k + rauh(k, 401)) / 62 * 360, b = 2.5 + 9 * rauh(k, 402) ** 1.4, t = 0.10 + 0.78 * rauh(k, 403);
    if (!UNSICHTBAR(yaw) && yaw + b < 180 && bewaldet(yaw) + bewaldet(yaw + b) === 0) wald(yaw, yaw + b, t, 0.38 + 0.22 * rauh(k, 404), 2 + (rauh(k, 405) * 2.6 | 0), 410 + k);
  }
  for (let k = 0; k < 64; k++) {                 // Hecken und Baumreihen, auch auf dem Kamm
    const yaw = -180 + (k + rauh(k, 601)) / 64 * 360, b = 1.2 + 3.4 * rauh(k, 602), t = k % 4 ? 0.08 + 0.85 * rauh(k, 603) : 0.985;
    if (!UNSICHTBAR(yaw) && yaw + b < 180) wald(yaw, yaw + b, t, 0.18 + 0.14 * rauh(k, 604), 1, 610 + k);
  }
  hoefe();
}

// Höfe und Siedlungen am Hang, klein wie in den Fotos; die meisten im Nordnordosten (yaw −11)
function hoefe() {
  const ziegel = [C(0x7a4436), C(0x8a5240), C(0x5b4038)];
  for (let k = 0; k < 70; k++) {
    const dicht = k < 34, yaw = dicht ? -11 + (rauh(k, 501) - 0.5) * 26 : rauh(k, 501) * 360 - 180, t = dicht ? 0.12 + 0.5 * rauh(k, 502) : 0.15 + 0.6 * rauh(k, 502);
    if (UNSICHTBAR(yaw) || bewaldet(yaw) > 0 || (yaw > -152 && yaw < -126)) continue;                       // im Südosten sässen sie wie Kamine auf den Würfelhäusern
    const [x, y, z] = ort(yaw, t), a = (1.9 + 1.5 * rauh(k, 503)) * (0.7 + 0.5 * t), p = k % 2 ? rechteck(x - a, x + a, z - a * 0.7, z + a * 0.7) : rechteck(x - a * 0.7, x + a * 0.7, z - a, z + a), q = k % 2 ? [p[1], p[2], p[3], p[0]] : p;
    giebelhaus(q, y - 3, y + a * 0.9, y + a * 1.6, rauh(k, 504) < 0.75 ? C(0xc9c6bd) : C(0x6b5444), ziegel[(rauh(k, 505) * 3) | 0], 0, 0);
  }
}
