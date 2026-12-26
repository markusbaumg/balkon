// Alle Lampen in einer einzigen Schleife im Shader, ohne neuen Shader beim Ein- und Ausschalten.
// Grundlage ist DynamicLighting von Three.js; ersetzt ist nur der Teil für die Punktlichter:
//   userData.richtung   0  strahlt rundum (Kugel, Laterne, Feuer)
//                       1  flache Leuchte, strahlt nach unten: Lichtstärke mal Cosinus, über der Leuchte nichts
//                      -1  dasselbe nach oben (Rückwurf des Bodens)
//   userData.glanz      1  mit Glanzlicht, 0 nur streuend
// Abfall immer 1/d², ohne Reichweitengrenze. Nur Licht im Vorrat mit visible = true wird gerechnet.
import * as THREE from 'three/webgpu';
import { Loop, float, inverseSqrt, positionView, renderGroup, uniform, uniformArray, vec3 } from 'three/tsl';
import { DynamicLighting } from 'three/addons/lighting/DynamicLighting.js';
import DynamicLightsNode from 'three/addons/tsl/lighting/DynamicLightsNode.js';

const ort = new THREE.Vector3();

class LampenNode extends THREE.Node {
  static get type() { return 'LampenNode'; }
  constructor(hoechstens) {
    super();
    this.hoechstens = hoechstens;
    this.lampen = []; this.farben = []; this.orte = []; this.arten = [];
    for (let i = 0; i < hoechstens; i++) { this.farben.push(new THREE.Color()); this.orte.push(new THREE.Vector4()); this.arten.push(new THREE.Vector4()); }
    this.farbenNode = uniformArray(this.farben, 'color').setGroup(renderGroup);
    this.orteNode = uniformArray(this.orte, 'vec4').setGroup(renderGroup);          // xyz: Ort im Kameraraum, w: Richtung
    this.artenNode = uniformArray(this.arten, 'vec4').setGroup(renderGroup);        // x: Glanz
    this.anzahl = uniform(0, 'int').setGroup(renderGroup);
    this.oben = uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup);
    this.updateType = THREE.NodeUpdateType.RENDER;
  }
  isCacheable() { return false; }
  setLights(lampen) { this.lampen = lampen; return this; }
  update({ camera }) {
    const n = this.anzahl.value = Math.min(this.lampen.length, this.hoechstens);
    this.oben.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    for (let i = 0; i < n; i++) {
      const p = this.lampen[i];
      this.farben[i].copy(p.color).multiplyScalar(p.intensity);
      ort.setFromMatrixPosition(p.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      this.orte[i].set(ort.x, ort.y, ort.z, p.userData.richtung || 0);
      this.arten[i].x = p.userData.glanz === 0 ? 0 : 1;
    }
  }
  setup(builder) {
    const stelle = builder.context.positionView || positionView, { lightingModel, reflectedLight } = builder.context;
    // Erste Berührung ausserhalb jeder Schleife: Sonst legt r188 die Variable in der Schleife des Hemisphärenlichts an, danach nochmals
    // mit null, und das Himmelslicht fehlt.
    builder.context.irradiance.addAssign(vec3(0));
    const streu = vec3(0).toVar('lampenStreu'), glanz = vec3(0).toVar('lampenGlanz');
    Loop(this.anzahl, ({ i }) => {
      const o = this.orteNode.element(i).toVar(), weg = o.xyz.sub(stelle).toVar(), d2 = weg.dot(weg).toVar();
      const lightDirection = weg.mul(inverseSqrt(d2.max(1e-6))).toVar();
      const cos = lightDirection.dot(this.oben).mul(o.w).max(0);          // Winkel zur Achse der flachen Leuchte
      const anteil = cos.add(float(1).sub(o.w.abs()));                    // rundum: 1, flach: Cosinus
      const lightColor = this.farbenNode.element(i).mul(anteil).div(d2.max(0.01)).toVar();
      const vorher = glanz.toVar();
      lightingModel.direct({
        lightDirection, lightColor, lightNode: { light: {}, shadowNode: null },
        reflectedLight: { directDiffuse: streu, directSpecular: glanz }
      }, builder);
      glanz.assign(vorher.add(glanz.sub(vorher).mul(this.artenNode.element(i).x)));
    });
    reflectedLight.directDiffuse.addAssign(streu);
    reflectedLight.directSpecular.addAssign(glanz);
  }
}

class LichterNode extends DynamicLightsNode {
  static get type() { return 'LichterNode'; }
  constructor(optionen) {
    super(optionen);
    this._dataNodes.set('PointLight', new LampenNode(optionen.maxPointLights));    // von Anfang an dabei: Auch das erste Licht baut nichts um
  }
}

export class Lichterfeld extends DynamicLighting {
  createNode(lampen = []) { return new LichterNode(this.options).setLights(lampen); }
}
