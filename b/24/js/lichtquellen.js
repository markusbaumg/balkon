// Alle künstlichen Lichtquellen als eine Liste, berechnet aus Zustand und Massen. Rasterlicht, Leuchtkörper,
// Strahlen und Bedienung lesen dieselbe Liste; so wird kein Licht doppelt gezählt. Kein Three.js hier.
//   quellen(S) → [{ id, art, pos: [x, y, z], radius, lumen, farbe: [r, g, b], an }]
//   farbe: linear (nicht sRGB), grösster Kanal höchstens 1. Lichtstärke in cd, mal farbe: rundum lumen / 4π; Deckenlampen und Wegleuchten sind
//   flach (flach(q)) und strahlen nur nach unten, dort lumen / π mal Cosinus des Winkels zur Senkrechten, über pos[1] nichts.
//   pos: Mitte des Leuchtkörpers, bei Deckenlampen und Wegleuchten seine Unterkante.
//   lumen: schon mit dem Helligkeitsregler verrechnet. an: false heisst, die Quelle gibt nichts ab.
// Anzahl und Reihenfolge sind fest, unabhängig vom Zustand.
import { DIM, TER, gruenY, ketteZ } from './masse.js';
import { clamp } from './helfer.js';

export const LM_KUGEL = 50;                      // Datenblatt der Kette (docs/LAMPEN.md)
export const LM_LAMPE = 800;                     // ungefähre Angabe des Bauherrn
export const LM_LATERNE = 120, LM_FEUER = 85;     // nach dem Bild gewählt, nicht gemessen (docs/spuren/t-abstimmung.md); das Flackern macht render/licht.js
export const FEUER_HOCH = 0.15;                   // Ort des Lichts über TER.feuer: im oberen Teil der Flammen (Spitze bei 0,18). Den Rand der Schale schont der Quellradius in render/licht.js
export const LM_SOLAR = 3, SOLAR_K = 3000;       // Wegleuchten: warmweiss (Entscheid 63), Stärke nach dem Bild gewählt
const HAUBE_UNTEN = 0.10;                        // Unterkante der Haube unter der Decke; DIM.lampR ist nur noch der Radius der Lichtquelle, die Haube selbst misst DIM.haube

export const ketteKelvin = t => 2000 + 4500 * t;          // Regler «Weisston» der Kette
export const lampeKelvin = t => 2200 + 4300 * t;          // Weisston der Deckenlampen (lampTone)
const abgabe = regler => Math.pow(regler, 1.6);           // Reglerstellung → abgegebene Lichtmenge, wie in v1

// Die Sonne der Szene «Abendsonne» (Entscheid 48). Kein Eintrag in quellen(): Sie ist keine Lampe, hat ihren eigenen Schatten (render/sonne.js), und ihre
// Stärke folgt dem Himmel (szene/umgebung/himmel.js). Richtung gemessen an den Schatten der Fotos 09 und 10: 26,3° von Westen gegen Süden (± 1°),
// 8,6° über dem Horizont (± 0,7°).
const GRAD = Math.PI / 180, SONNE_AZIMUT = 26.3, SONNE_HOCH = 8.6;
export const SONNE = {
  azimut: SONNE_AZIMUT,
  richtung: [-Math.cos(SONNE_HOCH * GRAD) * Math.cos(SONNE_AZIMUT * GRAD), Math.sin(SONNE_HOCH * GRAD), Math.cos(SONNE_HOCH * GRAD) * Math.sin(SONNE_AZIMUT * GRAD)],       // von der Terrasse zur Sonne, Länge 1
  farbe: [2.2, 0.744, 0],                       // linear, Leuchtdichte 1. Am Bild gewählt (Entscheid 84): Die Westfront liegt damit gut halb zwischen dem früheren Ton (1.95, 0.81, 0.1) und Foto 12
  lux: 13000,                                    // quer zum Strahl
  scheibe: Math.tan(0.265 * GRAD)                // halber Durchmesser am Himmel: so weich wird ihr Schatten je Meter Abstand
};

export const flach = q => q.art === 'deckenlampe' || q.art === 'solar';
// Die Wegleuchten stehen weder in der Schattenrechnung noch in den Strahlen: Sie leuchten einen halben Meter weit, und jede Lampe dort kostet
// an jedem Bildpunkt (render/schatten, render/strahlen).
export const wirftSchatten = q => q.art !== 'solar';

const linear = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
function kelvin(K) {                             // Farbtemperatur als sRGB 0..1 (Näherung nach Tanner Helland)
  K /= 100;
  let r, g, b;
  if (K <= 66) { r = 255; g = 99.4708 * Math.log(K) - 161.1196; b = K <= 19 ? 0 : 138.5177 * Math.log(K - 10) - 305.0448; }
  else { r = 329.6987 * Math.pow(K - 60, -0.1332); g = 288.1222 * Math.pow(K - 60, -0.0755); b = 255; }
  return [r, g, b].map(v => clamp(v, 0, 255) / 255);
}
// Weissabgleich wie bei Auge und Kamera: Die Lampe gilt gegen ein Bezugsweiss, und nur ein Teil des Unterschieds bleibt sichtbar.
// So liest sich ein weisser Tisch bei 2700 K fast weiss, und 2200, 2700 und 6500 K bleiben klar verschieden.
//   BEZUG    Farbtemperatur, die als reines Weiss erscheint     REST  Anteil der Abweichung, der je Kanal bleibt (1 = keine Gewöhnung, 0 = alles weiss)
const BEZUG = 4500, REST = [1, 0.68, 0.55];          // Rot, Grün, Blau: Blau stärker abgeglichen, sonst kippt Warmweiss ins Olivgelbe
export function weiss(K) {                       // linear, grösster Kanal 1
  const k = kelvin(K).map(linear), b = kelvin(BEZUG).map(linear), f = k.map((v, i) => Math.pow(Math.max(v, 1e-3) / b[i], REST[i])), hoch = Math.max(...f);
  return f.map(v => v / hoch);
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
  DIM.lampen.forEach(([x, z], i) => {
    liste.push({ id: 'deckenlampe-' + i, art: 'deckenlampe', pos: [x, DIM.H - HAUBE_UNTEN, z], radius: DIM.lampR, lumen: lampeLm, farbe: lampeFarbe, an: S.lamps && lampeLm > 0.01 });
  });
  TER.laternen.forEach((p, i) => {
    liste.push({ id: 'laterne-' + i, art: 'laterne', pos: p, radius: 0.05, lumen: LM_LATERNE, farbe: weiss(2200), an: S.lanterns });
  });
  liste.push({ id: 'feuer-0', art: 'feuer', pos: [TER.feuer[0], TER.feuer[1] + FEUER_HOCH, TER.feuer[2]], radius: 0.2, lumen: LM_FEUER, farbe: [1, 0.40, 0.11], an: S.fire });
  // Wegleuchten neben den Trittplatten, immer am Schluss: So behalten die Lampen mit Schatten ihre Nummern
  TER.wegleuchten.forEach(([x, z], i) => {
    liste.push({ id: 'solar-' + i, art: 'solar', pos: [x, gruenY(x, z) + TER.linseY - 0.015, z], radius: 0.05, lumen: LM_SOLAR, farbe: weiss(SOLAR_K), an: S.solar });
  });
  return liste;
}
