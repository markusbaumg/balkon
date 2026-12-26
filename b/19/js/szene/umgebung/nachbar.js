// Das Nachbarhaus im Westen. Seine Ostseite ist in fünf Winterfotos (w03, w10 bis w13) auf 0,15 bis 0,2 m nachgemessen: Terrasse mit
// grüner Wand, Lattengeländer und Handlauf, dahinter die Attika mit weit vorragendem Dach, Turm, Markise und Sonnenschirm. Haus, Dach und
// Türme stehen im Lageplan, die Einzelheiten hier. Der übrige Körper folgt dem Lageplan (haeuser.js, reihe).
import { farben, finde, koerper, reihe, tuerme } from './haeuser.js';
import { C, R, auf, bueschel, dreieck, feld, fenster, kanten, kasten, mal, rauh, rechteck, stab, viereck, warm } from './netz.js';
import { lerp } from '../../helfer.js';

const GEL = -6.21, ENDE = 0.06, BODEN = 0.45, QUER = -30;    // Flucht des Lattengeländers; bis hierhin reicht im Süden die grüne Wand; Terrassenboden; Querwand unter dem Dach, x auf 1 m

// Die Wand schaut nach Osten und bekommt am Tag wenig Himmelslicht; das Lindgrün ist deshalb kräftiger gesetzt als gemessen (Foto w10)
export function nachbar() {
  const h = finde('reihe-west'), W = h.p[0], O = h.p[2], N = h.p[1], S = h.p[5];                       // Hauskanten: West, grüne Wand, Nord, Süd
  const DW = h.a[0], DO = h.a[2], DN = h.a[1], DS = h.a[5], AW = DW + 1.5, AO = DO - 1.62, AS = 0.04;    // Dachkanten; Attikawand: West, Ost, Süd
  const putz = C(0x7b7a7e), lind = [1.24, 1.72, 0.32], blech = C(0x565a60), beton = C(0xb3b2ad), stahl = C(0x3a3d44), hell = C(0xc6c4bf), rohr = C(0x9da2a5), stab_ = C(0x7f858a), dunkel = C(0x26282c);
  reihe(h, BODEN, rechteck(W, -6.6, N, S - 0.09));
  terrasse();
  attika();
  turm();
  moebel();

  // Drei Teile hintereinander: grüne Wand mit Betonabdeckung, Pflanzstreifen, dunkles Geländer mit Handlauf. Südlich von ENDE nur das Geländer
  function terrasse() {
    const sockel = rechteck(-13.7, O, N, ENDE); koerper(sockel, -15, h.h - 0.1, [lind, lind, lind, lind, C(0x4a5138)], { rand: null, breit: 2.2, ohne: [1] });
    putzwand(kanten(sockel).find(k => k.seite === 1), lind);
    kasten(O - 0.16, O + 0.12, h.h - 0.1, h.h, N - 0.05, ENDE + 0.04, beton);
    // Im Winter fast leer: vier Stellen mit niedrigem, mattem Kraut dicht am Geländer (Fotos w10 bis w12)
    for (const [z, f] of [[-9.6, 0x75603f], [-9.0, 0x75603f], [-3.3, 0x5a5c42], [-2.5, 0x5a5c42]]) for (let i = 0; i < 4; i++) bueschel([GEL + 0.06, h.h + 0.03, z + 0.13 * (i - 1.5)], [0.9, 0.4, 0], 0.07 + 0.03 * R(), C(f), 0.8);
    const oben = 1.47, lauf = 1.68, NG = -10.1;
    kasten(GEL - 0.05, GEL, h.h - 0.1, oben, NG, ENDE, blech); kasten(GEL - 0.05, GEL, 0.49, oben, ENDE, S, blech);
    kasten(W, GEL, 0.49, oben, S - 0.06, S, blech); kasten(W, GEL, BODEN, oben, NG - 0.03, NG + 0.03, blech); kasten(W, W + 0.06, BODEN, oben, NG, S, blech);
    // Stäbe vor dem Blech: in Wirklichkeit alle 14 cm; hier jeder zweite, dafür breiter und matter, sonst flimmern sie beim Gehen
    const vorn = kanten(rechteck(-7, GEL, NG, S)).find(k => k.seite === 1);
    for (let m = 0.16; m < vorn.l; m += 0.29) feld(vorn, m, m + 0.045, S - m > ENDE ? 0.49 : h.h, oben, stab_, 0.08);
    kasten(GEL - 0.05, GEL, lauf - 0.045, lauf, NG, ENDE, rohr, { unten: rohr }); kasten(-24, GEL, lauf - 0.045, lauf, NG - 0.02, NG + 0.03, rohr, { unten: rohr });
    for (let z = ENDE - 0.03; z > NG; z -= 1.16) kasten(GEL - 0.05, GEL - 0.01, oben, lauf - 0.04, z - 0.02, z + 0.02, rohr);
    for (let x = GEL - 1.2; x > -15; x -= 1.2) kasten(x - 0.02, x + 0.02, oben, lauf - 0.04, NG, NG + 0.04, rohr);
    // Darunter die offene Stirn der Balkone: Platte, Schatten, Brüstung aus Blech (Foto w10)
    kasten(-6.62, -6.54, -13, 0.2, ENDE, S - 0.09, C(0x3a3937));
    for (let y = 0.49; y > -10; y -= 2.725) { kasten(-6.60, GEL, y - 0.28, y, ENDE, S, hell); kasten(-6.60, GEL - 0.08, y - 2.725, y - 1.72, ENDE, S, blech); }
  }

  // Das Dach ragt 1,6 m vor die Fensterfront, darauf ein zurückgesetzter Blechrand. Im Süden steht es auf dunklen Stützen
  function attika() {
    kasten(AW, AO, BODEN, 2.94, DN + 0.21, AS, putz); kasten(AO, DO - 0.21, BODEN, 2.94, DN + 0.21, -6.52, mal(putz, 1.45));              // rechts springt die Wand vor
    kasten(DW, DO, 2.94, 3.23, DN, DS, beton, { unten: C(0x8f8e89), o: mal(beton, 1.35) });                    // die Ostkante heller: Am Tag hebt sie sich im Foto w12 deutlich von der Wand ab
    kasten(DW + 0.2, DO - 0.27, 3.23, h.o, DN + 0.21, DS - 0.21, hell, { dach: farben(h)[4], o: mal(hell, 1.5) });
    for (let i = 0; i < 18; i++) {              // Dachgräser: einzelne dünne Halme (Fotos w10 bis w13)
      const x = DO - 0.7 - 9 * R() ** 2, z = -7.8 + 9.4 * (0.7 * ((i >> 2) * 0.618 % 1) + 0.3 * R()), l = 0.10 + 0.24 * R() ** 1.5, n = (R() - 0.5) * 0.25, f = C(i % 3 ? 0x8a8050 : 0x6f7440);
      dreieck([x, h.o, z + 0.018], [x, h.o, z - 0.018], [x, h.o + l, z + n], f);
    }
    for (const x of [-16.55, -21.15, -24.8, -29]) stab([x, BODEN, 2.16], [x, 2.94, 2.16], 0.2, stahl);
    // Hinter der vierten Stütze schliesst eine dunkle Querwand mit heller Stirn den gedeckten Streifen (Fotos w12 und w13). Was weiter westlich liegt, sieht man von uns aus nicht
    kasten(QUER - 0.2, QUER, BODEN, 2.94, AS, 1.96, C(0x3a3937)); kasten(QUER - 0.2, QUER + 0.02, BODEN, 2.94, 1.96, 2.12, C(0x85868a));
    const k = kanten(rechteck(AW, AO, DN + 0.21, AS)), ost = k.find(s => s.seite === 1), sued = k.find(s => s.seite === 2), z = v => AS - v;
    // Fensterfront nach Osten, z aus drei Fotos: dunkler Rahmen, darin der Himmel, ein heller Pfosten und ein Vorhang. Das rechte Feld leuchtet nachts
    feld(ost, z(-1.60), z(-5.88), 0.5, 2.63, dunkel, 0.08);
    const scheibe = [C(0x3f474f), C(0x3f474f), C(0x98a2ab), C(0x98a2ab)], stoff = [C(0x8f8d88), C(0x8f8d88), C(0xb4b3ae), C(0xb4b3ae)];
    for (const [a, b] of [[-1.69, -2.32], [-2.45, -4.06], [-4.34, -5.03]]) feld(ost, z(a), z(b), 0.56, 2.56, scheibe, 0.16);
    feld(ost, z(-4.62), z(-5.03), 0.56, 2.56, stoff, 0.24); feld(ost, z(-4.07), z(-4.16), 0.5, 2.63, hell, 0.24);
    feld(ost, z(-5.17), z(-5.80), 0.56, 2.56, warm[1], 0.16, 0.8);
    kasten(DO - 0.32, DO - 0.1, 2.70, 2.86, -5.72, -1.74, hell, { unten: hell });                          // Markise unter dem Dachrand
    [[-18, 1.8, true], [-21.2, 2.6], [-25.2, 2.6], [-28.8, 1.8]].forEach(([x, b, an]) => fenster(sued, x - AW, 1.5, b, 2.0, { nah: true, an }));
  }

  // Treppenturm: schmaler Aufsatz auf einem breiteren Sockel, daran ein dunkles Lamellengitter
  function turm() {
    const [tx, tz, tb, to] = h.t[0], x1 = tx + tb / 2, z0 = tz - tb / 2, z1 = tz + tb / 2, grau = C(0x969598), SO = -15.94, SN = -10.38;
    kasten(-19.2, SO, BODEN, 3.61, SN, z1, grau); kasten(-19.25, SO + 0.04, 3.61, 3.67, SN - 0.04, z1, hell);
    kasten(x1 - 2.4, x1, 3.67, to - 0.06, z0, z1, grau); kasten(x1 - 2.44, x1 + 0.04, to - 0.06, to, z0 - 0.04, z1 + 0.04, hell);
    const ost = kanten(rechteck(-19.2, SO, SN, z1)).find(k => k.seite === 1), z = v => z1 - v, lamelle = [C(0x33363b), C(0x33363b), C(0x6d7278), C(0x6d7278)];
    for (let i = 0; i < 7; i++) feld(ost, z(-8.51), z(-10.03), 0.9 + 0.207 * i, 0.9 + 0.207 * (i + 1), lamelle, 0.08);
    for (const y of [3.95, 4.27]) stab([x1 - 1.5, y, z1], [x1 - 1.5, y, z1 + 0.35], 0.09, rohr);          // Rohre und Lüftungshauben (Fotos w11 und w12)
    for (const v of [-7.40, -7.92]) { kasten(-17.62, -17.38, h.o - 0.1, h.o + 0.3, v - 0.12, v + 0.12, C(0x7d8184)); kasten(-17.68, -17.32, h.o + 0.3, h.o + 0.42, v - 0.18, v + 0.18, C(0x8b8f92)); }
    tuerme(h.t[1], BODEN);
  }

  // Geschlossener Sonnenschirm und Pflanzschale, beide aus drei Fotos geschnitten
  function moebel() {
    const lila = C(0x877c8b), rund = (x, z, r, y) => Array.from({ length: 6 }, (_, i) => [x + r * Math.cos(-i * 1.0472), y, z + r * Math.sin(-i * 1.0472)]);
    const ringe = [rund(-11.05, -8.54, 0.19, 0.7), rund(-11.05, -8.54, 0.15, 3.05), rund(-11.05, -8.54, 0.02, 3.27)];
    const mantel = (a, b, f) => a.forEach((p, i) => { const j = (i + 1) % a.length; viereck(p, a[j], b[j], b[i], f); });
    mantel(ringe[0], ringe[1], lila); mantel(ringe[1], ringe[2], mal(lila, 1.15));
    mantel(rund(-9.9, -1.33, 0.2, 1.38), rund(-9.9, -1.33, 0.55, 1.66), C(0x2f3134)); stab([-9.9, BODEN, -1.33], [-9.9, 1.4, -1.33], 0.3, C(0x2f3134));
    for (let i = 0; i < 20; i++) { const w = R() * 6.28, r = 0.26 * R(), y = R(); bueschel([-9.9 + r * Math.cos(w), 1.67 + 0.25 * y, -1.33 + r * Math.sin(w)], [0.8, 0.5, Math.sin(w) * 0.4], 0.11, C(0x4d5a35), 0.7 + 0.4 * y); }
  }
}

// Lindgrüne Wand: unter der Abdeckung ein Schattenstreifen, feine Fugen im Putz, gegen den Boden dunkler. Alles in einer Ebene
function putzwand(k, f) {
  const ms = [0], ys = [[-15, 0.42], [-10, 0.62], [-6, 0.84], [-2.42, 0.95], [-2.40, 0.95], [0.62, 1], [0.78, 0.86], [0.90, 0.52]];
  for (let m = 2.6; m < k.l - 1; m += 2.6) ms.push(m - 0.012, m + 0.012);
  ms.push(k.l);
  for (let i = 0; i + 1 < ms.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const fuge = i % 2 || j === 3 ? 0.80 : 1, [a, b] = [ys[j], ys[j + 1]], t = (y, m) => mal(f, y[1] * fuge * (0.97 + 0.06 * rauh(m, y[0])));
    viereck(auf(k, ms[i], a[0]), auf(k, ms[i + 1], a[0]), auf(k, ms[i + 1], b[0]), auf(k, ms[i], b[0]), [t(a, i), t(a, i + 1), t(b, i + 1), t(b, i)], 0, null, 0.02);       // ohne Lampenschein: Im Durchgang zwischen den Häusern steht keine
  }
}
