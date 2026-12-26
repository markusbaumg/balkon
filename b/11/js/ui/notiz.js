// Kurze Meldung oben im Bild, am selben Platz wie der Name der Lichtszene (ui/szenen.js). Kommt inzwischen ein Szenenname, bleibt der stehen.
import { $ } from '../helfer.js';

let uhr = 0;
export function notiz(text, ms = 2600) {
  const el = $('szene');
  el.textContent = text; el.classList.remove('gone');
  clearTimeout(uhr);
  uhr = setTimeout(() => { if (el.textContent === text) el.classList.add('gone'); }, ms);
}
