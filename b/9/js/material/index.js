// Materialtabelle: Name → Material. Geometrie ruft mat('putz') und kennt keine Eigenschaften.
// Jedes Material wird einmal angelegt und geteilt. Texturkoordinaten zählen in Metern (szene/bausteine.js); wie gross ein Bild in Wirklichkeit
// ist, steht in laden.js. Jedes Material dämpft das Umgebungslicht nach der Himmelssicht seines Orts (mat(), unten): Ein aoNode aus der
// Tabelle bleibt erhalten. Welches Material welchen Satz nutzt, wie gross und wie schwer: docs/berichte/phase-2-material.md.
import * as THREE from 'three/webgpu';
import { color, luminance, mix, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import { himmelssicht } from '../szene/umgebung/himmelssicht.js';
import { flaeche, lack, lochblech } from './muster.js';
import { rauschen } from './rauschen.js';
import { starte } from './laden.js';
export { speicher } from './laden.js';

const standard = (farbe, roughness, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color: farbe, roughness, metalness });

// Gräser: uv.y ist die Höhe über dem Boden in Metern (szene/moebel/begruenung.js). Unten grün, oben blutrot; wie hoch das Rot
// beginnt, schwankt von Büschel zu Büschel.
function halme() {
  const m = standard(0xffffff, 0.9), z = rauschen.sample(positionWorld.xz.div(1.9)).toVar();
  const rot = smoothstep(0.06, 0.34, uv().y.add(z.b.sub(0.5).mul(0.22))), gruen = mix(color(0x33481a), color(0x66752c), z.a);
  m.colorNode = mix(gruen, mix(color(0x520a14), color(0x6c1f0f), z.b), rot).mul(uv().y.mul(2.2).add(0.45).min(1));       // am Fuss im eigenen Schatten
  return m;
}

// Sedum: Das Bild ist Moos. Seine Helligkeit gibt die Polster, die Farbe kommt aus dem Rauschen: rotbraune und grüne Pflänzchen dicht
// gemischt, wolkenweise mehr vom einen oder anderen, dazwischen hellgrüne Horste (Fotos 09 und 12).
const sedum = () => flaeche({ satz: 'sedum', farbe: 0x5c5a34, art: 'hex', normal: 1.1, rau: 0.85, rauVar: 0.4, wolke: [0.12, 0], mische: (anteil, w) => {
  const hell = luminance(anteil).toVar(), fein = rauschen.sample(positionWorld.xz.div(0.37)).toVar();
  const rot = smoothstep(-0.30, 0.30, w.m.mul(0.7).add(fein.b.sub(0.5).mul(1.3)).add(0.02));
  const horst = smoothstep(0.62, 0.85, fein.a).mul(smoothstep(0.1, -0.25, w.m));
  const grund = mix(mix(color(0x4a5a2c), color(0x5e3b29), rot), color(0x7c8f3a), horst);
  return grund.mul(mix(vec3(hell), anteil, 0.3)).mul(hell.mul(0.4).add(0.6));               // tiefe Stellen zwischen den Polstern dunkler
} });

const TABELLE = {
  /* Bau */
  'boden': () => flaeche({ satz: 'boden', farbe: 0xa2a09b, art: 'hex', kachel: 0.85, kontrast: 0.6, rau: 0.62, rauVar: 0.6, normal: 0.6, korn: [0.11, 0.2], wolke: [0.08, -0.10], fleck: [0.14, 0.10] }),
  'decke': () => flaeche({ satz: 'decke', farbe: 0xb4b2a8, kontrast: 0.45, grau: 0.6, rau: 0.88, normal: 0.3, korn: [0.16, 0.08], wolke: [0.08, 0.05], fleck: [0.08, 0] }),
  'putz': () => flaeche({ satz: 'putz', farbe: 0x8d867b, kontrast: 1, rau: 0.93, normal: 1.7, korn: [0.09, 0.15], wolke: [0.06, 0.03], fleck: [0.05, 0] }),
  'beton': () => flaeche({ satz: 'decke', farbe: 0x9c9e9f, kontrast: 0.6, grau: 1, rau: 0.86, normal: 0.5, korn: [0.10, 0.2], unten: 0.7, wolke: [0.10, 0.05], fleck: [0.14, 0.04] }),
  'platten': () => flaeche({ satz: 'granit', farbe: 0x7f7c77, art: 'steine', kachel: 1.7, kontrast: 0.85, grau: 0.7, rau: 0.88, normal: 0.6, wolke: [0.12, 0.05], fleck: [0.20, 0] }),
  'granit': () => flaeche({ satz: 'granit', farbe: 0xa8a6a1, grau: 0.7, rau: 0.82, normal: 0.6, wolke: [0.10, 0.04], fleck: [0.16, 0] }),
  'kies': () => flaeche({ satz: 'kies', farbe: 0x5c5b5a, art: 'hex', kachel: 2.6, kontrast: 1.3, grau: 0.7, rau: 0.85, normal: 1.3, wolke: [0.12, 0] }),
  'splitt-weiss': () => flaeche({ satz: 'kies', farbe: 0xb9b5ab, art: 'hex', kachel: 3, kontrast: 0.75, grau: 0.9, rau: 0.85, normal: 1.4, wolke: [0.10, 0] }),
  'lava': () => flaeche({ satz: 'kies', farbe: 0x474341, art: 'hex', kachel: 2.4, kontrast: 1.3, grau: 0.8, rau: 0.95, normal: 1.5, wolke: [0.12, 0] }),
  'erde': () => flaeche({ satz: 'kies', farbe: 0x35281f, art: 'hex', kontrast: 0.7, grau: 1, rau: 1, normal: 1.2, wolke: [0.10, 0] }),
  'sedum': sedum,
  'gelaender': () => lochblech({ farbe: 0x4a4e56, rau: 0.5 }),            // anthrazit, pulverbeschichtet
  'stahl': () => lack({ farbe: 0x42464d, rau: 0.5, korn: [0.035, 0.12], wolke: [0.06, 0.05], fleck: [-0.10, 0.12] }),       // Stützen, geschlossene Teile des Geländers: dazu etwas Staub
  'rahmen': () => standard(0x36383e, 0.48),
  'verzinkt': () => lack({ farbe: 0x9c9e9f, rau: 0.5, metall: 0.6, korn: [0.06, 0.06], wolke: [0.10, 0.10], fleck: [0.12, 0.10] }),                          // matt verzinkter Stahl: Handlauf, Halter der Markise
  'tuer-grau': () => standard(0x9c9ea0, 0.5),                             // hellgrau lackierte Metalltür
  'glas': () => new THREE.MeshPhysicalNodeMaterial({ color: 0x05080d, roughness: 0.06, metalness: 0, ior: 1.5 }),   // ohne Spiegelbild (Stufe «niedrig»); sonst ersetzt es render/spiegel.js
  /* Möbel */
  'holz-weiss': () => lack({ farbe: 0xe9e6de, rau: 0.55, korn: [0.08, 0.10], wolke: [0.03, 0.05] }),
  'holz-grau': () => flaeche({ satz: 'holz-grau', farbe: 0x857d72, kontrast: 1.5, grau: 0.4, rau: 0.72, normal: 2, quer: true, wolke: [0.10, 0.05] }),       // Taupe: grauer Tisch und Bank
  'holz-natur': () => flaeche({ satz: 'holz-natur', farbe: 0x8f5f38, kontrast: 1.3, grau: 0.25, rau: 0.68, normal: 2.5, quer: true, wolke: [0.16, 0.08] }),
  'holz-rot': () => flaeche({ satz: 'holz-natur', farbe: 0x9a5127, kontrast: 1.4, grau: 0.2, rau: 0.72, normal: 2.5, quer: true, wolke: [0.16, 0.06] }),     // Hochbeete
  'rinde': () => flaeche({ satz: 'rinde', farbe: 0x6b5b4c, rau: 0.95, normal: 1.5, quer: true, wolke: [0.10, 0] }),         // noch von niemandem verlangt: Holzscheite
  'polster': () => flaeche({ satz: 'polster', farbe: 0x57372c, rau: 0.95, normal: 1.2, wolke: [0.06, 0] }),
  'polster-hell': () => flaeche({ satz: 'polster', farbe: 0xbdb6a8, rau: 0.95, normal: 1.2, wolke: [0.05, 0] }),            // Stoff der Lounge, hell graubeige
  'stoff-taupe': () => flaeche({ satz: 'polster', farbe: 0x6e6459, rau: 0.8, normal: 1, wolke: [0.05, 0] }),                // gespanntes Kunststoffgewebe der Sessel
  'kokos': () => flaeche({ satz: 'kokos', farbe: 0x8a5f32, rau: 1, normal: 1, wolke: [0.10, 0] }),
  'corten': () => flaeche({ satz: 'corten', farbe: 0x84492c, kontrast: 1.1, rau: 0.85, normal: 1, wolke: [0.14, 0.05] }),
  'edelstahl': () => lack({ farbe: 0xb9bab9, rau: 0.32, metall: 1, korn: [0.05, 0.05], wolke: [0.04, 0.10] }),
  'schwarz-matt': () => standard(0x101011, 0.7),
  'terrakotta': () => lack({ farbe: 0xac6040, rau: 0.88, korn: [0.10, 0.25], wolke: [0.12, 0.03], fleck: [-0.12, 0] }),      // helle Kalkflecken
  'stein-weiss': () => lack({ farbe: 0xd4d1c9, rau: 0.62, korn: [0.07, 0.15], wolke: [0.08, 0.08], fleck: [0.10, 0.05] }),   // Marmor matt: Skulptur, Trittplatten
  'graeser': () => halme(),
  'laub': () => lack({ farbe: 0x56604c, rau: 0.8, wolke: [0.25, 0] }),    // Olive, Lavendel
  'glas-klar': () => new THREE.MeshStandardNodeMaterial({ color: 0xdfe6e8, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false }),   // Scheiben der Laternen
  'gasflasche-gruen': () => standard(0x66735c, 0.45),
  'schlauch-orange': () => standard(0xd0661e, 0.6)
};
export const NAMEN = Object.keys(TABELLE);

const fertig = new Map();
export function mat(name) {
  let m = fertig.get(name);
  if (!m) {
    if (!TABELLE[name]) throw new Error('Unbekanntes Material: ' + name + '. Erlaubt: ' + NAMEN.join(', '));
    m = TABELLE[name]();
    m.name = name;
    m.aoNode = m.aoNode ? m.aoNode.mul(himmelssicht) : himmelssicht;      // unter dem Dach kommt weniger Himmelslicht an; Lampen bleiben unberührt
    fertig.set(name, m);
  }
  return m;
}

// Die Texturen folgen nach dem ersten Bild (laden.js). Läuft vor der Geometrie.
export function init(ctx) { starte(ctx); }
