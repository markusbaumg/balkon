// Strahlen: weiche Schatten aller Lampen und ein diffuser Abpraller. Voreinstellung (Entscheid 44).
// Was gilt, sagt wunsch.js: die Adresse, sonst die Wahl im Fach «Anzeige».
//   ?rt=0   aus: Gerechnet und nachgeladen wird nichts, die Shader der Materialien sind die ohne Strahlen
//   ?rt=1   auch in der Qualität «niedrig», die sonst ohne bleibt
// Das erste Bild wartet nicht auf sie. init() legt nur das Lesen in die Shader (lesen.js). Nach dem ersten Bild ruft main.js hole() für die
// Dateien und lade() für die Shader ihrer Durchgänge; erst danach blendet einbau.js sie ein.
//   ctx.strahlen = { zustand, an, vorpass, vorBild() }
//     zustand   'laedt', 'da' oder 'fehlt' (nicht geladen, es bleibt bei den gerechneten Schatten)
//     an        true, solange die Materialien die Strahlen lesen
//     vorpass   Ziel ihres Vorpasses, wenn sie in diesem Bild gerechnet haben, sonst null
import * as wunsch from '../../wunsch.js';
import { S } from '../../zustand.js';
import { baueLeser } from './lesen.js';

const FRIST = 20000;                             // ms: Hängt eine Datei länger, geht es ohne Strahlen weiter
let einbau = null, leser = null, modul = null;

export function init(ctx) {
  if (wunsch.strahlen(ctx.param) === 'aus') return;
  leser = baueLeser(ctx.renderer, ctx.camera, ctx.schatten.vor, ctx.schatten.puffer, ctx.sonne.bild.texture);
  ctx.schatten.teile(leser);
  ctx.strahlen = { zustand: 'laedt', get an() { return gelten(); }, vorpass: null, vorBild() {} };
}

// Holt die Dateien; true, wenn sie da sind. Ohne Netz bleibt es bei den gerechneten Schatten.
export async function hole(ctx) {
  if (!leser) return false;
  let uhr;
  const frist = new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('keine Antwort')), FRIST); });
  try { modul = await Promise.race([import('./einbau.js'), frist]); return true; }
  catch (e) { ctx.strahlen.zustand = 'fehlt'; console.warn('Strahlen nicht geladen, es bleibt bei den gerechneten Schatten: ' + e.message); return false; }
  finally { clearTimeout(uhr); }
}
// Übersetzt und meldet die Strahlen an. uebersetze: render/vorwaermen.js
export async function lade(ctx, uebersetze) {
  try { await modul.init(ctx, leser, uebersetze); } catch (e) { ctx.strahlen.zustand = 'fehlt'; throw e; }
  einbau = modul;
}
export const gelten = () => !!leser && leser.u.quelle.value === 1;         // lesen die Materialien gerade die Strahlen?
// Was gerade gilt, für das Fach «Anzeige» und SIM.info(): 'an', 'aus', 'laedt', 'fehlt' (nicht geladen), 'niedrig' (in dieser Qualität
// ohne), 'pause' (von der Leiter aufgegeben)
export function lage(ctx) {
  const soll = wunsch.strahlen(ctx.param);
  if (soll === 'aus' || !leser) return 'aus';
  if (ctx.strahlen.zustand === 'fehlt') return 'fehlt';
  if (S.quality === 'niedrig' && soll !== 'immer') return 'niedrig';
  return !einbau ? 'laedt' : ctx.last.werte.strahlen > 0 ? 'an' : 'pause';
}
export function update(ctx, dt) { if (einbau) einbau.update(ctx, dt); }
