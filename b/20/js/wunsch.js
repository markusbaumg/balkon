// Welcher Renderer, mit oder ohne Strahlen: Was gilt, sagt zuerst die Adresse, dann die Wahl im Fach «Anzeige» (S.renderer, S.strahlen).
// Während einer Messung (?bench=) zählt die gespeicherte Wahl nicht, wie bei der Bildqualität: Sonst liessen sich zwei Läufe nicht vergleichen.
// Beides sind Einstellungen des Geräts, kein Licht: Rundgang und Szenen rühren sie nicht an.
//   renderer(param)      'webgpu', 'webgl2' oder '' (WebGPU, wo es das gibt). ?r=webgl2 und ?r=webgpu gehen vor
//   strahlen(param)      'aus', 'an' oder 'immer' (?rt=1: auch in der Qualität «niedrig»). ?rt=0 und ?rt=1 gehen vor
//   loese(param, name)   nimmt eine Angabe aus der Adresse, ohne neu zu laden: Wer selbst wählt, behält das letzte Wort. Mit ihr geht ?bench=,
//                        sonst begänne beim nächsten Laden die Messung von vorn, und die Wahl zählte wieder nicht
//   trage(param, name, wert)   schreibt eine Angabe in die Adresse, ohne neu zu laden: für Browser, die nichts speichern
import { S, RENDERER } from './zustand.js';

const misst = param => !!param.get('bench') && param.get('bench') !== '0';

export function renderer(param) {
  const r = param.get('r');
  return r && RENDERER.includes(r) ? r : misst(param) ? '' : S.renderer;
}
export function strahlen(param) {
  const rt = param.get('rt');
  return rt === '0' ? 'aus' : rt === '1' ? 'immer' : misst(param) || S.strahlen ? 'an' : 'aus';
}
export function loese(param, name) {
  const weg = [name, 'bench'].filter(n => param.has(n));
  if (!weg.length) return;
  weg.forEach(n => param.delete(n));
  zeige(param);
}
export function trage(param, name, wert) { param.set(name, wert); zeige(param); }
function zeige(param) {
  const rest = param.toString();
  try { history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch (e) { /* ohne Belang */ }
}
