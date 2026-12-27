// Fensterfront mit tiefem Profil: Blendrahmen, Flügelrahmen einen Tritt zurück, Dichtungen, Pfosten aus schmalen Holmen, Türflügel mit
// eigenem Rahmen und Griff, Schwelle, Führungsschienen der Store, dazu die Scheiben.
//   front: { ebene, gr, quader, ort, blick }: wo die Front steht, s entlang der Front, t vor der Glasebene nach aussen
//     quader(ziel) gibt K(s0, s1, y0, y1, t0, t1, material, fase) für die Gruppe ziel · ort(s, t) = [x, z] · blick: Drehung der Scheiben um y · ebene: 'sued' | 'west'
//   s, y: Öffnung in der Wand · glas: [s0, s1, y0, y1] · pfosten: [von, bis] je Pfosten · tuer: Nummern der Felder, die Türflügel sind
//   blech: so weit reicht die Schwelle vor die Glasebene · fuss: hier beginnen Schienen und Stange · stange: Mitte der hellen Stange
//   drehbar: { Feldnummer: [id, band] }: Dieser Flügel lässt sich drehen und steht in ctx.fronttueren; band 'anfang' oder 'ende' = Kante mit dem kleineren oder grösseren s
// Türflügel schlagen nach innen auf. Der erste ist der Durchgang: Sein Band sitzt bei der kleineren Koordinate, der Griff an der Kante gegenüber.
import * as THREE from 'three/webgpu';
import { mat } from '../material/index.js';
import { verschmelze } from './bausteine.js';

export function fensterfront(ctx, front, { s: [s0, s1], y: [y0, y1], glas: [g0, g1, u, o], pfosten, tuer, drehbar = {}, blech, fuss = y0, stange = null }) {
  const K = front.quader(front.gr), R = 'rahmen', D = 'schwarz-matt', E = 'edelstahl', f = 0.004, w = 0.046, vorn = 0.045, fluegel = 0.030;
  // Blendrahmen
  const a = g0 - w, b = g1 + w, oben = o + 0.038, unten = u - 0.030;
  K(s0, a - 0.003, y0, y1, -0.03, vorn, R, f); K(b + 0.003, s1, y0, y1, -0.03, vorn, R, f);
  K(a - 0.003, b + 0.003, oben + 0.003, y1, -0.03, vorn, R, f); K(a - 0.003, b + 0.003, y0, unten - 0.003, -0.03, vorn, R, f);
  // Fuge zwischen Blend- und Flügelrahmen: dunkle Dichtung im Grund
  K(a - 0.004, a, unten, oben, -0.02, 0.020, D); K(b, b + 0.004, unten, oben, -0.02, 0.020, D);
  K(a, b, oben, oben + 0.004, -0.02, 0.020, D); K(a, b, unten - 0.004, unten, -0.02, 0.020, D);
  // Flügelrahmen
  K(a, g0, unten, oben, -0.03, fluegel, R, f); K(g1, b, unten, oben, -0.03, fluegel, R, f);
  K(g0, g1, o, oben, -0.03, fluegel, R, f); K(g0, g1, unten, u, -0.03, fluegel, R, f);
  // Ein Pfosten zwischen zwei drehbaren Flügeln gehört zu dem ohne Griff, wenn dessen Band auf der anderen Seite sitzt: Er dreht mit ihm, und stehen beide
  // offen, ist die Öffnung ganz frei. traeger[p] ist die Nummer dieses Felds, sonst −1: Der Pfosten steht fest.
  const traeger = pfosten.map((_, p) => !drehbar[p] || !drehbar[p + 1] ? -1 : p !== tuer[0] && drehbar[p][1] === 'anfang' ? p : p + 1 !== tuer[0] && drehbar[p + 1][1] === 'ende' ? p + 1 : -1);
  const holme = ([l, r], K) => {                 // Holme von 4 bis 7 cm, jeder zweite steht 12 mm vor; dazwischen dunkle Fugen
    const n = Math.max(2, Math.round((r - l) / 0.065)), q = (r - l) / n;
    for (let i = 0; i < n; i++) {
      K(l + i * q + (i ? 0.002 : 0), l + (i + 1) * q - (i < n - 1 ? 0.002 : 0), u, o, -0.02, fluegel + (i % 2 ? 0.008 : -0.004), R, f);
      if (i) K(l + i * q - 0.003, l + i * q + 0.003, u, o, -0.02, 0.016, D);
    }
  };
  pfosten.forEach((p, i) => { if (traeger[i] < 0) holme(p, K); });
  // Felder: Türflügel mit eigenem Rahmen, 1 cm hinter den Pfosten; dann rund um jedes Glas die Dichtung
  const d = 0.007, t = 0.008, h = 0.040, z = 0.018, g = 0.004, rand = [g0, ...pfosten.flat(), g1];
  const mitte = i => (pfosten[i][0] + pfosten[i][1]) / 2;
  let ab = g0;                                   // hier beginnt die nächste feste Scheibe
  for (let i = 0; i < rand.length / 2; i++) {
    let [l, r, p, q] = [rand[2 * i], rand[2 * i + 1], u, o], F = K, blatt = null;
    if (tuer.includes(i)) {
      // Dichtung zwischen Flügel und Rahmen. Neben einem Pfosten, der mitdreht, sitzt sie an ihm und kommt weiter unten
      if (!(traeger[i - 1] >= 0)) K(l, l + g, p, q, -0.02, 0.010, D);
      if (!(traeger[i] >= 0)) K(r - g, r, p, q, -0.02, 0.010, D);
      K(l, r, p, p + g, -0.02, 0.010, D); K(l, r, q - g, q, -0.02, 0.010, D);
      l += g; r -= g; p += g; q -= g;
      if (drehbar[i]) {
        blatt = { teile: new THREE.Group(), id: drehbar[i][0], amEnde: drehbar[i][1] === 'ende', feld: [l, r], glas: [l + h / 2, r - h / 2, p + h / 2, q - h / 2] };
        F = front.quader(blatt.teile);
        if (i && mitte(i - 1) > ab) scheibe(ctx, front, front.gr, ab, mitte(i - 1), u, o);      // die festen Scheiben enden im Pfosten
        ab = i < pfosten.length ? mitte(i) : g1;
      }
      F(l, l + h, p, q, -0.02, z, R, f); F(r - h, r, p, q, -0.02, z, R, f); F(l + h, r - h, p, p + h, -0.02, z, R, f); F(l + h, r - h, q - h, q, -0.02, z, R, f);
      if (i === tuer[0]) {                       // kleiner heller Schalengriff (Fotos 01, 04, w19, w32); einen Bügel zeigt kein Foto
        const m = r - h / 2, y = y0 + 1.05;
        F(m - 0.011, m + 0.011, y - 0.045, y + 0.045, z, z + 0.004, E, 0.001); F(m - 0.011, m - 0.005, y - 0.045, y + 0.045, z + 0.003, z + 0.018, E, 0.001);
      }
      l += h; r -= h; p += h; q -= h;
    }
    F(l, l + d, p, q, 0, t, D); F(r - d, r, p, q, 0, t, D); F(l + d, r - d, p, p + d, 0, t, D); F(l + d, r - d, q - d, q, 0, t, D);
    if (!blatt) continue;
    const nr = traeger.indexOf(i);
    if (nr >= 0) {                               // sein Pfosten samt Dichtung auf beiden Seiten: Um ihn liegt die freie Kante weiter aussen
      const [v, w] = pfosten[nr];
      blatt.mitten = mitten(blatt.teile);
      holme([v, w], F);
      F(v - g, v, u, o, -0.02, 0.010, D); F(w, w + g, u, o, -0.02, 0.010, D);
      // Dichtung am Rahmen, wo sonst der Pfosten steht: zu sehen, sobald er weg ist, damit sie unten und oben über die ganze Öffnung durchläuft
      const stueck = new THREE.Group(), L = front.quader(stueck);
      L(v, w, u, u + g, -0.02, 0.010, D); L(v, w, o - g, o, -0.02, 0.010, D);
      [blatt.leiste] = verschmelze(stueck);
      blatt.feld = nr < i ? [v - g, blatt.feld[1]] : [blatt.feld[0], w + g];
    }
    tuerfluegel(ctx, front, blatt);
  }
  if (ab < g1) scheibe(ctx, front, front.gr, ab, g1, u, o);
  // Schwelle: helles Blech mit Tropfnase, darauf Laufschienen, soweit sie Platz haben
  K(s0, s1, y0 - 0.012, y0, vorn - 0.005, blech, E, 0.003);
  K(s0, s1, y0 - 0.026, y0 - 0.002, blech - 0.002, blech + 0.003, E, 0.002);
  [0.066, 0.100].filter(v => v + 0.02 < blech).forEach(v => K(s0 + 0.03, s1 - 0.03, y0, y0 + 0.008, v, v + 0.007, E, 0.002));
  // Store: ganz hochgezogen steckt sie im Sturz. Zu sehen sind nur die schmalen Führungsschienen in der Leibung, vorn mit heller Kante (Fotos 01, w01, w17, w19)
  const q0 = 0.115, q1 = 0.165;
  [[s0, s0 + 0.026, s0], [s1 - 0.026, s1, s1 - 0.008]].forEach(([l, r, steg]) => {
    K(l, r, fuss, y1, q0, q0 + 0.010, R, 0.002); K(l, r, fuss, y1, q1 - 0.010, q1, 'verzinkt', 0.002); K(steg, steg + 0.008, fuss, y1 - 0.002, q0 + 0.003, q1 - 0.003, D);
  });
  // Helle senkrechte Stange neben dem Durchgang, vom Boden bis zum Sturz (w01, w02, w15, w16; an der Tür zur Terrasse w19 und w32)
  if (stange !== null) K(stange - 0.018, stange + 0.018, fuss, y1, 0.110, 0.142, 'verzinkt', 0.004);
}

// Eine Glasscheibe: bleibt ein eigenes Netz, render/spiegel.js greift darauf zu
function scheibe(ctx, { ebene, ort, blick }, ziel, s0, s1, y0, y1) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, y1 - y0), mat('glas')), [x, z] = ort((s0 + s1) / 2, 0);
  g.position.set(x, (y0 + y1) / 2, z); g.rotation.y = blick;
  g.name = 'glas-' + ebene; g.userData.einzeln = true;
  ziel.add(g);
  ctx.glas.push({ mesh: g, ebene });
  return g;
}

// Türflügel, der sich drehen lässt: ein Netz je Material und die Scheibe in einer Gruppe, deren Ursprung auf der Drehachse liegt. Die Achse steht an der
// Bandkante auf der Raumseite des Blatts. So bleibt es beim Öffnen im eigenen Feld und streift weder Pfosten noch Dichtung.
// Die Eckpunkte der Rahmen bleiben in Koordinaten der App, die Netze sind um die Achse verschoben: Zu heben sich beide Lagen genau auf, und die Flügel
// werden auf den letzten Bruchteil gerechnet wie der Bau daneben. Das zählt im Spiegelbild, das genau in der Glasebene beginnt.
// Der Eintrag in ctx.fronttueren ist in docs/ARCHITEKTUR.md beschrieben. Die Gruppe hängt nicht am «bau», der ist verschmolzen und steht fest, sondern
// ab haengeEin() an der Szene.
// mitten: Three.js zeichnet nach der Mitte der Umkugel, das Nahe zuerst, und wo zwei Teile sich berühren, entscheidet diese Folge über einzelne Bildpunkte.
// Mit dem Pfosten läge die Mitte woanders. Darum behält jedes Netz die Mitte, die es ohne ihn hätte, und die Kugel wird dafür grösser.
const RUECKEN = -0.02;                           // t der Raumseite des Blatts
function mitten(teile) {                         // je Material die Mitte dessen, was bisher gebaut ist
  const k = new Map();
  teile.updateMatrixWorld(true);
  teile.children.forEach(n => { if (!k.has(n.material)) k.set(n.material, new THREE.Box3()); k.get(n.material).expandByObject(n); });
  return new Map([...k].map(([m, b]) => [m, b.getCenter(new THREE.Vector3())]));
}
function tuerfluegel(ctx, front, { teile, id, amEnde, feld: [l, r], glas, mitten = null, leiste = null }) {
  const gruppe = new THREE.Group(), [x, z] = front.ort(amEnde ? r : l, RUECKEN), sinn = amEnde ? -1 : 1;
  gruppe.name = teile.name = 'fluegel-' + id;
  const rahmen = verschmelze(teile), pane = scheibe(ctx, front, gruppe, ...glas);
  if (mitten) rahmen.forEach(({ geometry: g, material }) => { g.computeBoundingSphere(); const k = g.boundingSphere, m = mitten.get(material); k.radius += k.center.distanceTo(m); k.center.copy(m); });
  rahmen.forEach(n => { n.position.set(-x, 0, -z); n.userData.fluegel = front.ebene; gruppe.add(n); });
  pane.position.x -= x; pane.position.z -= z;
  pane.userData.fluegel = front.ebene; pane.userData.winkel = 0;          // render/spiegel.js wählt danach das Material
  gruppe.position.set(x, 0, z);
  if (leiste) { leiste.name = 'dichtung-' + id; leiste.visible = false; leiste.userData.ohneSpiegel = true; ctx.scene.add(leiste); }      // dreht nicht mit; zu steckt sie im Pfosten und fehlt überall
  gruppe.updateMatrixWorld(true);
  ctx.fronttueren.push({
    id, gruppe, dreh: [x, z], breite: r - l, sinn, glas: pane, rahmen,
    setze(winkel) {
      if (pane.userData.winkel === winkel) return;
      pane.userData.winkel = winkel;
      gruppe.rotation.y = sinn * winkel;
      if (leiste) leiste.visible = winkel > 0;
      gruppe.updateMatrixWorld();                // sofort: Der Vorpass der Schatten läuft vor der Szene
      ctx.neuZeichnen();
    }
  });
}

// Hängt die Flügel in die Szene. Gerufen am Ende von init() in szene/zellen.js, wenn alles Feste verschmolzen und in Zellen geteilt ist: Der Vorpass der
// Schatten (render/schatten/index.js) fasst zusammen, was dann in der Szene steht, und bekäme sonst ein Standbild der geschlossenen Türen.
export function haengeEin(ctx) {
  const vor = ctx.schatten && ctx.schatten.vor.scene;
  ctx.fronttueren.forEach(t => {
    if (vor) vor.add(vorpass(t, vor.children[0].material));
    ctx.scene.add(t.gruppe);
  });
}
// Ein Flügel im Vorpass: ein Netz, das die Lage seiner Rahmen teilt. Die Scheibe steht nur darin, solange er zu ist: Durch eine offene sieht man
// hindurch, und was dahinter liegt, braucht seinen eigenen Schatten.
function vorpass({ id, rahmen, glas }, material) {
  const pos = [], nor = [], index = [], v = new THREE.Vector3(), N = new THREE.Matrix3();
  let ohneGlas = 0;
  [...rahmen, glas].forEach(o => {                // Eckpunkte in Koordinaten der App, wie bei den Rahmen: Gebaut wird mit geschlossener Tür
    const { position: P, normal: Q } = o.geometry.attributes, ix = o.geometry.index, ab = pos.length / 3;
    if (o === glas) ohneGlas = index.length;
    N.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < P.count; i++) { pos.push(...v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld)); nor.push(...v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize()); }
    for (let i = 0; i < (ix ? ix.count : P.count); i++) index.push(ab + (ix ? ix.getX(i) : i));
  });
  const g = new THREE.BufferGeometry(), netz = new THREE.Mesh(g, material), alles = index.length;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  netz.name = 'fluegel-' + id;
  netz.matrixAutoUpdate = netz.matrixWorldAutoUpdate = false; netz.matrixWorld = rahmen[0].matrixWorld;
  netz.onBeforeRender = () => g.setDrawRange(0, glas.visible && !glas.userData.winkel ? alles : ohneGlas);
  return netz;
}
