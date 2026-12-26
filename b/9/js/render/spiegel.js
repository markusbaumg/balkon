// Fensterglas: planare Spiegelung mit Fresnel, dahinter ein dunkler Innenraum. Eine Spiegelung je Ebene (Südfassade, Schiebetür im
// Westen), in halber Auflösung mit Kantenglättung, ohne Nachbearbeitung. Die Leuchtkörper sind echte Gegenstände der Szene und spiegeln sich mit.
// Teuer ist, dass die Szene dafür ein zweites Mal gezeichnet wird. Deshalb:
//   - nur, wenn eine Scheibe der Ebene im Bild ist und von vorn gesehen wird,
//   - nur der Ausschnitt, den die Scheiben im Bild einnehmen (Schere auf dem Spiegelbild),
//   - ohne Gegenstände, die ganz hinter der Glasebene liegen, und ohne solche mit userData.ohneSpiegel = true (Gräser),
//   - gar nicht bei S.quality = 'niedrig': Dort zeigt das Glas mat('glas'), dunkel und glänzend mit dem Himmel darin.
// Die Scheiben stehen in ctx.glas = [{ mesh, ebene: 'sued' | 'west' }]; sie schauen mit +z ihrer Geometrie nach aussen.
import * as THREE from 'three/webgpu';
import { float, mix, normalView, positionViewDirection, reflector, uniform } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { mat } from '../material/index.js';
import { licht } from '../szene/umgebung/himmel.js';

const AUFLOESUNG = 0.5;                          // Anteil der Bildschirmauflösung je Seite
const KLEINSTE = 0.0004;                         // kleinere Ausschnitte (Anteil am Bild) bleiben beim alten Spiegelbild
const FLAECHEN = 4;                              // spiegelnde Flächen einer Zweifachverglasung

// 1, solange ein Spiegelbild gezeichnet wird. Für Leuchtkörper, deren Bild gestaucht ist (render/leuchten.js): Das Glas dämpft sie noch
// einmal auf ein Siebtel, sie müssen im Spiegelbild deshalb heller sein.
export const imSpiegel = uniform(0);

export function init(ctx) {
  const ebenen = ['sued', 'west'].map(name => ebene(ctx, name, ctx.glas.filter(g => g.ebene === name).map(g => g.mesh))).filter(Boolean);
  const waehle = () => ebenen.forEach(e => e.scheiben.forEach(m => { m.material = S.quality === 'niedrig' ? mat('glas') : e.material; }));
  waehle();
  beiAenderung(waehle, ['quality']);
}

function ebene(ctx, name, scheiben) {
  if (!scheiben.length) return null;
  const erste = scheiben[0];
  erste.updateWorldMatrix(true, false);
  const spiegel = reflector({ resolutionScale: AUFLOESUNG, bounces: false, samples: 4 });
  erste.matrixWorld.decompose(spiegel.target.position, spiegel.target.quaternion, new THREE.Vector3());
  spiegel.target.scale.set(1, 1, 1);
  spiegel.target.name = 'spiegel-' + name;
  ctx.scene.add(spiegel.target);

  const cos = normalView.dot(positionViewDirection).clamp(0, 1);
  const eine = float(1).sub(cos).pow(5).mul(0.96).add(0.04);              // Schlick, Brechzahl 1,5
  const fresnel = eine.mul(FLAECHEN).div(eine.mul(FLAECHEN - 1).add(1));  // mehrere Flächen hintereinander
  const material = new THREE.MeshBasicNodeMaterial();
  material.name = 'glas-' + name; material.lights = false; material.fog = false;
  material.colorNode = mix(licht.sued.mul(0.012), spiegel.rgb, fresnel);   // innen dunkel: ein Rest Himmelslicht im Zimmer

  // Nur zeichnen, was das Glas im Bild wirklich braucht
  const basis = spiegel.reflector, zeichne = basis.updateBefore.bind(basis), groesse = basis._updateResolution.bind(basis);
  let feld = null, weg = null;
  basis.updateBefore = frame => {
    feld = ausschnitt(scheiben, frame.camera);
    if (!feld) return false;                     // false: gilt nicht als erledigt, die Hauptkamera darf im selben Bild noch
    weg = weg || unsichtbare(ctx.scene, erste);
    const aus = weg.filter(o => o.visible);      // nur für dieses Spiegelbild
    aus.forEach(o => { o.visible = false; });
    imSpiegel.value = 1;
    try { return zeichne(frame); } finally { imSpiegel.value = 0; aus.forEach(o => { o.visible = true; }); }
  };
  basis._updateResolution = (ziel, renderer) => {
    groesse(ziel, renderer);                     // setzt die Schere zurück
    if (!feld || ziel.texture.name !== 'Reflector') return;
    const w = ziel.width, h = ziel.height, x0 = Math.max(0, Math.floor((1 - feld[2]) * w) - 2), y0 = Math.max(0, Math.floor(feld[1] * h) - 2);
    ziel.scissor.set(x0, y0, Math.min(w, Math.ceil((1 - feld[0]) * w) + 2) - x0, Math.min(h, Math.ceil(feld[3] * h) + 2) - y0);           // das Spiegelbild ist seitenverkehrt
    ziel.scissorTest = true;
  };
  return { scheiben, material };
}

// Feste Netze, die in dieser Ebene nie zu sehen sind: Ihr Umriss liegt ganz hinter dem Glas, oder sie sind ausdrücklich ausgenommen.
// Three.js prüft nur Umkugeln und zeichnet deshalb die halbe Terrasse mit. Wird einmal beim ersten Spiegelbild bestimmt.
function unsichtbare(szene, scheibe) {
  const ebene = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).transformDirection(scheibe.matrixWorld), new THREE.Vector3().setFromMatrixPosition(scheibe.matrixWorld)), liste = [];
  const b = new THREE.Box3(), vorn = new THREE.Vector3(), n = ebene.normal;
  szene.traverse(o => {
    if (o.userData.ohneSpiegel) { liste.push(o); return; }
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
