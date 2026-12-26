// Bildrate: gezeichnete Bilder pro Sekunde, nur mit ?fps=1 in der Adresse; die Marke von assets/version.js genügt sonst. Solange sie sichtbar ist,
// wird laufend gezeichnet, sonst gäbe es im Stehen nichts zu messen. Die Marke darunter (assets/version.js) zählt dagegen die Bildwechsel des Browsers.
// ctx.fps: Bilder pro Sekunde über die letzte halbe Sekunde, null ohne Messung.
import { S, setze } from '../zustand.js';
import { $ } from '../helfer.js';

let von = 0, bilder = 0;
export function init(ctx) {
  ctx.fps = null;
  if (ctx.param.get('fps') === '1') setze({ fps: true }, { merken: false });
  else if (S.fps) setze({ fps: false });         // früher gab es dafür einen Schalter, sein Wert kann noch gespeichert sein
}
export function update(ctx) {
  const an = S.fps && !ctx.still, el = $('fps');
  if (el.hidden === an) { el.hidden = !an; von = 0; el.textContent = 'gezeichnet –'; }
  if (!an) { ctx.fps = null; return; }
  ctx.neuZeichnen();
  const jetzt = performance.now();
  if (!von) { von = jetzt; bilder = 0; return; }
  bilder++;
  if (jetzt - von < 500) return;
  ctx.fps = Math.round(bilder * 1000 / (jetzt - von));
  el.textContent = 'gezeichnet ' + ctx.fps + ' · ' + ctx.backend + ' · ' + ctx.pixelRatio + '×';
  von = jetzt; bilder = 0;
}
