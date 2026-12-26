// Renderer: WebGPU, ohne WebGPU von selbst WebGL 2 (?r=webgl2 erzwingt es). AgX, sRGB, feste Belichtung je Lichtszene, Pixeldichte.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Lichterfeld } from './lichterfeld.js';
import { S, beiAenderung } from '../zustand.js';
import { meldung, smooth } from '../helfer.js';

// Belichtung, nie aus dem Bild gemessen (ANTWORTEN.md: fest je Lichtszene, keine Automatik). Die Szene rechnet in cd/m²; Belichtung 1 bildet
// 1 cd/m² auf den Farbwert 1 vor dem Tone Mapping ab.
//   Lichtszene (S.scene)     fester Wert aus dieser Tabelle
//   von Hand (S.scene '')    vonHand(S), eine feste Formel aus den Reglern. Sie trifft die Tabelle bei den Werten jeder Szene auf ein Prozent
//                            genau: Der erste Griff zu einem Regler ändert die Helligkeit des Bilds deshalb nicht.
// Neue Szene: Wert der Formel hier eintragen. «tag» hat einen eigenen Himmel und steht ausserhalb der Formel.
export const BELICHTUNG = {
  tag: 0.0009,                                   // Himmel beleuchtet mit 2300 cd/m² im Mittel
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

export const MAX_LICHTER = 32;                   // Vorrat an Lampen; die Feldgrösse steckt im Shader (render/licht.js)

export async function init(ctx) {
  const canvas = ctx.canvas;
  const renderer = new THREE.WebGPURenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance', forceWebGL: ctx.param.get('r') === 'webgl2'
  });
  renderer.lighting = new Lichterfeld({ maxPointLights: MAX_LICHTER });              // Ein- und Ausschalten ändert nur Uniforms, kein neuer Shader
  await renderer.init();
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  ctx.renderer = renderer;
  ctx.backend = renderer.backend.isWebGPUBackend ? (renderer.backend.compatibilityMode ? 'WebGPU (kompatibel)' : 'WebGPU') : 'WebGL 2';

  const wunsch = parseFloat(ctx.param.get('pr'));
  if (wunsch > 0) deckel = wunsch;
  ctx.pixelRatio = stufe(ctx);
  renderer.setPixelRatio(ctx.pixelRatio);
  beiAenderung(() => { gehen = zuHoch = Infinity; frist = 30000; standLahm = false; vergissMessung(); ctx.neuZeichnen(); }, ['quality']);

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

/* ---------- Pixeldichte ----------
   niedrig: 1 · hoch: bis 2 · auto: bis 2, in Bewegung weniger, wenn es ruckelt, im Stand wieder voll ·
   foto: in Bewegung wie auto, im Stand die volle Dichte des Bildschirms bis 3. ?pr= setzt eine Obergrenze für alles.
   Was in Bewegung geht, merkt sich «gehen»; der Wechsel zurück beim Loslaufen braucht deshalb keine neue Messung und pendelt nicht. */
const RUHE = 0.5;                                // so lange muss die Kamera stehen, bis die Auflösung steigt
const LAHM = 0.028, FLOTT = 0.0215;              // s je Bild: darüber eine Stufe hinab (Reserve vor 30 Bildern/s), darunter darf es später wieder hinauf
let deckel = Infinity, gehen = Infinity, zuHoch = Infinity, ruhe = 1e9, blick = '', standLahm = false, letzteMessung = -1e9;
let sperre = 0, frist = 30000;                   // was zu langsam war, wird erst nach dieser Frist (ms) wieder versucht, jedes Mal doppelt so spät: Ein Ruckler beim Laden soll nicht für immer gelten
let summe = 0, anzahl = 0, gut = 0;

function stufe(ctx) {
  const hier = Math.min(window.devicePixelRatio || 1, deckel), steht = ctx.still || ruhe >= RUHE;
  if (S.quality === 'niedrig') return Math.min(hier, 1);
  if (S.quality === 'hoch') return Math.min(hier, 2);
  if (S.quality === 'foto' && steht) return Math.min(hier, 3);
  return Math.min(hier, 2, steht && !standLahm ? 2 : gehen);
}
function aufloesung(ctx, dt) {
  const jetzt = [S.x, S.z, S.eye, S.yaw, S.pitch].join();
  if (jetzt !== blick) { blick = jetzt; if (ruhe >= RUHE) vergissMessung(); ruhe = 0; } else {
    const vorher = ruhe;
    ruhe += dt;
    if (vorher < RUHE && ruhe >= RUHE) {         // angekommen
      if (gut > 6 && (gehen + 0.25 < zuHoch || performance.now() > sperre)) { gehen += 0.25; gut = 0; }   // lief lange flüssig: beim nächsten Mal eine Stufe mehr
      vergissMessung();
    }
  }
  if (standLahm && performance.now() - letzteMessung > 1000) standLahm = false;      // nichts bewegt sich mehr: Ein einzelnes Bild darf dauern
  const soll = stufe(ctx);
  if (soll === ctx.pixelRatio) return;
  ctx.pixelRatio = soll;
  ctx.renderer.setPixelRatio(soll);              // leert die Leinwand; update läuft vor dem Zeichnen
  ctx.neuZeichnen();
}
// main.js ruft das für jedes Bild einer laufenden Folge, auch wenn im Stand nur das Feuer flackert.
export function messe(ctx, dt) {
  summe += dt; anzahl++;
  letzteMessung = performance.now();
  if (summe < 0.9 || anzahl < 15) return;
  const mittel = summe / anzahl;
  if (S.quality === 'auto' || S.quality === 'foto') {
    if (mittel > LAHM) {
      gut = 0;
      if (ruhe < RUHE || standLahm) {
        if (ctx.pixelRatio > 1) { zuHoch = ctx.pixelRatio; sperre = performance.now() + frist; frist *= 2; gehen = Math.max(1, ctx.pixelRatio - 0.25); }
      } else if (S.quality === 'auto') {         // steht, aber etwas bewegt sich: dieselbe Dichte wie beim Gehen, und wenn die noch gleich ist, eine Stufe tiefer
        standLahm = true;
        gehen = Math.min(gehen, Math.max(1, ctx.pixelRatio - 0.25));
      }
    } else if (mittel < FLOTT && ruhe < RUHE) gut += summe;
  }
  vergissMessung();
}
export function vergissMessung() { summe = 0; anzahl = 0; }

// Grafikspeicher weg, etwa nach langer Pause im Hintergrund. Three.js zeichnet danach nie wieder, auch wenn der Browser den
// WebGL-Kontext zurückgibt (Renderer._isDeviceLost). Deshalb neu laden, sobald die Seite sichtbar ist, höchstens einmal pro Minute.
const VERLUST = 'balkon-verlust';
function verlust(ctx) {
  const vorgabe = ctx.renderer.onDeviceLost;
  ctx.renderer.onDeviceLost = function (info) {
    vorgabe.call(ctx.renderer, info);
    let darf = false;
    try {
      darf = Date.now() - (+sessionStorage.getItem(VERLUST) || 0) > 60000;
      if (darf) sessionStorage.setItem(VERLUST, Date.now());
    } catch (e) { /* gesperrter Speicher: nicht von selbst laden, sonst droht eine Schleife */ }
    if (!darf) { meldung('Das Bild ist weg', 'Der Browser hat den Grafikspeicher freigegeben. Lade die Seite neu.'); return; }
    meldung('Einen Moment', 'Das Bild wird neu aufgebaut.');
    const neu = () => { if (!document.hidden) location.reload(); };
    document.addEventListener('visibilitychange', neu);
    setTimeout(neu, 800);
  };
}
