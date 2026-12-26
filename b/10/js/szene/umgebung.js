// Umgebung: Himmel mit seinem Licht, Gelände mit Nachbarhäusern und Hügeln, Sterne und Lichter der Stadt. Alles folgt S.night und
// S.scene über Uniforms; schieben am Regler übersetzt keinen Shader. Helligkeiten in cd/m².
//   umgebung/himmel.js         Panorama, Umgebungslicht, Abdunkeln, zweiter Himmel für die Szene «tag»
//   umgebung/himmelssicht.js   wie viel Himmel ein Ort sieht (Eingang aoNode aller Materialien)
//   umgebung/gelaende.js       Boden, Strassen, Häuser, Bäume, Hügel, Kran
import * as THREE from 'three/webgpu';
import { attribute, uniform } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { rng, smooth } from '../helfer.js';
import * as himmel from './umgebung/himmel.js';
import { berechne } from './umgebung/himmelssicht.js';
import { baue, GRUND, KRAN, stufen } from './umgebung/gelaende.js';

const u = { sterne: uniform(0), stadt: uniform(0) };

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'umgebung';
  ctx.scene.add(gr);
  himmel.init(ctx);
  gr.add(baue(), lichtpunkte());
  lampen(); himmel.helligkeit(ctx);
  // Ein Hörer für beides: Wechselt mit dem Regler auch die Szene (Griff zu «Draussen» am Tag), muss die Überblendung zuerst ihren Anfang kennen.
  beiAenderung(neu => { lampen(); if (neu.has('scene')) himmel.waehle(ctx); else himmel.helligkeit(ctx); }, ['night', 'scene']);
}

let gerechnet = false, uhr = 0;
export function update(ctx, dt) {
  if (!gerechnet && ctx.stellvertreter) { gerechnet = true; berechne(ctx.stellvertreter); }
  if (himmel.helligkeit(ctx)) ctx.neuZeichnen();                          // nur während die Belichtung überblendet
  blinke(ctx, dt);
}

function lampen() {                              // künstliches Licht draussen: am Tag aus, gegen die Nacht hin an
  const an = S.scene === 'tag' ? 0 : 1;
  u.sterne.value = an * 1.1 * smooth(0.5, 0.95, S.night);
  u.stadt.value = an * 1.6 * smooth(0.15, 0.6, S.night);
  stufen.fenster.value = an * 1.5 * smooth(0.15, 0.55, S.night);
  stufen.strasse.value = an * 0.04 * smooth(0.3, 0.8, S.night);
}

// Das Warnlicht am Kran blinkt nur, solange es im Bild ist. Im Testmodus und bei «weniger Bewegung» leuchtet es ruhig.
const blick = new THREE.Frustum(), M = new THREE.Matrix4();
function blinke(ctx, dt) {
  if (ctx.still || ctx.reduziert || stufen.fenster.value === 0) { stufen.blink.value = 1; return; }
  uhr += dt;
  const v = uhr % 2.2 < 1.1 ? 1 : 0.1;
  if (v === stufen.blink.value) return;
  const k = ctx.camera;
  blick.setFromProjectionMatrix(M.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse), k.coordinateSystem);
  if (!blick.containsPoint(KRAN)) return;
  stufen.blink.value = v; ctx.neuZeichnen();
}

// Sterne und Strassenlampen als kleine Vierecke, die zum Balkon schauen, in einem Netz. Punkte (THREE.Points) sind auf WebGPU immer 1 Pixel gross.
function lichtpunkte() {
  const pos = [], idx = [], art = [], R = rng(7), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0), MITTE = new THREE.Vector3(8, 1.6, 0);
  const punkt = (x, y, z, groesse, r, g, bl, stern) => {
    p.set(x, y, z).sub(MITTE);
    const s = p.length() * groesse / 2, n = pos.length / 3;
    a.crossVectors(OBEN, p).normalize().multiplyScalar(s); b.crossVectors(p, a).normalize().multiplyScalar(s);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => { pos.push(x + a.x * i + b.x * j, y + a.y * i + b.y * j, z + a.z * i + b.z * j); art.push(r, g, bl, stern); });
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (let i = 0; i < 700; i++) {
    const w = R() * 6.2832, y = 0.04 + R() * 0.96, r = Math.sqrt(1 - y * y), h = 0.15 + 0.85 * Math.pow(R(), 3), k = R();
    punkt(8 + Math.cos(w) * r * 1200, y * 1200, Math.sin(w) * r * 1200, 0.0013 + 0.0008 * h, h * (0.85 + 0.15 * k), h * 0.92, h * (1.1 - 0.25 * k), 1);
  }
  const lampe = (x, y, z, g = 0.0022) => { const k = 0.6 + R() * 0.5; punkt(x, y, z, g, k, k * 0.58, k * 0.26, 0); };
  for (let x = -280; x < 290; x += 32) { lampe(x, GRUND + 6, 13.6); lampe(x + 9, GRUND + 6, 49.6); lampe(x + 4, GRUND + 6, -33.6); lampe(x + 20, GRUND + 6, -107.6); }
  for (let z = -280; z < 290; z += 34) { lampe(26.6, GRUND + 6, z); lampe(-41.4, GRUND + 6, z + 11); }
  for (let i = 0; i < 90; i++) {                 // Höfe und Siedlungen am Hang; die meisten im Nordnordosten (yaw −11)
    const g = (i < 50 ? -11 + (R() - 0.5) * 22 : R() * 360) * Math.PI / 180, t = 0.04 + R() * 0.3, r = 300 + 520 * t;
    lampe(8 - Math.sin(g) * r, GRUND + 2.5 + 44 * Math.pow(t, 1.15), -Math.cos(g) * r, 0.0013);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(art, 4)); geo.setIndex(idx);
  const f = attribute('color', 'vec4');
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  m.name = 'lichtpunkte'; m.lights = false; m.fog = false;
  m.colorNode = f.rgb.mul(f.w.greaterThan(0.5).select(u.sterne, u.stadt));
  const netz = new THREE.Mesh(geo, m);
  netz.name = 'lichtpunkte'; netz.frustumCulled = false;
  return netz;
}
