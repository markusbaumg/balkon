// Alle künstlichen Lichtquellen als eine Liste, berechnet aus Zustand und Massen. Rasterlicht, Leuchtkörper,
// Strahlen und Bedienung lesen dieselbe Liste; so wird kein Licht doppelt gezählt. Kein Three.js hier.
//   quellen(S) → [{ id, art, pos: [x, y, z], radius, lumen, farbe: [r, g, b], an }]
//   farbe: linear (nicht sRGB), grösster Kanal höchstens 1. Lichtstärke in cd, mal farbe: rundum lumen / 4π; die Deckenlampen sind
//   flach und strahlen nur nach unten, dort lumen / π mal Cosinus des Winkels zur Senkrechten, über pos[1] nichts.
//   pos: Mitte des Leuchtkörpers, bei den Deckenlampen die Unterkante der Haube.
//   lumen: schon mit dem Helligkeitsregler verrechnet. an: false heisst, die Quelle gibt nichts ab.
// Anzahl und Reihenfolge sind fest, unabhängig vom Zustand.
import { DIM, TER, ketteZ } from './masse.js';
import { clamp, lerp } from './helfer.js';

export const LM_KUGEL = 50;                      // Datenblatt der Kette (docs/LAMPEN.md)
export const LM_LAMPE = 800;                     // ungefähre Angabe von Markus
export const LM_LATERNE = 60, LM_FEUER = 1200;   // geschätzt (docs/TERRASSE-AUFBAU.md, Abschnitt 4); das Flackern macht render/licht.js
const HAUBE_UNTEN = 0.10;                        // Unterkante der Haube unter der Decke; ihr Radius ist DIM.lampR

export const ketteKelvin = t => 2000 + 4500 * t;          // Regler «Weisston» der Kette
export const lampeKelvin = t => 2200 + 4300 * t;          // Weisston der Deckenlampen (lampTone)
const abgabe = regler => Math.pow(regler, 1.6);           // Reglerstellung → abgegebene Lichtmenge, wie in v1

const linear = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
function kelvin(K) {                             // Farbtemperatur als sRGB 0..1 (Näherung nach Tanner Helland)
  K /= 100;
  let r, g, b;
  if (K <= 66) { r = 255; g = 99.4708 * Math.log(K) - 161.1196; b = K <= 19 ? 0 : 138.5177 * Math.log(K - 10) - 305.0448; }
  else { r = 329.6987 * Math.pow(K - 60, -0.1332); g = 288.1222 * Math.pow(K - 60, -0.0755); b = 255; }
  return [r, g, b].map(v => clamp(v, 0, 255) / 255);
}
export function weiss(K) {                       // Weisslicht, teilweise entsättigt: das Auge gewöhnt sich an warmes Licht. Weniger als v1, weil AgX selbst entsättigt
  const k = kelvin(K);
  return [lerp(k[0], 1, 0.3), lerp(k[1], 1, 0.3), lerp(k[2], 1, 0.22)].map(linear);
}
function hsl(h, s, l) {
  h = (h % 1 + 1) % 1;
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)].map(linear);
}

const BUNT = [0.0, 0.09, 0.15, 0.36, 0.52, 0.62, 0.78, 0.92];            // Farbtöne für «Bunt»
function kugelFarbe(S, i) {
  if (S.mode === 'white') return weiss(ketteKelvin(S.tone));
  if (S.mode === 'color') return hsl(S.hue, 1, 0.55);
  if (S.mode === 'multi') return hsl(BUNT[i % BUNT.length] + S.shift, 1, 0.55);
  return hsl(0.86 + 0.44 * i / (DIM.chain.n - 1) + S.shift, 1, 0.55);
}

export function quellen(S) {
  const liste = [], K = DIM.chain;
  const kugelLm = LM_KUGEL * abgabe(S.bright), ketteAn = S.chainOn && kugelLm > 0.01;
  for (let i = 0; i < K.n; i++) {
    liste.push({ id: 'kugel-' + i, art: 'kugel', pos: [K.x0 + i * K.pitch, K.y, ketteZ(i)], radius: K.r, lumen: kugelLm, farbe: kugelFarbe(S, i), an: ketteAn });
  }
  const lampeLm = LM_LAMPE * abgabe(S.lampBright), lampeFarbe = weiss(lampeKelvin(S.lampTone));
  DIM.lampX.forEach((x, i) => {
    liste.push({ id: 'deckenlampe-' + i, art: 'deckenlampe', pos: [x, DIM.H - HAUBE_UNTEN, DIM.lampZ], radius: DIM.lampR, lumen: lampeLm, farbe: lampeFarbe, an: S.lamps && lampeLm > 0.01 });
  });
  TER.laternen.forEach((p, i) => {
    liste.push({ id: 'laterne-' + i, art: 'laterne', pos: p, radius: 0.05, lumen: LM_LATERNE, farbe: weiss(2200), an: S.lanterns });
  });
  liste.push({ id: 'feuer-0', art: 'feuer', pos: TER.feuer, radius: 0.15, lumen: LM_FEUER, farbe: [1, 0.36, 0.09], an: S.fire });
  return liste;
}
