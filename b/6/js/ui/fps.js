// Bildrate, sichtbar mit ?fps=1 oder S.fps. Solange sie sichtbar ist, wird laufend gezeichnet, sonst gäbe es im Stehen nichts zu messen.
// ctx.fps: Bilder pro Sekunde über die letzte halbe Sekunde, null ohne Messung.
import { S } from '../zustand.js';
import { $ } from '../helfer.js';

let immer = false, von = 0, bilder = 0;
export function init(ctx) {
  ctx.fps = null;
  immer = ctx.param.get('fps') === '1';
}
export function update(ctx) {
  const an = (immer || S.fps) && !ctx.still, el = $('fps');
  if (el.hidden === an) { el.hidden = !an; von = 0; el.textContent = '– Bilder/s'; }
  if (!an) { ctx.fps = null; return; }
  ctx.neuZeichnen();
  const jetzt = performance.now();
  if (!von) { von = jetzt; bilder = 0; return; }
  bilder++;
  if (jetzt - von < 500) return;
  ctx.fps = Math.round(bilder * 1000 / (jetzt - von));
  el.textContent = ctx.fps + ' Bilder/s · ' + ctx.backend + ' · ' + ctx.pixelRatio + '×';
  von = jetzt; bilder = 0;
}
