// Offene Terrasse westlich und nördlich der Wohnung: Sitzplatz, Granitbänder, Kies, Bordstein, Begrünung als Fläche,
// Trittplatten, Westfassade mit Schiebetür, Reduit, Turm, Dach, Geländer West und Nord, Markise West.
// Masse in TER (masse.js), Herkunft: docs/TERRASSE-AUFBAU.md. Pflanzen, Töpfe, Feuerschale und Laternen: szene/moebel.js.
import * as THREE from 'three/webgpu';
import { DIM, TER, gruenY } from '../masse.js';
import { rng, smooth } from '../helfer.js';
import { mat } from '../material/index.js';
import { flaechen, quader, stab, verschmelze } from './bausteine.js';
import { bau, raum, reihe } from './balkon.js';
import { dach } from './dach.js';
import { gelaender } from './gelaender.js';

export function init(ctx) {
  const gr = bau;
  const B = (x0, x1, y0, y1, z0, z1, name) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name));

  belaege(gr, B);
  begruenung(gr);
  westfassade(ctx, gr, B);
  reduit(B);
  turm(gr, B);
  dach(gr);
  gelaenderWestNord(gr);
  markiseWest(gr, B);
  verschmelze(gr);                               // Balkon und Terrasse zusammen: ein Zeichenaufruf je Material; das Glas bleibt einzeln
}

function belaege(gr, B) {
  const { paveX, paveN, paveS, paveY, granitY, curbZ, curbY, kies, reduit: RD } = TER, A = DIM.aptX, R = rng(5);
  B(TER.plattenW, A, -0.30, 0.04, TER.plattenN, TER.versatzZ, 'beton');   // Betonplatte unter allem

  // Sitzplatz: Betonsteine 60 × 30 cm im Läuferverband, lange Seite in z, 6 mm Fuge über dunklem Grund
  const pl = flaechen(), bx = (A - paveX) / 14, lz = 0.60, fuge = 0.003;
  for (let i = 0; i < 14; i++) for (let k = -1; k < 14; k++) {
    let x0 = paveX + i * bx, x1 = x0 + bx, z0 = paveN + (k + (i % 2) / 2) * lz, z1 = z0 + lz;
    z0 = Math.max(z0, paveN); z1 = Math.min(z1, paveS);
    if (x1 > RD[0] + 0.01) z0 = Math.max(z0, RD[3]);                      // im Reduit liegen keine
    if (z1 - z0 < 0.03) continue;
    pl.stein(x0 + fuge, x1 - fuge, paveY - 0.012, paveY + (R() - 0.5) * 0.002, z0 + fuge, z1 - fuge, 0.006, R() * 7, R() * 7);
  }
  // Streifen zwischen dem letzten Stein vor dem Reduit und dessen Wand
  const xr = paveX + Math.floor((RD[0] + 0.01 - paveX) / bx) * bx;
  for (let z = paveN; RD[0] - xr > 0.02 && z < RD[3] - 0.03; z += lz) pl.stein(xr + fuge, RD[0], paveY - 0.012, paveY, z + fuge, Math.min(z + lz, RD[3]) - fuge, 0.006, R() * 7, R() * 7);
  pl.netz(gr, mat('platten'));
  flaechen().oben(paveX, A, paveY - 0.011, paveN, paveS).netz(gr, mat('kies'));

  // Granitbänder in Stücken von rund 2 m, 6 mm Fuge; das südliche läuft in der Ecke durch (Foto 06)
  const g = flaechen(), stueck = (a, b) => { const n = Math.max(1, Math.round((b - a) / 2)); return Array.from({ length: n }, (_, i) => [a + (b - a) * i / n, a + (b - a) * (i + 1) / n]); }, l = 0.003;
  TER.granit.forEach(([x0, x1, z0, z1]) => {
    if (x1 - x0 > z1 - z0) stueck(x0, x1).forEach(([a, b]) => g.stein(a + l, b - l, 0, granitY, z0, z1, 0.008, R() * 5, R() * 5));
    else stueck(z0, z1).forEach(([a, b]) => g.stein(x0, x1, 0, granitY, a + l, b - l, 0.008, R() * 5, R() * 5));
  });
  g.netz(gr, mat('granit'));

  flaechen().oben(kies.x[0], kies.x[1] + 0.02, kies.y, kies.z[0], kies.z[1]).netz(gr, mat('kies'));
  flaechen().stein(DIM.westX, TER.curbX, -0.02, curbY, curbZ[0], curbZ[1], 0.006).netz(gr, mat('beton'));
}

/* Begrünung: gewellte Fläche nach gruenY(x, z). Am Nordgeländer taucht sie unter die weissen Kiesel, um die Feuerschale unter
   den Lavasplitt, dazwischen lässt sie dunkle Kiesflecken frei (Fotos 09, 10 und 13). */
function begruenung(gr) {
  const { wX: W, nZ: N, plantX: X, plantS: S, plantN: PN, splittN, lava: L } = TER, O = DIM.aptX;
  const splitt = z => N + splittN + 0.05 * Math.sin(z * 4.1) + 0.03 * Math.sin(z * 11);
  const hoehe = (x, z) => {
    let y = gruenY(x, z);
    y -= 0.05 * (1 - smooth(-0.06, 0.10, z - splitt(x)));
    y -= 0.05 * (1 - smooth(-0.12, 0.12, Math.hypot(x - L.x, z - L.z) - L.r - 0.10 * Math.sin(5 * Math.atan2(z - L.z, x - L.x))));
    const kahl = smooth(-6.2, -7.4, z) * smooth(5.2, 3.9, x) * (0.5 + 0.5 * Math.sin(x * 4.3 + 1.2 + Math.sin(z * 2.1)) * Math.sin(z * 5.2 + x));
    return y - 0.045 * smooth(0.45, 0.75, kahl);
  };
  gitter(W, X, N, S, 0.14, hoehe).netz(gr, mat('sedum'));
  gitter(X, O, N, PN, 0.14, hoehe).netz(gr, mat('sedum'));
  const grund = 0.150;
  flaechen().oben(W, O, 0.158, N, N + splittN + 0.12).netz(gr, mat('splitt-weiss'));
  flaechen().oben(W, X + 0.02, grund - 0.012, N + splittN + 0.1, -6.0).oben(X + 0.02, 5.6, grund - 0.012, N + splittN + 0.1, PN + 0.02).netz(gr, mat('kies'));
  // Lavasplitt: flacher Haufen, in der Mitte 1 cm höher
  const f = flaechen(), n = 28, ring = (r, y) => Array.from({ length: n + 1 }, (_, i) => [L.x + Math.cos(i / n * 6.28319) * r, y, L.z + Math.sin(i / n * 6.28319) * r]);
  const a = ring(0.001, 0.170), b = ring(L.r * 0.7, 0.166), c = ring(L.r + 0.2, 0.145);
  [[a, b], [b, c]].forEach(([i, o]) => { for (let k = 0; k < n; k++) f.viereck(i[k], i[k + 1], o[k + 1], o[k]); });
  f.netz(gr, mat('lava'));

  TER.tritte.forEach(([x, z], i) => {            // Trittplatten 50 × 40 cm, leicht verdreht verlegt
    const m = flaechen().stein(-0.25, 0.25, 0.145, 0.185, -0.20, 0.20, 0.006, i * 0.7, i * 1.3).netz(gr, mat('stein-weiss'));
    m.position.set(x, 0, z); m.rotation.y = [0.02, -0.04, 0.05, 0.03, -0.10][i];
  });
}
function gitter(x0, x1, z0, z1, weite, hoehe) {  // Höhenfeld mit weichen Normalen
  const nx = Math.ceil((x1 - x0) / weite), nz = Math.ceil((z1 - z0) / weite), geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal, v = new THREE.Vector3(), e = 0.03;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, hoehe(x, z)); uv.setXY(i, x, z);
    v.set((hoehe(x - e, z) - hoehe(x + e, z)) / (2 * e), 1, (hoehe(x, z - e) - hoehe(x, z + e)) / (2 * e)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return { netz(eltern, material) { const m = new THREE.Mesh(geo, material); eltern.add(m); return m; } };
}

function westfassade(ctx, gr, B) {
  const A = DIM.aptX, H = DIM.H, SO = DIM.sockel, { z: [t0, t1], y: [u, o], glasX: GX } = TER.tuerWest, I = A + 0.30;
  const wand = (z0, z1) => { B(A, I, SO, H, z0, z1, 'putz'); B(A, I, 0, SO, z0, z1, 'beton'); };
  wand(TER.turm.unten[1], t0); wand(t1, -0.30);              // südlich davon beginnt das Eckstück der Südfassade
  B(A, I, o, H, t0, t1, 'putz');                 // Sturz
  B(A, I, 0, u - 0.03, t0, t1, 'beton');
  B(A - 0.02, I, u - 0.03, u, t0, t1, 'edelstahl');                       // Schwelle
  const R = (z0, z1, y0, y1, dx = 0) => B(GX - 0.03 - dx, GX + 0.03 - dx, y0, y1, z0, z1, 'rahmen'), m = (t0 + t1) / 2, b = 0.06;
  R(t0, t0 + b, u, o); R(t1 - b, t1, u, o); R(t0 + b, t1 - b, o - b, o); R(t0 + b, t1 - b, u, u + b);          // Rahmen, zwei gleiche Flügel
  R(m - 0.04, m + 0.04, u + b, o - b, 0.03);
  B(GX - 0.075, GX - 0.06, u + b, o - b, m - 0.035, m - 0.015, 'edelstahl');                 // Griffleiste, hell auf allen Fotos
  B(A + 0.05, A + 0.16, o - 0.11, o, t0, t1, 'rahmen');                   // Storenkasten
  const g = new THREE.Mesh(new THREE.PlaneGeometry(t1 - t0 - 2 * b, o - u - 2 * b), mat('glas'));
  g.rotation.y = -Math.PI / 2; g.position.set(GX, (u + o) / 2, m);
  g.name = 'glas-west'; g.userData.einzeln = true;                        // bleibt ein eigenes Netz: render/spiegel.js greift darauf zu
  gr.add(g);
  ctx.glas.push({ mesh: g, ebene: 'west' });
  raum(gr, I, I + 3, 0.01, H - 0.01, t0 - 1.2, t1 + 0.5, 'x0');
  const { z, y } = DIM.socketWest;
  B(A - 0.012, A, y - 0.04, y + 0.04, z - 0.04, z + 0.04, 'holz-weiss');
  B(A - 0.014, A - 0.012, y - 0.02, y + 0.02, z - 0.02, z + 0.02, 'schwarz-matt');
}

function reduit(B) {
  const [x0, x1, z0, z1] = TER.reduit, { x: [t0, t1], y: [u, o] } = TER.tuerReduit, H = DIM.H, SO = DIM.sockel, T = 0.15, i = z1 - T;
  const wand = (a, b, c, d) => { B(a, b, SO, H, c, d, 'putz'); B(a, b, 0, SO, c, d, 'beton'); };
  wand(x0, x1, z0, i); wand(x0, t0, i, z1); wand(t1, x1, i, z1);
  B(t0, t1, o, H, i, z1, 'putz'); B(t0, t1, 0, u, i, z1, 'beton');
  const v = z1 - 0.06, r = 0.045;                // Tür 6 cm in der Leibung: Zarge, Blatt, Drücker im Westen, Bänder im Osten
  B(t0, t0 + r, u, o, i, v + 0.02, 'tuer-grau'); B(t1 - r, t1, u, o, i, v + 0.02, 'tuer-grau'); B(t0 + r, t1 - r, o - r, o, i, v + 0.02, 'tuer-grau');
  B(t0 + r + 0.003, t1 - r - 0.003, u + 0.006, o - r - 0.003, i, v, 'tuer-grau');
  const dx = t0 + r + 0.06, dy = u + 1.02;
  B(dx - 0.02, dx + 0.02, dy - 0.12, dy + 0.05, v, v + 0.008, 'edelstahl');
  B(dx - 0.01, dx + 0.01, dy - 0.01, dy + 0.01, v + 0.008, v + 0.05, 'edelstahl');
  B(dx - 0.01, dx + 0.12, dy - 0.01, dy + 0.01, v + 0.04, v + 0.056, 'edelstahl');
  [u + 0.25, o - 0.30].forEach(y => B(t1 - r - 0.012, t1 - r + 0.012, y - 0.05, y + 0.05, v, v + 0.022, 'edelstahl'));
}

function turm(gr, B) {
  const { x: [x0, x1], unten: [a0, a1, ah], oben: [b0, b1, bh] } = TER.turm, v = 0.025, SO = DIM.sockel;
  B(x0, x1, SO, ah, a0, a1, 'putz'); B(x0, x1, 0, SO, a0, a1, 'beton');
  B(x0, x1, ah, bh, b0, b1, 'putz');
  B(x0 - v, x1 + v, bh - 0.02, bh + 0.02, b0 - v, b1 + v, 'verzinkt');    // Blechränder, auf den Fotos 09 und 10 hell
  B(x0 - v, x1 + v, ah - 0.02, ah + 0.02, a0 - v, b0, 'verzinkt');
  B(x0 - v, x0, ah - 0.02, ah + 0.02, b0, a1, 'verzinkt');
  stab(gr, [x0 + 0.12, 3.18, b1 - 0.02], [x0 + 0.12, 3.16, b1 + 0.24], 0.04, mat('verzinkt'), 12);              // Überlaufrohr
}

function gelaenderWestNord(gr) {
  const { wX: W, nZ: N, versatzZ: V, gelaender: G } = TER, hoch = { y0: 0.04, oben: G.blech, handlauf: G.handlauf };
  gelaender(gr, { achse: 'z', von: N, bis: V, fest: W, aussen: -1, pfosten: reihe(-2.83, 1.20, N + 0.1, V - 0.05), ...hoch });
  gelaender(gr, { achse: 'x', von: W, bis: DIM.aptX, fest: N, aussen: -1, pfosten: reihe(2.48, 1.185, W, DIM.aptX - 0.05), ...hoch });
  gelaender(gr, { achse: 'z', von: V, bis: DIM.railZ, fest: DIM.westX, aussen: -1, y0: DIM.rinneY, oben: DIM.railY, pfosten: reihe(1.10, 1.20, V, DIM.railZ), fuss: true });
  gelaender(gr, { achse: 'x', von: W, bis: DIM.westX, fest: V, aussen: 1, y0: DIM.rinneY, oben: DIM.railY, pfosten: [] });                // Versatz
}

// Gelenkarmmarkise, eingefahren: vorn das Ausfallprofil, hinten das Tuchrohr, dazwischen die gefalteten Arme (Fotos 09 und 13)
function markiseWest(gr, B) {
  const { x: [x0, x1], y: [y0, y1], z: [z0, z1] } = DIM.markiseWest, hell = 'holz-weiss', m = (z0 + z1) / 2;
  B(x0, x0 + 0.045, y0, y0 + 0.055, z0, z1, hell);
  B(x1 - 0.075, x1 - 0.02, y1 - 0.02, y1, z0, z1, 'verzinkt');             // Tragschiene
  stab(gr, [x1 - 0.05, y1 - 0.06, z0 + 0.04], [x1 - 0.05, y1 - 0.06, z1 - 0.04], 0.042, mat('decke'), 14);
  [[z0 + 0.35, m - 0.25], [z1 - 0.35, m + 0.25]].forEach(([a, b]) => {
    stab(gr, [x0 + 0.075, y0 + 0.03, a], [x0 + 0.095, y0 + 0.03, b], 0.016, mat(hell), 8);
    stab(gr, [x0 + 0.115, y0 + 0.03, a], [x0 + 0.095, y0 + 0.03, b], 0.016, mat(hell), 8);
  });
  [z0 + 0.35, m, z1 - 0.35].forEach(z => B(x0 + 0.05, x1, y0, y1, z - 0.02, z + 0.02, 'verzinkt'));             // Halter an der Decke
}
