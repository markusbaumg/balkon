// Der Zustand der App: Vorgabewerte, Prüfen, Speichern, Abonnieren.
//   S                          aktueller Zustand, nur lesen
//   setze(teil, opt)           einzige Stelle, die S ändert; opt.merken = false speichert nicht
//   beiAenderung(fn, [namen])  fn(geaendert, S) nach jeder Änderung; mit Namen nur, wenn einer davon dabei ist
// Bedeutung der Schlüssel: docs/ARCHITEKTUR.md.
import { clamp } from './helfer.js';
import { AUGE } from './masse.js';

const SPEICHER = 'balkon-nacht-2';
export const MODI = ['white', 'color', 'multi', 'grad'];
export const STUFEN = ['auto', 'niedrig', 'hoch', 'foto'];

export const S = {
  x: 21.0, z: 1.25, yaw: Math.PI / 2, pitch: -0.03, eye: AUGE,                        // Standpunkt und Blick
  night: 0.65,                                                                        // Draussen: 0 Abend, 1 Nacht
  chainOn: true, bright: 0.8, mode: 'white', tone: 0.155, hue: 0.07, shift: 0,        // Lichterkette
  lamps: false, lampBright: 1, lampTone: 500 / 4300,                                  // Deckenlampen; lampTone 0..1 = 2200..6500 K, Vorgabe 2700 K
  fire: false, lanterns: false,
  scene: '',                                                                          // Name der Lichtszene, leer = von Hand
  quality: 'auto', fps: false, open: true
};
// Was gespeichert wird. Standpunkt, Augenhöhe und Lichtszene beginnen bei jedem Laden neu.
const MERKEN = ['night', 'chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns', 'quality', 'fps', 'open'];
const ANTEILE = ['night', 'bright', 'tone', 'hue', 'shift', 'lampBright', 'lampTone'];     // Werte von 0 bis 1

const hoerer = [];
export function beiAenderung(fn, namen) {
  const h = { fn, namen: namen || null };
  hoerer.push(h);
  return () => { const i = hoerer.indexOf(h); if (i >= 0) hoerer.splice(i, 1); };      // abmelden
}

function gueltig(k, v) {                         // geprüfter Wert oder undefined
  if (typeof v !== typeof S[k] || v !== v) return undefined;
  if (k === 'mode') return MODI.includes(v) ? v : undefined;
  if (k === 'quality') return STUFEN.includes(v) ? v : undefined;
  return ANTEILE.includes(k) ? clamp(v, 0, 1) : v;
}

export function setze(teil, opt) {
  const geaendert = new Set();
  for (const k in teil) {
    if (!(k in S)) continue;
    const v = gueltig(k, teil[k]);
    if (v !== undefined && v !== S[k]) { S[k] = v; geaendert.add(k); }
  }
  if (!geaendert.size) return geaendert;
  hoerer.slice().forEach(h => { if (!h.namen || h.namen.some(n => geaendert.has(n))) h.fn(geaendert, S); });
  if (!(opt && opt.merken === false) && MERKEN.some(k => geaendert.has(k))) speichere();
  return geaendert;
}

let uhr = 0;
function speichere() {
  clearTimeout(uhr);
  uhr = setTimeout(() => {
    try { localStorage.setItem(SPEICHER, JSON.stringify(Object.fromEntries(MERKEN.map(k => [k, S[k]])))); } catch (e) { /* gesperrter Speicher */ }
  }, 400);
}

export function lade() {                         // einmal beim Start, vor den Modulen
  try {
    const o = JSON.parse(localStorage.getItem(SPEICHER) || 'null') || {};
    setze(Object.fromEntries(MERKEN.filter(k => k in o).map(k => [k, o[k]])), { merken: false });
  } catch (e) { /* gesperrter oder kaputter Speicher: Vorgabewerte */ }
}
