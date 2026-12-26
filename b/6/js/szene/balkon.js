// Der Balkonstreifen: Boden, Decke mit Fugen, Südfassade, Fenster, Stützen, Geländer Süd, Markise, Fassungen und Kabel der Kette.
// Die Kugeln selbst und die Hauben der Deckenlampen gehören zum Licht (render/licht.js). Dach und Blende: szene/dach.js.
import * as THREE from 'three/webgpu';
import { DIM, ketteZ } from '../masse.js';
import { mat } from '../material/index.js';
import { flaechen, quader, stab, zylinder } from './bausteine.js';
import { gelaender } from './gelaender.js';

// Der ganze Bau (Balkon und Terrasse) kommt in diese Gruppe. szene/terrasse.js läuft danach und fasst alles je Material zusammen:
// Beide brauchen dieselben Materialien, getrennt wären es rund zehn Zeichenaufrufe mehr.
export const bau = new THREE.Group();
bau.name = 'bau';

export function init(ctx) {
  const gr = bau;
  ctx.scene.add(gr);
  const B = (x0, x1, y0, y1, z0, z1, name) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name));

  boden(gr, B);
  suedfassade(ctx, gr, B);
  DIM.colX.forEach(x => zylinder(gr, x, DIM.H / 2, DIM.colZ, DIM.colR, DIM.colR, DIM.H, mat('stahl'), 24));
  gelaender(gr, { achse: 'x', von: DIM.westX, bis: DIM.len, fest: DIM.railZ, aussen: 1, y0: DIM.rinneY, oben: DIM.railY,
    pfosten: reihe(7.99, 1.30, DIM.westX + 0.1, DIM.len - 0.1), fuss: true });
  markise(gr, B);
  deckenlampen(gr);
  zuleitung(gr, B);
  kette(gr);
}

// Stellen im Abstand «schritt», eine davon bei «fest», alle zwischen a und b
export function reihe(fest, schritt, a, b) {
  const r = [];
  for (let v = fest - Math.floor((fest - a) / schritt) * schritt; v <= b; v += schritt) r.push(v);
  return r;
}

function boden(gr, B) {
  const { len: L, bodenX: W, floorZ, randZ, randY, rinneZ, rinneY, bodenfugen: [dunkel, hell] } = DIM, belag = flaechen();
  const a = 0.0025, b = 0.01;                    // halbe Breite der Fugen
  belag.oben(W, dunkel - a, 0, 0, floorZ).oben(dunkel + a, hell - b, 0, 0, floorZ).oben(hell + b, L, 0, 0, floorZ);
  belag.netz(gr, mat('boden'));
  flaechen().oben(dunkel - a, dunkel + a, -0.002, 0, floorZ).netz(gr, mat('schwarz-matt'));
  flaechen().oben(hell - b, hell + b, -0.001, 0, floorZ).netz(gr, mat('stein-weiss'));
  B(W, L, -0.10, randY, floorZ, randZ, 'beton');                          // heller Randstreifen, dahinter die Rinne
  B(W, W + 0.04, -0.10, randY, 0.15, floorZ, 'beton');                    // sein Gegenstück am Westende (S)
  B(DIM.westX, L, -0.30, rinneY - 0.01, 0, rinneZ, 'beton');              // Betonplatte
  flaechen().oben(DIM.westX, L, rinneY, randZ, rinneZ).oben(DIM.westX, W, rinneY, 0, randZ).netz(gr, mat('boden'));       // Rinne, dunkel wie der Belag (Foto 02)
}

function suedfassade(ctx, gr, B) {
  const { len: L, H, winH: top, glasZ: GZ, sockel: SO, socket, socket2 } = DIM, hinten = -0.30;
  DIM.wall.forEach(([a, b]) => { B(a, b, SO, H, hinten, 0, 'putz'); B(a, b, 0, SO, hinten, 0, 'beton'); });
  B(L, DIM.roofOst, 0, H, hinten, DIM.railZ, 'putz');                     // Trennwand im Osten
  DIM.win.forEach(([a, b, pfosten], i) => {
    const [l0, l1] = DIM.licht[i], u = 0.09, o = top - 0.07, R = (x0, x1, y0, y1, t = 0.03) => B(x0, x1, y0, y1, GZ - t, GZ + t, 'rahmen');
    B(a, b, top, H, hinten, 0, 'putz');                                   // Sturz
    B(a, b, 0, 0.03, hinten, -0.005, 'rahmen');                           // Schwelle
    R(a, l0, 0.03, top); R(l1, b, 0.03, top);                             // Rahmen seitlich bis auf die lichte Breite
    R(l0, l1, o, top); R(l0, l1, 0.03, u);
    pfosten.forEach(x => { R(x - 0.03, x + 0.03, u, o); B(x + 0.03, x + 0.036, u, o, GZ - 0.02, GZ + 0.02, 'schwarz-matt'); });      // Pfosten mit Dichtung
    B(a, b, top - 0.11, top, -0.17, -0.06, 'rahmen');                     // Storenkasten in der oberen Leibung
    [a, b - 0.03].forEach(x => B(x, x + 0.03, 0.03, top - 0.11, -0.14, -0.09, 'rahmen'));   // Führungsschienen der Store
    scheibe(ctx, gr, l0, l1, u, o, GZ);
  });
  // Dunkler Raum hinter dem Glas; zu sehen, sobald das Glas durchsichtig ist
  raum(gr, DIM.aptX + 0.3, L, 0.01, H - 0.01, -3.2, hinten, 'z1');

  [socket, socket2].forEach(s => dose(B, s.x, s.y));
}
function scheibe(ctx, gr, x0, x1, y0, y1, z) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat('glas'));
  g.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  g.name = 'glas-sued'; g.userData.einzeln = true;                        // bleibt ein eigenes Netz: render/spiegel.js greift darauf zu
  gr.add(g);
  ctx.glas.push({ mesh: g, ebene: 'sued' });
}
function dose(B, x, y) {                         // Steckdose 8 × 8 cm mit runder Öffnung
  B(x - 0.04, x + 0.04, y - 0.04, y + 0.04, 0, 0.012, 'holz-weiss');
  B(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0.012, 0.014, 'schwarz-matt');
}
// Raum aus nach innen schauenden Flächen; die Seite «offen» fehlt. Auch für die Schiebetür (szene/terrasse.js).
export function raum(gr, x0, x1, y0, y1, z0, z1, offen) {
  const f = flaechen().oben(x0, x1, y0, z0, z1).unten(x0, x1, y1, z0, z1);
  if (offen !== 'z1') f.viereck([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]);
  if (offen !== 'x0') f.viereck([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]);
  f.viereck([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]).viereck([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
  return f.netz(gr, mat('schwarz-matt'));
}

/* Markise Süd: ein Feld zwischen den Stützen 1 und 2. Offenes Tuchrohr auf schwarzen Konsolen, Fallstange, Führungsseile. */
function markise(gr, B) {
  const M = DIM.markise, S = M.stange, [k0, k1] = M.konsoleZ, km = (k0 + k1) / 2, kr = (k1 - k0) / 2;
  stab(gr, [M.x0, M.y, M.z], [M.x1, M.y, M.z], M.r, mat('decke'), 20);    // graubeiges Tuch, aufgerollt
  stab(gr, [M.x0 - 0.05, M.y, M.z], [M.x1 + 0.05, M.y, M.z], 0.015, mat('stahl'), 10);     // Achse
  stab(gr, [S.x0, S.y, S.z], [S.x1, S.y, S.z], S.r, mat('verzinkt'), 12);
  const form = new THREE.Shape();                // Umriss der Konsole in (−z, y): oben gerade, unten rund
  form.moveTo(-k1, DIM.H); form.lineTo(-k1, M.konsoleY + kr); form.absarc(-km, M.konsoleY + kr, kr, Math.PI, 2 * Math.PI, false); form.lineTo(-k0, DIM.H);
  M.konsolen.forEach(x => {
    const k = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: 0.02, bevelEnabled: false, curveSegments: 10 }), mat('schwarz-matt'));
    k.position.x = x - 0.01; k.rotation.y = Math.PI / 2;
    gr.add(k);
  });
  M.seile.forEach(x => {                         // unten auf der Hausseite des Geländers in einem Halter
    stab(gr, [x, S.y, S.z - 0.012], [x, DIM.rinneY + 0.05, 2.335], 0.002, mat('verzinkt'), 5);
    B(x - 0.03, x + 0.03, DIM.rinneY, DIM.rinneY + 0.008, 2.31, 2.36, 'stahl');
    zylinder(gr, x, DIM.rinneY + 0.03, 2.335, 0.007, 0.007, 0.05, mat('schwarz-matt'), 6);
  });
}

function deckenlampen(gr) {                      // Ringe; innen offen, die Haube darunter zeichnet render/licht.js
  const { r, h } = DIM.lampRing, H = DIM.H, i = DIM.lampR + 0.002, f = 0.006;
  const profil = [[i, H], [i, H - h], [r - f, H - h], [r, H - h + f], [r, H]].map(p => new THREE.Vector2(...p));
  DIM.lampX.forEach(x => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(profil, 32), mat('decke'));
    m.position.set(x, 0, DIM.lampZ);
    gr.add(m);
  });
}

/* Kette: Kabel, Haken, Fassungen und Zuleitung. Die Tiefe je Kugel gibt ketteZ(i). */
const KY = DIM.chain.y + 0.085, KR = 0.004;      // Höhe des Kabels an den Kugeln, Radius
const kugelX = i => DIM.chain.x0 + i * DIM.chain.pitch;
function kette(gr) {
  const n = DIM.chain.n, schwarz = mat('schwarz-matt'), punkte = [], teile = 4, m = new THREE.Matrix4();
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < teile; k++) {       // das Kabel hängt zwischen den Haken 12 mm durch
    const t = k / teile, x = kugelX(i) + t * DIM.chain.pitch, z = ketteZ(i) + (ketteZ(i + 1) - ketteZ(i)) * t;
    punkte.push([x, KY - 0.048 * t * (1 - t), z]);
  }
  punkte.push([kugelX(n - 1), KY, ketteZ(n - 1)]);
  for (let i = 1; i < punkte.length; i++) stab(gr, punkte[i - 1], punkte[i], KR, schwarz, 5);
  const f = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.017, 0.021, 0.055, 10), schwarz, n);
  for (let i = 0; i < n; i++) {                  // je Kugel eine Fassung und ein Haken in der Decke, keiner östlich der letzten Kugel
    f.setMatrixAt(i, m.makeTranslation(kugelX(i), DIM.chain.y + 0.052, ketteZ(i)));
    stab(gr, [kugelX(i), KY, ketteZ(i)], [kugelX(i), DIM.H, ketteZ(i)], 0.0025, mat('stahl'), 5);
  }
  f.name = 'fassungen';
  gr.add(f);
}
function zuleitung(gr, B) {                      // von Kugel 1 unter der Decke zur Hausecke, an der Fassade hinunter zur unteren Steckdose
  const { x: sx, y: sy } = DIM.socket, H = DIM.H, ex = 8.46, schwarz = mat('schwarz-matt'), oben = H - 0.006, wand = 0.008, kx = sx + 0.10;           // neben der oberen Steckdose vorbei
  const weg = [[kugelX(0), KY, ketteZ(0)], [ex, oben, ketteZ(0) - 0.06], [ex, oben, wand], [kx, oben, wand], [kx, sy + 0.02, wand], [sx + 0.02, sy + 0.02, wand]];
  for (let i = 1; i < weg.length; i++) stab(gr, weg[i - 1], weg[i], 0.0045, schwarz, 6);
  B(sx - 0.03, sx + 0.03, sy - 0.05, sy + 0.05, 0.013, 0.055, 'schwarz-matt');              // Netzteil
  B(kx - 0.022, kx + 0.022, sy + 0.16, sy + 0.27, 0, 0.026, 'schwarz-matt');                // Steuergerät
}
