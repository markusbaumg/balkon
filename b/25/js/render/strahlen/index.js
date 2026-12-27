// Strahlen: weiche Schatten aller Lampen und ein diffuser Abpraller. Voreinstellung (Entscheid 44).
// Was gilt, sagt wunsch.js: die Adresse, sonst die Wahl im Fach «Anzeige».
//   ?rt=0   aus: Gerechnet und nachgeladen wird nichts, die Shader der Materialien sind die ohne Strahlen
//   ?rt=1   auch in der Qualität «niedrig», die sonst ohne bleibt
// Das erste Bild wartet nicht auf sie. init() legt nur das Lesen in die Shader (lesen.js). Nach dem ersten Bild ruft main.js hole() für die
// Dateien und lade() für die Shader ihrer Durchgänge; erst danach blendet einbau.js sie ein.
// Sind die Dateien nach der Frist nicht da, geht der Start ohne sie zu Ende, und nichts wartet mehr (Entscheid 84). Dieselbe Anfrage läuft weiter:
// Kommen die Dateien doch noch, ruft update() lade() nach, sobald die Strahlen auch gelten sollen (nicht bei «Aus» und nicht in «niedrig»). Das
// stockt einmal kurz. update() läuft nur auf einer sichtbaren Seite, im Hintergrund beginnt darum nichts.
//   ?rtfrist=1500   andere Frist in ms, nur zum Prüfen
//   ctx.strahlen = { zustand, an, holtNach, verspaetung, vorpass, vorBild() }
//     zustand   'laedt'   Dateien oder Shader unterwegs
//               'spaet'   nach der Frist fehlen die Dateien noch oder warten darauf, gebraucht zu werden; die App läuft ohne Strahlen
//               'da'      bereit
//               'fehlt'   nicht geladen, es bleibt bei den gerechneten Schatten
//     an        true, solange die Materialien die Strahlen lesen
//     holtNach  true, während verspätete Strahlen übersetzt und eingeblendet werden: Diese Bilder zählt die Messung nicht (messung.js)
//     verspaetung   null, oder wann was geschah, in s seit dem Aufruf der Seite: { frist, dateien, beginn, bereit, voll }, dazu neue Shader (programme)
//     vorpass   Ziel ihres Vorpasses, wenn sie in diesem Bild gerechnet haben, sonst null
import * as wunsch from '../../wunsch.js';
import { S } from '../../zustand.js';
import { baueLeser } from './lesen.js';

const FRIST = 20000;                             // ms ab dem ersten Bild: Hängen die Dateien länger, geht es vorerst ohne Strahlen weiter
let einbau = null, leser = null, modul = null, nachholen = null;

export function init(ctx) {
  if (wunsch.strahlen(ctx.param) === 'aus') return;
  leser = baueLeser(ctx.renderer, ctx.camera, ctx.schatten.vor, ctx.schatten.puffer, ctx.sonne.bild.texture);
  ctx.schatten.teile(leser);
  ctx.strahlen = { zustand: 'laedt', get an() { return gelten(); }, holtNach: false, verspaetung: null, vorpass: null, vorBild() {} };
}

const sekunden = () => Math.round(performance.now() / 100) / 10;
// Holt die Dateien. true: Sie sind vor der Frist da. false: gescheitert, oder die Frist ist um, und spaeter() übernimmt.
export async function hole(ctx) {
  if (!leser) return false;
  const st = ctx.strahlen, frist = parseInt(ctx.param.get('rtfrist'), 10) || FRIST;
  let uhr;
  const dateien = import('./einbau.js').then(m => {
    modul = m;
    if (st.verspaetung) { st.verspaetung.dateien = sekunden(); ctx.neuZeichnen(); }                       // im Testmodus liefe sonst kein Takt mehr
    return true;
  }, e => { st.zustand = 'fehlt'; console.warn('Strahlen nicht geladen, es bleibt bei den gerechneten Schatten: ' + e.message); return false; });
  const abgelaufen = new Promise(fertig => {
    uhr = setTimeout(() => {
      st.zustand = 'spaet'; st.verspaetung = { frist: sekunden() };
      console.warn('Strahlen nach ' + frist / 1000 + ' s noch nicht geladen. Bis sie da sind, gelten die gerechneten Schatten.');
      fertig(false);
    }, frist);
  });
  const da = await Promise.race([dateien, abgelaufen]);
  clearTimeout(uhr);
  return da;
}
// Der Start ist ohne Strahlen zu Ende. los() übersetzt sie später (main.js); erst ab hier, weil das Spiegelbild vorher fertig sein muss: Beide greifen in dieselben Stellen von Three.js ein.
export function spaeter(los) { nachholen = los; }
// Übersetzt und meldet die Strahlen an. uebersetze: render/vorwaermen.js
export async function lade(ctx, uebersetze) {
  try { await modul.init(ctx, leser, uebersetze); } catch (e) { ctx.strahlen.zustand = 'fehlt'; ctx.strahlen.holtNach = false; throw e; }
  einbau = modul;
}
function holeNach(ctx) {
  const los = nachholen, st = ctx.strahlen, v = st.verspaetung, programme = () => ctx.renderer.info.memory.programs, vorher = programme();
  nachholen = null;
  st.zustand = 'laedt'; st.holtNach = true; v.beginn = sekunden();
  ctx.warteAuf(los().then(() => { v.bereit = sekunden(); v.programme = programme() - vorher; }));
}
export const gelten = () => !!leser && leser.u.quelle.value === 1;         // lesen die Materialien gerade die Strahlen?
// Was gerade gilt, für das Fach «Anzeige» und SIM.info(): 'an', 'aus', 'laedt', 'spaet' (nach der Frist noch unterwegs), 'fehlt' (nicht
// geladen), 'niedrig' (in dieser Qualität ohne), 'pause' (von der Leiter aufgegeben)
export function lage(ctx) {
  const soll = wunsch.strahlen(ctx.param);
  if (soll === 'aus' || !leser) return 'aus';
  if (ctx.strahlen.zustand === 'fehlt') return 'fehlt';
  if (S.quality === 'niedrig' && soll !== 'immer') return 'niedrig';
  if (ctx.strahlen.zustand === 'spaet') return 'spaet';
  return !einbau ? 'laedt' : ctx.last.werte.strahlen > 0 ? 'an' : 'pause';
}
export function update(ctx, dt) {
  if (nachholen && modul && lage(ctx) === 'spaet') holeNach(ctx);
  if (!einbau) return;
  // Fertig nachgeholt: ganz eingeblendet, oder sie sollen gerade nicht gelten und sind es auch nicht
  if (ctx.strahlen.holtNach && (leser.u.an.value === 1 || !(ctx.last.werte.strahlen > 0) && !gelten())) { ctx.strahlen.holtNach = false; ctx.strahlen.verspaetung.voll = sekunden(); }
  einbau.update(ctx, dt);
}
