// Möbel, Geräte und Pflanzen. Lage und Masse: docs/TERRASSE-AUFBAU.md, Abschnitte 3 und 4; je Bereich eine Datei unter
// szene/moebel/. Was beim Gehen im Weg steht, trägt Spur B Bau in szene/stellvertreter.js ein: Wer hier etwas verschiebt,
// muss es dort nachziehen.
import * as THREE from 'three/webgpu';
import { verschmelze } from './bausteine.js';
import * as dach from './moebel/dach.js';
import * as hausecke from './moebel/hausecke.js';
import * as suedwest from './moebel/suedwest.js';
import * as deko from './moebel/deko.js';
import * as sitzplatz from './moebel/sitzplatz.js';
import * as begruenung from './moebel/begruenung.js';
import * as laternen from './moebel/laternen.js';
import * as nordstreifen from './moebel/nordstreifen.js';
import * as abstellecke from './moebel/abstellecke.js';
import * as westfront from './moebel/westfront.js';

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'moebel';
  ctx.scene.add(gr);
  // Was nördlich der Fassadenlinie steht, bekommt eigene Netze: Im Spiegelbild der Südfenster fällt es dann ganz weg
  const garten = new THREE.Group();
  garten.userData.teil = 'garten'; gr.add(garten);
  [dach, hausecke, suedwest, deko].forEach(teil => teil.baue(gr));
  [sitzplatz, begruenung, laternen, nordstreifen, abstellecke, westfront].forEach(teil => teil.baue(garten));
  const netze = verschmelze(gr);                 // ein Netz je Material
  netze.forEach(n => { if (/^(solar|girlande)-/.test(n.material.name)) n.name = n.material.name; });        // so findet sie das Licht
  gr.clear(); gr.add(...netze, westfront.scheiben());                     // die leeren Untergruppen braucht niemand mehr; die Scheiben der Hängelaterne bleiben für sich
}
