// Texturen aus assets/tex: je Satz zwei Bilder, farbe.webp (Albedo) und nr.webp (Normal Map in RGB, Rauheit im Alphakanal).
// Jeder Satz beginnt mit Platzhaltern von 1 × 1 Punkt in der mittleren Farbe. Damit steht das erste Bild sofort, in schlichten Farben.
// Ist eine Datei da, bekommt derselbe Knoten die echte Textur: Der Shader bleibt, nichts wird nochmals übersetzt. Kommt sie auch
// beim zweiten Versuch nicht, bleibt der Platzhalter.
import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';
import { holeDatei } from '../helfer.js';

// Mittelwerte der Bilder: farbe linear, rau 0 bis 1. Die Materialien teilen durch die mittlere Farbe und setzen ihre eigene ein.
// kachel: Kantenlänge des Bilds in Metern. Reihenfolge = Ladefolge: was am meisten Bild füllt, zuerst.
export const SAETZE = {
  'boden': { kachel: 1.1, farbe: [0.197, 0.197, 0.197], rau: 0.525, px: 1024, schaerfe: 4 },
  'decke': { kachel: 2.71, farbe: [0.265, 0.233, 0.162], rau: 0.742, px: 1024, schaerfe: 4 },
  'putz': { kachel: 2, farbe: [0.679, 0.647, 0.625], rau: 0.884, px: 1024, schaerfe: 4 },
  'granit': { kachel: 2, farbe: [0.309, 0.279, 0.237], rau: 0.736, px: 1024, schaerfe: 4 },
  'sedum': { kachel: 0.9, farbe: [0.254, 0.250, 0.133], rau: 0.515, px: 1024, schaerfe: 4 },
  'kies': { kachel: 1.5, farbe: [0.132, 0.133, 0.111], rau: 0.532, px: 1024, schaerfe: 4 },
  'waschbeton': { kachel: 0.75, farbe: [0.399, 0.385, 0.339], rau: 0.858, px: 512, schaerfe: 4 },              // diese zwei rechnet tools/steintexturen.js
  'flusskiesel': { kachel: 1.5, farbe: [0.386, 0.367, 0.327], rau: 0.648, px: 1024, schaerfe: 4 },
  'holz-grau': { kachel: 1, farbe: [0.618, 0.467, 0.364], rau: 0.597, px: 1024, schaerfe: 4 },
  'holz-natur': { kachel: 1, farbe: [0.447, 0.191, 0.093], rau: 0.543, px: 1024, schaerfe: 4 },
  'corten': { kachel: 1, farbe: [0.240, 0.069, 0.020], rau: 0.803, px: 1024, schaerfe: 4 },
  'polster': { kachel: 0.27, farbe: [0.389, 0.389, 0.389], rau: 0.721, px: 512, schaerfe: 4 },
  'kokos': { kachel: 0.6, farbe: [0.199, 0.199, 0.199], rau: 0.879, px: 512, schaerfe: 4 },
  'rinde': { kachel: 1.8, farbe: [0.332, 0.237, 0.162], rau: 0.687, px: 512, schaerfe: 4 }
};
const FOLGE = Object.keys(SAETZE), ZUGLEICH = 3;

// Platzhalter und echte Textur müssen gleich gefiltert sein: WebGPU behält beim Tausch den Abtaster des ersten Bilds, ohne Mip-Stufen
// würde die Textur in der Ferne flimmern.
function filtere(t, raum, schaerfe) {
  t.colorSpace = raum; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = schaerfe; t.needsUpdate = true;
  return t;
}
const punkt = (werte, raum, schaerfe) => filtere(new THREE.DataTexture(new Uint8Array(werte.map(v => Math.round(v * 255))), 1, 1), raum, schaerfe);

const saetze = new Map();
let gestartet = null;                            // ctx, sobald geladen wird
export function satz(name) {
  let s = saetze.get(name);
  if (s) return s;
  const d = SAETZE[name], mittel = new THREE.Color().setRGB(...d.farbe).convertLinearToSRGB();
  s = {
    name, ...d, geladen: 0,
    farbeNode: texture(punkt([mittel.r, mittel.g, mittel.b, 1], THREE.SRGBColorSpace, d.schaerfe)),
    nrNode: texture(punkt([0.5, 0.5, 1, d.rau], THREE.NoColorSpace, d.schaerfe))
  };
  saetze.set(name, s);
  if (gestartet) gestartet.warteAuf(lade(gestartet, [s]));                // erst nach dem Start verlangt
  return s;
}

// Beginnt nach dem ersten Bild: Bis dahin gehören Netz und Rechner dem Aufbau der Szene.
export function starte(ctx) {
  ctx.warteAuf(ctx.naechstesBild().then(() => {
    gestartet = ctx;
    return lade(ctx, [...saetze.values()].sort((a, b) => FOLGE.indexOf(a.name) - FOLGE.indexOf(b.name)));
  }));
}

const PAUSE = 3000;                              // ms zwischen dem Scheitern einer Datei und ihrem zweiten Versuch
async function lade(ctx, liste) {
  const auftraege = liste.flatMap(s => [['farbe', s, THREE.SRGBColorSpace], ['nr', s, THREE.NoColorSpace]]);
  const arbeiter = async () => {
    for (let a = auftraege.shift(); a; a = auftraege.shift()) {
      const [datei, s, raum, nochmals] = a;
      if (nochmals > performance.now()) await new Promise(r => setTimeout(r, nochmals - performance.now()));   // kurzer Aussetzer des Netzes: nicht sofort wieder scheitern
      try {
        const t = await hole(new URL('../../tex/' + s.name + '/' + datei + '.webp', import.meta.url), raum, s.schaerfe);
        const node = s[datei + 'Node'], alt = node.value;
        node.value = t; alt.dispose(); s.geladen++;
        ctx.ohneMessung(); ctx.neuZeichnen();
        if (!ctx.still) await ctx.naechstesBild();                        // eine Textur je Bild auf die Grafikkarte, sonst ruckelt es
      } catch (e) {
        if (!nochmals) { auftraege.push([datei, s, raum, performance.now() + PAUSE]); continue; }             // zweiter Versuch, wenn die anderen durch sind, frühestens nach der Pause
        console.warn('Textur fehlt, die schlichte Farbe bleibt: ' + s.name + '/' + datei, e);
      }
    }
  };
  await Promise.all(Array.from({ length: ZUGLEICH }, arbeiter));
}

async function hole(url, raum, schaerfe) {
  // entpackt neben dem Hauptfaden; der Alphakanal ist eine Zahl, keine Deckkraft, also nichts vormultiplizieren
  const bild = await createImageBitmap(await holeDatei(url), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = filtere(new THREE.Texture(bild), raum, schaerfe);
  t.flipY = false;
  t.onUpdate = () => {                           // liegt jetzt auf der Grafikkarte: die 4 MB im Hauptspeicher freigeben
    t.onUpdate = null;
    t.source.data = { width: bild.width, height: bild.height };
    bild.close();
  };
  return t;
}

// Was auf der Grafikkarte liegt, in Byte: RGBA mit Mip-Stufen
export function speicher() {
  return [...saetze.values()].map(s => ({ satz: s.name, geladen: s.geladen, bytes: Math.round(s.geladen * s.px * s.px * 4 * 4 / 3) }));
}
