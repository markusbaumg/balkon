// Renderer: WebGPU, ohne WebGPU von selbst WebGL 2 (die Wahl im Fach «Anzeige» oder ?r=webgl2 erzwingt es, siehe wunsch.js). AgX, sRGB, feste Belichtung je Lichtszene, Pixeldichte.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Lichterfeld } from './lichterfeld.js';
import { baue } from './last.js';
import { S, beiAenderung } from '../zustand.js';
import * as wunsch from '../wunsch.js';
import { meldung, smooth } from '../helfer.js';

// Belichtung, nie aus dem Bild gemessen (ANTWORTEN.md: fest je Lichtszene, keine Automatik). Die Szene rechnet in cd/m²; Belichtung 1 bildet
// 1 cd/m² auf den Farbwert 1 vor dem Tone Mapping ab.
//   Lichtszene (S.scene)     fester Wert aus dieser Tabelle
//   von Hand (S.scene '')    vonHand(S), eine feste Formel aus den Reglern. Sie trifft die Tabelle bei den Werten jeder Szene auf ein Prozent
//                            genau: Der erste Griff zu einem Regler ändert die Helligkeit des Bilds deshalb nicht.
// Neue Szene: Wert der Formel hier eintragen. «tag» hat einen eigenen Himmel und steht ausserhalb der Formel.
export const BELICHTUNG = {
  tag: 0.0009,                                   // Himmel beleuchtet mit 2300 cd/m² im Mittel
  abendsonne: 0.00045,                           // Sonne 13 000 lx, Himmel 900 cd/m²; ebenfalls ausserhalb der Formel
  daemmerung: 0.55,
  'blaue-stunde': 0.72,
  nacht: 0.92,
  'warm-hell': 0.89,
  'warm-gedimmt': 1.11,
  'eine-farbe': 0.99,
  bunt: 0.75,
  verlauf: 0.75,
  'nur-deckenlampen': 0.26,
  feuerschale: 0.87,
  laternen: 1.15
};
// Wie ein Auge, das sich ans Licht gewöhnt, aber nur zum Teil (Hochzahl 0,4): Halb so viel Licht sieht dunkler aus, nicht gleich.
// Die Gewichte sagen, wie sehr jede Lichtquelle das Bild füllt; 1,35 gilt nachts ohne jede Lampe. Lichtmenge = Reglerstellung hoch 1,6
// wie in lichtquellen.js. Bunte Kugeln zählen dreifach: Ihre Farben sollen satt bleiben statt zu Weiss auszubleichen.
export function vonHand(s) {
  const himmel = 20 * Math.pow(1 - s.night, 2.7);
  const kette = s.chainOn ? 1.6 * Math.pow(s.bright, 1.6) * (s.mode === 'multi' || s.mode === 'grad' ? 3 : 1) : 0;
  const decke = s.lamps ? 60 * Math.pow(s.lampBright, 1.6) : 0;
  return 1.35 / Math.pow(1 + himmel + kette + decke + (s.fire ? 2 : 0) + (s.lanterns ? 0.5 : 0), 0.4);
}
export const zielBelichtung = () => BELICHTUNG[S.scene] || vonHand(S);
const REGLER = ['night', 'chainOn', 'bright', 'mode', 'lamps', 'lampBright', 'fire', 'lanterns'];
const BLENDE = 1.5, FOLGT = 0.12;                // Überblendung beim Szenenwechsel in s; von Hand folgt die Belichtung mit dieser Trägheit in s

// Die laufende Belichtung als Uniform: Leuchtkörper und Bloom richten sich danach (render/leuchten.js, render/nach.js).
export const belichtung = uniform(1);

export const MAX_LICHTER = 36;                   // Vorrat an Lampen, alle belegt, die letzte ist die Sonne; ausgeschaltete kosten im Shader nichts. Die Feldgrösse steckt im Shader (render/licht.js)

export async function init(ctx) {
  const canvas = ctx.canvas, webgl = wunsch.renderer(ctx.param) === 'webgl2';
  const renderer = new THREE.WebGPURenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance', forceWebGL: webgl
  });
  renderer.lighting = new Lichterfeld({ maxPointLights: MAX_LICHTER });              // Ein- und Ausschalten ändert nur Uniforms, kein neuer Shader
  await renderer.init();
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  ctx.renderer = renderer;
  ctx.backend = renderer.backend.isWebGPUBackend ? (renderer.backend.compatibilityMode ? 'WebGPU (kompatibel)' : 'WebGPU') : 'WebGL 2';

  ctx.webgpu = webgl ? null : !!renderer.backend.isWebGPUBackend;           // gibt es hier WebGPU? null: noch nicht gefragt

  const hoechste = parseFloat(ctx.param.get('pr'));
  if (hoechste > 0) deckel = hoechste;
  ctx.last = last = baue({ dichte: () => Math.min(window.devicePixelRatio || 1, deckel), fest: ctx.still, sonnenstufe: ctx.param.has('sonnenstufe') ? Math.max(0, Math.min(3, parseInt(ctx.param.get('sonnenstufe'), 10) || 0)) : null });
  last.takt(0, '', S.quality, S.scene === 'abendsonne');
  last.beiWechsel(werte => dichte(ctx, werte));
  beiAenderung(ctx.neuZeichnen, ['quality']);    // die Stufe selbst liest update

  von = nach = zielBelichtung();
  belichte(ctx, von);
  beiAenderung(() => {
    von = belichtung.value; nach = zielBelichtung(); weg = 0;
    if (ctx.still) belichte(ctx, nach);          // im Testmodus steht die Zeit
  }, ['scene']);
  beiAenderung(() => {
    nach = zielBelichtung();                     // in einer Lichtszene unverändert
    if (ctx.still) belichte(ctx, nach);
  }, REGLER);

  verlust(ctx);
}

// Läuft WebGL 2 auf Wunsch, weiss noch niemand, ob es auch WebGPU gäbe. Dieselbe Frage wie im WebGPUBackend von Three.js.
export async function pruefeWebGPU(ctx) {
  if (ctx.webgpu !== null) return;
  let karte = null;
  try { karte = navigator.gpu ? await navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' }) : null; } catch (e) { /* dann eben nicht */ }
  ctx.webgpu = !!karte;
}

export function update(ctx, dt) {
  if (belichtung.value !== nach) {
    // In Blenden, nicht linear: Tag und Nacht liegen zehn Blenden auseinander.
    if (ctx.still) belichte(ctx, nach);
    else if (weg < 1) {                          // Szenenwechsel
      weg = Math.min(1, weg + dt / BLENDE);
      belichte(ctx, weg >= 1 ? nach : von * Math.pow(nach / von, smooth(0, 1, weg)));
    } else {                                     // Regler von Hand
      const rest = Math.log(nach / belichtung.value);
      belichte(ctx, Math.abs(rest) < 0.004 ? nach : belichtung.value * Math.exp(rest * (1 - Math.exp(-dt / FOLGT))));
    }
    ctx.neuZeichnen();
  }
  aufloesung(ctx, dt);
}

/* ---------- Belichtung ---------- */
let von = 1, nach = 1, weg = 1;
function belichte(ctx, wert) { ctx.renderer.toneMappingExposure = belichtung.value = wert; }

/* ---------- Laststufen und Pixeldichte ----------
   niedrig: 1 · hoch: bis 2, fest · auto: bis 2, in Bewegung weniger, wenn es ruckelt, im Stand wieder voll · foto: in Bewegung wie auto,
   im Stand die volle Dichte des Bildschirms bis 3. ?pr= setzt eine Obergrenze für alles. Die Leiter steht in last.js; sie kann neben der
   Dichte auch das Spiegelbild (spiegel.js) und, wer sich anmeldet, anderes zurücknehmen. */
let deckel = Infinity, last = null;
function dichte(ctx, werte) {
  if (werte.dichte === ctx.pixelRatio) return;
  ctx.pixelRatio = werte.dichte;
  ctx.renderer.setPixelRatio(ctx.pixelRatio);    // leert die Leinwand; update läuft vor dem Zeichnen
}
function aufloesung(ctx, dt) {
  if (last.takt(dt, [S.x, S.z, S.eye, S.yaw, S.pitch].join(), S.quality, S.scene === 'abendsonne' || !!ctx.sonne && ctx.sonne.scheint)) ctx.neuZeichnen();       // auch noch, während sie ausblendet: So lange kostet sie gleich viel
}
// main.js ruft das für jedes Bild einer laufenden Folge, auch wenn im Stand nur das Feuer flackert.
export const messe = (ctx, dt) => last.messe(dt);
export const vergissMessung = () => { if (last) last.vergiss(); };

/* ---------- Grafikspeicher weg ---------- */
// Etwa nach langer Pause im Hintergrund. Three.js zeichnet danach nie wieder, auch wenn der Browser den WebGL-Kontext zurückgibt
// (Renderer._isDeviceLost). Deshalb neu laden, sobald die Seite sichtbar ist, höchstens einmal pro Minute; beim nächsten Mal bleibt eine
// Meldung mit Knopf. Standpunkt und Licht überstehen das Neuladen (merkeStand, holeStand).
// Denselben Weg nimmt ein Wechsel im Fach «Anzeige» (ui/anzeige.js), dort nur mit Ort, Blick und Fach.
const VERLUST = 'balkon-verlust', STAND = 'balkon-stand';
function verlust(ctx) {
  const vorgabe = ctx.renderer.onDeviceLost;
  ctx.renderer.onDeviceLost = function (info) {
    vorgabe.call(ctx.renderer, info);
    merkeStand();
    let darf = false;
    try {
      darf = Date.now() - (+sessionStorage.getItem(VERLUST) || 0) > 60000;
      if (darf) sessionStorage.setItem(VERLUST, Date.now());
    } catch (e) { /* gesperrter Speicher: nicht von selbst laden, sonst droht eine Schleife */ }
    if (!darf) { meldungMitKnopf('Das Bild ist weg', 'Der Browser hat den Grafikspeicher freigegeben.'); return; }
    meldung('Einen Moment', 'Das Bild wird neu aufgebaut.');
    const neu = () => { if (!document.hidden) location.reload(); };
    document.addEventListener('visibilitychange', neu);
    setTimeout(neu, 800);
  };
}
export function meldungMitKnopf(titel, text) {
  meldung(titel, text);
  const kasten = document.getElementById('load'), knopf = document.createElement('button');
  knopf.type = 'button'; knopf.className = 'chip on'; knopf.textContent = 'Neu laden';
  knopf.style.cssText = 'display:block;margin:16px auto 0;min-height:44px;padding:0 22px;pointer-events:auto';
  knopf.addEventListener('click', () => location.reload());
  kasten.firstElementChild.append(knopf);
}
export function merkeStand(stand = S) { try { sessionStorage.setItem(STAND, JSON.stringify(stand)); } catch (e) { /* ohne Belang: Dann beginnt man wieder am Ostende */ } }
export function holeStand() {                    // einmal; null, wenn die Seite normal geladen wurde
  try { const s = JSON.parse(sessionStorage.getItem(STAND)); sessionStorage.removeItem(STAND); return s; } catch (e) { return null; }
}
