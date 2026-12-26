// Was selbst leuchtet: gemeinsame Bausteine für Kugeln, Hauben, Laternen und Feuer.
// Lampen sind tausendmal heller als alles, was sie beleuchten. Gerade abgebildet wären sie weisse Flecken ohne Form und Farbe,
// weil AgX sehr helle Farben zu Weiss zieht. gedaempft() staucht deshalb die Leuchtdichte wie ein Film: logarithmisch,
// so dass mehr Licht immer heller aussieht, und kräftige Farben enden tiefer als Weiss, damit sie Farbe bleiben.
// Das betrifft nur das Bild der Lampe selbst; ihr Licht auf den Flächen rechnet ungestaucht (render/lichterfeld.js).
import * as THREE from 'three/webgpu';
import { float, log2, mix, mrt, output, smoothstep, vec4 } from 'three/tsl';
import { belichtung } from './renderer.js';
import { imSpiegel } from './spiegel.js';
import { himmelssicht } from '../szene/umgebung/himmelssicht.js';

export const HELLSTE = 6;                        // Obergrenze im Kanal «licht», in belichteter Leuchtdichte

// L: Leuchtdichte in cd/m². Ergebnis: belichtete Leuchtdichte, logarithmisch gestaucht, noch ohne Farbe.
export const gestaucht = L => log2(L.mul(belichtung).add(1));
// farbe: linear, grösster Kanal 1. L: Leuchtdichte in cd/m². Ergebnis: Farbe mal belichtete Leuchtdichte.
export function gedaempft(farbe, L) {
  return farbe.mul(gestaucht(L)).mul(mix(0.4, 0.05, buntheit(farbe)));
}
// 0 Weiss, 1 kräftige Farbe: Warmweiss bis 2000 K gilt noch als Weiss, die Farben der Kette (kleinster Kanal rund 0,01) als bunt
export function buntheit(farbe) {
  const hoch = farbe.r.max(farbe.g).max(farbe.b).max(1e-4), tief = farbe.r.min(farbe.g).min(farbe.b);
  return smoothstep(0.945, 0.985, float(1).sub(tief.div(hoch)));
}

// Hängt das Leuchten an ein Material: glut (belichtet) ins Bild und in den Kanal «licht», aus dem das Bloom entsteht.
// deckung: bei durchsichtigen Materialien die Deckkraft, sonst weglassen. hof: Anteil, der in den Lichthof geht.
// hofGlut: was in den Lichthof geht, wenn es nicht dasselbe ist wie im Bild.
export function leuchtet(material, glut, deckung, hof = 1, hofGlut = glut) {
  const g = deckung ? glut.div(deckung) : glut;  // das Mischen multipliziert wieder mit der Deckkraft
  const h = deckung ? hofGlut.div(deckung) : hofGlut;
  material.emissiveNode = g.div(belichtung).mul(mix(1, 4, imSpiegel));     // im Fensterglas bleibt nur ein Bruchteil übrig: dort heller, sonst verblasst die Kette im Spiegelbild
  if (deckung) { material.opacityNode = deckung; material.transparent = true; }
  material.mrtNode = mrt({ licht: vec4(h.mul(float(hof).div(HELLSTE)).clamp(0, 1).sqrt(), output.a) });       // Wurzel: acht Bit reichen so auch für schwaches Licht
  return material;
}
export function neu(mehr) {
  const m = new THREE.MeshStandardNodeMaterial(mehr);
  m.aoNode = himmelssicht;                       // wie alle Materialien aus mat(): unter dem Dach weniger Himmelslicht
  return m;
}
