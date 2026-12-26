// Bausteine für Geometrie. Texturkoordinaten sind immer in Metern (1 = 1 m); wie gross ein Muster ist, weiss nur das Material.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function uvInMetern(geo, w, h, d) {
  const uv = geo.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * s[f][0], uv.getY(i) * s[f][1]);
  }
}

// Quader aus Eckkoordinaten
export function quader(eltern, x0, x1, y0, y1, z0, z1, material) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = new THREE.BoxGeometry(w, h, d);
  uvInMetern(g, w, h, d);
  const m = new THREE.Mesh(g, material);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  eltern.add(m);
  return m;
}

// Stehender Zylinder um die Mitte (x, y, z); rOben, rUnten: Radien
export function zylinder(eltern, x, y, z, rOben, rUnten, hoehe, material, seiten = 16) {
  const g = new THREE.CylinderGeometry(rOben, rUnten, hoehe, seiten), uv = g.attributes.uv;
  const umfang = 2 * Math.PI * Math.max(rOben, rUnten), mantel = (seiten + 1) * 2;
  for (let i = 0; i < mantel; i++) uv.setXY(i, uv.getX(i) * umfang, uv.getY(i) * hoehe);
  const m = new THREE.Mesh(g, material);
  m.position.set(x, y, z);
  eltern.add(m);
  return m;
}

// Fasst alle festen Netze einer Gruppe je Material zu einem einzigen Netz zusammen: ein Zeichenaufruf je Material statt
// einer je Quader. Am Ende von init aufrufen. Ausgenommen bleiben InstancedMesh und Netze mit userData.einzeln = true
// (Glas in ctx.glas, alles Bewegte, alles, was später noch jemand einzeln anfassen will). Gibt die neuen Netze zurück.
export function verschmelze(gruppe) {
  gruppe.updateMatrixWorld(true);
  const zurueck = new THREE.Matrix4().copy(gruppe.matrixWorld).invert(), jeMaterial = new Map(), alt = [];
  gruppe.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.einzeln || Array.isArray(o.material)) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(zurueck, o.matrixWorld));
    if (!jeMaterial.has(o.material)) jeMaterial.set(o.material, []);
    jeMaterial.get(o.material).push(g);
    alt.push(o);
  });
  alt.forEach(o => { o.removeFromParent(); o.geometry.dispose(); });
  const neu = [];
  jeMaterial.forEach((teile, material) => {
    const netz = new THREE.Mesh(mergeGeometries(teile, false), material);
    teile.forEach(g => g.dispose());
    netz.name = (gruppe.name || 'gruppe') + ':' + (material.name || 'material');
    gruppe.add(netz); neu.push(netz);
  });
  return neu;
}
