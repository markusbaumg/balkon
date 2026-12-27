// Der Balkonstreifen: Boden, Decke mit Fugen, Südfassade, Fenster, Stützen, Geländer Süd, Markise, Fassungen und Kabel der Kette.
// Die Kugeln selbst und die Hauben der Deckenlampen gehören zum Licht (render/licht.js). Dach und Blende: szene/dach.js.
import * as THREE from 'three/webgpu';
import { DIM, ketteZ } from '../masse.js';
import { mat } from '../material/index.js';
import { flaechen, quader, stab, zylinder } from './bausteine.js';
import { gelaender } from './gelaender.js';
import { fensterfront } from './fenster.js';
import { drehkoerper, rohr, werk } from './moebel/werkzeug.js';

// Der ganze Bau (Balkon und Terrasse) kommt in diese Gruppe. szene/terrasse.js läuft danach und fasst alles je Material zusammen:
// Beide brauchen dieselben Materialien, getrennt wären es rund zehn Zeichenaufrufe mehr.
export const bau = new THREE.Group();
bau.name = 'bau';

export function init(ctx) {
  const gr = bau;
  ctx.scene.add(gr);
  ctx.fronttueren = [];                          // drehbare Türflügel, gefüllt von fensterfront() hier und in terrasse.js
  const B = (x0, x1, y0, y1, z0, z1, name, fase, kanten) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name), fase, kanten);

  boden(gr, B);
  suedfassade(ctx, gr, B);
  DIM.colX.forEach(x => stuetze(gr, x));
  gelaender(gr, { achse: 'x', von: DIM.westX, bis: DIM.len, fest: DIM.railZ, aussen: 1, y0: DIM.rinneY, oben: DIM.railY,
    pfosten: reihe(7.99, 1.30, DIM.westX + 0.1, DIM.len - 0.1), fuss: true });
  markise(gr, B);
  deckenlampen(gr);
  zuleitung(gr, B);
  kette(gr);
}

// Stütze: Rohr mit hochgezogener Abdichtung am Fuss (Foto 02) und schmalem Kopfblech unter der Decke
function stuetze(gr, x) {
  const { H, colZ, colR: r } = DIM;
  drehkoerper(gr, x, 0, colZ, [[r + 0.016, 0], [r + 0.012, 0.006], [r + 0.004, 0.030], [r, 0.036], [r, H - 0.012], [r + 0.010, H - 0.010], [r + 0.010, H]], mat('stahl'), 24);
}

// Stellen im Abstand «schritt», eine davon bei «fest», alle zwischen a und b
export function reihe(fest, schritt, a, b) {
  const r = [];
  for (let v = fest - Math.floor((fest - a) / schritt) * schritt; v <= b; v += schritt) r.push(v);
  return r;
}

function boden(gr, B) {
  const { len: L, bodenX: W, westX: A, floorZ, randZ, rinneTief: T, rinneZ, rinneY: O, bodenfugen: [dunkel, ...hell] } = DIM, belag = flaechen(), weiss = flaechen();
  const h = -0.02, b = 0.01, a = 0.001;          // der Belag reicht unter den zurückgesetzten Sockel; halbe Breite der Fugen, hell und dunkel
  const stellen = [[dunkel, a], ...hell.map(x => [x, b])];
  stellen.reduce((x0, [x, d]) => { belag.oben(x0, x - d, 0, h, floorZ); return x + d; }, W);
  belag.oben(hell[hell.length - 1] + b, L + 0.01, 0, h, floorZ);
  flaechen().oben(dunkel - a, dunkel + a, -0.002, h, floorZ).netz(gr, mat('stahl'));
  hell.forEach(x => weiss.oben(x - b, x + b, -0.001, h, floorZ));
  // Der Belag läuft in die Leibungen hinein bis zur Schwelle (Fotos 01 und w01), die weissen Fugen auch
  DIM.win.forEach(([von, bis]) => {
    const z = DIM.glasZ + 0.03, fugen = hell.filter(x => x > von && x < bis);
    const ende = fugen.reduce((x0, x) => { belag.oben(x0, x - b, 0, z, h); weiss.oben(x - b, x + b, -0.001, z, h); return x + b; }, von);
    belag.oben(ende, bis, 0, z, h);
  });
  belag.netz(gr, mat('boden'));
  weiss.netz(gr, mat('stein-weiss'));
  // Offene Rinne im Süden: Grund, Wand unter dem Belag, Wand des Aufsatzes mit weisser runder Kante (Fotos w13 und w17)
  const O2 = DIM.roofOst, r = 0.012;
  const rinne = flaechen().oben(W, O2, T, floorZ, randZ).viereck([W, T, floorZ], [O2, T, floorZ], [O2, 0, floorZ], [W, 0, floorZ])
    .viereck([O2, T, randZ], [W, T, randZ], [W, O - r, randZ], [O2, O - r, randZ]);
  const n = [[0, 0, -1], [0, 0.71, -0.71], [0, 1, 0]], k = [[O - r, randZ], [O - r * 0.29, randZ + r * 0.29], [O, randZ + r]];
  for (let i = 0; i < 2; i++) rinne.viereck([O2, ...k[i]], [W, ...k[i]], [W, ...k[i + 1]], [O2, ...k[i + 1]], 0, 0, [n[i], n[i], n[i + 1], n[i + 1]]);
  rinne.oben(W, O2, O, randZ + r, randZ + 0.022).netz(gr, mat('rinne'));
  for (let x = 1.6; x < L; x += 4.2) { const l = zylinder(gr, x, -0.008, randZ, 0.015, 0.015, 0.003, mat('schwarz-matt'), 10); l.rotation.x = Math.PI / 2; }     // Abläufe
  flaechen().oben(A, O2, O, randZ + 0.022, rinneZ).oben(A, W, O, 0, randZ + 0.022)                                      // Aufsatz unter den Fussplatten, auch im Westen
    .viereck([W, -0.01, randZ], [W, -0.01, 0], [W, O, 0], [W, O, randZ]).netz(gr, mat('beton'));
  B(A, O2, -0.30, T - 0.01, 0, rinneZ, 'beton');                          // Betonplatte
  flaechen().viereck([A, T - 0.01, rinneZ], [O2, T - 0.01, rinneZ], [O2, O, rinneZ], [A, O, rinneZ]).viereck([A, T - 0.01, 0], [A, T - 0.01, rinneZ], [A, O, rinneZ], [A, O, 0]).netz(gr, mat('beton'));       // Stirn des Aufsatzes
}

// Oberkante der Wände: etwas in die Decke hinein, sonst blitzt der Himmel durch die Haarfuge
export const WAND_OBEN = DIM.H + 0.02;
const LAPPEN = 0.002;                            // so weit greifen Sturz und Wandstücke ineinander: Stossen sie nur aneinander, blitzt es dazwischen hell durch
const TROPF = 0.006;                             // der Betonsockel springt so weit zurück, darüber sitzt ein schmales Tropfprofil (Foto 03)

// Türflügel der Südfront, die sich drehen lassen, je Fenster: Feld → [id, Kante der Bänder]. Vor der Tür von Fenster 2 steht ein Stuhl, sie bleibt zu (Entscheid 70)
const DREHBAR = [{ 1: ['sued-1-west', 'anfang'], 2: ['sued-1-ost', 'ende'] }, {}, { 0: ['sued-3', 'anfang'] }];

function suedfassade(ctx, gr, B) {
  const { len: L, H, winH: top, glasZ: GZ, sockel: SO, socket, socket2 } = DIM, hinten = -0.30, n = DIM.wall.length;
  DIM.wall.forEach(([a, b], i) => {              // Putzkanten an den Leibungen und an der Hausecke rund
    const k = ['x0z1'].concat(i < n - 1 ? 'x1z1' : []), w = i ? 0 : TROPF;             // an der Hausecke springt der Sockel auch im Westen zurück
    B(a, b, SO, top + LAPPEN, hinten, 0, 'putz', 0.012, k);
    B(a, b, top, WAND_OBEN, hinten, 0, 'putz', i ? 0 : 0.012, ['x0z1']);
    B(a + 0.015, b - 0.015, SO, WAND_OBEN - 0.001, hinten, -0.013, 'putz');  // Kern: Durch die Stösse der Teile blitzt sonst der Himmel
    B(a + w, b, 0, SO, hinten, -TROPF, 'beton', 0.006, k);
    B(a - 0.004, b + (i < n - 1 ? 0.004 : 0), SO - 0.003, SO + 0.003, i ? GZ + 0.05 : hinten, 0.005, 'verzinkt');
  });
  const E = DIM.trennwandZ;                       // Trennwand im Osten
  B(L, DIM.roofOst, SO, WAND_OBEN, hinten, E, 'putz', 0.012, ['x0z1']);
  B(L + TROPF, DIM.roofOst, 0, SO, hinten, E - TROPF, 'beton');
  B(L - 0.005, L + 0.02, SO - 0.003, SO + 0.003, 0, E + 0.005, 'verzinkt');
  B(DIM.roofOst - 0.015, DIM.roofOst - 0.005, DIM.rinneY, DIM.railY + 0.02, E, DIM.railZ, 'stahl');                      // im Spalt zum Geländer: dunkles Blech, davor ein Stab (Foto w17)
  stab(gr, [L + 0.05, DIM.rinneY, E + 0.05], [L + 0.05, DIM.railY + 0.02, E + 0.05], 0.006, mat('verzinkt'), 5);
  B(DIM.aptX + 0.015, L, top + 0.013, WAND_OBEN - 0.001, hinten, -0.013, 'putz');
  const front = { ebene: 'sued', gr, blick: 0, ort: (s, t) => [s, GZ + t], quader: ziel => (s0, s1, y0, y1, t0, t1, name, fase) => quader(ziel, s0, s1, y0, y1, GZ + t0, GZ + t1, mat(name), fase) };
  DIM.win.forEach(([a, b, pfosten], i) => {
    const [l0, l1] = DIM.licht[i], u = 0.09, o = top - 0.07;
    B(a - LAPPEN, b + LAPPEN, top, WAND_OBEN, hinten, 0, 'putz', 0.012, ['y0z1']);                        // Sturz
    B(a, b, 0, 0.018, hinten, GZ + 0.055, 'rahmen');                      // Schwelle hinten in der Leibung, darauf das Blech aus fenster.js
    fensterfront(ctx, front,
      { s: [a, b], y: [0.03, top], glas: [l0, l1, u, o], pfosten, tuer: DIM.tuer[i], drehbar: DREHBAR[i], blech: 0.060, fuss: 0, stange: i ? null : (pfosten[0][0] + pfosten[0][1]) / 2 });
  });
  // Dunkler Raum hinter dem Glas; zu sehen, sobald das Glas durchsichtig ist
  raum(gr, DIM.aptX + 0.3, L, 0.01, H - 0.01, -3.2, hinten, 'z1');

  dose(gruppeAn(gr, socket.x, socket.y, 0, 0), true);
  dose(gruppeAn(gr, socket2.x, socket2.y, 0, 0));
}
export function gruppeAn(gr, x, y, z, dreh) {    // Blick in +z bei dreh = 0
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = dreh;
  gr.add(g);
  return g;
}
// Steckdose 8 × 8 cm: Platte mit vier Schrauben und runder Dose; mit Klappdeckel für die untere (Foto 03)
export function dose(g, klappe = false) {
  const hell = mat('holz-weiss'), rund = (x, y, z, r, h, m, n) => { const k = zylinder(g, x, y, z + h / 2, r, r, h, m, n); k.rotation.x = Math.PI / 2; };
  quader(g, -0.04, 0.04, -0.04, 0.04, 0, 0.012, hell, 0.003);
  rund(0, 0, 0.012, 0.024, 0.004, hell, 18);
  if (!klappe) { rund(0, 0, 0.016, 0.019, 0.001, mat('schwarz-matt'), 16); rund(0, 0, 0.017, 0.004, 0.002, hell, 8); }
  else quader(g, -0.032, 0.006, -0.030, 0.030, 0.012, 0.022, hell, 0.003);
  for (const x of [-0.032, 0.032]) for (const y of [-0.032, 0.032]) rund(x, y, 0.012, 0.003, 0.001, mat('stahl'), 6);
}
// Raum aus nach innen schauenden Flächen; die Seite «offen» fehlt. Auch für die Tür zur Terrasse (szene/terrasse.js).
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
  zylinder(gr, M.x0 - 0.025, M.y, M.z, 0.038, 0.038, 0.05, mat('holz-weiss'), 16).rotation.z = Math.PI / 2;                 // helle Endkappe (Foto w02); schmaler als das Rohr, davor läuft das Kabel der Kette
  stab(gr, [M.x0, M.y, M.z], [M.x1 + 0.05, M.y, M.z], 0.015, mat('stahl'), 10);     // Achse
  stab(gr, [S.x0, S.y, S.z], [S.x1, S.y, S.z], S.r, mat('verzinkt'), 12);
  const form = new THREE.Shape();                // Umriss der Konsole in (−z, y): oben gerade, unten rund
  form.moveTo(-k1, DIM.H); form.lineTo(-k1, M.konsoleY + kr); form.absarc(-km, M.konsoleY + kr, kr, Math.PI, 2 * Math.PI, false); form.lineTo(-k0, DIM.H);
  M.konsolen.forEach(x => {
    const k = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: 0.02, bevelEnabled: false, curveSegments: 10 }), mat('schwarz-matt'));
    k.position.x = x - 0.01; k.rotation.y = Math.PI / 2;
    gr.add(k);
    for (const [z, y] of [[km + 0.045, 0.055], [km - 0.045, 0.055], [km, 0.012]]) {        // Schrauben: zwei am Tuchrohr, eine unten an der Fallstange
      const b = zylinder(gr, x, M.konsoleY + y, z, 0.007, 0.007, 0.032, mat('verzinkt'), 6); b.rotation.z = Math.PI / 2;
    }
    B(x - 0.03, x + 0.03, DIM.H - 0.006, DIM.H, k0 - 0.03, k1 + 0.01, 'schwarz-matt', 0.002);              // Kopfplatte an der Decke
  });
  M.seile.forEach(x => {                         // je zwei Seile, unten auf der Hausseite des Geländers in Klemmen (Foto 02)
    [-0.014, 0.014].forEach(v => {
      stab(gr, [x + v, S.y, S.z - 0.012], [x + v, DIM.rinneY + 0.07, 2.335], 0.002, mat('verzinkt'), 5);
      B(x + v - 0.008, x + v + 0.008, DIM.rinneY + 0.045, DIM.rinneY + 0.085, 2.327, 2.343, 'schwarz-matt', 0.002);
      zylinder(gr, x + v, DIM.rinneY + 0.026, 2.335, 0.004, 0.004, 0.04, mat('verzinkt'), 6);
    });
    B(x - 0.035, x + 0.035, DIM.rinneY, DIM.rinneY + 0.008, 2.305, 2.365, 'stahl', 0.002);
  });
}

function deckenlampen(gr) {                      // die Hauben darunter zeichnet render/licht.js
  DIM.lampen.forEach(([x, z]) => deckenlampe(gr, x, z));
}
// Gehäuse einer Deckenlampe nach Foto w20: flacher Aussenring, eine dunkle Rille bei 90 % des Radius, ein innerer Ring mit Fase, darin die Haube
// (80 %). Drei Laschen unterbrechen Rille und Aussenring; in jeder sitzt eine Schraube, die nach unten schaut
function deckenlampe(gr, x, z) {
  const { r, h } = DIM.lampRing, H = DIM.H, u = H - h, i = DIM.haube.r, n = r * 0.90, D = mat('decke'), S = mat('schwarz-matt');
  drehkoerper(gr, x, 0, z, [[i, u + 0.01], [i, u - 0.008], [i + 0.004, u - 0.011], [n - 0.0015, u - 0.005], [n - 0.001, u + 0.003]], D, 24);
  drehkoerper(gr, x, 0, z, [[n - 0.0015, u - 0.001], [n + 0.0015, u - 0.001]], S, 24);                       // Grund der Rille
  drehkoerper(gr, x, 0, z, [[n + 0.001, u + 0.003], [n + 0.0012, u - 0.004], [r - 0.005, u - 0.002], [r - 0.001, u + 0.002], [r, u + 0.010], [r, H]], D, 24);
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = 0.5 + k * 2.0944; gr.add(g);        // Lasche: 14 mm breit, links und rechts ein Spalt
    quader(g, -0.0095, 0.0095, u - 0.0046, u, n - 0.002, r - 0.002, S);
    quader(g, -0.007, 0.007, u - 0.0062, u, n - 0.006, r - 0.001, D);
    zylinder(g, 0, u - 0.0066, r * 0.94, 0.0042, 0.0042, 0.0016, mat('edelstahl'), 8);
  }
}

/* Kette: Kabel, Haken, Fassungen und Zuleitung. Die Tiefe je Kugel gibt ketteZ(i). */
const KY = DIM.chain.y + 0.085, KR = 0.004;      // Höhe des Kabels an den Kugeln, Radius
const kugelX = i => DIM.chain.x0 + i * DIM.chain.pitch;
function kette(gr) {
  const n = DIM.chain.n, schwarz = mat('schwarz-matt'), punkte = [], teile = 6;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < teile; k++) {       // das Kabel hängt zwischen den Haken 22 mm durch
    const t = k / teile, x = kugelX(i) + t * DIM.chain.pitch, z = ketteZ(i) + (ketteZ(i + 1) - ketteZ(i)) * t;
    punkte.push([x, KY - 0.088 * t * (1 - t), z]);
  }
  punkte.push([kugelX(n - 1), KY, ketteZ(n - 1)]);
  rohr(gr, punkte, KR, schwarz, { seiten: 5 });
  // Fassung: Gewindering über der Kugel, Hals, oben die Kabeltülle
  const fassung = [[0.012, -0.030], [0.0225, -0.027], [0.0225, -0.010], [0.018, -0.006], [0.0165, 0.018], [0.006, 0.034]];
  for (let i = 0; i < n; i++) {                  // je Kugel eine Fassung und ein Haken in der Decke, keiner östlich der letzten Kugel
    const x = kugelX(i), z = ketteZ(i);
    drehkoerper(gr, x, DIM.chain.y + 0.052, z, fassung, schwarz, 10);
    stab(gr, [x, KY, z], [x, DIM.H, z], 0.0025, mat('stahl'), 5);
    zylinder(gr, x, DIM.H - 0.003, z, 0.009, 0.011, 0.006, mat('stahl'), 8);
  }
}
function zuleitung(gr, B) {                      // von Kugel 1 unter der Decke zur Hausecke, an der Fassade hinunter zur unteren Steckdose
  const { x: sx, y: sy } = DIM.socket, H = DIM.H, ex = 8.46, schwarz = mat('schwarz-matt'), oben = H - 0.006, wand = 0.008, kx = sx + 0.10;           // neben der oberen Steckdose vorbei
  const weg = [[kugelX(0), KY, ketteZ(0)], [ex, oben, ketteZ(0) - 0.06], [ex, oben, wand], [kx, oben, wand], [kx, sy + 0.02, wand], [sx + 0.02, sy + 0.02, wand]];
  for (let i = 1; i < weg.length; i++) stab(gr, weg[i - 1], weg[i], 0.0045, schwarz, 6);
  for (let y = 0.75; y < H - 0.1; y += 0.5) B(kx - 0.009, kx + 0.009, y, y + 0.012, 0, 0.015, 'schwarz-matt', 0.003);          // Kabelschellen
  B(sx - 0.03, sx + 0.03, sy - 0.05, sy + 0.05, 0.022, 0.060, 'schwarz-matt', 0.004);              // Netzteil
  B(kx - 0.022, kx + 0.022, sy + 0.16, sy + 0.27, 0, 0.026, 'schwarz-matt', 0.004);                // Steuergerät
}
