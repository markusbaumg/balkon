// Fach «Anzeige»: Renderer und Strahlen wählen (Entscheid 57). Gedrückt ist, was wirklich läuft; die Zeile darunter sagt, warum.
//   Renderer   Ein Wechsel lädt die Seite neu. Ort, Blick und Fach überstehen das (merkeStand in render/renderer.js)
//   Strahlen   Aus geht sofort. Ein geht sofort, wenn die Seite mit ihnen begonnen hat: Dann steht das Lesen schon in den Shadern der
//              Materialien. Sonst lädt sie neu, denn jedes Material brauchte einen neuen Shader, und das stockt
// Vor dem Neuladen fragt es, ob der Server antwortet: Ohne Netz stünde sonst die Fehlerseite des Browsers da statt der App.
import { S, haelt, setze } from '../zustand.js';
import * as wunsch from '../wunsch.js';
import { merkeStand, pruefeWebGPU } from '../render/renderer.js';
import { lage } from '../render/strahlen/index.js';
import { $ } from '../helfer.js';

// Höchstens zwei Zeilen in der halben Breite des Fachs, sonst reicht die Höhe quer nicht (geprüft in tools/pruefungen.js)
export const STRAHLEN = {
  an: 'Weiche Schatten, Licht prallt ab.',
  aus: 'Einfachere Schatten, spart Leistung.',
  laedt: 'Werden gerade vorbereitet.',
  spaet: 'Laden noch, kommen von selbst.',
  pause: 'Machen Pause, sonst ruckelt es.',
  fehlt: 'Nicht geladen. Nochmals: «An»',
  niedrig: 'Ruhen in der Qualität «Niedrig».'
};
// In der Szene «Abendsonne» steht dort auch, woher der Schatten der Sonne kommt: aus der Schattenkarte, aus der geschlossenen Form oder gar nicht
export const KURZ = { an: 'Licht prallt ab.', aus: 'Ausgeschaltet.', laedt: 'In Vorbereitung.', spaet: 'Laden noch.', pause: 'Machen Pause.', fehlt: 'Nicht geladen.', niedrig: 'Aus («Niedrig»).' };
export const SONNE = { karte: 'Sonne: genauer Schatten.', formel: 'Sonne: einfacher Schatten.', aus: 'Sonne: ohne Schatten.' };
export const alleTexte = () => [...Object.values(STRAHLEN), ...Object.values(KURZ).flatMap(k => Object.values(SONNE).map(s => k + ' ' + s))];
const sonnenweg = ctx => S.scene === 'abendsonne' ? ctx.sonne.weg : '';           // render/sonne.js
const FRIST = 5000;                              // ms: so lange darf der Server für seine Antwort brauchen
let wartet = '', ohneNetz = '', gezeigt = '', gefragt = false;             // wartet, ohneNetz: 'renderer' oder 'strahlen'

const knoepfe = id => $(id).querySelectorAll('button');
export const laeuft = ctx => ctx.backend.startsWith('WebGPU') ? 'webgpu' : 'webgl2';

export function init(ctx) {
  knoepfe('renderer').forEach(b => b.addEventListener('click', () => waehleRenderer(ctx, b.dataset.renderer)));
  knoepfe('strahlen').forEach(b => b.addEventListener('click', () => waehleStrahlen(ctx, b.dataset.strahlen === 'an')));
}

function waehleRenderer(ctx, renderer) {
  if (wartet) return;
  const merke = () => { wunsch.loese(ctx.param, 'r'); setze({ renderer }); };
  if (renderer === laeuft(ctx)) { ohneNetz = ''; merke(); } else ladeNeu(ctx, 'renderer', merke);
}
function waehleStrahlen(ctx, an) {
  if (wartet) return;
  const merke = () => { wunsch.loese(ctx.param, 'rt'); setze({ strahlen: an }); ctx.neuZeichnen(); };
  if (an && (!ctx.strahlen || ctx.strahlen.zustand === 'fehlt')) ladeNeu(ctx, 'strahlen', merke); else { ohneNetz = ''; merke(); }
}
async function ladeNeu(ctx, was, merke) {
  wartet = was; ohneNetz = '';
  const abbruch = new AbortController(), uhr = setTimeout(() => abbruch.abort(), FRIST);
  try { await fetch(location.href, { method: 'HEAD', cache: 'no-store', signal: abbruch.signal }); }       // jede Antwort genügt
  catch (e) { wartet = ''; ohneNetz = was; return; } finally { clearTimeout(uhr); }
  merke();
  if (was === 'renderer' && !haelt('renderer')) wunsch.trage(ctx.param, 'r', S.renderer);                  // gesperrter Speicher: Die Wahl reist in der Adresse mit. Die Strahlen brauchen das nicht, neu geladen wird nur für «An», und das ist die Vorgabe
  merkeStand({ x: S.x, z: S.z, yaw: S.yaw, pitch: S.pitch, eye: S.eye, open: true, fach: 'anzeige' });     // das Licht steht im Speicher, zustand.js
  location.reload();
}

// Jeder Takt: Die Leiter gibt die Strahlen auf und holt sie zurück, ohne dass sich der Zustand ändert.
export function update(ctx) {
  if (!S.open || $('renderer').closest('.fach').hidden) return;
  if (!gefragt) { gefragt = true; pruefeWebGPU(ctx); }                     // erst hier: Wer das Fach nie öffnet, braucht die Antwort nicht
  const r = laeuft(ctx), s = lage(ctx), sonne = sonnenweg(ctx), neu = [r, ctx.webgpu, s, sonne, wartet, ohneNetz].join();
  if (neu === gezeigt) return;
  gezeigt = neu;
  knoepfe('renderer').forEach(b => { b.setAttribute('aria-pressed', b.dataset.renderer === r); b.disabled = b.dataset.renderer === 'webgpu' && ctx.webgpu === false; });
  knoepfe('strahlen').forEach(b => b.setAttribute('aria-pressed', (b.dataset.strahlen === 'an') === (s !== 'aus')));
  const text = (was, t) => { $(was + 'T').textContent = wartet === was ? 'Die Seite lädt neu.' : ohneNetz === was ? 'Kein Netz. Wechsel nicht möglich.' : t; };
  text('renderer', ctx.webgpu === false ? 'Dieses Gerät hat kein WebGPU.' : 'Ein Wechsel lädt die Seite neu.');
  text('strahlen', sonne ? KURZ[s] + ' ' + SONNE[sonne] : STRAHLEN[s]);
}
