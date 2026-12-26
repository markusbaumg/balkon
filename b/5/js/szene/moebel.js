// Möbel, Geräte und Pflanzen. Lage und Masse: docs/TERRASSE-AUFBAU.md, Abschnitte 3 und 4; je Bereich eine Datei unter
// szene/moebel/. Was beim Gehen im Weg steht, trägt Spur B Bau in szene/stellvertreter.js ein: Wer hier etwas verschiebt,
// muss es dort nachziehen.
import * as THREE from 'three/webgpu';
import { verschmelze } from './bausteine.js';
import * as dach from './moebel/dach.js';
import * as hausecke from './moebel/hausecke.js';
import * as suedwest from './moebel/suedwest.js';
import * as sitzplatz from './moebel/sitzplatz.js';
import * as begruenung from './moebel/begruenung.js';
import * as laternen from './moebel/laternen.js';

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'moebel';
  ctx.scene.add(gr);
  [dach, hausecke, suedwest, sitzplatz, begruenung, laternen].forEach(teil => teil.baue(gr));
  const netze = verschmelze(gr);                 // ein Netz je Material
  gr.clear(); gr.add(...netze);                  // die leeren Untergruppen braucht niemand mehr
}
