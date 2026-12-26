// Das Nachbarhaus im Westen. Seine Ostseite ist aus fünf Fotos gemessen: unsere Attika, gespiegelt und 0,45 m höher, mit Geländer, Turm,
// Markise und Dachgräsern. Der übrige Körper folgt dem Lageplan (haeuser.js, reihe).
import { farben, finde, koerper, reihe, tuerme } from './haeuser.js';
import { C, R, auf, dreieck, feld, fenster, kanten, kasten, mal, rauh, rechteck, viereck, warm } from './netz.js';

// Die Wand schaut nach Osten und bekommt am Tag wenig Himmelslicht; das Lindgrün ist deshalb kräftiger gesetzt als gemessen (Foto w10)
export function nachbar() {
  const h = finde('reihe-west'), W = h.p[0], DW = h.a[0], AW = DW + 1.5;  // Westende des Hauses, des Dachs, der Attikawand
  const putz = C(0x8d8d8f), lind = [0.98, 1.38, 0.28], blech = C(0x55595f), beton = C(0xa3a5a6), stahl = C(0x3a3d44), hell = C(0xc4c6c7), rohr = C(0x8b9094), rippe = C(0x858b91), dunkel = C(0x26282c);
  // Körper bis 0,45; nördlich der Attika liegt die Begrünung der Terrasse höher. Die Ostwand ist bis zur Abdeckkante y 0,92 lindgrün
  reihe(h, 0.45, rechteck(W, -6.6, -10.65, 2.36));
  const sockel = rechteck(-13.7, -6.19, -10.65, -0.1); koerper(sockel, -15, 0.80, [lind, lind, lind, lind, C(0x4a5138)], { rand: null, breit: 2.2, ohne: [1] });
  putzwand(kanten(sockel).find(k => k.seite === 1), lind);
  // Südlich davon die offene Stirn der Balkone: Platte, Schatten, Brüstung aus Blech (Foto w10)
  kasten(-6.62, -6.54, -13, -0.08, -0.1, 2.36, C(0x3a3937));
  for (let y = 0.2; y > -10; y -= 2.725) { kasten(-6.60, -6.38, y - 0.28, y, -0.1, 2.36, hell); kasten(-6.60, -6.46, y - 2.725, y - 1.72, -0.1, 2.36, blech); }
  kasten(-6.40, -6.15, 0.80, 0.92, -10.70, -0.1, hell);
  kasten(-6.55, -6.49, 0.92, 1.45, -10.3, -0.1, blech); kasten(-6.62, -6.56, 0.2, 1.45, -0.1, 2.36, blech); kasten(W, -6.62, 0.2, 1.45, 2.37, 2.43, blech); kasten(W, -6.5, 0.46, 1.45, -10.33, -10.27, blech); kasten(W, W + 0.06, 0.46, 1.45, -10.27, 2.36, blech);
  kasten(-6.55, -6.51, 1.645, 1.67, -10.3, -0.1, rohr, { unten: rohr });
  for (let z = -10.3; z < -0.1; z += 1.2) kasten(-6.54, -6.515, 1.45, 1.65, z - 0.012, z + 0.012, rohr);
  const blende = kanten(rechteck(-7, -6.49, -10.3, -0.1)).find(k => k.seite === 1), blendeS = kanten(rechteck(-7, -6.56, -0.1, 2.36)).find(k => k.seite === 1);      // feine helle Rippen im Blech (Foto w10)
  for (let m = 0.1; m < blende.l; m += 0.2) feld(blende, m, m + 0.02, 0.92, 1.45, rippe, 0.08);
  for (let m = 0.1; m < blendeS.l; m += 0.2) feld(blendeS, m, m + 0.02, 0.2, 1.45, rippe, 0.08);
  kasten(AW, -15.24, 0.45, 2.85, -8.6, -0.1, putz);
  kasten(DW, -13.76, 2.85, 3.15, -8.74, 2.38, beton, { unten: C(0x8f8e89) });
  kasten(DW + 0.2, -13.95, 3.15, 3.43, -8.55, 2.19, hell, { dach: farben(h)[4] });
  for (let i = 0; i < 150; i++) { const x = -14.1 - 13 * R() ** 2, z = -8.3 + 10.2 * (0.7 * (((i >> 3) * 0.618) % 1) + 0.3 * R()), n = (R() - 0.5) * 0.3, l = 0.15 + 0.45 * R() ** 1.5, f = C(i % 3 ? 0x8a8050 : 0x6f7440); dreieck([x - 0.05, 3.43, z], [x + 0.05, 3.43, z + 0.05], [x + n, 3.43 + l, z + n], f); dreieck([x + 0.05, 3.43, z + 0.05], [x - 0.05, 3.43, z], [x + n, 3.43 + l, z + n], f); }
  kasten(-18.4, -15.24, 0.45, 3.45, -10.48, -8.5, mal(putz, 0.85), { dach: hell }); kasten(-18.4, -15.24, 3.45, 4.35, -10.33, -8.23, mal(putz, 0.85)); kasten(-18.44, -15.2, 4.35, 4.39, -10.37, -8.19, stahl);
  tuerme(h.t[1], 0.45);
  kasten(-14.05, -13.7, 0.5, 3.35, -10.15, -9.8, C(0x4b4757));              // geschlossener Sonnenschirm rechts neben dem Turm (Fotos 03, 07, w12)
  const k = kanten(rechteck(AW, -15.24, -8.6, -0.1)), ost = k.find(s => s.seite === 1), sued = k.find(s => s.seite === 2);
  // Fensterfront nach Osten (Foto w10): dunkler Rahmen, vier Scheiben, darin der Himmel, ein heller Vorhang. Das rechte Feld leuchtet nachts
  feld(ost, 1.62, 5.95, 0.5, 2.68, dunkel, 0.08);
  const scheibe = [C(0x3f474f), C(0x3f474f), C(0x98a2ab), C(0x98a2ab)], stoff = [C(0x8f8d88), C(0x8f8d88), C(0xb4b3ae), C(0xb4b3ae)];
  for (const [a, b] of [[1.70, 2.62], [2.72, 4.14], [4.26, 5.0]]) feld(ost, a, b, 0.56, 2.6, scheibe, 0.16);
  feld(ost, 4.62, 4.86, 0.56, 2.6, stoff, 0.24); feld(ost, 4.17, 4.23, 0.5, 2.68, hell, 0.24);
  feld(ost, 5.1, 5.87, 0.56, 2.6, warm[1], 0.16, 0.8);
  kasten(-15.24, -14.95, 2.62, 2.78, -6.1, -1.5, hell, { unten: hell });                                                                   // Markise darüber
  [[-17.2, 1.8, true], [-20.4, 2.6], [-24.4, 2.6], [-29, 2.6], [-33.4, 2.6, true], [-38, 2.6], [-42.5, 2.6], [-47.5, 2.6]].forEach(([x, b, an]) => fenster(sued, x - AW, 1.5, b, 2.0, { nah: true, an }));
  for (let x = -17.2; x > DW; x -= 4.5) kasten(x - 0.07, x + 0.07, 0.45, 2.85, 1.95, 2.09, stahl);
}

// Lindgrüne Wand: unter der Abdeckung ein Schattenstreifen, feine Fugen im Putz, gegen den Boden dunkler. Alles in einer Ebene
function putzwand(k, f) {
  const ms = [0], ys = [[-15, 0.42], [-10, 0.62], [-6, 0.84], [-2.42, 0.95], [-2.40, 0.95], [0.50, 1], [0.66, 0.86], [0.80, 0.52]];
  for (let m = 2.6; m < k.l - 1; m += 2.6) ms.push(m - 0.012, m + 0.012);
  ms.push(k.l);
  for (let i = 0; i + 1 < ms.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const fuge = i % 2 || j === 3 ? 0.80 : 1, [a, b] = [ys[j], ys[j + 1]], t = (y, m) => mal(f, y[1] * fuge * (0.97 + 0.06 * rauh(m, y[0])));
    viereck(auf(k, ms[i], a[0]), auf(k, ms[i + 1], a[0]), auf(k, ms[i + 1], b[0]), auf(k, ms[i], b[0]), [t(a, i), t(a, i + 1), t(b, i + 1), t(b, i)], 0, null, 0.02);       // ohne Lampenschein: Im Durchgang zwischen den Häusern steht keine
  }
}
