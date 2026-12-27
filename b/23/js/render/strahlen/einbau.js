// Strahlen in der App: entscheidet je Bild, ob sie gelten, über Verlauf und Weiterzeichnen.
//   ctx.strahlen.vorBild()   vor dem Szenendurchgang (render/nach.js)
//   update(ctx, dt)          blendet sie ein und aus und hält das Zeichnen in Gang, solange der Verlauf noch besser wird
// Ob sie gelten, sagt allein die Leiter (render/last.js): werte.strahlen, 0 = aus. «niedrig» hat keine, ausser mit ?rt=1; das Fach «Anzeige» schaltet sie aus und ein. Gewechselt wird im
// gemeinsamen Leser (lesen.js), ohne neuen Shader:
//   ein   VORLAUF Sekunden rechnen sie ungesehen mit, bis ihr Verlauf steht (den Vorpass teilen sie dabei mit den gerechneten Schatten); dann lesen die Materialien sie, und der Abpraller blendet ein
//   aus   der Abpraller blendet aus, dann gelten wieder die gerechneten Schatten, und die Strahlen ruhen
// Diese Bilder zählen nicht fürs Tempo.
// Angaben in der Adresse, nur zum Prüfen: rtn = Durchläufe je Bild im Testmodus (?still=1, sonst PROBE), rtfilter = Filterstufen,
// rtweiter=1 = auch im Testmodus den Verlauf behalten (für Bildfolgen), rtalle=1 = ohne Vorauswahl gegen alle Körper prüfen.
import * as THREE from 'three/webgpu';
import { S, beiAenderung } from '../../zustand.js';
import * as wunsch from '../../wunsch.js';
import { flach, quellen, wirftSchatten } from '../../lichtquellen.js';
import { baueSchnitt } from './schnitt.js';
import { baueStrahlen } from './strahlen.js';

// skala: Anteil der Auflösung je Seite · stufen: Filter · stand: so viele Bilder wird im Stand weitergezeichnet · lang: Verlauf im Stand
// je: Durchläufe je Bild im Stand (zwei Strahlen je Bildpunkt sind dasselbe wie zwei Durchläufe, ohne eigenen Shader)
const STUFE = {
  niedrig: { skala: 0.25, stufen: 3, stand: 64, lang: 256, je: 1 },
  auto: { skala: 0.5, stufen: 3, stand: 64, lang: 256, je: 1 },
  hoch: { skala: 0.5, stufen: 3, stand: 64, lang: 256, je: 1 },
  foto: { skala: 0.5, stufen: 3, stand: 360, lang: 2000, je: 2 }
};
const PROBE = 16;                                // Durchläufe je Bild im Testmodus: damit die Prüfungen kurz bleiben. Unter Deckenlampen sieht man Flecken an der Decke, die App hat sie nicht; rtn=64 rechnet feiner
const VORLAUF = 0.4, EIN = 0.6, AUS = 0.25;      // s
const GANG = [8, 24];                            // Verlauf in Bewegung: Schatten kurz, sonst verschmieren sie; der Abpraller ist weich und rauscht mehr
const LICHT = ['chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns'];

let strahlen, leser, rechnet = false, vorlauf = 0, ruhig = 0, faktor = 1, kappung = Infinity, altLicht = null, sonne = null, altSonne = 0;

export async function init(ctx, derLeser, uebersetze) {
  const zahl = (name, vorgabe) => ctx.param.has(name) ? Math.max(0, parseInt(ctx.param.get(name), 10) || 0) : vorgabe;
  const { vor, sicht, feld } = ctx.schatten, voll = new THREE.Vector2(), rtn = zahl('rtn', 0), rtfilter = zahl('rtfilter', -1), weiter = ctx.param.get('rtweiter') === '1';
  const schnitt = baueSchnitt(ctx.stellvertreter, sicht, { alle: ctx.param.get('rtalle') === '1' });
  leser = derLeser;
  strahlen = baueStrahlen(ctx.camera, { szene: vor.scene, sicht, feld, schnitt, leser, sonne: ctx.sonne });
  sonne = ctx.sonne;
  await uebersetze(ctx, strahlen.proben(ctx.renderer));                  // bis hier gelten die gerechneten Schatten

  // Jedes Mal neu gefragt: Das Fach «Anzeige» schaltet sie im Betrieb aus und wieder ein, wie ein Wechsel der Qualität ohne neuen Shader
  ctx.last.strahlen(qualitaet => { const soll = wunsch.strahlen(ctx.param); return soll === 'immer' || soll === 'an' && qualitaet !== 'niedrig'; });
  lichtwechsel();
  beiAenderung(lichtwechsel, LICHT);

  const vorBild = () => {
    ctx.strahlen.vorpass = null;
    if (sonne.u.staerke.value.x !== altSonne) lichtwechsel();            // sie folgt dem Himmel, nicht dem Zustand
    if (!rechnet) return;
    faktor = ctx.last.werte.strahlen || faktor;                          // 0: Sie blenden gerade aus und bleiben so lange, wie sie waren
    const { renderer, camera } = ctx, st = STUFE[S.quality] || STUFE.auto, skala = st.skala * faktor;
    renderer.getDrawingBufferSize(voll);
    camera.updateMatrixWorld();
    const probe = ctx.still && !weiter;
    if (probe) strahlen.neuBeginn();           // im Testmodus hängt das Bild nur vom Zustand ab, nicht von dem, was vorher kam
    const bewegt = strahlen.bewegt();
    if (bewegt) ruhig = 0;
    // Andere Auflösung: Der alte Verlauf gilt weiter, ist aber gröber oder unscharf. Er wird nach und nach ersetzt, sonst bliebe er im Stand stehen.
    else if (strahlen.neueGroesse(voll, skala)) ruhig = Math.min(ruhig, 4);
    const n = probe ? (rtn || PROBE) : bewegt ? 1 : (rtn || (ruhig < st.stand * st.je ? st.je : 1));      // fertig gesammelt: einer genügt, wenn etwa das Feuer weiter flackert
    const ab = ruhig;
    strahlen.rechne(renderer, {
      voll, skala, durchlaeufe: n, kappung, stufen: rtfilter >= 0 ? rtfilter : st.stufen,
      // Nach dem Anhalten wächst die Obergrenze Bild um Bild: Der weiche Verlauf aus der Bewegung wird rasch durch neue Bilder ersetzt
      hoechst: i => probe ? [2000, 2000] : bewegt ? GANG : [Math.min(st.lang, 3 + ab + i), Math.min(st.lang, GANG[1] + ab + i)]
    });
    kappung = Infinity; ruhig += n; ctx.strahlen.vorpass = strahlen.vorpass;
    if (!ctx.strahlen.an && vorlauf < VORLAUF) return;
    leser.nimm(strahlen.ergebnis);
    leser.u.gross.value.copy(strahlen.gross); leser.u.voll.value.copy(voll);
  };
  Object.assign(ctx.strahlen, { zustand: 'da', strahlen, STUFE, vorBild });
  ctx.neuZeichnen();
}

// Dimmen oder färben sich alle Lampen im gleichen Mass, bleiben Verhältnis und Abpraller gültig (je Farbkanal für sich). Sonst zählt, wie
// verschieden sie sich ändern. Lampen ausserhalb der Strahlen (Solarlichter) zählen nicht, ihr Schalter lässt den Verlauf stehen. 10 % Unterschied lassen noch fünf Bilder Verlauf, Ein und Aus verwirft ihn ganz.
function lichtwechsel() {
  const neu = quellen(S).filter(wirftSchatten).map(q => q.farbe.map(f => q.an ? f * q.lumen / (flach(q) ? Math.PI : 4 * Math.PI) : 0)), mass = [0, 0, 0];
  neu.push(sonne.u.staerke.value.toArray().map(v => v / 4));             // als stünde sie in 2 m Abstand: So passt ihr Abpraller in denselben Zahlenbereich wie der der Lampen
  altSonne = sonne.u.staerke.value.x;
  let spanne = 1, sprung = !altLicht;
  for (let k = 0; k < 3; k++) {
    let kleinst = Infinity, groesst = 0;
    neu.forEach((f, i) => {
      mass[k] += f[k];
      if (!altLicht) return;
      const a = altLicht[i][k];
      if ((f[k] > 0) !== (a > 0)) sprung = true;
      else if (a > 0) { kleinst = Math.min(kleinst, f[k] / a); groesst = Math.max(groesst, f[k] / a); }
    });
    if (groesst > 0) spanne = Math.max(spanne, groesst / kleinst);
  }
  altLicht = neu;
  strahlen.u.mass.value.set(...mass.map(v => Math.max(v, 1e-6)));
  if (sprung) kappung = 0; else if (spanne > 1.002) kappung = Math.min(kappung, Math.max(1, 0.5 / (spanne - 1)));
  if (kappung < Infinity) ruhig = 0;
}

export function update(ctx, dt) {
  const soll = ctx.last.werte.strahlen > 0, { an } = leser.u;
  if (soll && !rechnet) { rechnet = true; vorlauf = ctx.still ? VORLAUF : 0; strahlen.neuBeginn(); ruhig = 0; }
  if (rechnet && !(soll && an.value === 1)) {
    if (soll) {
      if (ctx.strahlen.an || ctx.still) an.value = ctx.still ? 1 : Math.min(1, an.value + dt / EIN); else vorlauf += dt;
    } else {
      an.value = ctx.still || !ctx.strahlen.an ? 0 : Math.max(0, an.value - dt / AUS);
      if (!an.value) { rechnet = false; leser.nimm(null); }
    }
    ctx.ohneMessung(); ctx.neuZeichnen();
  }
  const st = STUFE[S.quality] || STUFE.auto, sammelt = !ctx.still && rechnet && ruhig < st.stand * st.je;
  ctx.last.ruht = sammelt && ruhig > 1;          // Diese Bilder zählen nicht fürs Tempo: Sonst senkte eine langsame Karte im Stand die Auflösung, und das Zeichnen begänne von vorn
  if (sammelt) ctx.neuZeichnen();
}
