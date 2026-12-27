// Beleuchtung: je Eintrag aus quellen() ein Licht aus einem festen Vorrat, dazu die sichtbaren Leuchtkörper
// (das Himmelslicht kommt aus szene/umgebung.js). Nichts ist gebacken: Jede Änderung am Zustand wirkt im nächsten Bild.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, float, mix, normalView, positionGeometry, positionViewDirection, positionWorld, varying, vec3 } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { DIM } from '../masse.js';
import { rng } from '../helfer.js';
import { flach, quellen, wirftSchatten } from '../lichtquellen.js';
import { MAX_LICHTER } from './renderer.js';
import { raum } from './lichterfeld.js';
import { offenheit, zumHaus } from '../szene/umgebung/himmelssicht.js';
import { buntheit, gedaempft, gestaucht, leuchtet, neu } from './leuchten.js';
import { imSpiegel } from './spiegel.js';
import * as solar from './solar.js';
import * as sonne from './sonne.js';
import { flackern, flammen, glutbett, zeit } from './feuer.js';

const SCHLUESSEL = ['chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns', 'solar'];
// Rückwurf des Bodens unter den Deckenlampen, damit die Decke daneben nicht schwarz bleibt: je Lampe eine flache Leuchte, die von
// unten nach oben strahlt. Tiefe so gewählt, dass die Decke gleich viel bekommt wie von der ganzen beleuchteten Bodenfläche
// (h²·√3). Das ist kein Eintrag in quellen(). Rechnen die Strahlen den Abpraller selbst, schaltet render/lichterfeld.js diesen Anteil über «abprallAn» ab.
const ABPRALL = 0.22, ABPRALL_Y = -1.7;
// Indirektes Licht jeder Lampe (render/lichterfeld.js), Beleuchtungsstärke = Lichtstrom · RAUMLICHT / (d² + 4 m²). Hergeleitet für den
// überdachten Streifen: Zwei Drittel des Lichts treffen Boden, Decke und Wand (rund 130 m²), die im Mittel ein Drittel zurückwerfen;
// das ergäbe 0,02. Zurückhaltend gewählt, weil das Licht hier von allen Seiten gleich kommt.
const RAUMLICHT = 0.024;
// Das Feuer ist kein Punkt: Die Flammen sind 38 cm hoch und 35 cm breit. FLAMME gibt den weichen Schatten der Schale. Für den Abfall gilt
// ein grösserer Radius, sonst brennt der Rand der Schale weiss aus; ab 1,5 m ändert er das Licht um weniger als ein Zehntel.
// Im Freien trägt der helle Boden ums Feuer mehr zum indirekten Licht bei als der Raum.
const FLAMME = 0.28, FEUER_NAH = 0.5, FEUER_ABPRALL = 3;

const vorrat = [];
let kugeln, hauben, laternen, feuer, glut, liste;

export async function init(ctx) {
  raum.himmelssicht = offenheit; raum.zumHaus = zumHaus;
  liste = quellen(S);
  const nur = art => liste.filter(q => q.art === art), lampen3 = nur('deckenlampe');
  if (liste.length + lampen3.length + 1 > MAX_LICHTER) throw new Error('Mehr Lichtquellen als Vorrat: ' + (liste.length + lampen3.length + 1));      // die letzte ist die Sonne
  for (let i = 0; i < MAX_LICHTER; i++) {
    const p = new THREE.PointLight(0xffffff, 0, 0, 2);                    // cd, keine Reichweitengrenze, 1/d²
    p.visible = false;
    ctx.scene.add(p); vorrat.push(p);
  }

  kugeln = netz('leuchtkoerper', new THREE.SphereGeometry(1, 24, 16), glaskugel(), nur('kugel'), (m, q) => m.makeScale(q.radius, q.radius, q.radius).setPosition(...q.pos));
  kugeln.renderOrder = 1;
  hauben = netz('deckenlampen', new THREE.SphereGeometry(1, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), haube(), lampen3,
    (m, q) => m.makeScale(DIM.haube.r, DIM.haube.h, DIM.haube.r).setPosition(q.pos[0], DIM.H - DIM.lampRing.h, q.pos[2]));       // schaut unter dem Ring hervor; das Licht selbst ist grösser (DIM.lampR)
  laternen = netz('laternenkern', knaeuel(), draht(), nur('laterne'), (m, q) => m.makeScale(q.radius, q.radius * 1.5, q.radius).setPosition(...q.pos));
  const q = nur('feuer')[0];
  feuer = flammen(q.pos); glut = glutbett(q.pos);
  ctx.scene.add(kugeln, hauben, laternen, feuer, glut);
  ctx.licht = { vorrat, kugeln, kuppeln: hauben, laternen, feuer, glut };

  solar.init(ctx);
  lampen();
  beiAenderung(lampen, SCHLUESSEL);
  ctx.scene.updateMatrixWorld(true);
  await sonne.init(ctx, vorrat[MAX_LICHTER - 1]);                         // braucht die fertige Szene für ihre Karte
  raum.sonne = ctx.sonne.grob;
}

let gezeichnet = 0;
export function update(ctx, dt) {
  sonne.folge(vorrat[MAX_LICHTER - 1], ctx);
  // Das erste Bild zeichnet auch das ausgeschaltete Feuer: Seine Shader sind dann fertig, das Einschalten ruckelt nicht.
  if (gezeichnet < 2 && ++gezeichnet === 2) ctx.neuZeichnen();
  feuer.visible = glut.visible = gezeichnet < 2 || S.fire;
  if (!S.fire || ctx.still || ctx.reduziert || !feuerImBlick(ctx.camera)) return;
  zeit.value = (zeit.value + dt) % 600;
  const i = liste.findIndex(q => q.art === 'feuer');
  vorrat[i].intensity = staerke(liste[i]) * flackern(zeit.value);
  ctx.neuZeichnen();
}

// Bewegt wird das Feuer nur, wenn es oder der Boden im Umkreis von 3 m im Bild ist. Weiter als 12 m weg steht das Haus davor.
const kegel = new THREE.Frustum(), blick = new THREE.Matrix4(), umkreis = new THREE.Sphere(new THREE.Vector3(), 3);
function feuerImBlick(kamera) {                  // die Kamera steht noch auf dem vorigen Bild, das genügt
  umkreis.center.copy(feuer.position);
  if (kamera.position.distanceTo(feuer.position) > 12) return false;
  kegel.setFromProjectionMatrix(blick.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse), kamera.coordinateSystem, kamera.reversedDepth);
  return kegel.intersectsSphere(umkreis);
}

/* ---------- Leuchtkörper ---------- */
// Ein Netz für viele gleiche Leuchtkörper. Je Stück im Attribut «leuchten»: Farbe (linear) und Leuchtdichte in cd/m².
function netz(name, geo, material, stuecke, stelle) {
  geo.setAttribute('leuchten', new THREE.InstancedBufferAttribute(new Float32Array(stuecke.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const n = new THREE.InstancedMesh(geo, material, stuecke.length), m = new THREE.Matrix4();
  stuecke.forEach((q, i) => n.setMatrixAt(i, stelle(m.identity(), q)));
  n.name = name; n.frustumCulled = false;
  return n;
}
const leuchten = () => varying(attribute('leuchten', 'vec4'));

// Klare Kugel mit senkrechtem Lichtleiter in der Mitte. Der Leiter wird im Shader gerechnet: Abstand des Sehstrahls zu seiner Achse.
function glaskugel() {
  const m = neu({ roughness: 0.12 }), l = leuchten();
  const bunt = buntheit(l.rgb).mul(l.a.min(1));
  m.colorNode = color(0xb8b4aa).mul(float(1).sub(bunt.mul(0.9)));         // im farbigen Glas geht fremdes Licht unter
  const p = positionGeometry, d = positionWorld.sub(cameraPosition).normalize();
  const t = p.xz.dot(d.xz).negate().div(d.xz.dot(d.xz).max(1e-4));
  const achse = vec3(0, p.y.add(d.y.mul(t)).clamp(-0.3, 0.55), 0), zu = achse.sub(p);
  const a2 = zu.sub(d.mul(zu.dot(d))).length().pow2();                    // Abstand² in Kugelradien
  const kern = a2.mul(-14).exp(), schein = a2.mul(mix(-1.6, -0.5, bunt)).exp();
  const rand = float(1).sub(normalView.dot(positionViewDirection).abs()).max(0).pow(3);          // max: Rundung kann knapp unter null führen, und pow() ist dort nicht festgelegt
  // Leuchtdichte: L gilt für eine matte Kugel. Der Leiter zeigt etwa ein Achtel der Fläche, ist also achtmal heller; das Glas streut wenig.
  const glut = gedaempft(l.rgb, l.a.mul(8)).mul(kern).mul(bunt.mul(0.6).add(1)).add(gedaempft(l.rgb, l.a.mul(0.3)).mul(schein).mul(bunt.mul(0.2).add(0.8)));
  // Bunt: das Glas leuchtet stärker mit und deckt mehr, sonst wäscht die helle Decke dahinter die Farbe aus.
  const hell = glut.r.max(glut.g).max(glut.b);
  // Bunt: gedaempft() hält die Farbe tief, damit sie nicht ausbleicht. Allein sähe das Glas wie matter Kunststoff vor einer helleren Decke aus.
  // Darum glüht das Glas um den Leiter kräftig in seiner Farbe, und nur dessen Mitte geht gegen Weiss. Warmweiss (bunt 0) bleibt unberührt.
  // Im Fensterglas hellt leuchtet() schon auf: dort weniger Weiss.
  const mitte = a2.mul(-21).exp(), kraft = gestaucht(l.a.mul(8)).mul(bunt);
  const bild = glut.add(mix(l.rgb, vec3(1), mitte.mul(mix(0.6, 0.1, imSpiegel))).mul(mitte).mul(kraft).mul(mix(0.3, 0.1, imSpiegel)))
    .add(l.rgb.mul(a2.mul(-4).exp().add(schein.mul(0.3))).mul(kraft).mul(0.15));
  // In den Lichthof geht die Glut ohne diesen Zuschlag: Er bleibt farbig und überstrahlt die Kugel nicht.
  return leuchtet(m, bild, rand.mul(0.45).add(0.1).add(kern.mul(0.25)).max(hell.mul(0.9)).max(bunt.mul(0.98)).clamp(0, 1), bunt.mul(1.5).add(1), glut);
}
function haube() {                               // Opalglas, zum Rand hin etwas dunkler
  const m = neu({ color: 0xd9d6cf, roughness: 0.45 }), l = leuchten();
  return leuchtet(m, gedaempft(l.rgb, l.a).mul(normalView.dot(positionViewDirection).abs().sqrt().mul(0.45).add(0.55)), null, 0.35);
}
function draht() {                               // Lichtdraht: helle Perlen, der Draht selbst nur angeleuchtet
  const m = neu({ color: 0x6a5a40, roughness: 0.6 }), l = leuchten();
  return leuchtet(m, gedaempft(l.rgb, l.a.mul(4)).mul(varying(attribute('perle', 'float'))));
}
function knaeuel() {                             // Masse in Radien der Quelle
  const r = rng(21), punkte = [], pos = [], nor = [], perle = [];
  for (let i = 0; i < 26; i++) { const a = r() * 6.2832, y = r() * 2 - 1, w = Math.sqrt(1 - y * y) * (0.55 + 0.45 * r()); punkte.push(new THREE.Vector3(Math.cos(a) * w, y * 0.95, Math.sin(a) * w)); }
  const dazu = (geo, hell) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) perle.push(hell);
  };
  dazu(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte, true), 130, 0.02, 3, true), 0.12);
  punkte.forEach(p => dazu(new THREE.OctahedronGeometry(0.11, 0).translate(p.x, p.y, p.z), 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('perle', new THREE.Float32BufferAttribute(perle, 1));
  return g;
}

/* ---------- Licht ---------- */
const amBalkon = q => q.pos[0] >= DIM.aptX && q.pos[2] > 0;
const staerke = q => q.an ? q.lumen / (flach(q) ? Math.PI : 4 * Math.PI) : 0;        // cd: flach nach unten Φ/π, rundum Φ/4π
function leuchte(n, i, q, flaeche) {             // Leuchtdichte einer matten Fläche: Lichtstrom / (π · Fläche)
  const f = q.farbe, h = Math.max(f[0], f[1], f[2], 1e-4);
  n.geometry.attributes.leuchten.setXYZW(i, f[0] / h, f[1] / h, f[2] / h, q.an ? h * q.lumen / (Math.PI * flaeche) : 0);
}

function lampen() {
  const n = { kugel: 0, deckenlampe: 0, laterne: 0, feuer: 0, solar: 0 };
  liste = quellen(S);
  liste.forEach((q, i) => {
    const p = vorrat[i], k = n[q.art]++, A = Math.PI * q.radius * q.radius;
    p.visible = q.an;
    p.intensity = staerke(q);
    p.color.setRGB(q.farbe[0], q.farbe[1], q.farbe[2]);                   // schon linear
    p.position.set(q.pos[0], q.pos[1], q.pos[2]);
    p.userData.richtung = flach(q) ? 1 : 0; p.userData.platz = wirftSchatten(q) ? i : undefined; p.userData.radius = q.art === 'feuer' ? FEUER_NAH : q.radius; p.userData.kegel = q.art === 'feuer' ? FLAMME : q.radius; p.userData.balkon = amBalkon(q);
    // Den Rückwurf der Wegleuchten rechnen die Strahlen nicht mit; ohne Strahlen fehlt er darum auch, sonst sähe der Boden verschieden aus.
    p.userData.abprall = !wirftSchatten(q) ? 0 : RAUMLICHT * (flach(q) ? Math.PI : 4 * Math.PI) * (q.art === 'feuer' ? FEUER_ABPRALL : 1);  // Lichtstärke → Lichtstrom
    if (q.art === 'kugel') leuchte(kugeln, k, q, 4 * A);
    if (q.art === 'laterne') leuchte(laternen, k, q, 4 * A);
    if (q.art === 'deckenlampe') {
      leuchte(hauben, k, q, A);
      const r = vorrat[liste.length + k];
      r.visible = q.an && ABPRALL > 0;
      r.intensity = p.intensity * ABPRALL;
      r.color.copy(p.color); r.position.set(q.pos[0], ABPRALL_Y, q.pos[2]);
      r.userData.richtung = -1; r.userData.glanz = 0; r.userData.balkon = amBalkon(q);
    }
  });
  [kugeln, hauben, laternen].forEach(k => { k.geometry.attributes.leuchten.needsUpdate = true; });
}
