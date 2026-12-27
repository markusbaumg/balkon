// Nachbearbeitung und Ausgabe: Szene mit Kantenglättung, Lichthof der Lampen, dann AgX und sRGB (macht die RenderPipeline am Schluss einmal).
//   ctx.nach.szene    PassNode, linear in cd/m². Kanäle: output (Bild), licht (nur Leuchtkörper, siehe render/leuchten.js)
//   ctx.nach.bild     der fertige Knoten mit Lichthof; wer etwas davorsetzt, baut darauf auf
//   ctx.nach.ausgabe(node)   ersetzt den Knoten, der ausgegeben wird
import * as THREE from 'three/webgpu';
import { float, luminance, mix, mrt, output, pass, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { belichtung } from './renderer.js';
import { HELLSTE } from './leuchten.js';
import * as schatten from './schatten/index.js';

const STUFEN = 3;                                // Weichzeichner-Stufen, je halb so gross wie die vorige
const STAERKE = 0.75;
const SATT = 0.35;

export function init(ctx) {
  const pipeline = new THREE.RenderPipeline(ctx.renderer);
  // Glättung (4 Abtastungen) hier im Durchgang: Die der Leinwand wirkt nicht mehr, sobald ein Durchgang davorliegt.
  const szene = pass(ctx.scene, ctx.camera, { samples: ctx.renderer.backend.compatibilityMode ? 0 : 4 });
  // Jedes Material schreibt Schwarz in «licht» und verdeckt so die Lampen dahinter; nur Leuchtkörper überschreiben den Eintrag.
  const kanaele = mrt({ output, licht: vec4(vec3(0), output.a) });
  kanaele.setBlendMode('licht', new THREE.BlendMode(THREE.MaterialBlending));
  szene.setMRT(kanaele);
  szene.getTexture('licht').type = THREE.UnsignedByteType;

  const hof = bloom(szene.getTextureNode('licht'), STAERKE, 0);
  hof.highPassFn = ({ input }) => vec4(input.rgb.mul(input.rgb).mul(HELLSTE), 1);     // keine Schwelle: Im Kanal ist nur Lampenlicht; Wurzel zurücknehmen
  // Weniger Stufen als die fünf des BloomNode (r188 hat dafür keinen Schalter): Die übrigen werden nicht gerechnet und zählen null.
  hof._nMips = STUFEN;
  for (let i = STUFEN; i < 5; i++) { hof['_textureNodeBlur' + i] = hof['_textureNodeBlur' + (STUFEN - 1)]; hof.bloomTintColors[i].set(0, 0, 0); }

  // Kein Lichthof auf der letzten Laststufe (render/last.js) und solange nichts leuchtet; zeichne() setzt den Schalter vor jedem Bild. Er ist
  // ein Uniform, es wird nichts neu übersetzt; die acht Durchgänge des Lichthofs ruhen dann, und sein altes Bild zählt null.
  // Gefragt wird, was sichtbar ist, nicht der Zustand: In den ersten Bildern ist das Feuer immer sichtbar (render/licht.js), so entstehen
  // die Shader des Lichthofs beim Start, auch wenn die App mit «tag» beginnt.
  const hofAn = uniform(1), rechneHof = hof.updateBefore.bind(hof);
  hof.updateBefore = bild => (hofAn.value ? rechneHof(bild) : undefined);
  const leuchtetEtwas = () => ctx.licht.feuer.visible || ctx.licht.vorrat.some(p => p.visible && !p.userData.sonne);        // die Sonne steht im Himmel, nicht im Kanal «licht»
  let hofStufe = ctx.last.werte.hof;
  ctx.last.beiWechsel(werte => { if (hofStufe !== werte.hof) { hofStufe = werte.hof; ctx.neuZeichnen(); } }, ['hof']);

  // AgX zieht helle Farben zu Weiss, aus Orange wird Lachs. Wo ein Leuchtkörper steht, etwas mehr Sättigung vor dem Tone Mapping;
  // dabei darf ein Kanal unter null fallen, AgX rechnet im grösseren Farbraum Rec. 2020. Alles andere bleibt unberührt.
  // Obergrenze: Der Kanal fasst höchstens 65504. Hellere Stellen (Sonne im Himmel «tag») stehen darin als unendlich und würden schwarz.
  const farbe = szene.getTextureNode('output').min(60000).toVar(), kanal = szene.getTextureNode('licht');
  const lampe = smoothstep(0.02, 0.35, kanal.r.max(kanal.g).max(kanal.b));
  const bunt = mix(vec3(luminance(farbe.rgb)), farbe.rgb, lampe.mul(SATT).add(1));
  // Der Lichthof liegt um die Lampe, kaum auf ihr: Sonst überstrahlt er ihre Form und bleicht ihre Farbe aus.
  const bild = vec4(bunt.add(hof.rgb.mul(hofAn).div(belichtung).mul(float(1).sub(lampe.mul(0.8)))), farbe.a);
  pipeline.outputNode = bild;
  ctx.nach = {
    pipeline, szene, hof, bild,
    ausgabe(node) { pipeline.outputNode = node; pipeline.needsUpdate = true; ctx.neuZeichnen(); },
    zeichne() {
      hofAn.value = hofStufe && leuchtetEtwas() ? hofStufe : 0;
      schatten.vorBild(ctx);
      if (ctx.strahlen) ctx.strahlen.vorBild();                            // fehlt mit ?rt=0 (render/strahlen)
      schatten.rechne(ctx);                                                // danach: Rechnen die Strahlen mit, teilen sie ihren Vorpass
      hof.setResolutionScale(Math.min(1, 1 / ctx.pixelRatio));            // immer ein Punkt je CSS-Pixel (halb bei Dichte 2): Der Lichthof bleibt gleich gross, wenn die Auflösung wechselt
      pipeline.render();
    }
  };
  schatten.init(ctx);                            // hängt Schatten und Umgebungsverdeckung an den Szenendurchgang
}
