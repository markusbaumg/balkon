// Beleuchtung: je Eintrag aus quellen() ein Punktlicht aus einem festen Vorrat, dazu die sichtbaren Leuchtkörper
// und das Umgebungslicht. Nichts ist gebacken: Jede Änderung am Zustand wirkt im nächsten Bild.
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { DIM } from '../masse.js';
import { quellen } from '../lichtquellen.js';
import { himmelsfarben, umgebungslicht } from '../szene/umgebung.js';
import { MAX_LICHTER } from './renderer.js';

const SCHLUESSEL = ['chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns'];
const vorrat = [];
let hemi, kugeln, kuppeln;

export function init(ctx) {
  const liste = quellen(S);
  if (liste.length > MAX_LICHTER) throw new Error('Mehr Lichtquellen als Vorrat: ' + liste.length);
  for (let i = 0; i < MAX_LICHTER; i++) {
    const p = new THREE.PointLight(0xffffff, 0, 0, 2);                    // cd, keine Reichweitengrenze, 1/d²
    p.visible = false;
    ctx.scene.add(p); vorrat.push(p);
  }
  hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  ctx.scene.add(hemi);

  const rund = liste.filter(q => q.art !== 'deckenlampe'), flach = liste.filter(q => q.art === 'deckenlampe');
  kugeln = leuchtkoerper(new THREE.SphereGeometry(1, 16, 12), rund, (m, q) => m.makeScale(q.radius, q.radius, q.radius).setPosition(...q.pos));
  kugeln.name = 'leuchtkoerper';
  kuppeln = leuchtkoerper(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), flach,
    (m, q) => m.makeScale(q.radius, q.radius * 0.42, q.radius).setPosition(q.pos[0], DIM.H, q.pos[2]));
  kuppeln.name = 'deckenlampen';
  ctx.scene.add(kugeln, kuppeln);
  ctx.licht = { hemi, vorrat, kugeln, kuppeln };

  lampen(); himmel();
  beiAenderung(lampen, SCHLUESSEL);
  beiAenderung(himmel, ['night']);
}

// Ein Netz für viele gleiche Leuchtkörper. Das Leuchten je Stück steht im Attribut «leuchten» (cd/m², linear) und
// geht über emissiveNode; damit landet es auch im Kanal «emissive» für das Bloom (render/nach.js).
function leuchtkoerper(geo, liste, stelle) {
  geo.setAttribute('leuchten', new THREE.InstancedBufferAttribute(new Float32Array(liste.length * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.MeshStandardNodeMaterial({ color: 0x55534e, roughness: 0.3 });
  material.emissiveNode = attribute('leuchten', 'vec3');
  const netz = new THREE.InstancedMesh(geo, material, liste.length), m = new THREE.Matrix4();
  liste.forEach((q, i) => netz.setMatrixAt(i, stelle(m.identity(), q)));
  netz.frustumCulled = false;
  return netz;
}
function leuchte(netz, i, q, flaeche) {          // Leuchtdichte einer matten Fläche: Lichtstrom / (π · Fläche)
  const L = q.an ? q.lumen / (Math.PI * flaeche) : 0;
  netz.geometry.attributes.leuchten.setXYZ(i, L * q.farbe[0], L * q.farbe[1], L * q.farbe[2]);
}

function lampen() {
  let k = 0, d = 0;
  quellen(S).forEach((q, i) => {
    const p = vorrat[i];
    p.visible = q.an || i === 0;                 // eines bleibt immer dabei, sonst würde das erste Einschalten Shader neu bauen
    p.intensity = q.an ? q.lumen / (4 * Math.PI) : 0;
    p.color.setRGB(q.farbe[0], q.farbe[1], q.farbe[2]);                   // schon linear
    p.position.set(q.pos[0], q.pos[1], q.pos[2]);
    if (q.art === 'deckenlampe') leuchte(kuppeln, d++, q, Math.PI * q.radius * q.radius);
    else leuchte(kugeln, k++, q, 4 * Math.PI * q.radius * q.radius);
  });
  kugeln.geometry.attributes.leuchten.needsUpdate = true;
  kuppeln.geometry.attributes.leuchten.needsUpdate = true;
}
function himmel() {
  hemi.color.copy(himmelsfarben(S.night).licht);
  hemi.groundColor.copy(hemi.color).multiplyScalar(0.35);
  hemi.intensity = umgebungslicht(S.night);
}
