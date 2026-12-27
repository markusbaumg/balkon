// Das ganze Gelände in einem einzigen Netz: ein Zeichenaufruf. Lagen, Höhen und Farben kommen aus dem Lageplan (docs/umgebung/lageplan.json,
// als Modul plan.js). Die Lampen der Terrasse reichen nicht so weit, deshalb rechnet das Material ohne Lichter: Himmelslicht je
// Himmelsrichtung, etwas Dunst in der Ferne, erleuchtete Fenster und der Schein der Strassenlampen. Alles im Eckpunkt gerechnet, der
// Bildpunkt kostet fast nichts.
//   plan.js      Daten, erzeugt mit «npm run lageplan»      relief.js   Höhe des Bodens          lampen.js   Strassenlampen und ihr Schein
//   netz.js      Baukasten: Flächen, Wände, Fenster, Bäume  boden.js    Wiesen, Wege, Strassen   haeuser.js  Häuser, dazu freie Füllung
//   nachbar.js   Nachbarhaus im Westen, nah                 dinge.js    Hecken, Kran, Masten     baeume.js   Bäume      huegel.js  Hügel
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, mix, normalLocal, positionLocal, uniform, varying, vec3 } from 'three/tsl';
import { licht } from './himmel.js';
import { geometrie } from './netz.js';
import { boden } from './boden.js';
import { haeuser } from './haeuser.js';
import { nachbar } from './nachbar.js';
import { dinge } from './dinge.js';
import { baeume } from './baeume.js';
import { huegel } from './huegel.js';

export { KRAN } from './dinge.js';
export const stufen = { fenster: uniform(0), blink: uniform(1), strasse: uniform(0), himmel: uniform(1) };   // Fenster in cd/m², Warnlicht 0 bis 1, Schein der Strassenlampen in cd/m², Anteil des Himmelslichts

// ganz: auch, was man von der Wohnung aus nie von vorn sieht (netz.js, geometrie)
export function baue(ganz = false) {
  boden(); haeuser(); nachbar(); dinge(); baeume(); huegel();             // Bäume nach den Häusern: Sie fragen, wo schon eines steht
  const netz = new THREE.Mesh(geometrie(ganz), material());
  netz.name = 'gelaende'; netz.frustumCulled = false; netz.renderOrder = 5;                                 // nach der Terrasse: Verdecktes kostet so keine Bildpunkte
  return netz;
}

function material() {
  const f = attribute('color', 'vec4'), n = normalLocal, q = n.mul(n), w = f.w;
  const oben = licht.oben.mul(n.y.greaterThan(0).select(1, 0.12));
  const L = n.x.lessThan(0).select(licht.west, licht.ost).mul(q.x).add(oben.mul(q.y)).add(n.z.greaterThan(0).select(licht.sued, licht.nord).mul(q.z));
  const fern = positionLocal.sub(cameraPosition).length().mul(-1 / 8000).exp().oneMinus();
  const leuchten = w.greaterThan(0).select(w.mul(stufen.fenster), w.lessThan(-1.5).select(stufen.fenster.mul(2), w.lessThan(-0.5).select(stufen.fenster.mul(2.5).mul(stufen.blink), 0)));
  const matt = w.equal(0).select(vec3(f.rgb), w.greaterThan(0).select(vec3(0.05), vec3(0.1, 0.01, 0.01)));
  const tief = positionLocal.y.smoothstep(-17, -4).oneMinus();            // unten zwischen den Häusern kommt weniger Himmel an
  const schein = matt.mul(vec3(1, 0.74, 0.48)).mul(stufen.strasse).mul(attribute('schein', 'float')).mul(fern.oneMinus());
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'gelaende'; m.lights = false; m.fog = false;
  m.colorNode = varying(mix(matt.mul(L).mul(tief.mul(-0.4).add(1)).mul(stufen.himmel), licht.dunst, fern).add(schein).add(f.rgb.mul(leuchten)));
  return m;
}
