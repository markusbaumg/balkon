// Alle Lampen in einer einzigen Schleife im Shader, ohne neuen Shader beim Ein- und Ausschalten.
// Grundlage ist DynamicLighting von Three.js; ersetzt ist nur der Teil für die Punktlichter:
//   userData.richtung   0  strahlt rundum (Kugel, Laterne, Feuer)
//                       1  flache Leuchte (Deckenlampe, Wegleuchte), strahlt nach unten: Lichtstärke mal Cosinus, über der Leuchte nichts
//                      -1  dasselbe nach oben (Rückwurf des Bodens)
//   userData.platz      Nummer in quellen(); fehlt sie, bleibt das Licht ohne Schatten
//   userData.glanz      1  mit Glanzlicht, 0 nur streuend
//   userData.radius     Radius der Quelle in m für den Abfall; userData.kegel derjenige für die Halbschatten, unter 1 m (render/schatten)
//   userData.balkon     true: Lampe des Balkonstreifens östlich der Hausecke. Ihr Rückwurf (richtung −1, abprall) endet am Haus
//   userData.abprall    Lichtstärke mal diesen Wert gibt das indirekte Licht (unten)
// Abfall 1/(d² + r²), ohne Reichweitengrenze: von weitem 1/d², nahe an einer grossen Quelle weniger. Nur Licht im Vorrat mit visible = true
// wird gerechnet.
//
// Schatten bekommen alle Lampen ausser dem Rückwurf des Bodens (richtung −1) und denen ohne platz. Steht im Kontext des Durchgangs ein Knoten «lampenSicht» (vec3, Verhältnis mit / ohne Schatten; render/schatten), wird das
// direkte Licht der Lampen damit multipliziert. Durchsichtige Materialien stehen nicht im Vorpass und bleiben ohne Schatten.
//
// Stehen im Kontext auch «abprall» (vec3) und «abprallAn» (1 oder 0; render/strahlen, fehlt mit ?rt=0), ersetzen sie das indirekte Licht unten.
//
// Die Sonne (userData.sonne, render/sonne.js) ist eines der Lichter, aber nicht Teil von «lampenSicht»: Für sie gilt allein der Eintrag «sonnenSicht» (float),
// bei durchsichtigen Materialien raum.sonne am eigenen Ort. Fehlen beide, scheint sie ohne Schatten. Steht im Material userData.sonnenTeil (Zahl), gilt
// nur so viel davon: als Uniform, damit gleich gebaute Materialien weiter einen Shader teilen.
//
// Indirektes Licht: Jede Lampe gibt einen weichen Anteil ohne Richtung ab, der Boden, Decke und Wand zurückwerfen. Er folgt der Lampe im
// selben Bild, wirkt nur, wo der Raum geschlossen ist (Himmelssicht), kaum im Freien, und die Umgebungsverdeckung dunkelt ihn ab.
import * as THREE from 'three/webgpu';
import { Loop, diffuseContribution, float, inverseSqrt, mix, positionView, positionWorld, renderGroup, select, smoothstep, uniform, uniformArray, vec3 } from 'three/tsl';
import { DynamicLighting } from 'three/addons/lighting/DynamicLighting.js';
import DynamicLightsNode from 'three/addons/tsl/lighting/DynamicLightsNode.js';

const ort = new THREE.Vector3();

// Beleuchtungsstärke je Lichtstärke. d2: Abstand im Quadrat, r: Radius der Quelle. Auch render/schatten rechnet damit.
export const abfall = (d2, r) => float(1).div(d2.add(r.mul(r)).max(0.01));

// Himmelssicht am Ort (szene/umgebung/himmelssicht.js), gesetzt von render/licht.js: 1 im Freien, gegen 0 in der Ecke unter dem Dach
export const raum = { himmelssicht: null, zumHaus: null, sonne: null };             // zumHaus: Rückseite dicht vor der Fassade; die Strahlen finden dort nur Mauerwerk, es bleibt das einfache indirekte Licht. sonne(ort): grobe Sicht auf die Sonne, gesetzt von render/licht.js
const sonnenTeil = uniform(1).onObjectUpdate(({ material }) => material && material.userData.sonnenTeil !== undefined ? material.userData.sonnenTeil : 1);
const HALB = 4;                                  // m²: So breit verteilt sich das zurückgeworfene Licht (rund 2 m, die Tiefe des Balkons)
const IM_FREIEN = 0.1;                           // Rest vom Boden, wo der Raum offen ist

class LampenNode extends THREE.Node {
  static get type() { return 'LampenNode'; }
  constructor(hoechstens) {
    super();
    this.hoechstens = hoechstens;
    this.lampen = []; this.farben = []; this.orte = []; this.arten = [];
    for (let i = 0; i < hoechstens; i++) { this.farben.push(new THREE.Color()); this.orte.push(new THREE.Vector4()); this.arten.push(new THREE.Vector4()); }
    this.farbenNode = uniformArray(this.farben, 'color').setGroup(renderGroup);
    this.orteNode = uniformArray(this.orte, 'vec4').setGroup(renderGroup);          // xyz: Ort im Kameraraum, w: Richtung
    this.artenNode = uniformArray(this.arten, 'vec4').setGroup(renderGroup);        // x: Glanz, y: Radius (negativ: ohne Schatten), z: Abprall, w: 1 = Balkonstreifen
    this.anzahl = uniform(0, 'int').setGroup(renderGroup);
    this.sonne = uniform(-1, 'int').setGroup(renderGroup);                // Stelle der Sonne in der Liste, −1: scheint nicht
    this.oben = uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup);
    this.updateType = THREE.NodeUpdateType.RENDER;
  }
  isCacheable() { return false; }
  setLights(lampen) { this.lampen = lampen; return this; }
  update({ camera }) {
    const n = this.anzahl.value = Math.min(this.lampen.length, this.hoechstens);
    this.sonne.value = -1;
    this.oben.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    for (let i = 0; i < n; i++) {
      const p = this.lampen[i];
      this.farben[i].copy(p.color).multiplyScalar(p.intensity);
      ort.setFromMatrixPosition(p.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      this.orte[i].set(ort.x, ort.y, ort.z, p.userData.richtung || 0);
      const u = p.userData;
      if (u.sonne) this.sonne.value = i;
      this.arten[i].set(u.glanz === 0 ? 0 : 1, (u.platz === undefined ? -1 : 1) * (u.radius || 0), u.abprall || 0, u.balkon ? 1 : 0);
    }
  }
  setup(builder) {
    const stelle = builder.context.positionView || positionView, { lightingModel, reflectedLight } = builder.context;
    // Erste Berührung ausserhalb jeder Schleife: Sonst legt r188 die Variable in der Schleife des Hemisphärenlichts an, danach nochmals
    // mit null, und das Himmelslicht fehlt.
    builder.context.irradiance.addAssign(vec3(0));
    const deckend = builder.material.transparent !== true, sicht = deckend && builder.context.lampenSicht, ao = deckend && builder.context.ao;
    // Strahlen rechnen den Abpraller selbst (abprall: gemittelte Leuchtdichte der Umgebung). Wo sie gelten (abprallAn 1, im Spiegelbild 0), zählen
    // das einfache indirekte Licht und der Rückwurf des Bodens nicht. Ohne Strahlen entsteht genau der Shader ohne diese Zeilen.
    const abprall = deckend && builder.context.abprall, an = abprall ? builder.context.abprallAn : null;
    const schatten = sicht ? vec3(sicht).toVar('lampenSchatten') : null, zurueck = vec3(0).toVar('lampenAbprall');
    const sonnig = deckend ? builder.context.sonnenSicht : raum.sonne && raum.sonne(positionWorld), sonnenSicht = (sonnig ? float(sonnig) : float(1)).mul(sonnenTeil).toVar('sonnenSicht');
    const amBalkon = smoothstep(-0.8, 0.1, positionWorld.z).toVar();      // das Haus trennt den Balkonstreifen von der Terrasse
    const streu = vec3(0).toVar('lampenStreu'), glanz = vec3(0).toVar('lampenGlanz');
    Loop(this.anzahl, ({ i }) => {
      const o = this.orteNode.element(i).toVar(), weg = o.xyz.sub(stelle).toVar(), d2 = weg.dot(weg).toVar(), art = this.artenNode.element(i).toVar();
      const lightDirection = weg.mul(inverseSqrt(d2.max(1e-6))).toVar();
      const cos = lightDirection.dot(this.oben).mul(o.w).max(0);          // Winkel zur Achse der flachen Leuchte
      const anteil = cos.add(float(1).sub(o.w.abs()));                    // rundum: 1, flach: Cosinus
      const farbe = this.farbenNode.element(i).toVar(), lightColor = farbe.mul(anteil).mul(abfall(d2, art.y)).toVar();
      const raumteil = mix(1, amBalkon, art.w).toVar();
      zurueck.addAssign(farbe.mul(raumteil).mul(art.z.div(d2.add(HALB))));
      lightColor.mulAssign(select(o.w.lessThan(-0.5), vec3(an ? raumteil.mul(an.oneMinus()) : raumteil), select(i.equal(this.sonne), vec3(sonnenSicht), schatten ? select(art.y.lessThan(0), vec3(1), schatten) : vec3(1))));
      const vorher = glanz.toVar();
      lightingModel.direct({
        lightDirection, lightColor, lightNode: { light: {}, shadowNode: null },
        reflectedLight: { directDiffuse: streu, directSpecular: glanz }
      }, builder);
      glanz.assign(vorher.add(glanz.sub(vorher).mul(art.x)));
    });
    const dicht = raum.himmelssicht ? smoothstep(0.15, 0.75, float(1).sub(raum.himmelssicht)) : float(1);
    zurueck.mulAssign(mix(IM_FREIEN, 1, dicht).mul(ao || 1).mul(diffuseContribution).div(Math.PI));
    if (abprall) zurueck.assign(mix(zurueck, vec3(abprall).mul(diffuseContribution), raum.zumHaus ? an.mul(raum.zumHaus.oneMinus()) : an));
    reflectedLight.directDiffuse.addAssign(streu.add(zurueck));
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
