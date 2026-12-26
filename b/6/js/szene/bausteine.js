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

// Runder Stab zwischen zwei Punkten [x, y, z]: Seile, Kabel, Rohre
export function stab(eltern, von, bis, radius, material, seiten = 6) {
  const a = new THREE.Vector3(...von), d = new THREE.Vector3(...bis).sub(a);
  const m = zylinder(eltern, 0, 0, 0, radius, radius, d.length(), material, seiten);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

// Sammelt frei gesetzte Vierecke eines Materials zu einem Netz. viereck(a, b, c, d): Ecken [x, y, z], von vorn gesehen im
// Gegenuhrzeigersinn. Die Textur wird in Metern entlang der nächstliegenden Achse aufgetragen; du, dv verschieben sie.
export function flaechen() {
  const pos = [], nor = [], uv = [], idx = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  const s = {
    viereck(a, b, c, d, du = 0, dv = 0) {
      const n = pos.length / 3;
      u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); v.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]); u.cross(v).normalize();
      const ax = Math.abs(u.x), ay = Math.abs(u.y), az = Math.abs(u.z);
      [a, b, c, d].forEach(p => {
        pos.push(...p); nor.push(u.x, u.y, u.z);
        if (ay >= ax && ay >= az) uv.push(p[0] + du, p[2] + dv); else if (ax >= az) uv.push(p[2] + du, p[1] + dv); else uv.push(p[0] + du, p[1] + dv);
      });
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      return s;
    },
    oben: (x0, x1, y, z0, z1, du, dv) => s.viereck([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], du, dv),       // schaut nach oben
    unten: (x0, x1, y, z0, z1, du, dv) => s.viereck([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], du, dv),      // schaut nach unten
    // Stein mit gefaster Oberkante, ohne Unterseite: Platten, Granit, Bordstein
    stein(x0, x1, y0, y1, z0, z1, fase, du = 0, dv = 0) {
      const f = fase, m = y1 - f;
      s.oben(x0 + f, x1 - f, y1, z0 + f, z1 - f, du, dv);
      const aussen = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], innen = [[x0 + f, z1 - f], [x1 - f, z1 - f], [x1 - f, z0 + f], [x0 + f, z0 + f]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, A = aussen[i], B = aussen[j], a = innen[i], b = innen[j];
        s.viereck([A[0], m, A[1]], [B[0], m, B[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], du, dv);
        if (m - y0 > 1e-4) s.viereck([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], m, B[1]], [A[0], m, A[1]], du, dv);
      }
      return s;
    },
    netz(eltern, material) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, material);
      eltern.add(m);
      return m;
    }
  };
  return s;
}

// Fasst alle festen Netze einer Gruppe je Material zu einem einzigen Netz zusammen: ein Zeichenaufruf je Material statt
// einer je Quader. Am Ende von init aufrufen. Ausgenommen bleiben InstancedMesh und Netze mit userData.einzeln = true
// (Glas in ctx.glas, alles Bewegte, alles, was später noch jemand einzeln anfassen will). Gibt die neuen Netze zurück.
export function verschmelze(gruppe) {
  gruppe.updateMatrixWorld(true);
  const zurueck = new THREE.Matrix4().copy(gruppe.matrixWorld).invert(), jeMaterial = new Map(), alt = [];
  gruppe.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.einzeln || Array.isArray(o.material)) return;
    const g = o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));      // mergeGeometries will alle mit Index oder keine
    const lage = new THREE.Matrix4().multiplyMatrices(zurueck, o.matrixWorld);
    g.applyMatrix4(lage);
    if (lage.determinant() < 0) {                // gespiegelt: Umlaufsinn der Dreiecke umkehren, sonst sieht man sie von hinten
      const i = g.index;
      for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
    }
    if (!jeMaterial.has(o.material)) jeMaterial.set(o.material, []);
    jeMaterial.get(o.material).push(g);
    alt.push(o);
  });
  alt.forEach(o => { while (o.children.length) o.parent.attach(o.children[0]); o.removeFromParent(); o.geometry.dispose(); });
  const neu = [];
  jeMaterial.forEach((teile, material) => {
    const netz = new THREE.Mesh(mergeGeometries(teile, false), material);
    teile.forEach(g => g.dispose());
    netz.name = (gruppe.name || 'gruppe') + ':' + (material.name || 'material');
    gruppe.add(netz); neu.push(netz);
  });
  return neu;
}
