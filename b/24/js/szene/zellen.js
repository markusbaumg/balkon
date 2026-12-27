// Zeichnet von jedem grossen Netz nur den Teil, den die Kamera braucht. Three.js prüft nur Umkugeln, und ein Netz je Material reicht
// über die ganze Terrasse: Ohne das hier zeichnet jeder Durchgang fast alles, auch was hinter der Kamera oder hinter dem Haus steht.
//   - Beim Start werden die Dreiecke jedes Netzes nach Lage sortiert und in Zellen geteilt; nur der Index ändert sich, das Bild nicht.
//   - Vor jedem Zeichnen (onBeforeRender, also je Durchgang mit dessen Kamera) wird der Bereich des Index gewählt, der alle sichtbaren
//     Zellen umfasst. Er ist immer ein Stück am Stück: ein Zeichenaufruf wie bisher, oder keiner.
//   - Verdeckt ist, was ganz im Schatten einer der Flächen in VERDECKER liegt. Sie stecken im Haus, im Dach und in den Böden.
//   - Im Spiegelbild (Kamera mit userData.ausschnitt, render/spiegel.js) gilt nur der Ausschnitt, den die Scheiben einnehmen; die Glasebene ist
//     dort die vordere Grenze des Blickfelds.
// Neue Netze der Gruppen «bau» und «moebel» kommen von selbst dazu, die Papierkugeln der Girlande auch. Bewegt sich ein Netz, gehört es nicht hierher (userData.einzeln).
import * as THREE from 'three/webgpu';
import { haengeEin } from './fenster.js';

const ZELLE = 1.5;                               // m, Länge einer Zelle entlang des Balkons (x) und der Terrasse (z)
const GROSS = 4;                                 // m: längere Dreiecke (Böden, Wände, Handläufe) bekommen eigene Zellen
const SEKTOREN = 24, KASTEN = 12, NEBEN = 6;     // Gelände: Himmelsrichtungen um den Balkon; m, Seite eines Kastens bis 64 m, danach je doppelter Entfernung doppelt so gross; m, so weit rund ums Haus gehört der Boden zu keiner Richtung

// Rechtecke, durch die man nicht sieht: Achse, Lage, dann von bis auf den beiden anderen Achsen (Reihenfolge x, y, z)
const VERDECKER = [
  { achse: 2, bei: -0.4, von: [8.75, 0.05], bis: [21.6, 2.35] },          // Südfassade; hinter dem Glas (z −0,2)
  { achse: 0, bei: 8.75, von: [0.05, -8.2], bis: [2.35, -0.4] },          // Westfassade; hinter dem Glas (x 8,60)
  { achse: 1, bei: 2.5, von: [7, -8.5], bis: [21.8, 2.4] },               // Dach
  { achse: 1, bei: -0.2, von: [-0.1, 0], bis: [21.8, 2.3] },              // Boden des Balkons
  { achse: 1, bei: -0.2, von: [-0.5, -10.4], bis: [8.3, 0] }              // Boden der Terrasse
];

const V = new THREE.Vector3(), M = new THREE.Matrix4();

/* ---------- Aufteilen ---------- */
const EINS = new THREE.Matrix4();
const nachStreifen = (x, z) => z > -0.5 ? Math.floor((22 - x) / ZELLE) : 100 + Math.floor(-z / ZELLE);        // von Ost nach West, dann nach Norden

function aufteilen(netz) {
  const g = netz.geometry, P = g.attributes.position, ix = g.index, n = (ix ? ix.count : P.count) / 3, zellen = new Map(), wo = new Array(n);
  const p = P.array.slice(), nr = ix ? ix.array : null;                   // Eckpunkte in der Welt
  if (!netz.matrixWorld.equals(EINS)) for (let i = 0; i < P.count; i++) V.fromArray(p, i * 3).applyMatrix4(netz.matrixWorld).toArray(p, i * 3);
  for (let t = 0; t < n; t++) {
    const a = (nr ? nr[t * 3] : t * 3) * 3, b = (nr ? nr[t * 3 + 1] : t * 3 + 1) * 3, c = (nr ? nr[t * 3 + 2] : t * 3 + 2) * 3;
    const x0 = Math.min(p[a], p[b], p[c]), y0 = Math.min(p[a + 1], p[b + 1], p[c + 1]), z0 = Math.min(p[a + 2], p[b + 2], p[c + 2]);
    const x1 = Math.max(p[a], p[b], p[c]), y1 = Math.max(p[a + 1], p[b + 1], p[c + 1]), z1 = Math.max(p[a + 2], p[b + 2], p[c + 2]);
    // Lange Dreiecke der Terrasse kommen vor ihre Streifen (50 …): Vom Balkon aus sieht man oft nur sie, dann bleiben die kleinen Dinge dahinter weg
    const streifen = nachStreifen((x0 + x1) / 2, (z0 + z1) / 2), s = streifen + (Math.hypot(x1 - x0, y1 - y0, z1 - z0) > GROSS ? (streifen < 100 ? 0.5 : -50) : 0);
    let z = zellen.get(s);
    if (!z) zellen.set(s, z = { zahl: 0, kasten: [new THREE.Box3()] });
    z.zahl += 3; wo[t] = z;
    const { min, max } = z.kasten[0];
    min.set(Math.min(min.x, x0), Math.min(min.y, y0), Math.min(min.z, z0)); max.set(Math.max(max.x, x1), Math.max(max.y, y1), Math.max(max.z, z1));
  }
  const folge = [...zellen].sort((a, b) => a[0] - b[0]).map(e => e[1]), index = P.count > 65535 ? new Uint32Array(n * 3) : new Uint16Array(n * 3);
  let ab = 0;
  folge.forEach(z => { z.ab = z.bis = ab; ab += z.zahl; });
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) index[wo[t].bis++] = nr ? nr[t * 3 + k] : t * 3 + k;
  g.setIndex(new THREE.BufferAttribute(index, 1));
  netz.onBeforeRender = (renderer, szene, kamera) => {
    const b = blick(kamera);
    let von = Infinity, bis = 0;
    for (const z of folge) if (sichtbar(b, z.kasten)) { if (z.ab < von) von = z.ab; bis = z.bis; }
    bereich(g, von, bis);
  };
}

// Das Gelände liegt rund um die Terrasse: nach Himmelsrichtung sortiert, der Index zweimal hintereinander, damit der Bereich auch über
// Norden hinweg am Stück bleibt. Die grossen Felder am Boden und alles gleich neben dem Haus kommen in ein eigenes, kleines Netz, das immer
// gezeichnet wird: Sie liegen unter jedem Auge, und ein einziger Kasten um das Auge herum hält seine Richtung im Bild, auch hinter der Kamera.
const amHaus = (x, z) => x > -NEBEN && x < 22 + NEBEN && z > -10 - NEBEN && z < 2 + NEBEN;
function gelaende(netz) {
  const g = netz.geometry, P = g.attributes.position, n = P.count / 3, sektoren = Array.from({ length: SEKTOREN }, () => ({ index: [], kasten: new Map() })), rest = [];
  const p = [0, 1, 2].map(() => new THREE.Vector3());
  for (let t = 0; t < n; t++) {
    p.forEach((v, k) => v.fromBufferAttribute(P, t * 3 + k));
    const x = (p[0].x + p[1].x + p[2].x) / 3 - 8, z = (p[0].z + p[1].z + p[2].z) / 3, r = Math.hypot(x, z), lang = p[0].distanceTo(p[1]) + p[2].distanceTo(p[1]);
    if (lang > 60 && r < 299 || amHaus(x + 8, z)) { rest.push(t * 3, t * 3 + 1, t * 3 + 2); continue; }
    const s = sektoren[Math.floor((Math.atan2(z, x) / 2 / Math.PI + 1) * SEKTOREN) % SEKTOREN], stufe = Math.max(0, Math.floor(Math.log2(r / 32))), k = KASTEN * 2 ** stufe, fach = stufe + ' ' + Math.floor(x / k) + ' ' + Math.floor(z / k) + (lang > 2 * k ? ' lang' : '');
    s.index.push(t * 3, t * 3 + 1, t * 3 + 2);
    if (!s.kasten.has(fach)) s.kasten.set(fach, new THREE.Box3());
    p.forEach(v => s.kasten.get(fach).expandByPoint(v));
  }
  const einmal = sektoren.flatMap(s => s.index), N = einmal.length;
  let ab = 0;
  sektoren.forEach(s => { s.ab = ab; ab += s.index.length; s.bis = ab; s.kasten = [...s.kasten.values()]; delete s.index; });
  const boden = new THREE.Mesh(new THREE.BufferGeometry(), netz.material);
  for (const a in g.attributes) boden.geometry.setAttribute(a, g.attributes[a]);
  boden.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(rest), 1));
  boden.name = 'gelaende-boden'; boden.frustumCulled = false; boden.renderOrder = netz.renderOrder;
  netz.parent.add(boden);
  g.setIndex(new THREE.BufferAttribute(P.count > 65535 ? new Uint32Array([...einmal, ...einmal]) : new Uint16Array([...einmal, ...einmal]), 1));
  netz.onBeforeRender = (renderer, szene, kamera) => {
    const b = blick(kamera), da = sektoren.map(s => sichtbar(b, s.kasten));
    if (!da.includes(false)) { bereich(g, 0, N); return; }
    // die grösste Lücke im Kreis suchen; gezeichnet wird alles ausserhalb
    let beste = 0, start = 0;
    for (let i = 0; i < SEKTOREN; i++) { let k = 0; while (k < SEKTOREN && !da[(i + k) % SEKTOREN]) k++; if (k > beste) { beste = k; start = i; } }
    const a = (start + beste) % SEKTOREN, e = (start + SEKTOREN - 1) % SEKTOREN;                               // erster und letzter Sektor, der zu sehen ist
    if (beste === SEKTOREN) bereich(g, 1, 0); else bereich(g, sektoren[a].ab, sektoren[e].bis + (e < a ? N : 0));
  };
}

// Leuchtkörper und Feuer: gar nicht zeichnen, wenn keiner zu sehen ist. stufen: gröbere Formen derselben Kugel, ohne neuen Shader und
// ohne zusätzlichen Aufruf, weil alle im selben Index liegen: fein, solange eine nah ist, sonst mittel, im Spiegelbild grob.
const NAH = 3;                                   // m: ab hier weicht der Rand der mittleren Kugel um weniger als einen halben Bildpunkt ab
function leuchtkoerper(netz, stufen = null) {
  const g = netz.geometry, orte = [], K = new THREE.Box3(), alles = [0, g.index ? g.index.count : g.attributes.position.count];
  netz.updateMatrixWorld(true);
  if (netz.isInstancedMesh) {
    g.computeBoundingBox();
    for (let i = 0; i < netz.count; i++) { netz.getMatrixAt(i, M); orte.push(K.clone().copy(g.boundingBox).applyMatrix4(M)); }
  } else orte.push(K.setFromCenterAndSize(netz.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(1, 1, 1)).clone());           // Flammen drehen sich im Shader
  const lagen = stufen ? kugelstufen(g, stufen) : [alles, alles, alles];
  netz.onBeforeRender = (renderer, szene, kamera) => {
    const b = blick(kamera), auge = V.setFromMatrixPosition(kamera.matrixWorld);
    let nah = Infinity;
    for (const k of orte) if (sichtbar(b, [k])) nah = Math.min(nah, k.distanceToPoint(auge));
    if (nah === Infinity) bereich(g, 1, 0); else bereich(g, ...lagen[kamera.userData.ausschnitt ? 2 : nah > NAH ? 1 : 0]);
  };
}
function kugelstufen(g, stufen) {
  const teile = [g, ...stufen.map(([b, h]) => new THREE.SphereGeometry(1, b, h))], index = [], lagen = [];
  let ecken = 0;
  teile.forEach(t => { const von = index.length; for (let i = 0; i < t.index.count; i++) index.push(t.index.getX(i) + ecken); lagen.push([von, index.length]); ecken += t.attributes.position.count; });
  for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, new THREE.Float32BufferAttribute(teile.flatMap(t => [...t.attributes[a].array]), a === 'uv' ? 2 : 3));
  g.setIndex(index);
  return lagen;
}

function bereich(g, von, bis) { if (bis > von) g.setDrawRange(von, bis - von); else g.setDrawRange(0, -1); }     // −1: Three.js lässt den Aufruf weg

/* ---------- Sichtbar? ---------- */
// Je Kamera einmal je Stellung: Ebenen des Blickfelds und der Schatten hinter den Verdeckern
const blicke = new WeakMap();
function blick(kamera) {
  let b = blicke.get(kamera);
  if (!b) blicke.set(kamera, b = { matrix: new THREE.Matrix4().set(...Array(16).fill(NaN)), kegel: new THREE.Frustum(), raum: new THREE.Box3(), schatten: [], feld: '' });
  M.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
  const a = kamera.userData.ausschnitt, feld = a ? a.join() : '';
  if (b.matrix.equals(M) && b.feld === feld) return b;
  b.matrix.copy(M); b.feld = feld;
  if (a) {                                       // Bild auf den Ausschnitt [x0, y0, x1, y1] strecken, −1 bis 1
    const sx = 2 / (a[2] - a[0]), sy = 2 / (a[3] - a[1]);
    M.premultiply(new THREE.Matrix4().set(sx, 0, 0, -(a[0] + a[2]) / 2 * sx, 0, sy, 0, -(a[1] + a[3]) / 2 * sy, 0, 0, 1, 0, 0, 0, 0, 1));
  }
  b.kegel.setFromProjectionMatrix(M, kamera.coordinateSystem, kamera.reversedDepth);
  blickraum(b.raum, kamera, a || [-1, -1, 1, 1]);
  b.schatten = a ? [] : VERDECKER.map(v => schatten(v, V.setFromMatrixPosition(kamera.matrixWorld))).filter(Boolean);
  return b;
}
// Kasten um alles, was vom Auge aus durch den Ausschnitt zu sehen ist: Auf jeder Achse, auf der alle vier Randstrahlen in dieselbe Richtung
// laufen, beginnt er beim Auge. Die Ebenen allein lassen grosse Kästen hinter der Kamera durch, vor allem im Spiegelbild, wo das Glas die vordere Grenze ist
function blickraum(raum, kamera, [x0, y0, x1, y1]) {
  const p = kamera.projectionMatrix.elements;
  raum.min.setScalar(Infinity); raum.max.setScalar(-Infinity);
  for (const x of [x0, x1]) for (const y of [y0, y1]) { V.set((x + p[8]) / p[0], (y + p[9]) / p[5], -1).transformDirection(kamera.matrixWorld); raum.min.min(V); raum.max.max(V); }
  V.setFromMatrixPosition(kamera.matrixWorld);
  for (const i of ['x', 'y', 'z']) { raum.min[i] = raum.min[i] < 0 ? -Infinity : V[i]; raum.max[i] = raum.max[i] > 0 ? Infinity : V[i]; }
}
// Der Raum, den ein Rechteck vom Auge aus verdeckt: fünf Ebenen, innen positiv
function schatten({ achse, bei, von, bis }, auge) {
  const seite = Math.sign(auge.getComponent(achse) - bei), p = (u, v) => new THREE.Vector3().fromArray(achse === 0 ? [bei, u, v] : achse === 1 ? [u, bei, v] : [u, v, bei]);
  if (Math.abs(auge.getComponent(achse) - bei) < 0.05) return null;
  const E = [p(von[0], von[1]), p(bis[0], von[1]), p(bis[0], bis[1]), p(von[0], bis[1])], mitte = p((von[0] + bis[0]) / 2, (von[1] + bis[1]) / 2);
  const ebenen = E.map((e, i) => { const q = new THREE.Plane().setFromCoplanarPoints(auge, e, E[(i + 1) % 4]); return q.distanceToPoint(mitte) < 0 ? q.negate() : q; });
  const n = new THREE.Vector3().setComponent(achse, -seite);
  ebenen.push(new THREE.Plane().setFromNormalAndCoplanarPoint(n, mitte));
  return ebenen;
}
const drin = (ebenen, k) => ebenen.every(({ normal: n, constant: c }) => n.x * (n.x > 0 ? k.min.x : k.max.x) + n.y * (n.y > 0 ? k.min.y : k.max.y) + n.z * (n.z > 0 ? k.min.z : k.max.z) + c > 0);
const sichtbar = (b, kasten) => kasten.some(k => b.raum.intersectsBox(k) && b.kegel.intersectsBox(k) && !b.schatten.some(s => drin(s, k)));

/* ---------- Einbau ---------- */
export function init(ctx) {
  ctx.scene.updateMatrixWorld(true);
  const netze = [];
  ctx.scene.traverse(o => { if (o.isMesh) netze.push(o); });
  for (const o of netze) {
    if (o.name === 'gelaende') gelaende(o);
    else if (/^(bau|moebel|girlande)/.test(o.name) && !o.isInstancedMesh && !o.material.transparent) aufteilen(o);
  }
  const { kugeln, kuppeln, laternen, feuer, glut } = ctx.licht;
  leuchtkoerper(kugeln, [[16, 10], [12, 8]]);
  [kuppeln, laternen, feuer, glut].forEach(o => leuchtkoerper(o));
  if (ctx.schatten) ctx.schatten.vor.scene.children.forEach(aufteilen);   // die Stücke des Vorpasses (render/schatten/index.js)
  haengeEin(ctx);                                // zuletzt die Türflügel: Sie drehen sich und gehören in keine Zelle
}
