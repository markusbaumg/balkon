// Offene Terrasse westlich und nördlich der Wohnung: Sitzplatz, Betonbänder, Splitt, Bordstein, Begrünung als Fläche,
// Steingarten, Trittplatten, Westfassade mit Tür zur Terrasse, Reduit, Turm, Dach, Geländer West und Nord, Markise West.
// Masse in TER (masse.js), Herkunft: docs/TERRASSE-AUFBAU.md. Pflanzen, Töpfe, Feuerschale und Laternen: szene/moebel.js.
import * as THREE from 'three/webgpu';
import { DIM, TER, gruenY, kiesAbstand, quadratAbstand, sedumWaechst, trittAbstand } from '../masse.js';
import { rng, smooth } from '../helfer.js';
import { mat } from '../material/index.js';
import { flaechen, quader, stab, verschmelze } from './bausteine.js';
import { WAND_OBEN, bau, dose, gruppeAn, raum, reihe } from './balkon.js';
import { dach } from './dach.js';
import { fensterfront } from './fenster.js';
import { gelaender } from './gelaender.js';
import { latte } from './moebel/werkzeug.js';

export function init(ctx) {
  const gr = bau;
  const B = (x0, x1, y0, y1, z0, z1, name, fase, kanten) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name), fase, kanten);

  belaege(gr, B);
  begruenung(gr);
  steingarten(gr);
  westfassade(ctx, gr, B);
  reduit(B);
  turm(gr, B);
  dach(gr);
  gelaenderWestNord(gr);
  markiseWest(gr, B);
  verschmelze(gr);                               // Balkon und Terrasse zusammen: ein Zeichenaufruf je Material; das Glas bleibt einzeln
}

function belaege(gr, B) {
  const { paveX, paveN, paveS, paveY, granitY, curbZ, curbY, kies, reduit: RD, stein: [bx, lz], rost } = TER, A = DIM.aptX, R = rng(5);
  B(TER.plattenW, A + 0.02, -0.30, 0.04, TER.plattenN, TER.versatzZ, 'beton');   // Betonplatte unter allem

  // Sitzplatz: Betonplatten 25 × 50 cm im Läuferverband, lange Seite in z, 2 mm Fuge über dunklem Grund (w36). Beim Reduit sind sie zugeschnitten
  const pl = flaechen(), fuge = 0.001;
  const platte = (x0, x1, z0, z1) => { if (x1 - x0 > 0.03 && z1 - z0 > 0.03) pl.stein(x0 + fuge, x1 - fuge, paveY - 0.006, paveY + (R() - 0.5) * 0.002, z0 + fuge, z1 - fuge, 0.006, R() * 7, R() * 7); };
  for (let i = 0; i < Math.round((A - paveX) / bx); i++) for (let k = -1; k < 17; k++) {
    const x0 = paveX + i * bx, x1 = x0 + bx, z0 = Math.max(paveN + (k + (i % 2) / 2) * lz, paveN), z1 = Math.min(paveN + (k + 1 + (i % 2) / 2) * lz, paveS);
    if (x1 < RD[0] || z0 > RD[3]) { platte(x0, x1, z0, z1); continue; }
    platte(x0, RD[0], z0, Math.min(z1, RD[3])); platte(x0, x1, RD[3], z1);
  }
  pl.netz(gr, mat('pflaster'));
  flaechen().oben(paveX, A + 0.02, paveY - 0.011, paveN, paveS).netz(gr, mat('schwarz-rau'));
  einlaufrost(gr, rost, paveY);

  // Betonbänder in Stücken von 1,50 m, 5 mm Fuge (w37)
  const g = flaechen(), l = 0.0025;
  TER.band.forEach(([x0, x1, z0, z1], n) => {
    const laengs = x1 - x0 > z1 - z0, k = [laengs ? x0 : z0, ...TER.bandFugen[n], laengs ? x1 : z1];
    for (let i = 0; i + 1 < k.length; i++) {
      if (laengs) g.stein(k[i] + l, k[i + 1] - l, 0, granitY, z0, z1, 0.010, R() * 5, R() * 5);
      else g.stein(x0, x1, 0, granitY, k[i] + l, k[i + 1] - l, 0.010, R() * 5, R() * 5);
      if (!i) continue;                          // dunkler Grund der Fuge, 1 cm zurückgesetzt
      if (laengs) B(k[i] - l, k[i] + l, 0.05, granitY - 0.014, z0 + 0.01, z1 - 0.01, 'schwarz-rau'); else B(x0 + 0.01, x1 - 0.01, 0.05, granitY - 0.014, k[i] - l, k[i] + l, 'schwarz-rau');
    }
  });
  g.netz(gr, mat('waschbeton'));

  flaechen().oben(kies.x[0], kies.x[1] + 0.02, kies.y, kies.z[0], kies.z[1])            // dunkler Splitt vor dem Bordstein, im Westen bis ans hohe Geländer
    .oben(TER.wX, kies.x[0], kies.y, kies.z[0], TER.versatzZ).netz(gr, mat('kies'));
  const bs = flaechen();                         // Bordstein, Stossfugen alle rund 2,9 m
  for (let i = 0; i < 3; i++) { const w = (TER.curbX - DIM.westX) / 3; bs.stein(DIM.westX + i * w + (i && 0.002), DIM.westX + (i + 1) * w - (i < 2 && 0.002), -0.02, curbY, curbZ[0], curbZ[1], 0.010); }
  bs.netz(gr, mat('bordstein'));
}
function einlaufrost(gr, [x, z, b, l], y) {      // heller Rahmen mit Gitter über dem dunklen Schacht (w10, w12)
  const x0 = x - b / 2, x1 = x + b / 2, z0 = z - l / 2, z1 = z + l / 2, r = 0.010, f = flaechen(), h = y + 0.005, streif = (a, c, d, e) => f.oben(a, c, h, d, e);
  flaechen().oben(x0, x1, y + 0.002, z0, z1).netz(gr, mat('schwarz-matt'));
  streif(x0, x1, z0, z0 + r); streif(x0, x1, z1 - r, z1); streif(x0, x0 + r, z0 + r, z1 - r); streif(x1 - r, x1, z0 + r, z1 - r);
  [1, 2].forEach(i => { const m = x0 + b * i / 3; streif(m - 0.003, m + 0.003, z0 + r, z1 - r); });
  [1, 2, 3].forEach(i => { const m = z0 + l * i / 4; streif(x0 + r, x1 - r, m - 0.003, m + 0.003); });
  f.netz(gr, mat('verzinkt'));
}

/* Begrünung: gewellte Fläche nach gruenY(x, z). Unter dem Kiesfeld und der Erde am Nordgeländer taucht sie weg, sonst schliesst sie überall,
   auch bis an den Fuss der Feuerschale. */
function begruenung(gr) {
  const { wX: W, nZ: N, plantX: X, plantS: S, plantN: PN, nordstreifen: NS, trittA } = TER;
  const hoehe = (x, z) => {
    let y = gruenY(x, z);
    y -= 0.07 * (1 - smooth(-0.12, 0.03, kiesAbstand(x, z)));
    y -= 0.05 * smooth(-0.10, 0.06, x - NS.x0 - 0.06 * Math.sin(z * 7)) * smooth(0.06, -0.08, z - NS.z1);
    // Rund um die Trittplatten steigt oder fällt der Bewuchs bis 6 mm unter ihre Oberkante. Voll bis 14 cm daneben, weil das Gitter 17 cm weit ist
    return y + (TER.trittY - 0.006 - y) * (1 - smooth(0.14, 0.34, trittAbstand(x, z)));
  };
  gitter(W, X, N, S, 0.17, hoehe, (x, z) => kiesAbstand(x, z) > -0.10).netz(gr, mat('sedum'));
  gitter(X, 4.10, -8.90, PN, 0.11, hoehe, (x, z) => kiesAbstand(x, z) > -0.10).netz(gr, mat('sedum'));          // Zwickel hinter der Laterne

  sedumpolster(gr, hoehe);

  TER.tritte.forEach(([x, z, grad], i) => {      // Trittplatten, in den Bewuchs eingesunken
    const a = trittA / 2, m = flaechen().stein(-a, a, TER.trittY - 0.04, TER.trittY, -a, a, 0.005, i * 0.7, i * 1.3).netz(gr, mat('waschbeton'));
    m.position.set(x, 0, z); m.rotation.y = grad * Math.PI / 180;
  });
}

// Steingarten: Flusskiesel als leicht gewölbtes Feld mit losen Steinen am Rand, vier Granitscheiben, dunkle Platten beim Turm. Darunter und
// am Nordgeländer liegt Erde; das niedrige Gras darauf setzt moebel/nordstreifen.js.
function steingarten(gr) {
  const { nZ: N, plantN: PN, kiesY, nordstreifen: NS, dunkel: [dx0, dx1, dz0, dz1], dunkelY } = TER, erde = 0.158, R = rng(29);
  flaechen().oben(NS.x0 - 0.25, dx1, erde, N, -9.0).netz(gr, mat('erde'));
  const hoehe = (x, z) => kiesY - 0.055 + 0.055 * (1 - smooth(-0.13, 0.05, kiesAbstand(x, z))) + 0.004 * Math.sin(x * 5.3) * Math.sin(z * 7.1);
  gitter(NS.x0 - 0.15, dx0, -9.90, PN, 0.11, hoehe, (x, z) => kiesAbstand(x, z) < 0.10).netz(gr, mat('flusskiesel'));

  // Einzelne Steine, wo das Feld in Erde und Bewuchs übergeht: kleine Kuppen. Jeder zeigt einen kleinen Ausschnitt aus einem hellen
  // Kiesel des Bilds; die Orte nennt tools/steintexturen.js
  const orte = [[0.375, 0.7902], [0.429, 0.7655], [0.6429, 0.5406], [0.7838, 0.4395], [0.8998, 0.2346], [0.8586, 0.4806], [0.6649, 0.065], [0.7421, 0.178], [0.2384, 0.8449], [0.0841, 0.7827], [0.8696, 0.809], [0.9453, 0.8086], [0.1518, 0.3632],
    [0.8633, 0.7289], [0.5431, 0.4482], [0.2554, 0.4204], [0.0839, 0.2149], [0.6798, 0.9864], [0.5331, 0.5455], [0.9721, 0.0838], [0.6027, 0.4827], [0.1316, 0.7773], [0.735, 0.269], [0.5816, 0.4625]], KACHEL = 1.1;             // Kachel von «flusskiesel» in material/index.js
  const kuppen = [];
  for (let i = 0; i < 1500 && kuppen.length < 120; i++) {
    const x = 3.15 + R() * 3.75, z = -9.90 + R() * 1.45, d = kiesAbstand(x, z), a = 0.017 + 0.016 * R();
    if (d < -0.06 || d > 0.02 + 0.08 * R() * R() || z > PN - a || x > dx0 - a || trittAbstand(x, z) < a || kuppen.some(k => Math.hypot(k.x - x, k.z - z) < (k.r + a) * 0.85)) continue;
    const grund = Math.max(hoehe(x, z), d > -0.02 ? sedumWaechst(x, z) ? gruenY(x, z) : erde : 0);
    kuppen.push({ x, y: grund - 0.004, z, r: a, b: a * (0.65 + 0.3 * R()), h: a * (0.7 + 0.35 * R()), w: R() * 6.28, uv: orte[i % orte.length].map(v => v * KACHEL) });
  }
  steine(gr, kuppen);

  // Granitscheiben mit kleiner Fase
  const f = flaechen(), n = 24, r = TER.scheibeR, y = TER.scheibeY, k = 0.006;
  TER.scheiben.forEach(([mx, mz], s) => {
    const p = (i, q, h) => { const w = i / n * 2 * Math.PI; return [mx + Math.sin(w) * q, h, mz + Math.cos(w) * q]; };
    for (let i = 0; i < n; i += 2) f.viereck([mx, y, mz], p(i, r - k, y), p(i + 1, r - k, y), p(i + 2, r - k, y), s * 0.7, s * 0.4);
    for (let i = 0; i < n; i++) { f.viereck(p(i, r, y - k), p(i + 1, r, y - k), p(i + 1, r - k, y), p(i, r - k, y)); f.viereck(p(i, r, y - 0.03), p(i + 1, r, y - 0.03), p(i + 1, r, y - k), p(i, r, y - k)); }
  });
  f.netz(gr, mat('granit'));

  // Platten beim Turm (w31, w22): im Westen eine Reihe zu 40 cm, daneben zwei zu 50 cm. Nur die zwei nordwestlichen sind dunkel und glatt, die
  // anderen verwitterter Beton. Im Süden laufen sie bis an das Betonband und unter das Reduit
  const neu = flaechen(), alt = flaechen(), breit = [-9.54, -9.015];
  [[dx0, 7.315, [-9.725, -9.33, -8.925]], [7.315, 7.82, breit], [7.82, dx1, breit]].forEach(([x0, x1, fugen], reihe) => [dz0, ...fugen, dz1].forEach((z0, i, z) => {
    if (i + 1 < z.length) (!reihe && i < 2 ? neu : alt).stein(x0 + 0.002, x1 - 0.002, dunkelY - 0.03, dunkelY + (R() - 0.5) * 0.004, z0 + 0.002, z[i + 1] - 0.002, 0.004, R() * 5, R() * 5);
  }));
  neu.netz(gr, mat('beton-dunkel')); alt.netz(gr, mat('beton-alt'));
  flaechen().oben(dx0, dx1, dunkelY - 0.011, dz0, dz1).netz(gr, mat('schwarz-rau'));
}
function steine(gr, liste) {                     // Kuppen aus Spitze und zwei Ringen zu fünf Punkten, rund schattiert
  const pos = [], nor = [], uv = [], idx = [], n = 5;
  for (const s of liste) {
    const k = pos.length / 3, c = Math.cos(s.w), q = Math.sin(s.w);
    pos.push(s.x, s.y + s.h, s.z); nor.push(0, 1, 0); uv.push(...s.uv);
    [[0.72, 0.68, 0.66], [1, 0, 0.95]].forEach(([weit, hoch, quer], ring) => {
      for (let j = 0; j < n; j++) {
        const w = -(j + ring / 2) / n * 6.2832, u = Math.cos(w) * s.r * weit, v = Math.sin(w) * s.b * weit, dx = u * c - v * q, dz = u * q + v * c, l = Math.hypot(dx, dz) / quer, e = k + 1 + j, f = k + 1 + (j + 1) % n;
        pos.push(s.x + dx, s.y + s.h * hoch, s.z + dz); nor.push(dx / l, Math.sqrt(1 - quer * quer), dz / l); uv.push(s.uv[0] + dx * 0.25, s.uv[1] + dz * 0.25);
        if (ring) idx.push(e, e + n, f, f, e + n, f + n); else idx.push(k, e, f);
      }
    });
  }
  netzAus(gr, pos, nor, uv, idx, 'flusskiesel');
}
// Sedum wächst in flachen Polstern: niedrige Kuppen brechen die glatte Fläche dort auf, wo man vorbeigeht (Fotos 06, 09, 13)
function sedumpolster(gr, hoehe) {
  const R = rng(61), pos = [], nor = [], uv = [], idx = [], { wX: W, plantX: X, plantS: S, feuer: F, tritte: T, trittA } = TER, n = 6;
  const amTritt = ([x, z, grad]) => {            // am Rand einer Trittplatte: Diese Polster wachsen 1 bis 4 cm über ihre Kante
    const w = grad * Math.PI / 180, quer = trittA / 2 + 0.02 + 0.03 * R(), a = (R() < 0.5 ? -1 : 1) * quer, b = (R() - 0.5) * trittA, [u, v] = R() < 0.5 ? [a, b] : [b, a];
    return [x + u * Math.cos(w) + v * Math.sin(w), z - u * Math.sin(w) + v * Math.cos(w)];
  };
  const ort = i => i < 190 ? [X - 0.06 - 0.9 * R() ** 2, S - 0.1 - R() * 7.4]                // am Betonband im Osten
    : i < 300 ? [W + 0.15 + R() * (X - W - 0.3), S - 0.06 - 0.8 * R() ** 2]                  // am Betonband im Süden
    : i < 420 ? [F[0] - 1.5 + R() * 3.4, F[2] - 0.9 + R() * 2.6] : i < 620 ? [W + 0.2 + R() * (X - W - 0.4), S - 0.3 - R() * 6.6] : amTritt(T[i % T.length]);
  for (let i = 0; i < 710; i++) {
    const rand = i >= 620, [x, z] = ort(i), y = hoehe(x, z), r = rand ? 0.045 + 0.03 * R() : 0.06 + 0.08 * R(), h = rand ? 0.010 + 0.010 * R() : 0.014 + 0.020 * R(), w0 = R() * 6.28, k = pos.length / 3;
    if (x > X - r || z > S - r || trittAbstand(x, z) < (rand ? 0.015 : r) || quadratAbstand(x, z, F[0], F[2], TER.schale.fuss, TER.schale.dreh) < 0) continue;
    if (!rand && y < gruenY(x, z) - 0.012) continue;
    pos.push(x, y + h, z); nor.push(0, 1, 0); uv.push(x, z);
    for (let j = 0; j < n; j++) {
      const w = w0 - j / n * 6.2832, q = r * (0.75 + 0.5 * R()), dx = Math.cos(w), dz = Math.sin(w), px = x + dx * q, pz = z + dz * q;
      pos.push(px, y - 0.012, pz); nor.push(dx * 0.6, 0.8, dz * 0.6); uv.push(px, pz); idx.push(k, k + 1 + j, k + 1 + (j + 1) % n);
    }
  }
  netzAus(gr, pos, nor, uv, idx, 'sedum');
}
function netzAus(gr, pos, nor, uv, idx, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  gr.add(new THREE.Mesh(g, mat(name)));
}
function gitter(x0, x1, z0, z1, weite, hoehe, zeigt) {                   // Höhenfeld mit weichen Normalen. zeigt(x, z): Vierecke, an deren Ecken es nirgends gilt, fallen weg
  const nx = Math.ceil((x1 - x0) / weite), nz = Math.ceil((z1 - z0) / weite), geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal, v = new THREE.Vector3(), e = 0.03;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, hoehe(x, z)); uv.setXY(i, x, z);
    v.set((hoehe(x - e, z) - hoehe(x + e, z)) / (2 * e), 1, (hoehe(x, z - e) - hoehe(x, z + e)) / (2 * e)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  if (zeigt) {
    const alt = geo.index.array, neu = [], da = Array.from({ length: p.count }, (_, i) => zeigt(p.getX(i), p.getZ(i)));
    for (let i = 0; i < alt.length; i += 6) { const q = [...alt.slice(i, i + 6)]; if (q.some(k => da[k])) neu.push(...q); }
    geo.setIndex(neu);
  }
  return { netz(eltern, material) { const m = new THREE.Mesh(geo, material); eltern.add(m); return m; } };
}

function westfassade(ctx, gr, B) {                 // SO: Oberkante des Sockels, 12 cm über den Platten (w19, w32, w33)
  const A = DIM.aptX, H = DIM.H, SO = 0.21, { z: [t0, t1], y: [u, o], glasX: GX, licht: [l0, l1], pfosten } = TER.tuerWest, I = A + 0.30, T = 0.006;
  const wand = (z0, z1, k) => {                  // Putzkante an der Leibung rund, Sockel leicht zurück, darüber das Tropfprofil
    B(A, I, SO, o, z0, z1, 'putz', 0.012, k); B(A, I, o, WAND_OBEN, z0, z1, 'putz');
    B(A + T, I, 0, SO, z0, z1, 'beton', 0.006, k); B(A - 0.005, A + 0.02, SO - 0.003, SO + 0.003, z0, z1, 'verzinkt');
  };
  wand(TER.turm.unten[1], t0, ['x0z1']); wand(t1, -0.30, ['x0z0']);       // südlich davon beginnt das Eckstück der Südfassade
  B(A - 0.001, A + 0.03, 0, SO, -0.30, -0.012, 'beton'); B(A - 0.005, A + 0.02, SO - 0.003, SO + 0.003, -0.30, 0.004, 'verzinkt');            // sein Sockel ist niedriger: Auf der Westseite deckt ihn dieses Stück
  B(A, I, o, WAND_OBEN, t0, t1, 'putz', 0.012, ['x0y0']);                 // Sturz
  B(A + 0.013, I, SO, WAND_OBEN - 0.001, TER.turm.unten[1], t0 - 0.015, 'putz'); B(A + 0.013, I, SO, WAND_OBEN - 0.001, t1 + 0.015, -0.2, 'putz');        // Kern hinter den Stössen
  B(A + 0.013, I, o + 0.013, WAND_OBEN - 0.001, t0 - 0.1, t1 + 0.1, 'putz');
  B(GX - 0.05, I, 0, u - 0.012, t0, t1, 'beton');
  // Die Platten laufen in die Leibung hinein bis zur hellen Schwelle, 8 cm hoch (w19, w32)
  const boden = flaechen(), y = TER.paveY;
  for (let z = t0; z < t1 - 0.01; z += 0.5) boden.stein(A, GX - 0.05, y - 0.012, y, z + 0.003, Math.min(z + 0.5, t1) - 0.003, 0.006, z, 0);
  boden.netz(gr, mat('pflaster')); B(A - 0.01, GX - 0.05, 0, y - 0.010, t0, t1, 'beton');
  B(GX - 0.062, GX - 0.045, y - 0.01, u - 0.020, t0, t1, 'edelstahl');
  const g0 = [l0, l1, u + 0.06, o - 0.07];
  const K = (s0, s1, y0, y1, d0, d1, name, fase) => B(GX - d1, GX - d0, y0, y1, s0, s1, name, fase);
  fensterfront(K, { s: [t0, t1], y: [u, o], glas: g0, pfosten: [pfosten], tuer: [0], blech: 0.060, fuss: y, stange: t0 + 0.050 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(g0[1] - g0[0], g0[3] - g0[2]), mat('glas'));
  g.rotation.y = -Math.PI / 2; g.position.set(GX, (g0[2] + g0[3]) / 2, (l0 + l1) / 2);
  g.name = 'glas-west'; g.userData.einzeln = true;                        // bleibt ein eigenes Netz: render/spiegel.js greift darauf zu
  gr.add(g);
  ctx.glas.push({ mesh: g, ebene: 'west' });
  raum(gr, I, I + 3, 0.01, H - 0.01, t0 - 1.2, t1 + 0.5, 'x0');
  dose(gruppeAn(gr, A, DIM.socketWest.y, DIM.socketWest.z, -Math.PI / 2));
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
  const by = TER.paveY + 0.16, vor = 0.004;      // Blechstreifen am Wandfuss, 16 cm über den Platten, mit Nieten alle 35 cm (w09)
  B(x0 - vor, x0 + 0.01, 0.02, by, TER.paveN, z1 + vor, 'stahl', 0.002); [[x0 - vor, t0], [t1, x1]].forEach(([a, b]) => B(a, b, 0.02, by, z1 - 0.01, z1 + vor, 'stahl', 0.002));
  const niete = flaechen(), e = 0.005;
  for (let z = z1 - 0.12; z > TER.paveN; z -= 0.35) niete.viereck([x0 - vor - 0.001, by - 0.035 - e, z - e], [x0 - vor - 0.001, by - 0.035 - e, z + e], [x0 - vor - 0.001, by - 0.035 + e, z + e], [x0 - vor - 0.001, by - 0.035 + e, z - e]);
  niete.netz(bau, mat('verzinkt'));
  const v = z1 - 0.015, r = 0.055;               // Tür bündig mit der Wand (w32, w33): Zarge, Blatt, Drücker im Westen, Bänder im Osten
  B(t0, t0 + r, u, o, i, v + 0.02, 'tuer-putz', 0.003); B(t1 - r, t1, u, o, i, v + 0.02, 'tuer-putz', 0.003); B(t0 + r, t1 - r, o - r, o, i, v + 0.02, 'tuer-putz', 0.003);
  B(t0 + r, t1 - r, u, o - r, i, v - 0.012, 'schwarz-matt'); B(t0, t1, u - 0.012, u, v - 0.02, z1 + 0.010, 'edelstahl', 0.003);     // Falzdichtung, Schwelle
  B(t0 + r + 0.003, t1 - r - 0.003, u + 0.006, o - r - 0.003, i, v, 'tuer-putz', 0.003);
  const dx = t0 + r + 0.06, dy = u + 1.02;
  B(dx - 0.02, dx + 0.02, dy - 0.12, dy + 0.05, v, v + 0.008, 'edelstahl', 0.003);
  B(dx - 0.01, dx + 0.01, dy - 0.01, dy + 0.01, v + 0.008, v + 0.05, 'edelstahl');
  B(dx - 0.01, dx + 0.12, dy - 0.01, dy + 0.01, v + 0.04, v + 0.056, 'edelstahl', 0.004);
  [u + 0.17, u + 0.94, o - 0.31].forEach(y => B(t1 - r - 0.012, t1 - r + 0.012, y - 0.05, y + 0.05, v, v + 0.022, 'edelstahl', 0.003));
}

function turm(gr, B) {
  const { x: [x0, x1], unten: [a0, a1, ah], oben: [b0, b1, bh] } = TER.turm, v = 0.05, k = 0.045, SO = DIM.sockel;                      // v, k: Vorsprung und halbe Höhe der Blechränder (w31)
  B(x0, x1, SO, ah, a0, a1, 'putz', 0.012, ['x0z0']); B(x0 + 0.006, x1, 0, SO, a0 + 0.006, a1, 'beton');
  B(x0 - 0.005, x0 + 0.02, SO - 0.003, SO + 0.003, a0 - 0.005, a1, 'verzinkt');
  B(x0, x1, ah, bh, b0, b1, 'putz', 0.012, ['x0z0', 'x0z1']);
  B(x0 - v, x1 + v, bh - k, bh + k, b0 - v, b1 + v, 'verzinkt', 0.004);    // Blechränder, hell
  B(x0 - v, x1 + v, ah - k, ah + k, a0 - v, b0, 'verzinkt', 0.004);
  B(x0 - v, x0, ah - k, ah + k, b0, a1, 'verzinkt');
  stab(gr, [x0 + 0.12, 3.18, b1 - 0.02], [x0 + 0.12, 3.16, b1 + 0.24], 0.04, mat('verzinkt'), 12);              // Überlaufrohr
}

function gelaenderWestNord(gr) {
  const { wX: W, nZ: N, versatzZ: V, gelaender: G } = TER, hoch = { y0: 0.04, oben: G.blech, handlauf: G.handlauf };
  gelaender(gr, { achse: 'z', von: N, bis: V, fest: W, aussen: -1, ...hoch });
  gelaender(gr, { achse: 'x', von: W, bis: DIM.aptX, fest: N, aussen: -1, ...hoch });
  gelaender(gr, { achse: 'z', von: V, bis: DIM.railZ, fest: DIM.westX, aussen: -1, y0: DIM.rinneY, oben: DIM.railY, pfosten: reihe(1.10, 1.20, V, DIM.railZ), fuss: true });
  gelaender(gr, { achse: 'x', von: W, bis: DIM.westX, fest: V, aussen: 1, y0: DIM.rinneY, oben: DIM.railY, pfosten: [] });                // Versatz
}

// Gelenkarmmarkise, eingefahren, unter der Dachkante (Fotos w19, w33): vorn oben das Ausfallprofil über die ganze Länge, darunter
// die zwei gefalteten Arme, dahinter Tuchrohr und Vierkantrohr; drei Konsolen hängen sie an die Decke
function markiseWest(gr, B) {
  const { x: [x0, x1], y: [y0, y1], z: [z0, z1] } = DIM.markiseWest, hell = 'holz-weiss', m = (z0 + z1) / 2;
  B(x0, x0 + 0.050, y1 - 0.050, y1, z0, z1 + 0.10, hell, 0.006);          // Ausfallprofil, im Süden 10 cm länger
  B(x1 - 0.045, x1 - 0.010, y0 + 0.010, y0 + 0.045, z0, z1, 'verzinkt', 0.003);              // Vierkantrohr
  stab(gr, [x1 - 0.045, y1 - 0.045, z0 + 0.03], [x1 - 0.045, y1 - 0.045, z1 - 0.03], 0.040, mat('decke'), 14);           // Tuch
  [[z0 - 0.012, z0], [z1, z1 + 0.012]].forEach(([a, b]) => B(x0 - 0.004, x1, y0 + 0.004, y1 + 0.004, a, b, hell, 0.003));         // Endplatten
  [[z0 + 0.42, m - 0.32], [z1 - 0.42, m + 0.32]].forEach(([a, b]) => {
    const s = Math.sign(b - a);
    latte(gr, [x0 + 0.031, y0 + 0.070, a], [x0 + 0.031, y0 + 0.030, b], 0.038, 0.048, mat(hell), [1, 0, 0], 0.008);              // Unterarm: beide Arme fallen zur Mitte hin 4 cm
    latte(gr, [x0 + 0.073, y0 + 0.070, a], [x0 + 0.073, y0 + 0.030, b], 0.034, 0.044, mat(hell), [1, 0, 0], 0.008);              // Oberarm dahinter
    B(x0 + 0.010, x0 + 0.094, y0, y0 + 0.060, b - 0.035, b + 0.035, 'verzinkt', 0.006);                              // Ellbogen
    B(x0 + 0.050, x1 - 0.008, y0 + 0.030, y0 + 0.098, a - s * 0.10, a, hell, 0.006);                                 // Schulterlager am Vierkantrohr
    B(x0 + 0.018, x0 + 0.040, y0 + 0.052, y1 - 0.045, b - s * 0.14 - 0.012, b - s * 0.14 + 0.012, 'verzinkt', 0.002);                 // Gelenk zum Ausfallprofil
  });
  [z0 + 0.70, m, z1 - 0.70].forEach(z => {                                // Konsolen: Platte an der Decke, Arm hinter dem Tuch hinunter zum Vierkantrohr
    B(x1 - 0.10, x1 + 0.05, DIM.H - 0.010, DIM.H, z - 0.06, z + 0.06, 'verzinkt', 0.002);
    B(x1, x1 + 0.014, y0, DIM.H - 0.008, z - 0.035, z + 0.035, 'verzinkt', 0.003);
    B(x1 - 0.055, x1 + 0.014, y0, y0 + 0.010, z - 0.035, z + 0.035, 'verzinkt', 0.002);
  });
  stab(gr, [x0 + 0.03, y0 + 0.03, z0 - 0.022], [x0 + 0.03, y0 - 0.09, z0 - 0.022], 0.007, mat(hell), 6);              // Öse für die Kurbel, weiss
}
