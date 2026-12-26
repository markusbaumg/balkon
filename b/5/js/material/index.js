// Materialtabelle: Name → Material. Geometrie ruft mat('putz') und kennt keine Eigenschaften.
// Jedes Material wird einmal angelegt und geteilt. Texturen rechnen mit Koordinaten in Metern (szene/bausteine.js):
// kachel ist die Kantenlänge eines Musters in Metern. Stand: Farben von v1, gezeichnete Texturen; Spur C ersetzt sie.
import * as THREE from 'three/webgpu';
import { rng } from '../helfer.js';

function zeichne(size, paint, kachel) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  paint(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / kachel, 1 / kachel);
  t.anisotropy = 4;
  return t;
}
function sprenkel(grund, punkte, anzahl, rmin, rmax, seed) {
  return function (g, s) {
    const r = rng(seed);
    g.fillStyle = grund; g.fillRect(0, 0, s, s);
    for (let i = 0; i < anzahl; i++) {
      g.fillStyle = punkte[(r() * punkte.length) | 0];
      g.globalAlpha = 0.35 + r() * 0.5;
      g.beginPath(); g.arc(r() * s, r() * s, rmin + r() * (rmax - rmin), 0, 6.2832); g.fill();
    }
    g.globalAlpha = 1;
  };
}
function lochblech(g, s) {
  g.fillStyle = '#565a62'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#1b1d21';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 8 + (y % 2 ? 6 : 2), y * 8 + 4, 1.7, 0, 6.2832); g.fill(); }
}
const belag = () => zeichne(256, sprenkel('#8e9093', ['#b3b5b7', '#73767a', '#a39f97', '#c4c5c6'], 2600, 0.5, 1.4, 11), 1.1);

const standard = (farbe, roughness, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color: farbe, roughness, metalness });
const bild = (map, roughness, metalness = 0) => new THREE.MeshStandardNodeMaterial({ map, roughness, metalness });

const TABELLE = {
  'boden': () => bild(belag(), 0.9),
  'decke': () => bild(zeichne(256, sprenkel('#b6b5b0', ['#bcbbb6', '#afaea9'], 2400, 0.5, 1.2, 12), 2), 0.95),
  'putz': () => bild(zeichne(256, sprenkel('#6b6c70', ['#75767a', '#626367', '#7d7e82'], 2200, 0.5, 1.1, 13), 0.9), 0.95),
  'gelaender': () => bild(zeichne(64, lochblech, 0.12), 0.6),
  'stahl': () => standard(0x474c58, 0.5),
  'rahmen': () => standard(0x36383e, 0.5),
  'glas': () => new THREE.MeshPhysicalNodeMaterial({ color: 0x05080d, roughness: 0.06, metalness: 0, ior: 1.5 }),   // deckend, dunkel, glänzend; Spiegelung: render/spiegel.js
  'holz-weiss': () => standard(0xe9e6de, 0.6),
  'holz-grau': () => standard(0x74767a, 0.7),
  'holz-natur': () => standard(0x7a6248, 0.7),
  'polster': () => standard(0x5b3a2c, 0.95),
  'platten': () => bild(belag(), 0.9),
  'granit': () => standard(0x9c9991, 0.8),
  'kies': () => standard(0x4b4b4c, 1),
  'sedum': () => bild(zeichne(128, sprenkel('#39422f', ['#4d5a3d', '#2c3326', '#5b5a47', '#46503a'], 900, 0.8, 2.6, 14), 2), 1),
  'corten': () => standard(0x7b4a2d, 0.9),
  'edelstahl': () => standard(0xa9abad, 0.4),
  'schwarz-matt': () => standard(0x0c0c0d, 0.8),
  'terrakotta': () => standard(0xb0633d, 0.85),
  // zusätzlich zu den 19 Namen des Plans
  'beton': () => standard(0x8b8a85, 0.9),
  'kokos': () => bild(zeichne(64, sprenkel('#8a5a2b', ['#6e431c', '#a06a35', '#3a2412'], 420, 0.6, 1.3, 15), 0.3), 1),
  // für die Terrasse (docs/TERRASSE-AUFBAU.md, «Neue Materialnamen»); vorerst schlichte Farben, Spur C verfeinert
  'verzinkt': () => standard(0x9a9c9e, 0.55, 0.6),                        // matt verzinkter Stahl: Handlauf, Halter der Markise
  'stoff-taupe': () => standard(0x6e6459, 0.9),                           // gespanntes Kunststoffgewebe der Sessel
  'splitt-weiss': () => standard(0xcfccc4, 1),                            // weisse Kiesel am Nordgeländer
  'lava': () => standard(0x4a2f28, 1),                                    // Lavasplitt um die Feuerschale
  'graeser': () => standard(0x6b5a3a, 1),                                 // Halme, unten grün, oben rot; vorerst eine Mischfarbe
  'laub': () => standard(0x56604c, 1),                                    // Olive, Lavendel
  'stein-weiss': () => standard(0xd8d5cd, 0.7),                           // Marmor matt: Skulptur, Trittplatten
  'tuer-grau': () => standard(0x9c9ea0, 0.5)                              // hellgrau lackierte Metalltür
};
export const NAMEN = Object.keys(TABELLE);

const fertig = new Map();
export function mat(name) {
  let m = fertig.get(name);
  if (!m) {
    if (!TABELLE[name]) throw new Error('Unbekanntes Material: ' + name + '. Erlaubt: ' + NAMEN.join(', '));
    m = TABELLE[name]();
    m.name = name;
    fertig.set(name, m);
  }
  return m;
}

export function init() {}                        // Platz für das Laden von Texturen (Spur C); läuft vor der Geometrie, darf async sein
