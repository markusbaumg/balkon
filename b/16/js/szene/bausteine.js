// Bausteine für Geometrie. Texturkoordinaten sind immer in Metern (1 = 1 m); wie gross ein Muster ist, weiss nur das Material.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function uvInMetern(geo, w, h, d, [x, y, z]) {
  const uv = geo.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], o = [[-z, y], [z, y], [x, -z], [x, z], [x, y], [-x, y]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, (uv.getX(i) - 0.5) * s[f][0] + o[f][0], (uv.getY(i) - 0.5) * s[f][1] + o[f][1]);
  }
}

// Quader w × h × d um den Ursprung mit gebrochenen Kanten: 48 Ecken, 44 Dreiecke. Die Normalen laufen über die Fase von einer
// Fläche zur nächsten, sie sieht deshalb rund aus und fängt ein schmales Glanzlicht. fase: Breite in m, höchstens ein Viertel der
// dünnsten Seite. kanten: nur diese brechen, benannt nach den zwei Flächen, die sich dort treffen, zum Beispiel ['x1z1', 'y0z1'].
// Texturkoordinaten in Metern wie bei quader(); über die Fase läuft das Muster der einen Fläche weiter.
const SEITEN = [                                 // Name, Normale, Richtung von u und v
  ['x1', [1, 0, 0], [0, 0, -1], [0, 1, 0]], ['x0', [-1, 0, 0], [0, 0, 1], [0, 1, 0]], ['y1', [0, 1, 0], [1, 0, 0], [0, 0, -1]],
  ['y0', [0, -1, 0], [1, 0, 0], [0, 0, 1]], ['z1', [0, 0, 1], [1, 0, 0], [0, 1, 0]], ['z0', [0, 0, -1], [-1, 0, 0], [0, 1, 0]]
];
const seite = r => r[0] ? (r[0] > 0 ? 0 : 1) : r[1] ? (r[1] > 0 ? 2 : 3) : r[2] > 0 ? 4 : 5;     // Richtung → Nummer in SEITEN
const minus = r => r.map(v => -v), NACHBARN = SEITEN.map(([, , u, v]) => [seite(u), seite(minus(u)), seite(v), seite(minus(v))]);
// ort: Mitte in der Gruppe; damit zählen die Texturkoordinaten vom Ursprung der Gruppe statt von der Ecke des Quaders.
export function rundkiste(w, h, d, fase, kanten, ort = null) {
  const halb = [w / 2, h / 2, d / 2], f = Math.min(fase, Math.min(w, h, d) * 0.25), pos = [], nor = [], uv = [], idx = [], ecke = {}, rand = {};
  const bricht = (a, b) => { const n = [SEITEN[a][0], SEITEN[b][0]].sort().join(''); return !kanten || kanten.includes(n) ? f : 0; };
  const mal = (r, k) => Math.abs(r[0] * k[0] + r[1] * k[1] + r[2] * k[2]);
  const punkt = (p, n, t) => { pos.push(...p); nor.push(...n); uv.push(...t); return pos.length / 3 - 1; };
  const drei = (a, b, c, n) => {                 // Umlaufsinn nach der gewünschten Richtung n
    const P = i => pos.slice(i * 3, i * 3 + 3), A = P(a), B = P(b).map((v, i) => v - A[i]), C = P(c).map((v, i) => v - A[i]);
    const k = (B[1] * C[2] - B[2] * C[1]) * n[0] + (B[2] * C[0] - B[0] * C[2]) * n[1] + (B[0] * C[1] - B[1] * C[0]) * n[2];
    if (Math.abs(k) > 1e-14) idx.push(a, ...(k > 0 ? [b, c] : [c, b]));
  };
  SEITEN.forEach(([, n, u, v], s) => {
    const [u1, u0, v1, v0] = NACHBARN[s], hu = mal(u, halb), hv = mal(v, halb), hn = mal(n, halb), i = [];
    const ou = ort ? u[0] * ort[0] + u[1] * ort[1] + u[2] * ort[2] : hu, ov = ort ? v[0] * ort[0] + v[1] * ort[1] + v[2] * ort[2] : hv;
    const ecken = (eu, ev) => punkt([0, 1, 2].map(k => n[k] * hn + u[k] * eu + v[k] * ev), n, [eu + ou, ev + ov]);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      const nu = a > 0 ? u1 : u0, nv = b > 0 ? v1 : v0, eu = a * (hu - bricht(s, nu)), ev = b * (hv - bricht(s, nv));
      if (bricht(nu, nv) && !bricht(s, nu) && !bricht(s, nv)) {            // hier endet eine Fase: Ecke abschneiden, sonst steht sie als Zipfel vor
        const p = ecken(eu - a * f, ev), q = ecken(eu, ev - b * f);
        i.push(...(a * b > 0 ? [q, p] : [p, q]));
      } else i.push(ecke[s + '/' + [nu, nv].sort()] = ecken(eu, ev));
    });
    for (let k = 2; k < i.length; k++) idx.push(i[0], i[k - 1], i[k]);
  });
  const lage = (s, a, b) => ecke[s + '/' + [a, b].sort()];
  for (let a = 0; a < 6; a++) for (const b of NACHBARN[a]) {              // Fasen; das Muster gehört der Fläche mit der kleineren Nummer
    if (b < a || !bricht(a, b)) continue;
    const n = SEITEN[a][1].map((v, k) => v + SEITEN[b][1][k]), r = SEITEN[b][1], du = r.reduce((q, v, k) => q + v * SEITEN[a][2][k], 0) * f * 1.4, dv = r.reduce((q, v, k) => q + v * SEITEN[a][3][k], 0) * f * 1.4;
    const [g, l] = NACHBARN[a].filter(q => q !== b && q !== (b ^ 1)), A = [g, l].map(q => lage(a, b, q));
    const B = [g, l].map((q, k) => { const i = lage(b, a, q); return rand[a + '/' + b + '/' + q] = punkt(pos.slice(i * 3, i * 3 + 3), SEITEN[b][1], [uv[A[k] * 2] + du, uv[A[k] * 2 + 1] + dv]); });
    drei(A[0], A[1], B[1], n); drei(A[0], B[1], B[0], n);
  }
  for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5])  // Ecken, wo alle drei Kanten gebrochen sind
    if (bricht(x, y) && bricht(x, z) && bricht(y, z)) drei(lage(x, y, z), rand[x + '/' + y + '/' + z], rand[x + '/' + z + '/' + y], [x ? -1 : 1, y === 2 ? 1 : -1, z === 4 ? 1 : -1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Quader aus Eckkoordinaten. fase, kanten: wie bei rundkiste(); ohne fase bleiben die Kanten scharf. Die Texturkoordinaten zählen vom
// Ursprung der Gruppe, damit ein Muster über den Stoss zweier Quader weiterläuft (Wand aus mehreren Teilen).
export function quader(eltern, x0, x1, y0, y1, z0, z1, material, fase = 0, kanten = null) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, ort = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const g = fase ? rundkiste(w, h, d, fase, kanten, ort) : new THREE.BoxGeometry(w, h, d);
  if (!fase) uvInMetern(g, w, h, d, ort);
  const m = new THREE.Mesh(g, material);
  m.position.set(...ort);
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
    // normalen: je Ecke eine eigene, für Fasen, die rund aussehen sollen; sonst die der Fläche
    viereck(a, b, c, d, du = 0, dv = 0, normalen = null) {
      const n = pos.length / 3;
      u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); v.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]); u.cross(v).normalize();
      const ax = Math.abs(u.x), ay = Math.abs(u.y), az = Math.abs(u.z);
      [a, b, c, d].forEach((p, i) => {
        pos.push(...p); nor.push(...(normalen ? normalen[i] : [u.x, u.y, u.z]));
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
        const q = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i], o = [0, 1, 0];
        s.viereck([A[0], m, A[1]], [B[0], m, B[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], du, dv, [q, q, o, o]);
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
// (Glas in ctx.glas, alles Bewegte, alles, was später noch jemand einzeln anfassen will). Trägt eine Untergruppe userData.teil =
// 'name', bekommt sie eigene Netze, etwa weil sie im Spiegelbild wegfallen soll. userData.ohneSpiegel bleibt erhalten,
// wenn alle Teile eines Netzes es tragen. Gibt die neuen Netze zurück.
export function verschmelze(gruppe) {
  gruppe.updateMatrixWorld(true);
  const zurueck = new THREE.Matrix4().copy(gruppe.matrixWorld).invert(), jeMaterial = new Map(), ohne = new Map(), alt = [];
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
    let teil = '';
    for (let e = o; e && e !== gruppe; e = e.parent) if (e.userData.teil) { teil = '-' + e.userData.teil; break; }
    const name = (gruppe.name || 'gruppe') + teil + ':' + (o.material.name || o.material.uuid);
    if (!jeMaterial.has(name)) jeMaterial.set(name, { material: o.material, teile: [] });
    jeMaterial.get(name).teile.push(g);
    ohne.set(name, ohne.get(name) !== false && !!o.userData.ohneSpiegel);
    alt.push(o);
  });
  alt.forEach(o => { while (o.children.length) o.parent.attach(o.children[0]); o.removeFromParent(); o.geometry.dispose(); });
  const neu = [];
  jeMaterial.forEach(({ material, teile }, name) => {
    const netz = new THREE.Mesh(mergeGeometries(teile, false), material);
    teile.forEach(g => g.dispose());
    netz.name = name;
    netz.userData.ohneSpiegel = ohne.get(name);
    gruppe.add(netz); neu.push(netz);
  });
  return neu;
}
