// Kurze Meldung oben im Bild, auch der Name der Lichtszene (ui/szenen.js). Ein Element, ein Zeitgeber: Die neuste Meldung gilt und steht ihre ganze Zeit.
import { $ } from '../helfer.js';

let uhr = 0;
export function notiz(text, ms = 2600) {
  const el = $('szene');
  el.textContent = text; el.classList.remove('gone');
  clearTimeout(uhr);
  uhr = setTimeout(() => el.classList.add('gone'), ms);
}
