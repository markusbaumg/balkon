// Renderer: WebGPU, ohne WebGPU von selbst WebGL 2 (?r=webgl2 erzwingt es). AgX, sRGB, feste Belichtung je Lichtszene, Pixeldichte.
import * as THREE from 'three/webgpu';
import { DynamicLighting } from 'three/addons/lighting/DynamicLighting.js';
import { S, beiAenderung } from '../zustand.js';
import { meldung } from '../helfer.js';

// Belichtung je Lichtszene (S.scene), fest, keine Automatik (ANTWORTEN.md). Die Szene rechnet in cd/m²;
// Belichtung 1 bildet 1 cd/m² auf den Farbwert 1 vor dem Tone Mapping ab. Neue Szenen hier eintragen, z. B. 'tag'.
export const BELICHTUNG = { standard: 0.5 };

export const MAX_LICHTER = 32;                   // Vorrat an Punktlichtern; die Feldgrösse steckt im Shader (render/licht.js)

export async function init(ctx) {
  const canvas = ctx.canvas;
  const renderer = new THREE.WebGPURenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance', forceWebGL: ctx.param.get('r') === 'webgl2'
  });
  renderer.lighting = new DynamicLighting({ maxPointLights: MAX_LICHTER });          // Ein- und Ausschalten ändert nur Uniforms, kein neuer Shader
  await renderer.init();
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  ctx.renderer = renderer;
  ctx.backend = renderer.backend.isWebGPUBackend ? (renderer.backend.compatibilityMode ? 'WebGPU (kompatibel)' : 'WebGPU') : 'WebGL 2';

  const wunsch = parseFloat(ctx.param.get('pr'));
  ctx.pixelRatio = Math.min(window.devicePixelRatio || 1, wunsch > 0 ? wunsch : 2);
  renderer.setPixelRatio(ctx.pixelRatio);

  const belichte = () => { renderer.toneMappingExposure = BELICHTUNG[S.scene] || BELICHTUNG.standard; };
  belichte();
  beiAenderung(belichte, ['scene']);

  verlust(ctx);
}

/* Läuft es zäh, sinkt die Auflösung schrittweise bis auf Pixeldichte 1. main.js ruft das für jedes Bild einer laufenden Bewegung. */
let summe = 0, anzahl = 0;
export function messe(ctx, dt) {
  summe += dt; anzahl++;
  if (anzahl < 50) return;
  if (summe / anzahl > 0.034 && ctx.pixelRatio > 1) {
    ctx.pixelRatio = Math.max(1, ctx.pixelRatio - 0.25);
    ctx.renderer.setPixelRatio(ctx.pixelRatio);
    ctx.neuZeichnen();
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
