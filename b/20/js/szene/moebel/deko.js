// Dekoration ohne Licht (Entscheid 55): zwei Wimpelketten an der Decke, die Girlande weisser Lampions an der Trennwand und die kleinen
// Ketten klarer Kugeln innen am Geländer. Nichts davon leuchtet, kein Schalter wirkt darauf. Verlauf: docs/aufnahme/winter-2026.md,
// Abschnitt 6; gemessen bei 2,46 m lichter Höhe und hier von der Decke aus gerechnet.
// Die Lichterkette mit 20 Birnen (szene/balkon.js) bleibt frei: Am nächsten kommt ihr der letzte Lampion, 17 cm neben der 19. Birne.
import * as THREE from 'three/webgpu';
import { DIM } from '../../masse.js';
import { rng } from '../../helfer.js';
import { mat } from '../../material/index.js';
import { bildort } from '../../material/farbtafel.js';
import { faerbe, kugel, rohr, tuch } from './werkzeug.js';

const H = DIM.H;                                 // was an der Decke hängt, geht mit ihr

export function baue(gr) {
  wimpel(gr, [8.17, H - 0.055, 1.36], [10.15, H - 0.13, 2.06], 11, 5);
  wimpel(gr, [16.85, H - 0.055, 1.36], [14.90, H - 0.08, 2.08], 10, 6);
  lampions(gr);
  kugelkette(gr, [[-0.19, 1.005, 2.36], [-0.19, 1.005, 1.31], [-0.19, 1.005, 0.10]], [0.87, 0.85]);
  kugelkette(gr, [[-0.17, 1.005, 2.362], [1.7, 1.005, 2.362], [4.1, 1.005, 2.362], [5.7, 1.005, 2.362], [6.8, 1.005, 2.362]], [0.81, 0.69, 0.68, 0.88]);
}

const mische = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Punkte eines durchhängenden Seils von a nach b, in der Mitte um «tief» unter der Geraden
const seil = (a, b, tief) => t => { const p = mische(a, b, t); p[1] -= 4 * tief * t * (1 - t); return p; };

function wimpel(gr, a, b, n, samen) {
  const F = mat('farbtafel'), z = rng(samen), ort = seil(a, b, 0.03), lang = Math.hypot(b[0] - a[0], b[2] - a[2]), e = [(b[0] - a[0]) / lang, (b[2] - a[2]) / lang];
  faerbe(rohr(gr, [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(ort), 0.002, F, { seiten: 3 }), 'schnur');
  for (let i = 0; i < n; i++) {                  // Dreieck 0,15 × 0,14; die Spitze dreht sich aus der Ebene, manche rollen sich ein
    const m = (0.16 + i * 0.18) / lang, h = 0.075 / lang, l = ort(m - h), r = ort(m + h), w = (z() - 0.5) * (i % 3 ? 0.9 : 2.2), rolle = 0.015 + 0.03 * z();
    const quer = [-e[1], e[0]], stelle = (s, t) => {    // s: −1 bis 1 entlang der Schnur, t: 0 oben bis 1 an der Spitze
      const p = mische(l, r, (s + 1) / 2), q = Math.sin(w) * 0.14 * t + rolle * Math.sin(t * 3.1) * (s || 0.6);
      return [p[0] + quer[0] * q, p[1] - 0.14 * t * Math.max(0.55, Math.cos(w)), p[2] + quer[1] * q];
    };
    const A = [stelle(-1, 0), stelle(1, 0), stelle(0.5, 0.5), stelle(-0.5, 0.5)], u = [[0, 0], [0, 0], [0, 0], [0, 0]], f = 'wimpel-' + (1 + (i * 2 + samen) % 5);
    faerbe(tuch(gr, A, u, F), f);
    faerbe(tuch(gr, [A[3], A[2], stelle(0, 1)], u, F), f);
  }
}

// 13 gerippte Lampions ⌀ 0,08: im Bogen über die Trennwand, dann frei zur Decke
function lampions(gr) {
  const F = mat('farbtafel'), weg = [], x = 21.80, A = [x, H - 0.06, 0.26], B = [x - 0.02, H - 0.21, 2.0], C = [21.10, H - 0.015, 2.26];
  for (let i = 0; i <= 14; i++) { const p = seil(A, B, 0.375)(i / 14); weg.push(p); }
  for (let i = 1; i <= 4; i++) weg.push(seil(B, C, 0.01)(i / 4));
  faerbe(rohr(gr, weg, 0.002, F, { seiten: 3 }), 'kabel');
  const strecke = [0]; for (let i = 1; i < weg.length; i++) strecke.push(strecke[i - 1] + Math.hypot(...weg[i].map((v, k) => v - weg[i - 1][k])));
  for (let k = 0; k < 13; k++) {
    const s = 0.05 + k * (strecke[strecke.length - 1] - 0.10) / 12, i = Math.max(1, strecke.findIndex(v => v >= s)), p = mische(weg[i - 1], weg[i], (s - strecke[i - 1]) / (strecke[i] - strecke[i - 1]));
    const o = kugel(gr, Math.min(p[0], 21.85 - 0.044), p[1] - 0.046, p[2], 0.04, 0.038, 0.04, F, 12, 5), uv = o.geometry.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, ...bildort('lampion', 0.5, uv.getY(j)));
  }
}

// Schwarzes Kabel mit klaren Kugeln ⌀ 2,5 cm alle 10 cm. stuetzen: Aufhängungen am Geländer, tiefste: Höhe des tiefsten Punkts je Bogen
function kugelkette(gr, stuetzen, tiefste) {
  const F = mat('farbtafel');
  for (let i = 0; i + 1 < stuetzen.length; i++) {
    const a = stuetzen[i], b = stuetzen[i + 1], ort = seil(a, b, a[1] - tiefste[i]), n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.10), k = Math.ceil(n / 2);
    faerbe(rohr(gr, Array.from({ length: k + 1 }, (_, j) => ort(j / k)), 0.002, F, { seiten: 3 }), 'kabel');
    for (let j = 0; j < n; j++) { const p = ort((j + 0.5) / n); perle(gr, p[0], p[1] - 0.016, p[2], 0.0125, F); }
  }
}
// Kugel aus 20 Dreiecken: Bei 2,5 cm sieht man die Ecken nicht
function perle(gr, x, y, z, r, F) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 5, 3), F);
  m.position.set(x, y, z); gr.add(m);
  const uv = m.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...bildort('klar', uv.getX(i), uv.getY(i)));
}
