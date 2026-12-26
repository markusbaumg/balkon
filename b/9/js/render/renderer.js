// Renderer: WebGPU, ohne WebGPU von selbst WebGL 2 (?r=webgl2 erzwingt es). AgX, sRGB, feste Belichtung je Lichtszene, Pixeldichte.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Lichterfeld } from './lichterfeld.js';
import { S, beiAenderung } from '../zustand.js';
import { meldung, smooth } from '../helfer.js';

// Belichtung je Lichtszene (S.scene), fest, keine Automatik (ANTWORTEN.md). Die Szene rechnet in cd/m²;
// Belichtung 1 bildet 1 cd/m² auf den Farbwert 1 vor dem Tone Mapping ab. Neue Szenen hier eintragen; ohne Eintrag gilt standard.
export const BELICHTUNG = {
  standard: 0.45,                                // von Hand (S.scene ''): Kompromiss zwischen Nacht mit Kette (will mehr) und Deckenlampen (wollen 0,22)
  tag: 0.00075,                                  // Himmel beleuchtet mit 4000 cd/m² im Mittel
  daemmerung: 0.45,
  'blaue-stunde': 0.8,
  nacht: 1.1,
  'warm-hell': 1,
  'warm-gedimmt': 1.5,                           // wenig Licht im Bild: hoch, damit man sieht, wo man steht
  'eine-farbe': 0.9,
  bunt: 0.7,
  verlauf: 0.7,
  'nur-deckenlampen': 0.22,                      // 800 lm von nah: Der Boden soll nicht ausbrennen
  feuerschale: 0.8,
  laternen: 1.4
};
const BLENDE = 1.5;                              // Dauer der Überblendung in s

// Die laufende Belichtung als Uniform: Leuchtkörper und Bloom richten sich danach (render/leuchten.js, render/nach.js).
export const belichtung = uniform(BELICHTUNG.standard);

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

  verlust(ctx);
}

export function update(ctx, dt) {
  if (belichtung.value !== nach) {
    weg = ctx.still ? 1 : Math.min(1, weg + dt / BLENDE);
    belichte(ctx, weg >= 1 ? nach : von * Math.pow(nach / von, smooth(0, 1, weg)));  // in Blenden, nicht linear: Tag und Nacht liegen zehn Blenden auseinander
    ctx.neuZeichnen();
  }
  aufloesung(ctx, dt);
}

/* ---------- Belichtung ---------- */
let von = 1, nach = 1, weg = 1;
const zielBelichtung = () => BELICHTUNG[S.scene] || BELICHTUNG.standard;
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
