// Offene Terrasse westlich und nördlich der Wohnung: Sitzplatz, Granitbänder, Kies, Bordstein, Begrünung als Fläche,
// Trittplatten, Westfassade mit Schiebetür, Reduit, Turm, Dach, Geländer West und Nord, Markise West.
// Masse in TER (masse.js), Herkunft: docs/TERRASSE-AUFBAU.md. Pflanzen, Töpfe, Feuerschale und Laternen: szene/moebel.js.
import * as THREE from 'three/webgpu';
import { DIM, TER, gruenY } from '../masse.js';
import { rng, smooth } from '../helfer.js';
import { mat } from '../material/index.js';
import { flaechen, quader, stab, verschmelze } from './bausteine.js';
import { WAND_OBEN, bau, dose, gruppeAn, raum, reihe } from './balkon.js';
import { dach } from './dach.js';
import { fensterfront } from './fenster.js';
import { gelaender } from './gelaender.js';

export function init(ctx) {
  const gr = bau;
  const B = (x0, x1, y0, y1, z0, z1, name, fase, kanten) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name), fase, kanten);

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
  B(TER.plattenW, A + 0.02, -0.30, 0.04, TER.plattenN, TER.versatzZ, 'beton');   // Betonplatte unter allem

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
  flaechen().oben(paveX, A + 0.02, paveY - 0.011, paveN, paveS).netz(gr, mat('kies'));

  // Granitbänder in Stücken von rund 2 m, 6 mm Fuge; das südliche läuft in der Ecke durch (Foto 06)
  const g = flaechen(), stueck = (a, b) => { const n = Math.max(1, Math.round((b - a) / 2)); return Array.from({ length: n }, (_, i) => [a + (b - a) * i / n, a + (b - a) * (i + 1) / n]); }, l = 0.003;
  TER.granit.forEach(([x0, x1, z0, z1]) => {
    if (x1 - x0 > z1 - z0) stueck(x0, x1).forEach(([a, b]) => g.stein(a + l, b - l, 0, granitY, z0, z1, 0.010, R() * 5, R() * 5));
    else stueck(z0, z1).forEach(([a, b]) => g.stein(x0, x1, 0, granitY, a + l, b - l, 0.010, R() * 5, R() * 5));
  });
  g.netz(gr, mat('granit'));

  flaechen().oben(kies.x[0], kies.x[1] + 0.02, kies.y, kies.z[0], kies.z[1]).netz(gr, mat('kies'));
  const bs = flaechen();                         // Bordstein, Stossfugen alle rund 2,9 m
  for (let i = 0; i < 3; i++) { const w = (TER.curbX - DIM.westX) / 3; bs.stein(DIM.westX + i * w + (i && 0.002), DIM.westX + (i + 1) * w - (i < 2 && 0.002), -0.02, curbY, curbZ[0], curbZ[1], 0.010); }
  bs.netz(gr, mat('beton'));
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
    y -= 0.045 * smooth(0.45, 0.75, kahl);
    // Rund um die Trittplatten steigt oder fällt der Bewuchs bis 6 mm unter ihre Oberkante. Voll bis 14 cm daneben, weil das Gitter 17 cm weit ist
    const nah = Math.max(...TER.tritte.map(t => 1 - smooth(0.14, 0.34, Math.hypot(Math.max(0, Math.abs(x - t[0]) - 0.25), Math.max(0, Math.abs(z - t[1]) - 0.20)))));
    return y + (TER.trittY - 0.006 - y) * nah;
  };
  gitter(W, X, N, S, 0.17, hoehe).netz(gr, mat('sedum'));
  gitter(X, O, N, PN, 0.17, hoehe).netz(gr, mat('sedum'));
  const grund = 0.150;
  flaechen().oben(W, O, 0.158, N, N + splittN + 0.12).netz(gr, mat('splitt-weiss'));
  flaechen().oben(W, X + 0.02, grund - 0.012, N + splittN + 0.1, -6.0).oben(X + 0.02, 5.6, grund - 0.012, N + splittN + 0.1, PN + 0.02).netz(gr, mat('kies'));
  // Lavasplitt: flacher Haufen, in der Mitte 1 cm höher
  const f = flaechen(), n = 28, ring = (r, y) => Array.from({ length: n + 1 }, (_, i) => [L.x + Math.cos(i / n * 6.28319) * r, y, L.z + Math.sin(i / n * 6.28319) * r]);
  const a = ring(0.001, 0.170), b = ring(L.r * 0.7, 0.166), c = ring(L.r + 0.2, 0.145);
  [[a, b], [b, c]].forEach(([i, o]) => { for (let k = 0; k < n; k++) f.viereck(i[k], i[k + 1], o[k + 1], o[k]); });
  f.netz(gr, mat('lava'));

  sedumpolster(gr, hoehe);

  TER.tritte.forEach(([x, z], i) => {            // Trittplatten 50 × 40 cm, leicht verdreht verlegt, in den Bewuchs eingesunken
    const m = flaechen().stein(-0.25, 0.25, TER.trittY - 0.04, TER.trittY, -0.20, 0.20, 0.006, i * 0.7, i * 1.3).netz(gr, mat('granit'));
    m.position.set(x, 0, z); m.rotation.y = [0.02, -0.04, 0.05, 0.03, -0.10][i];
  });
}
// Sedum wächst in flachen Polstern: niedrige Kuppen brechen die glatte Fläche dort auf, wo man vorbeigeht (Fotos 06, 09, 13)
function sedumpolster(gr, hoehe) {
  const R = rng(61), pos = [], nor = [], uv = [], idx = [], { wX: W, plantX: X, plantS: S, lava: L } = TER, n = 6;
  const ort = i => i < 190 ? [X - 0.06 - 0.9 * R() ** 2, S - 0.1 - R() * 7.4]                // am Granitband im Osten
    : i < 300 ? [W + 0.15 + R() * (X - W - 0.3), S - 0.06 - 0.8 * R() ** 2]                  // am Granitband im Süden
    : i < 420 ? [L.x - 1.7 + R() * 3.8, L.z + 0.6 + R() * 2.2] : i < 620 ? [W + 0.2 + R() * (X - W - 0.4), S - 0.3 - R() * 6.6] : amTritt(TER.tritte[i % 5]);
  const amTritt = ([x, z]) => {                  // am Rand einer Trittplatte: Diese Polster wachsen 1 bis 4 cm über ihre Kante
    const u = R() * 1.8, a = 0.02 + 0.03 * R(), s = R() < 0.5 ? -1 : 1;
    return u < 1 ? [x + (u - 0.5) * 0.5, z + s * (0.20 + a)] : [x + s * (0.25 + a), z + ((u - 1) / 0.8 - 0.5) * 0.4];
  };
  for (let i = 0; i < 710; i++) {
    const rand = i >= 620, [x, z] = ort(i), y = hoehe(x, z), r = rand ? 0.045 + 0.03 * R() : 0.06 + 0.08 * R(), h = rand ? 0.010 + 0.010 * R() : 0.014 + 0.020 * R(), w0 = R() * 6.28, k = pos.length / 3;
    if (x > X - r || z > S - r || TER.tritte.some(t => Math.abs(t[0] - x) < 0.25 + (rand ? 0.015 : r) && Math.abs(t[1] - z) < 0.2 + (rand ? 0.015 : r))) continue;
    if (!rand && y < gruenY(x, z) - 0.012) continue;
    pos.push(x, y + h, z); nor.push(0, 1, 0); uv.push(x, z);
    for (let j = 0; j < n; j++) {
      const w = w0 - j / n * 6.2832, q = r * (0.75 + 0.5 * R()), dx = Math.cos(w), dz = Math.sin(w), px = x + dx * q, pz = z + dz * q;
      pos.push(px, y - 0.012, pz); nor.push(dx * 0.6, 0.8, dz * 0.6); uv.push(px, pz); idx.push(k, k + 1 + j, k + 1 + (j + 1) % n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  gr.add(new THREE.Mesh(g, mat('sedum')));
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
  const A = DIM.aptX, H = DIM.H, SO = DIM.sockel, { z: [t0, t1], y: [u, o], glasX: GX } = TER.tuerWest, I = A + 0.30, T = 0.006;
  const wand = (z0, z1, k) => {                  // Putzkante an der Leibung rund, Sockel leicht zurück, darüber das Tropfprofil
    B(A, I, SO, o, z0, z1, 'putz', 0.012, k); B(A, I, o, WAND_OBEN, z0, z1, 'putz');
    B(A + T, I, 0, SO, z0, z1, 'beton', 0.006, k); B(A - 0.005, A + 0.02, SO - 0.003, SO + 0.003, z0, z1, 'verzinkt');
  };
  wand(TER.turm.unten[1], t0, ['x0z1']); wand(t1, -0.30, ['x0z0']);       // südlich davon beginnt das Eckstück der Südfassade
  B(A, I, o, WAND_OBEN, t0, t1, 'putz', 0.012, ['x0y0']);                 // Sturz
  B(A + 0.013, I, SO, WAND_OBEN - 0.001, TER.turm.unten[1], t0 - 0.015, 'putz'); B(A + 0.013, I, SO, WAND_OBEN - 0.001, t1 + 0.015, -0.2, 'putz');        // Kern hinter den Stössen
  B(A + 0.013, I, o + 0.013, WAND_OBEN - 0.001, t0 - 0.1, t1 + 0.1, 'putz');
  B(A, I, 0, u - 0.012, t0, t1, 'beton');
  const m = (t0 + t1) / 2, b = 0.09, f = 0.07, g0 = [t0 + b, t1 - b, u + 0.06, o - f];      // zwei gleiche Flügel
  const K = (s0, s1, y0, y1, d0, d1, name, fase) => B(GX - d1, GX - d0, y0, y1, s0, s1, name, fase);
  fensterfront(K, { s: [t0, t1], y: [u, o], glas: g0, pfosten: [m], griff: 0, tief: GX - A });
  K(m - 0.029, m - 0.012, g0[2], g0[3], 0.024, 0.034, 'edelstahl', 0.003);                    // blanke Leiste am Flügel, hell auf allen Fotos
  const g = new THREE.Mesh(new THREE.PlaneGeometry(g0[1] - g0[0], g0[3] - g0[2]), mat('glas'));
  g.rotation.y = -Math.PI / 2; g.position.set(GX, (g0[2] + g0[3]) / 2, m);
  g.name = 'glas-west'; g.userData.einzeln = true;                        // bleibt ein eigenes Netz: render/spiegel.js greift darauf zu
  gr.add(g);
  ctx.glas.push({ mesh: g, ebene: 'west' });
  raum(gr, I, I + 3, 0.01, H - 0.01, t0 - 1.2, t1 + 0.5, 'x0');
  const { z, y } = DIM.socketWest;
  dose(gruppeAn(gr, A, y, z, -Math.PI / 2));
}

function reduit(B) {
  const [x0, x1, z0, z1] = TER.reduit, { x: [t0, t1], y: [u, o] } = TER.tuerReduit, H = WAND_OBEN, SO = DIM.sockel, T = 0.15, i = z1 - T, s = 0.006;
  B(x0, x1, SO, H, z0, i, 'putz'); B(x0 + s, x1, 0, SO, z0, i, 'beton');                      // Baukörper; Sockel zurückgesetzt, Kanten rund
  [[x0, t0, ['x0z1', 'x1z1'], s], [t1, x1, ['x0z1'], 0]].forEach(([a, b, k, w]) => {
    B(a, b, SO, o, i, z1, 'putz', 0.012, k); B(a, b, o, H, i, z1, 'putz', w && 0.012, ['x0z1']); B(a + w, b, 0, SO, i, z1 - s, 'beton', 0.006, k);
    B(a - 0.005, b, SO - 0.003, SO + 0.003, z1 - 0.03, z1 + 0.005, 'verzinkt');
  });
  B(x0 - 0.005, x0 + 0.02, SO - 0.003, SO + 0.003, z0, z1, 'verzinkt');
  B(t0, t1, o, H, i, z1, 'putz', 0.012, ['y0z1']); B(t0, t1, 0, u - 0.010, i, z1, 'beton');
  const v = z1 - 0.06, r = 0.045;                // Tür 6 cm in der Leibung: Zarge, Blatt, Drücker im Westen, Bänder im Osten
  B(t0, t0 + r, u, o, i, v + 0.02, 'tuer-grau', 0.003); B(t1 - r, t1, u, o, i, v + 0.02, 'tuer-grau', 0.003); B(t0 + r, t1 - r, o - r, o, i, v + 0.02, 'tuer-grau', 0.003);
  B(t0 + r, t1 - r, u, o - r, i, v - 0.012, 'schwarz-matt'); B(t0, t1, u - 0.012, u, v - 0.02, z1 + 0.010, 'edelstahl', 0.003);     // Falzdichtung, Schwelle
  B(t0 + r + 0.003, t1 - r - 0.003, u + 0.006, o - r - 0.003, i, v, 'tuer-grau', 0.003);
  const dx = t0 + r + 0.06, dy = u + 1.02;
  B(dx - 0.02, dx + 0.02, dy - 0.12, dy + 0.05, v, v + 0.008, 'edelstahl', 0.003);
  B(dx - 0.01, dx + 0.01, dy - 0.01, dy + 0.01, v + 0.008, v + 0.05, 'edelstahl');
  B(dx - 0.01, dx + 0.12, dy - 0.01, dy + 0.01, v + 0.04, v + 0.056, 'edelstahl', 0.004);
  [u + 0.25, o - 0.30].forEach(y => B(t1 - r - 0.012, t1 - r + 0.012, y - 0.05, y + 0.05, v, v + 0.022, 'edelstahl', 0.003));
}

function turm(gr, B) {
  const { x: [x0, x1], unten: [a0, a1, ah], oben: [b0, b1, bh] } = TER.turm, v = 0.025, SO = DIM.sockel;
  B(x0, x1, SO, ah, a0, a1, 'putz', 0.012, ['x0z0']); B(x0 + 0.006, x1, 0, SO, a0 + 0.006, a1, 'beton');
  B(x0 - 0.005, x0 + 0.02, SO - 0.003, SO + 0.003, a0 - 0.005, a1, 'verzinkt');
  B(x0, x1, ah, bh, b0, b1, 'putz', 0.012, ['x0z0', 'x0z1']);
  B(x0 - v, x1 + v, bh - 0.02, bh + 0.02, b0 - v, b1 + v, 'verzinkt', 0.004);    // Blechränder, auf den Fotos 09 und 10 hell
  B(x0 - v, x1 + v, ah - 0.02, ah + 0.02, a0 - v, b0, 'verzinkt', 0.004);
  B(x0 - v, x0, ah - 0.02, ah + 0.02, b0, a1, 'verzinkt');
  stab(gr, [x0 + 0.12, 3.18, b1 - 0.02], [x0 + 0.12, 3.16, b1 + 0.24], 0.04, mat('verzinkt'), 12);              // Überlaufrohr
}

function gelaenderWestNord(gr) {
  const { wX: W, nZ: N, versatzZ: V, gelaender: G } = TER, hoch = { y0: 0.04, oben: G.blech, handlauf: G.handlauf };
  gelaender(gr, { achse: 'z', von: N, bis: V, fest: W, aussen: -1, zu: 0.30, pfosten: reihe(-2.83, 1.20, N + 0.1, V - 0.05), ...hoch });
  gelaender(gr, { achse: 'x', von: W, bis: DIM.aptX, fest: N, aussen: -1, pfosten: reihe(2.48, 1.185, W, DIM.aptX - 0.05), ...hoch });
  gelaender(gr, { achse: 'z', von: V, bis: DIM.railZ, fest: DIM.westX, aussen: -1, y0: DIM.rinneY, oben: DIM.railY, pfosten: reihe(1.10, 1.20, V, DIM.railZ), fuss: true });
  gelaender(gr, { achse: 'x', von: W, bis: DIM.westX, fest: V, aussen: 1, y0: DIM.rinneY, oben: DIM.railY, pfosten: [] });                // Versatz
}

// Gelenkarmmarkise, eingefahren, unter der Dachkante (Fotos 09, 10 und 13): vorn oben das Ausfallprofil über die ganze Länge, darunter
// die zwei gefalteten Arme, dahinter Tuchrohr und Vierkantrohr; drei Konsolen hängen sie an die Decke
function markiseWest(gr, B) {
  const { x: [x0, x1], y: [y0, y1], z: [z0, z1] } = DIM.markiseWest, hell = 'holz-weiss', m = (z0 + z1) / 2;
  B(x0, x0 + 0.050, y1 - 0.050, y1, z0, z1, hell, 0.006);                 // Ausfallprofil
  B(x1 - 0.045, x1 - 0.010, y0 + 0.010, y0 + 0.045, z0, z1, 'verzinkt', 0.003);              // Vierkantrohr
  stab(gr, [x1 - 0.045, y1 - 0.045, z0 + 0.03], [x1 - 0.045, y1 - 0.045, z1 - 0.03], 0.040, mat('decke'), 14);           // Tuch
  [[z0 - 0.012, z0], [z1, z1 + 0.012]].forEach(([a, b]) => B(x0 - 0.004, x1, y0 + 0.004, y1 + 0.004, a, b, hell, 0.003));         // Endplatten
  [[z0 + 0.42, m - 0.32], [z1 - 0.42, m + 0.32]].forEach(([a, b]) => {
    const s = Math.sign(b - a);
    B(x0 + 0.012, x0 + 0.050, y0 + 0.022, y0 + 0.070, Math.min(a, b), Math.max(a, b), hell, 0.008);                  // Unterarm
    B(x0 + 0.056, x0 + 0.090, y0 + 0.022, y0 + 0.066, Math.min(a, b), Math.max(a, b), hell, 0.008);                  // Oberarm dahinter
    B(x0 + 0.010, x0 + 0.094, y0 + 0.016, y0 + 0.076, b - 0.035, b + 0.035, 'verzinkt', 0.006);                      // Ellbogen
    B(x0 + 0.050, x1 - 0.008, y0 + 0.006, y0 + 0.074, a - s * 0.10, a, hell, 0.006);                                 // Schulterlager am Vierkantrohr
    B(x0 + 0.018, x0 + 0.040, y0 + 0.060, y1 - 0.045, b - s * 0.14 - 0.012, b - s * 0.14 + 0.012, 'verzinkt', 0.002);                 // Gelenk zum Ausfallprofil
  });
  [z0 + 0.70, m, z1 - 0.70].forEach(z => {                                // Konsolen: Platte an der Decke, Arm hinter dem Tuch hinunter zum Vierkantrohr
    B(x1 - 0.10, x1 + 0.05, DIM.H - 0.010, DIM.H, z - 0.06, z + 0.06, 'verzinkt', 0.002);
    B(x1, x1 + 0.014, y0, DIM.H - 0.008, z - 0.035, z + 0.035, 'verzinkt', 0.003);
    B(x1 - 0.055, x1 + 0.014, y0, y0 + 0.010, z - 0.035, z + 0.035, 'verzinkt', 0.002);
  });
  stab(gr, [x0 + 0.03, y0 + 0.03, z0 - 0.022], [x0 + 0.03, y0 - 0.055, z0 - 0.022], 0.006, mat('verzinkt'), 6);         // Öse für die Kurbel
}
