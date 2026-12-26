// Der Zustand der App: Vorgabewerte, Prüfen, Speichern, Abonnieren.
//   S                          aktueller Zustand, nur lesen
//   setze(teil, opt)           einzige Stelle, die S ändert; opt.merken = false speichert nicht. Gespeichert werden nur die
//                              Schlüssel, die wirklich gesetzt wurden: Was der Rundgang einstellt, gerät so nie in den Speicher.
//   merkeWerte(teil)           speichert Werte, ohne S zu ändern: für eine Lichtszene, die jemand selbst wählt. S blendet erst
//                              zu ihren Werten hin, im Speicher steht gleich das Ziel.
//   haelt(name)                speichert sofort und sagt, ob der Wert danach wirklich im Speicher steht (gesperrt: nein)
//   beiAenderung(fn, [namen])  fn(geaendert, S) nach jeder Änderung; mit Namen nur, wenn einer davon dabei ist
// Bedeutung der Schlüssel: docs/ARCHITEKTUR.md.
import { clamp } from './helfer.js';
import { AUGE } from './masse.js';

const SPEICHER = 'balkon-nacht-2';
export const MODI = ['white', 'color', 'multi', 'grad'];
export const STUFEN = ['auto', 'niedrig', 'hoch', 'foto'];
export const RENDERER = ['', 'webgpu', 'webgl2'];

export const S = {
  x: 21.0, z: 1.25, yaw: Math.PI / 2, pitch: -0.03, eye: AUGE,                        // Standpunkt und Blick
  night: 0.65,                                                                        // Draussen: 0 Abend, 1 Nacht
  chainOn: true, bright: 0.8, mode: 'white', tone: 0.155, hue: 0.07, shift: 0,        // Lichterkette
  lamps: false, lampBright: 1, lampTone: 500 / 4300,                                  // Deckenlampen; lampTone 0..1 = 2200..6500 K, Vorgabe 2700 K
  fire: false, lanterns: false, solar: false,                                         // Feuerschale, Laternen, Solarlichter
  scene: '',                                                                          // Name der Lichtszene, leer = von Hand
  renderer: '', strahlen: true,                                                       // Wahl im Fach «Anzeige»; '' = WebGPU, wo es das gibt. Was gilt: wunsch.js
  quality: 'auto', fps: false, open: false                                           // die Leiste beginnt eingeklappt: freies Bild
};
// Was gespeichert wird. Standpunkt und Augenhöhe beginnen bei jedem Laden neu.
const MERKEN = ['night', 'chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns', 'solar', 'scene', 'quality', 'renderer', 'strahlen', 'fps', 'open'];
const ANTEILE = ['night', 'bright', 'tone', 'hue', 'shift', 'lampBright', 'lampTone'];     // Werte von 0 bis 1

const gemerkt = {};                              // was im Speicher steht oder gleich dort landet
const hoerer = [];
export function beiAenderung(fn, namen) {
  const h = { fn, namen: namen || null };
  hoerer.push(h);
  return () => { const i = hoerer.indexOf(h); if (i >= 0) hoerer.splice(i, 1); };      // abmelden
}

function gueltig(k, v) {                         // geprüfter Wert oder undefined
  if (typeof v !== typeof S[k] || (typeof v === 'number' && !Number.isFinite(v))) return undefined;
  if (k === 'pitch') return clamp(v, -1.55, 1.55);
  if (k === 'eye') return clamp(v, 0.2, 3);
  if (k === 'scene') return v.length <= 40 ? v : undefined;
  if (k === 'mode') return MODI.includes(v) ? v : undefined;
  if (k === 'quality') return STUFEN.includes(v) ? v : undefined;
  if (k === 'renderer') return RENDERER.includes(v) ? v : undefined;
  return ANTEILE.includes(k) ? clamp(v, 0, 1) : v;
}

export function setze(teil, opt) {
  const geaendert = new Set();
  for (const k in teil) {
    if (!(k in S)) continue;
    const v = gueltig(k, teil[k]);
    if (v !== undefined && v !== S[k]) { S[k] = v; geaendert.add(k); }
  }
  if (geaendert.size) hoerer.slice().forEach(h => { if (!h.namen || h.namen.some(n => geaendert.has(n))) h.fn(geaendert, S); });
  if (!(opt && opt.merken === false)) merke(Object.keys(teil).filter(k => MERKEN.includes(k)));
  return geaendert;
}

let uhr = 0;
function merke(namen, werte = S) {
  const neu = namen.filter(k => gemerkt[k] !== werte[k]);
  if (!neu.length) return;
  neu.forEach(k => { gemerkt[k] = werte[k]; });
  clearTimeout(uhr);
  uhr = setTimeout(schreibe, 400);
}
function schreibe() {                            // nur, wenn etwas aussteht: Sonst überschriebe eine zweite offene Seite den Speicher
  if (!uhr) return;
  clearTimeout(uhr); uhr = 0;
  try { localStorage.setItem(SPEICHER, JSON.stringify(gemerkt)); } catch (e) { /* gesperrter Speicher */ }
}

export function haelt(name) {
  schreibe();
  try { return JSON.parse(localStorage.getItem(SPEICHER))[name] === S[name]; } catch (e) { return false; }
}

export function merkeWerte(teil) {
  const gut = {};
  for (const k in teil) if (MERKEN.includes(k)) { const v = gueltig(k, teil[k]); if (v !== undefined) gut[k] = v; }
  merke(Object.keys(gut), gut);
}

export function lade() {                         // einmal beim Start, vor den Modulen
  // Wer die Seite gleich nach einer Wahl verlässt oder neu lädt, behält sie. Erst hier: Die Werkzeuge laden dieses Modul auch ohne Browser.
  window.addEventListener('pagehide', schreibe);
  document.addEventListener('visibilitychange', () => { if (document.hidden) schreibe(); });
  try {
    const o = JSON.parse(localStorage.getItem(SPEICHER) || 'null') || {};
    const alt = MERKEN.filter(k => k in o && gueltig(k, o[k]) !== undefined);
    setze(Object.fromEntries(alt.map(k => [k, o[k]])), { merken: false });
    alt.forEach(k => { gemerkt[k] = S[k]; });
  } catch (e) { /* gesperrter oder kaputter Speicher: Vorgabewerte */ }
}
