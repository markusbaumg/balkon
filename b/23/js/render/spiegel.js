// Fensterglas: planare Spiegelung mit Fresnel, dahinter ein dunkler Innenraum. Eine Spiegelung je Ebene (Südfassade, Tür zur Terrasse im
// Westen), in halber Auflösung mit Kantenglättung, ohne Nachbearbeitung. Die Leuchtkörper sind echte Gegenstände der Szene und spiegeln sich mit.
// Teuer ist, dass die Szene dafür ein zweites Mal gezeichnet wird. Deshalb:
//   - nur, wenn eine Scheibe der Ebene im Bild ist und von vorn gesehen wird,
//   - nur der Ausschnitt, den die Scheiben im Bild einnehmen (Schere auf dem Spiegelbild),
//   - ohne Gegenstände, die ganz hinter der Glasebene liegen, und ohne solche mit userData.ohneSpiegel = true (Gräser),
//   - gar nicht bei S.quality = 'niedrig' und auf den tiefsten Laststufen (last.js): Dort zeigt das Glas mat('glas'), dunkel und glänzend mit dem Himmel darin.
// Die Scheiben stehen in ctx.glas = [{ mesh, ebene: 'sued' | 'west' }]; sie schauen mit +z ihrer Geometrie nach aussen.
// Türflügel (szene/fenster.js): Ihre Scheibe hat userData.winkel. Zu und von aussen gesehen ist sie eine wie die anderen. Offen liegt sie nicht mehr in
// der Glasebene: Über die ersten BLENDE Grad geht ihr Spiegelbild in schlichtes Glas über, durchsichtig mit dem Himmel darin, danach zählt sie nicht
// mehr zur Ebene. Von innen gesehen ist sie immer schlichtes Glas. visible = false nimmt sie überall weg.
import * as THREE from 'three/webgpu';
import { color, context, float, mix, normalView, output, positionViewDirection, reflector, uniform, vec3, vec4 } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { smooth } from '../helfer.js';
import { mat } from '../material/index.js';
import { innenlicht } from '../szene/umgebung/himmel.js';
import { himmelssicht } from '../szene/umgebung/himmelssicht.js';

const AUFLOESUNG = 0.5;                          // Anteil der Bildschirmauflösung je Seite, bis last.js etwas anderes sagt
const KLEINSTE = 0.0004;                         // kleinere Ausschnitte (Anteil am Bild) bleiben beim alten Spiegelbild
const HELLSTES = 60000;                          // cd/m²: Der Spiegel speichert halbe Genauigkeit; was darüber liegt (Sonne), kommt als unendlich zurück und würde schwarz
const FLAECHEN = 4;                              // spiegelnde Flächen einer Zweifachverglasung
const BLENDE = 6 * Math.PI / 180;                // so weit geht ein Türflügel auf, bis seine Scheibe schlichtes Glas zeigt

// 1, solange ein Spiegelbild gezeichnet wird. Für Leuchtkörper, deren Bild gestaucht ist (render/leuchten.js): Das Glas dämpft sie noch
// einmal auf ein Siebtel, sie müssen im Spiegelbild deshalb heller sein.
export const imSpiegel = uniform(0);

const cos = normalView.dot(positionViewDirection).clamp(0, 1);
const eine = float(1).sub(cos).pow(5).mul(0.96).add(0.04);                // Schlick, Brechzahl 1,5
const fresnel = eine.mul(FLAECHEN).div(eine.mul(FLAECHEN - 1).add(1));    // mehrere Flächen hintereinander

let ebenen = [], anteil = AUFLOESUNG, bereit = false, ohne = true, klar = null;         // bereit: Die Shader des Spiegelbilds sind übersetzt; ohne: gerade ohne Spiegelbild; klar: Glas eines offenen Flügels
export function init(ctx) {
  klar = schlicht();
  // Offen ist beim Start keine Tür: Ein Netz ohne Fläche, das nie zu sehen ist, lässt den Shader mit denen der Szene entstehen (vorwaermen.js)
  const muster = new THREE.Mesh(punkt(), klar);
  muster.name = 'fluegelglas'; muster.visible = false; muster.userData.ohneSpiegel = true; ctx.scene.add(muster);
  ebenen = ['sued', 'west'].map(name => ebene(ctx, name, ctx.glas.filter(g => g.ebene === name).map(g => g.mesh))).filter(Boolean);
  waehle();
  beiAenderung(waehle, ['quality']);
  ctx.last.beiWechsel(werte => {                 // Laststufen (last.js): zuerst gröber, dann gar kein Spiegelbild
    anteil = werte.spiegel;
    if (anteil) ebenen.forEach(e => { e.basis.resolutionScale = anteil; });
    waehle();
  }, ['spiegel']);
}
function waehle() {
  ohne = !bereit || !anteil || S.quality === 'niedrig';
  ebenen.forEach(e => e.feste.forEach(m => { m.material = ohne ? mat('glas') : e.material; }));
  fluegelglas();
}
// Vor jedem Bild: das Material der Türflügel, nach ihrem Winkel und der Seite, auf der man steht. Gewechselt wird nur zwischen übersetzten Shadern.
// Bewegt sich ein Flügel, während die Kamera steht, hat das Freigegebene noch keinen Verlauf bei den Strahlen: Dafür ein paar Bilder mehr.
const NACHLAUF = 48;                             // Bilder
let summe = 0, rest = 0;
export function update(ctx) {
  fluegelglas();
  const w = ctx.fronttueren.reduce((a, t, i) => a + (i + 1) * t.glas.userData.winkel, 0);
  if (w !== summe) { summe = w; rest = NACHLAUF; }
  if (rest > 0 && !ctx.still) { rest--; ctx.neuZeichnen(); }
}
function fluegelglas() {
  for (const e of ebenen) for (const m of e.fluegel) {
    const w = m.userData.winkel, k = m.matrixWorld.elements;              // k[8] bis k[14]: Richtung nach aussen und Ort der Scheibe
    const innen = (S.x - k[12]) * k[8] + (S.eye - k[13]) * k[9] + (S.z - k[14]) * k[10] < 0, auf = innen ? 1 : smooth(0, BLENDE, w);
    m.userData.auf = auf;
    m.material = auf === 0 ? (ohne ? mat('glas') : e.material) : ohne || auf === 1 ? klar : e.uebergang;
  }
}

// Glas eines Türflügels. auf (je Netz, userData.auf): 0 = deckend wie die festen Scheiben, 1 = durchsichtig, mit dem Glanz, den mat('glas') zeigt.
// bild: das Spiegelbild, das dabei ausblendet; ohne Angabe beginnt es bei mat('glas'). Es mischt nach «Glanz + (1 − Deckung) · dahinter», sonst dämpfte
// die geringe Deckung auch den Glanz.
function schlicht(bild = null) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.name = 'glas-fluegel'; m.forceSinglePass = true;
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  const auf = uniform(0).onObjectUpdate(({ object }) => object.userData.auf || 0);
  m.colorNode = color(0x05080d).mul(auf.oneMinus());
  m.opacityNode = mix(1, fresnel, auf);
  m.aoNode = himmelssicht;
  m.contextNode = context({ lampenSicht: vec3(1), ao: float(1), abprallAn: float(0) });     // steht nicht im Vorpass, wie ohneVorpass() in material/index.js
  if (bild) m.outputNode = vec4(mix(bild, output.rgb, auf), output.a);
  return m;
}

// Die Shader des Spiegelbilds übersetzen, bevor eine Scheibe es zeigt (render/vorwaermen.js): Ein Netz ohne Fläche trägt solange das
// Material des Glases und löst das Spiegelbild aus. Bis dahin sehen die Scheiben aus wie in der Stufe «niedrig».
let probe = null;                                // Liste der Netze, die im Spiegelbild dieses Bilds dabei sind
function punkt() {
  const form = new THREE.BufferGeometry();
  form.setAttribute('position', new THREE.Float32BufferAttribute(9, 3)); form.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); form.setAttribute('uv', new THREE.Float32BufferAttribute(6, 2));
  return form;
}
export function beginneProbe(ctx) {
  const form = punkt();
  const netze = ebenen.flatMap(e => [e.material, e.uebergang]).map(m => { const n = new THREE.Mesh(form, m); n.frustumCulled = false; n.name = 'spiegelprobe'; ctx.scene.add(n); return n; });
  probe = [];
  return {
    zeige(liste) { probe = liste; },
    ende() { probe = null; netze.forEach(n => n.removeFromParent()); form.dispose(); bereit = true; waehle(); ctx.neuZeichnen(); }
  };
}

function ebene(ctx, name, scheiben) {
  if (!scheiben.length) return null;
  const fluegel = scheiben.filter(m => m.userData.fluegel), feste = scheiben.filter(m => !m.userData.fluegel), erste = feste[0];
  erste.updateWorldMatrix(true, false);
  const spiegel = reflector({ resolutionScale: AUFLOESUNG, bounces: false, samples: 4 });
  erste.matrixWorld.decompose(spiegel.target.position, spiegel.target.quaternion, new THREE.Vector3());
  spiegel.target.scale.set(1, 1, 1);
  spiegel.target.name = 'spiegel-' + name;
  ctx.scene.add(spiegel.target);

  const material = new THREE.MeshBasicNodeMaterial(), bild = mix(innenlicht.mul(0.012), spiegel.rgb.min(HELLSTES).max(0), fresnel);   // innen dunkel: ein Rest Himmelslicht im Zimmer
  material.name = 'glas-' + name; material.lights = false; material.fog = false;
  material.colorNode = bild;
  const uebergang = schlicht(bild);

  // Nur zeichnen, was das Glas im Bild wirklich braucht
  const basis = spiegel.reflector, zeichne = basis.updateBefore.bind(basis), groesse = basis._updateResolution.bind(basis);
  let feld = null, weg = null;
  basis.updateBefore = frame => {
    if (probe) return probiere(ctx, () => { feld = [0.5, 0.5, 0.51, 0.51]; basis.forceUpdate = true; zeichne(frame); });
    feld = ausschnitt(scheiben, frame.camera);
    if (!feld) return false;                     // false: gilt nicht als erledigt, die Hauptkamera darf im selben Bild noch
    weg = weg || unsichtbare(ctx.scene, erste, name);
    const aus = weg.filter(o => o.visible);      // nur für dieses Spiegelbild
    aus.forEach(o => { o.visible = false; });
    basis.getVirtualCamera(frame.camera).userData.ausschnitt = [1 - 2 * feld[2], 1 - 2 * feld[3], 1 - 2 * feld[0], 1 - 2 * feld[1]];     // in −1 bis 1, seitenverkehrt: für szene/zellen.js
    imSpiegel.value = 1; material.visible = false;                         // Das Bild darf nicht in sich selbst gelesen werden, auch wenn ein Türflügel es auslöst
    try { return zeichne(frame); } finally { imSpiegel.value = 0; material.visible = true; aus.forEach(o => { o.visible = true; }); }
  };
  basis._updateResolution = (ziel, renderer) => {
    groesse(ziel, renderer);                     // setzt die Schere zurück
    if (!feld || ziel.texture.name !== 'Reflector') return;
    const w = ziel.width, h = ziel.height, x0 = Math.max(0, Math.floor((1 - feld[2]) * w) - 2), y0 = Math.max(0, Math.floor(feld[1] * h) - 2);
    ziel.scissor.set(x0, y0, Math.min(w, Math.ceil((1 - feld[0]) * w) + 2) - x0, Math.min(h, Math.ceil(feld[3] * h) + 2) - y0);           // das Spiegelbild ist seitenverkehrt
    ziel.scissorTest = true;
  };
  return { feste, fluegel, material, uebergang, basis };
}
function probiere(ctx, zeichne) {
  const alle = [];
  ctx.scene.traverse(o => { if (o.isMesh) alle.push([o, o.visible, o.frustumCulled]); });
  alle.forEach(([o]) => { o.visible = probe.includes(o); o.frustumCulled = false; });
  imSpiegel.value = 1;
  try { return zeichne(); } finally { imSpiegel.value = 0; alle.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); }
}

// Feste Netze, die in dieser Ebene nie zu sehen sind: Ihr Umriss liegt ganz hinter dem Glas, oder sie sind ausdrücklich ausgenommen.
// Three.js prüft nur Umkugeln und zeichnet deshalb die halbe Terrasse mit. Wird einmal beim ersten Spiegelbild bestimmt.
// Türflügel bewegen sich: Ihre Scheiben fehlen im Spiegelbild immer (sie liegen in der Ebene oder dahinter), ihre Rahmen in dem der anderen Ebene.
function unsichtbare(szene, scheibe, name) {
  const ebene = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).transformDirection(scheibe.matrixWorld), new THREE.Vector3().setFromMatrixPosition(scheibe.matrixWorld)), liste = [];
  const b = new THREE.Box3(), vorn = new THREE.Vector3(), n = ebene.normal;
  szene.traverse(o => {
    if (o.userData.ohneSpiegel || o.userData.winkel !== undefined || o.userData.fluegel && o.userData.fluegel !== name) { liste.push(o); return; }
    if (!o.isMesh || o.isInstancedMesh || !/^(bau|moebel)/.test(o.name)) return;       // nur was verschmelze() gebaut hat, steht sicher fest
    b.setFromObject(o);
    vorn.set(n.x > 0 ? b.max.x : b.min.x, n.y > 0 ? b.max.y : b.min.y, n.z > 0 ? b.max.z : b.min.z);
    if (ebene.distanceToPoint(vorn) < 0) liste.push(o);
  });
  return liste;
}

// Rechteck [x0, y0, x1, y1] im Bild (0 bis 1, Ursprung links oben), das alle Scheiben umschliesst; null, wenn keine zu sehen ist.
const E = new THREE.Vector4(), M = new THREE.Matrix4(), N = new THREE.Vector3(), P = new THREE.Vector3(), K = new THREE.Vector3();
function ausschnitt(scheiben, kamera) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  K.setFromMatrixPosition(kamera.matrixWorld);
  for (const m of scheiben) {
    if (!m.visible || m.userData.auf === 1) continue;                     // weggenommen, oder ein Türflügel ohne Spiegelbild
    N.set(0, 0, 1).transformDirection(m.matrixWorld); P.setFromMatrixPosition(m.matrixWorld);
    if (K.clone().sub(P).dot(N) <= 0) continue;                           // von hinten
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    M.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse).multiply(m.matrixWorld);
    let ecken = [[b.min.x, b.min.y], [b.max.x, b.min.y], [b.max.x, b.max.y], [b.min.x, b.max.y]].map(e => { E.set(e[0], e[1], b.max.z, 1).applyMatrix4(M); return [E.x, E.y, E.w]; });
    // an allen Rändern des Blickfelds abschneiden
    for (const innen of [e => e[2] - 0.02, e => e[2] + e[0], e => e[2] - e[0], e => e[2] + e[1], e => e[2] - e[1]]) {
      const neu = [];
      ecken.forEach((a, i) => {
        const c = ecken[(i + 1) % ecken.length], da = innen(a), dc = innen(c);
        if (da >= 0) neu.push(a);
        if (da * dc < 0) { const t = da / (da - dc); neu.push(a.map((v, k) => v + (c[k] - v) * t)); }
      });
      ecken = neu;
    }
    for (const e of ecken) {
      const x = e[0] / e[2] / 2 + 0.5, y = 0.5 - e[1] / e[2] / 2;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return (x1 - x0) * (y1 - y0) > KLEINSTE && x1 > x0 ? [x0, y0, x1, y1] : null;
}
