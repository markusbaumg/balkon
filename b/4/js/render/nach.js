// Nachbearbeitung und Ausgabe. Heute geht der Szenendurchgang direkt auf den Schirm; AgX und sRGB legt die RenderPipeline
// am Schluss einmal an. Spur A setzt hier das Bloom dazwischen:
//   ctx.nach.szene    PassNode, linear in cd/m²; setMRT(…) für Emission, Normale, Tiefe
//   ctx.nach.ausgabe(node)   ersetzt den Knoten, der ausgegeben wird
import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';

export function init(ctx) {
  const pipeline = new THREE.RenderPipeline(ctx.renderer), szene = pass(ctx.scene, ctx.camera);
  pipeline.outputNode = szene;
  ctx.nach = {
    pipeline, szene,
    ausgabe(node) { pipeline.outputNode = node; pipeline.needsUpdate = true; ctx.neuZeichnen(); },
    zeichne() { pipeline.render(); }
  };
}
