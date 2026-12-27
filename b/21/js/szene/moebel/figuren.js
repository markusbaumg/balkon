// Vier aus Stein gehauene Figuren im Garten: Vogel, Frosch, Schnecke, Hase (Entscheide 66 und 69; docs/aufnahme/winter-2026.md, Abschnitt 3.6;
// Form nach den Nahaufnahmen w23 bis w28). Jede steht in ihrer Gruppe mit dem Gesicht nach +z, y = 0 ist der Boden.
// Die Steinart steckt in uv.x (figurenstein() in material/index.js).
import { gruenY } from '../../masse.js';
import { mat } from '../../material/index.js';
import { eiform, figur, gruppe, haut, kapsel, kugel, rohr, weich } from './werkzeug.js';

// Mitte x, z; Blick in Grad: 90 = Osten, 0 = Süden; frei: Kreise [x, z, r], in denen weder Blüten noch Rosetten stehen: Am Rand wachsen sie an den Stein; tief: so weit ist er eingesunken
export const FIGUREN = [
  { baue: vogel, x: 0.69, z: -2.88, blick: 90, frei: [[0.69, -2.88, 0.04]] },
  { baue: frosch, x: 1.45, z: -5.65, blick: 70, frei: [[1.45, -5.65, 0.06]], tief: 0.020 },
  { baue: schnecke, x: 1.48, z: -4.08, blick: 148, frei: [[1.48, -4.08, 0.05], [1.41, -3.97, 0.02], [1.55, -4.20, 0.03]], tief: 0.016 },
  { baue: hase, x: 2.18, z: -8.79, blick: 65, frei: [[2.18, -8.79, 0.05]], tief: 0.012 }
];

export function baue(gr) { FIGUREN.forEach(f => f.baue(gruppe(gr, f.x, gruenY(f.x, f.z) - (f.tief || 0.005), f.z, f.blick * Math.PI / 180))); }

export function stein(netz, art) {               // merkt sich die Steinart in den Texturkoordinaten
  const uv = netz.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 10 * art + 5);
  return netz;
}

// Schlanke Säule, 0,89 hoch: unten schmal, am breitesten auf halber Höhe, dann eine weiche Taille. Der Kopf sitzt darauf wie eine Kapuze, vorn in
// zwei flache Flächen geschnitten, die sich in einem Grat treffen. Er läuft nach unten immer weiter vor bis zur Schnabelspitze; darunter springt der
// Hals zurück, dort liegt eine tiefe Schattenkerbe. Seiten und Rücken gehen ohne Absatz vom Hals in den Kopf über (w27, w06)
function vogel(g) {
  const n = 24, V = n / 4;
  // y, halbe Breite, Tiefe vorn, Tiefe hinten
  const koerper = zwischen([[-0.03, 0.058, 0.056, 0.056], [0.13, 0.069, 0.067, 0.067], [0.30, 0.087, 0.084, 0.084], [0.45, 0.099, 0.096, 0.097], [0.53, 0.100, 0.097, 0.102], [0.60, 0.093, 0.086, 0.096], [0.65, 0.081, 0.066, 0.082], [0.685, 0.074, 0.050, 0.071], [0.712, 0.072, 0.042, 0.066]]);
  // y an der Seite, halbe Breite, Tiefe hinten, Lage des Grats vorn, um so viel liegt er tiefer als die Seite
  const kopf = [[0.730, 0.0735, 0.0655, 0.048, 0.010], [0.735, 0.0745, 0.066, 0.134, 0.034], ...zwischen([[0.760, 0.081, 0.071, 0.133, 0.032], [0.795, 0.087, 0.078, 0.117, 0.020], [0.830, 0.083, 0.077, 0.096, 0.010], [0.858, 0.069, 0.065, 0.073, 0.004], [0.878, 0.046, 0.045, 0.046, 0], [0.888, 0.020, 0.020, 0.018, 0]])];
  const winkel = k => k / n * 2 * Math.PI;
  const rund = ([y, bx, vorn, hinten]) => Array.from({ length: n }, (_, k) => { const c = Math.cos(winkel(k)); return [Math.sin(winkel(k)) * bx, y, c * (c > 0 ? vorn : hinten)]; });
  const kapuze = ([y, bx, hinten, grat, tief]) => Array.from({ length: n }, (_, k) => {
    const s = Math.sin(winkel(k)), c = Math.cos(winkel(k)), weg = Math.min(k, n - k) / V;         // weg: 0 am Grat, 1 an der Seite
    if (weg >= 1) return [s * bx, y, c * hinten];
    const bauch = 0.10 * Math.sin(Math.PI * weg);    // fast eben, zur Seite hin leicht gerundet
    return [Math.sign(s) * bx * (weg + bauch), y - tief * (1 - weg) ** 1.5, grat * (1 - weg + bauch * 0.6)];
  });
  kerbe(stein(haut(g, koerper.map(rund).concat(kopf.map(kapuze)), mat('figurenstein'), 0.45), 0));
}
function zwischen(ringe) {                       // zwischen je zwei Ringen einer mehr, auf einer weichen Linie
  return ringe.flatMap((r, i) => {
    const a = ringe[i - 1] || r, c = ringe[i + 1], d = ringe[i + 2] || c;
    return c ? [r, r.map((v, j) => (9 * (v + c[j]) - a[j] - d[j]) / 16)] : [r];
  });
}
// Hals und Unterseite des Schnabels: Steinart 4, dort ist uv.y die Tiefe der Kerbe, 0 bis 0,11. Der Himmel erreicht sie kaum, das Material dunkelt sie ab
function kerbe(netz) {
  const { position: P, uv, normal: N } = netz.geometry.attributes;
  const tief = i => Math.min(1, Math.max(0, (P.getY(i) - 0.645) / 0.055)) * Math.min(1, Math.max(0, P.getZ(i) / 0.035));
  for (let t = 0; t < P.count; t += 3) {
    const e = [t, t + 1, t + 2], y = e.map(i => P.getY(i));
    if (Math.min(...y) < 0.64 || Math.max(...y) > 0.7355 || e.some(i => P.getZ(i) < -0.001) || e.some(i => P.getZ(i) > 0.075 && N.getY(i) > -0.3)) continue;       // die letzte Bedingung: Spitze der Kapuze von vorn
    e.forEach(i => uv.setXY(i, uv.getX(i) + 40, 0.11 * tief(i)));
  }
}

// Sitzend, der Kopf hebt sich nach vorn, der Rücken fällt schräg ab. Zwei runde Augenhöcker, seitlich je ein kugelrunder Schenkel; Beine und Zehen
// sind nicht ausgearbeitet (w25, w26)
function frosch(g) {
  const d = (x, y, z) => {
    const a = Math.abs(x);                       // beide Seiten gleich
    const leib = weich(0.04, kapsel(x, y, z, [0, 0.00, 0.010], [0, 0.11, 0.022], 0.066, 0.052), kapsel(x, y, z, [0, 0.075, -0.040], [0, 0.170, 0.035], 0.058, 0.044));
    const kopf = weich(0.02, eiform(a, y, z, [0, 0.176, 0.056], [0.066, 0.030, 0.052]), eiform(x, y, z, [0, 0.168, 0.088], [0.040, 0.022, 0.034]));
    return weich(0.014, weich(0.03, leib, kopf), eiform(a, y, z, [0.078, 0.066, -0.026], [0.054, 0.058, 0.064]));
  };
  stein(figur(g, d, [0, 0.02, 0.000], [0, 0.170, 0.040], { seiten: 18, teile: 7, kappe: 3 }, mat('figurenstein')), 1);
  [-1, 1].forEach(s => stein(kugel(g, s * 0.040, 0.200, 0.052, 0.023, 0.024, 0.025, mat('figurenstein'), 9), 1));
}

// Liegend, 0,47 lang: Der Leib läuft hinten flach aus, vorn hebt sich der Kopf mit zwei kurzen Hörnern. Das Haus ist eine Schnur in drei Windungen,
// die sich zur Mitte hin verjüngt (w28)
function schnecke(g) {
  const d = (x, y, z) => {
    const a = Math.abs(x);
    return weich(0.03, kapsel(x, y, z, [0, 0.030, -0.205], [0, 0.048, -0.09], 0.028, 0.044), eiform(x, y, z, [0, 0.050, -0.005], [0.088, 0.062, 0.125]),
      kapsel(x, y, z, [0, 0.050, 0.07], [0, 0.066, 0.165], 0.050, 0.040), kapsel(a, y, z, [0.012, 0.066, 0.165], [0.056, 0.112, 0.205], 0.034, 0.011));
  };
  const M = mat('figurenstein'), P = [], n = 22;
  stein(figur(g, d, [0, 0.045, -0.19], [0, 0.068, 0.185], { seiten: 12, teile: 12, kappe: 2, weit: 0.25 }, M), 2);
  for (let i = 0; i <= n; i++) { const t = i / n, w = t * 2.7 * 2 * Math.PI + 2.2, r = 0.052 * (1 - t) ** 0.9; P.push([Math.sin(w) * r, 0.083 + 0.066 * t ** 1.1, -0.008 + Math.cos(w) * r * 1.15]); }
  stein(rohr(g, P, 0.038, M, { seiten: 6, spitz: 0.42 }), 2);
}

// Gedrungen sitzend: Leib wie ein Laib, darüber der runde Kopf mit breiten Löffeln, 13 cm lang und aussen ausgehöhlt. Der rechte liegt flach nach
// hinten über dem Rücken, der linke steht schräg auf (w23, w24)
function hase(g) {
  const M = mat('figurenstein');
  g.scale.setScalar(0.85);                       // ganze Höhe mit dem aufgestellten Ohr 0,26
  const leib = (x, y, z) => {
    const a = Math.abs(x);
    return weich(0.014, eiform(x, y, z, [0, 0.062, -0.022], [0.080, 0.086, 0.086]), eiform(x, y, z, [0, 0.100, 0.022], [0.064, 0.044, 0.062]), eiform(a, y, z, [0.030, 0.020, 0.062], [0.026, 0.026, 0.030]), eiform(a, y, z, [0.056, 0.036, -0.018], [0.038, 0.046, 0.056]));
  };
  stein(figur(g, leib, [0, 0.02, -0.005], [0, 0.11, 0.0], { seiten: 14, teile: 6, kappe: 2 }, M), 3);
  const kopf = (x, y, z) => weich(0.03, eiform(x, y, z, [0, 0.176, 0.030], [0.057, 0.051, 0.060]), eiform(x, y, z, [0, 0.163, 0.074], [0.036, 0.032, 0.034]));
  stein(figur(g, kopf, [0, 0.174, 0.005], [0, 0.170, 0.065], { seiten: 12, teile: 3, kappe: 3 }, M), 3);
  [[-1, [-0.040, 0.186, 0.018], [-0.30, 0.10, -1]], [1, [0.030, 0.200, 0.008], [0.62, 0.66, -0.62]]].forEach(([s, ort, r]) => {
    const o = gruppe(g, ...ort), l = Math.hypot(...r);
    o.rotation.set(Math.asin(r[1] / l), Math.atan2(-r[0], -r[2]), 0, 'YXZ');      // das Ohr wächst nach −z der Gruppe
    const ohr = (x, y, z) => Math.max(eiform(x, y, z, [0, 0, -0.062], [0.019, 0.037, 0.068]), -eiform(x, y, z, [s * 0.024, 0, -0.066], [0.017, 0.024, 0.046]));
    stein(figur(o, ohr, [0, 0, -0.115], [0, 0, -0.01], { seiten: 10, teile: 4, kappe: 2, weit: 0.12 }, M), 3);
  });
}
