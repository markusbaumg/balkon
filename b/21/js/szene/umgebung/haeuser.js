// Alle Häuser des Lageplans als Körper: Grundriss, Höhe, Attika, Dach und Wandfarben kommen aus plan.js, hier steht nur, wie eine Art Haus
// aussieht (BAUART). Häuser ohne eigene Bauart bekommen ein Fensterraster. Das Nahe am Nachbarhaus im Westen baut nachbar.js.
import { DINGE, HAEUSER } from './plan.js';
import { hoehe, innen } from './relief.js';
import { C, GLAS, LICHT, R, STORE, auf, dreieck, feld, fenster, kanten, kasten, laibung, lochwand, mal, mitte, mix3, platte, rauh, rechteck, umriss, versetzt, viereck, wand, warm } from './netz.js';
import { clamp, lerp } from '../../helfer.js';

const WAND = 0.74, DACH = 0.55;                  // die Farben des Plans stammen aus Bildern; als Reflexion sind sie dunkler
const RAND = C(0xa9a69e), DUNKEL = C(0x33322f), BLECH = C(0x55595f), PLATTE = C(0xb9b8b4), WEISS = C(0xc4c3be);
const NORD = 0, OST = 1, SUED = 2, WEST = 3;
export const finde = id => HAEUSER.find(h => h.id === id);
export const farben = (h, wand = WAND) => h.f.map((f, i) => mal(C(f), i === 4 ? DACH : wand));

// Fuss eines Hauses: unter dem tiefsten Boden an seinen Ecken, damit am Hang nichts schwebt
const fuss = p => Math.min(...p.map(q => hoehe(q[0], q[1]))) - 0.8;

// Körper mit Flachdach und hellem Dachrand
export function koerper(p, y0, y1, f, { rand = RAND, breit = 5, ohne = [] } = {}) {
  kanten(p).forEach(k => { if (!ohne.includes(k.seite)) wand(k, y0, y1, f[k.seite], breit); });
  if (!rand) { platte(p, y1, f[4]); return; }
  const a = versetzt(p, -0.10), i = versetzt(p, 0.35), y = y1 + 0.12;
  kanten(a).forEach((k, n) => {
    const m = (n + 1) % a.length;
    viereck([a[n][0], y1, a[n][1]], [a[m][0], y1, a[m][1]], [a[m][0], y, a[m][1]], [a[n][0], y, a[n][1]], rand);
    viereck([a[n][0], y, a[n][1]], [a[m][0], y, a[m][1]], [i[m][0], y, i[m][1]], [i[n][0], y, i[n][1]], rand);
  });
  platte(i, y - 0.01, f[4]);
}
// Reihe von Fenstern: Mitten in Metern ab dem Anfang der Kante
const zeile = (k, y, mitten, br, ho, an = 0, mehr = {}) => mitten.forEach(m => fenster(k, m, y, br, ho, { ...mehr, an: R() < an }));
const verteilt = (l, takt, rand = 1) => { const n = Math.max(1, Math.floor((l - 2 * rand) / takt)), t = (l - 2 * rand) / n; return Array.from({ length: n }, (_, i) => rand + t * (i + 0.5)); };
const stockwerke = (oben, n, h, fn) => { for (let i = 0; i < n; i++) fn(oben - h * i, i); };

function raster(h, p, f, { takt = 3.4, br = 1.4, ho = 1.3, an = 0.12, nurSued = false } = {}) {
  const y0 = fuss(p), n = h.g || Math.max(1, Math.round((h.o - h.u) / 3)), g = (h.o - h.u) / n;
  koerper(p, y0, h.o - 0.12, f, { breit: 9 });
  // Fenster nur an den Seiten, die zu uns schauen
  kanten(p).forEach(k => { const m = auf(k, k.l / 2, 0); if (k.n[0] * (8 - m[0]) + k.n[1] * (0 - m[2]) > 0 && !(nurSued && k.seite !== SUED)) stockwerke(h.o - g * 0.5, n, g, y => zeile(k, y, verteilt(k.l, takt), br, ho, an)); });
}

/* ---------- Bauarten ---------- */
// Lange Häuser der Reihe: vier Vollgeschosse und Attika. Süden: Balkonbänder. Norden: Fensterbänder, zwei hohe Treppenhausfenster, Sockelgeschoss.
export function reihe(h, oben, p = umriss(h.p)) {
  const f = farben(h), g = (oben - h.u) / 4, boden = Math.min(h.n, fuss(p)) - 0.8, pfeiler = h.id === 'reihe-ost' ? f[WEST] : C(0xd9cfa0);
  const nord = h.id === 'reihe-west' ? u => mix3(f[NORD], f[WEST], u) : f[NORD];
  kanten(p).forEach(k => {
    if (k.seite === SUED) {
      for (let s = 0; s < 4; s++) {              // von oben: Kante der Platte, Öffnung im Schatten, Blech
        const y = oben - g * s, u = y - g;
        for (let a = 0, n = Math.ceil(k.l / 9); a < n; a++) {
          const m0 = k.l * a / n, m1 = k.l * (a + 1) / n;
          feld(k, m0, m1, y - 0.28, y, PLATTE); feld(k, m0, m1, u + 1.0, y - 0.28, [DUNKEL, DUNKEL, mal(DUNKEL, 0.7), mal(DUNKEL, 0.7)]); feld(k, m0, m1, u, u + 1.0, BLECH);
        }
        for (const m of verteilt(k.l, 9)) if (R() < 0.16) fenster(k, m + 1.5, u + 1.75, 2.4, 1.3, { an: true });
      }
      feld(k, 0, k.l, boden, oben - 4 * g, BLECH);
      [0.135, 0.43, 0.6, 0.88].forEach(t => feld(k, k.l * t - 0.4, k.l * t + 0.4, boden, oben - 0.3, pfeiler, 0.12));
    } else wand(k, boden, oben, k.seite === NORD ? nord : f[k.seite]);
    if (k.seite !== NORD) return;
    for (let s = 0; s < 4; s++) for (const t of [0.09, 0.40, 0.58, 0.91]) for (const e of [-1, 1]) fenster(k, k.l * t + e * 2.2, oben - g * (s + 0.45), 3.9, 1.1, { an: R() < 0.10 });
    for (const t of [0.23, 0.79]) feld(k, k.l * t - 1.4, k.l * t + 1.4, oben - 4 * g + 0.4, oben - 1.0, GLAS, 0.25);
    for (let m = 3; m < k.l - 3; m += 6.2) feld(k, m, m + 2.6, h.n - 0.1, h.n + 2.2, DUNKEL, 0.25);          // Tore und Türen im Sockel
  });
  platte(p, oben, mal(C(0x8f8d86), 0.9));
  return f;
}
function reiheOst(h) {
  const oben = h.h - 0.6, f = reihe(h, oben), a = umriss(h.a), i = versetzt(a, 1.2);
  koerper(i, oben, h.o - 0.5, [0, 1, 2, 3, 4].map(() => mal(C(0x8d8d8f), 1))); koerper(a, h.o - 0.5, h.o - 0.12, [WEISS, WEISS, WEISS, WEISS, f[4]]);
  h.t.forEach(t => tuerme(t, oben));
}
export function tuerme([x, z, b, o], von) { koerper(rechteck(x - b / 2, x + b / 2, z - b / 2, z + b / 2), von, o, Array(5).fill(mal(C(0x8d8d8f), 0.9)), { breit: 9 }); }

// Unser eigenes Haus: Wohnung und Terrasse stehen schon in bau; hier kommt dazu, was unter und östlich von ihnen liegt
function reiheMitte(h) {
  const f = reihe(h, -0.4, rechteck(h.p[0], h.p[2], h.p[1], 2.44)), putz = C(0x8d8d8f), a = h.a, x0 = 21.97, x1 = a[2];
  const attika = rechteck(x0, x1 - 1.4, a[1] + 0.15, -0.1), dach = rechteck(x0, x1, a[1], a[5]), wo = Array(5).fill(putz);
  koerper(attika, -0.4, 2.4, wo, { rand: null, ohne: [WEST] });
  koerper(dach, 2.4, h.o - 0.12, [WEISS, WEISS, WEISS, WEISS, f[4]]);
  viereck([x0, 2.4, a[1]], [x1, 2.4, a[1]], [x1, 2.4, a[5]], [x0, 2.4, a[5]], C(0x8f8e89));
  const s = kanten(attika).find(k => k.seite === SUED); verteilt(s.l, 5.2).forEach(m => fenster(s, m, 1.1, 3.2, 2.0, { nah: true, an: R() < 0.2 }));
  viereck([x0, -0.4, a[1] + 0.15], [11.6, -0.4, a[1] + 0.15], [11.6, 2.4, a[1] + 0.15], [x0, 2.4, a[1] + 0.15], putz);             // Nordwand hinter unserem Turm
  kasten(48.4, 56.7, -0.4, h.h, 2.34, 2.44, BLECH); kasten(48.4, 56.7, -0.4, h.h, -10.55, -10.45, BLECH); kasten(56.6, 56.7, -0.4, h.h, -10.45, 2.34, BLECH);
  kasten(11.6, 48.4, -0.4, h.h, -10.55, -10.45, BLECH);
  tuerme(h.t[1], -0.4);
}

// Orange Blöcke: Norden fast geschlossen mit zwei schmalen Fenstern je Geschoss, Osten mit Loggien, aufgemessen in den Fotos 01, 12 und w10. Alle
// Masse zählen ab der Nordostecke, die Höhen ab dem Dach: Öffnungen von 1,35 bis 2,93 m darunter, Geschoss 2,69 m.
const NORDFENSTER = { 'block-a3': [6.9, 9.2], 'block-a2': [7.15, 9.15], 'block-a1': [7.7, 9.8] }, LOGGIEN = [[0.5, 2.5], [3.5, 7.4], [8.5, 19.4], [20.4, 26.1]];
function block(h) {
  const f = farben(h, 0.88), p = umriss(h.p), a = umriss(h.a), y0 = fuss(p), g = 2.69, an = h.id === 'block-a2' ? 0.13 : 0.10, o = h.o - 0.12, s = h.o - 2.93, vorn = NORDFENSTER[h.id], ohne = vorn ? [NORD, OST] : [OST];
  koerper(p, y0, s, f, { rand: null, ohne }); koerper(a, s, o, f, { rand: C(0x8d8a83), ohne });          // die Attika steht auf drei Seiten bündig: kein Dachrand dazwischen
  const offen = u => { const l = []; for (let y = h.o - u[1]; y > y0 + 2; y -= g) l.unshift([y, y + u[1] - u[0]]); return l; };
  const scheibe = (k, m0, m1, u, v, t, immer = false) => {      // Fenster: Storen ganz, halb oder gar nicht unten
    const hell = R() < an || immer, w = R(), zu = hell || w > 0.45 ? 0 : w < 0.2 ? 1 : 0.5, m = lerp(v, u, zu), d = mal(GLAS, 1.8);
    if (zu < 1) feld(k, m0, m1, u, m, hell ? warm[(R() * 4) | 0] : [GLAS, GLAS, d, d], -t, hell ? LICHT() : 0);
    if (zu > 0) feld(k, m0, m1, m, v, STORE, -t);
  };
  const nord = kanten(p).find(k => k.seite === NORD);
  if (vorn) {
    lochwand(nord, y0, o, f[NORD], vorn.map((m, i) => [m - [0.25, 0.5][i], m + [0.25, 0.5][i]]), offen([1.2, 2.45]), (m0, m1, u, v, i, j) => {
      laibung(nord, m0, m1, u, v, 0.22, mal(f[NORD], 0.72), C(0xb5b4ae), mal(f[NORD], 0.45)); scheibe(nord, m0, m1, u, v, 0.22, h.id === 'block-a3' && i === 1 && j === 2);   // eines leuchtet sicher: Die Wand steht dem Balkon gegenüber
    });
  } else offen([1.2, 2.45]).forEach(([u, v]) => { fenster(nord, 6.9, (u + v) / 2, 0.5, 1.3); fenster(nord, 9.2, (u + v) / 2, 1.1, 1.3); });
  // Ostseite: nach unten hin röter; das oberste Geschoss gehört zur Attika
  const ton = h.id === 'block-a3' ? f[OST] : mal(C(0xe8842a), 0.88), farbe = q => mix3(f[OST], ton, clamp((h.o - q[1]) / 11, 0, 1)), innen = C(0xb9bab7), hinten = C(0x77736c), rohr = C(0xb4b8ba);
  const ost = (u, von, bis, reihen) => {
    const k = kanten(u).find(q => q.seite === OST), sp = LOGGIEN.map(q => [k.l - q[1], k.l - q[0]]).filter(q => q[0] >= -0.01).map(q => [Math.max(0, q[0]), q[1]]).reverse();
    lochwand(k, von, bis, farbe, sp, reihen, (m0, m1, y, v) => {
      if (m1 - m0 < 2.5) { laibung(k, m0, m1, y, v, 0.25, mal(farbe([0, y]), 0.65), C(0xb5b4ae), mal(farbe([0, y]), 0.45)); scheibe(k, m0, m1, y, v, 0.25); return; }
      const t = 1.7, c = lerp(m0, m1, 0.3), hell = R() < an * 1.4;
      laibung(k, m0, m1, y - 0.4, v, t, innen, C(0x7d7a74), mal(innen, 0.75));                             // der Boden der Loggia liegt tiefer als die Brüstung
      feld(k, m0, c, y - 0.4, v, hinten, -t); feld(k, c, m1, y - 0.4, v, hell ? warm[(R() * 4) | 0] : [GLAS, GLAS, mal(GLAS, 0.7), mal(GLAS, 0.7)], -t, hell ? LICHT() * 0.8 : 0);
      feld(k, m0, m1, y + 0.16, y + 0.22, rohr); if (R() < 0.3) feld(k, m0, lerp(m0, m1, 0.4), y, v, C(0x8f9698), -0.3);                              // Handlauf, manchmal verglast oder verstellt
    });
  };
  const r = offen([1.35, 2.93]); ost(p, y0, s, r.slice(0, -1)); ost(a, s, o, [[s, r[r.length - 1][1]]]);
}

// Helle Würfelhäuser, aufgemessen im Foto w04: Norden drei Fenster, Westen drei grosse und ein kleines, über die Ecken im Süden Loggien mit brauner
// Brüstung; vor dem Eingang im Norden ein Vordach
function wuerfel(h) {
  const f = farben(h), p = umriss(h.p), y0 = fuss(p), g = 2.73, n = Math.floor((h.o - h.u) / g), braun = C(0x4a3b30), nah = /[124]$/.test(h.id), licht = 0.15, tief = [mal(GLAS, 1.3), mal(GLAS, 1.3), mal(DUNKEL, 0.7), mal(DUNKEL, 0.7)];
  koerper(p, y0, h.o - 0.12, f);
  kanten(p).forEach(k => {
    for (let s = 0; s < n; s++) {
      const y = h.o - 2.05 - g * s, l = k.l;
      if (k.seite === NORD) { zeile(k, y, s === n - 1 ? [1.95] : [1.95, 6.95, 11.45], 1.9, 1.3, licht, { rahmen: nah }); continue; }
      if (k.seite === WEST) { zeile(k, y, [1.9, 5.3, 8.6], 2, 1.35, licht, { rahmen: nah }); fenster(k, 11.8, y, 0.8, 1.1, { an: R() < 0.08 }); }
      const von = k.seite === WEST ? 13 : 1, bis = k.seite === WEST ? l : l - 5, hell = R() < 0.2;
      feld(k, von, bis, y - 0.6, y + 0.9, tief, 0.2); if (hell) feld(k, von + 1.2, von + 3.4, y - 0.4, y + 0.7, warm[(R() * 4) | 0], 0.4, LICHT());
      feld(k, von, bis, y - 1.25, y - 0.4, braun, 0.45); feld(k, von, bis, y - 0.4, y - 0.32, C(0x8d8780), 0.45);
    }
  });
  const [x0, x1, z0, z1] = [h.p[0], h.p[2], h.p[1], h.p[5]];
  if (nah) { const y = hoehe(x0 + 4, z0 - 2), grau = C(0x8f8b84); kasten(x0 + 0.8, x0 + 7.5, y + 2.7, y + 2.95, z0 - 3.4, z0, grau, { unten: mal(grau, 0.4) }); kasten(x0 + 0.9, x0 + 1.15, y - 0.5, y + 2.7, z0 - 3.2, z0, grau); kasten(x0 + 2.4, x0 + 5.4, y - 0.3, y + 2.6, z0 - 0.35, z0, C(0x2f3134)); }
  if (/[23]$/.test(h.id)) for (let z = z0 + 2.5; z < z1 - 3; z += 3.4) kasten(x0 + 1.5, x1 - 2, h.o, h.o + 0.5, z, z + 1.6, C(0x39414c));
  else { kasten(x0 + 7, x0 + 9.4, h.o, h.o + 0.7, z0 + 7, z0 + 9.4, C(0x9b958c)); kasten(x0 + 12, x0 + 13, h.o, h.o + 0.5, z0 + 4, z0 + 5, C(0xb4b2ac)); }
  if (h.id === 'wuerfel-3') kasten(127.6, 128.4, h.o, 5.4, 65.6, 66.4, C(0xb9b8b4));                        // Kamin
}

// Halle: Haut aus feinen waagrechten Rippen, 25 cm hoch (Fotos w05 und w08). Helle und dunkle Bänder liegen in einer Ebene: nichts steht vor,
// nichts reisst im Spiegelbild. Der Vorsprung im Süden ist glatt mit feinen Fugen, rechts daneben ein senkrechtes blaugraues Band. Auf dem
// Dach fünf runde Kuppeln und ein Kühlgerät, alle aus drei Fotos geschnitten; den Mast stellt dinge.js.
function halle(h) {
  const f = farben(h), p = umriss(h.p), hell = C(0xc6c9ca), dunkel = C(0x5f6468), glatt = C(0xa9aaa6), seite = C(0x8f959b), blau = C(0x6d727a), y0 = fuss(p), o = h.o - 0.18;
  kanten(p).forEach(k => {
    if (k.seite === NORD && k.l > 5) { wand(k, y0, h.o, hell, 9); return; }
    feld(k, 0, k.l, o, h.o, mal(dunkel, 0.9));                            // Dachkante
    if (k.l < 5) {                               // Vorsprung: Platten, jede oben heller, das ergibt die Fuge
      const g = k.l < 2 && k.a[0] > -20 ? seite : glatt;                  // die schmale Ostseite ist dunkler und bläulicher (Fotos w03 und w05)
      let y = o; for (; y > -4.4; y -= 0.8) feld(k, 0, k.l, y - 0.8, y, [mal(g, 0.90), mal(g, 0.90), g, g]);
      wand(k, y0, y, mal(g, 0.93), 9); return;
    }
    const m0 = k.seite === SUED && k.a[0] > -20 ? 1.42 : 0;               // rechts vom Vorsprung beginnen die Rippen erst nach dem Band
    if (m0) { feld(k, 0, 0.33, y0, o, mix3(hell, dunkel, 0.36)); feld(k, 0.33, m0, -4.5, o, blau); feld(k, 0.33, m0, y0, -4.5, mal(blau, 0.9)); }
    let y = o; for (; y > -4.4; y -= 0.25) { feld(k, m0, k.l, y - 0.16, y, [hell, hell, mal(hell, 1.12), mal(hell, 1.12)]); feld(k, m0, k.l, y - 0.25, y - 0.16, dunkel); }
    wand({ ...k, a: [k.a[0] + k.t[0] * m0, k.a[1] + k.t[1] * m0], l: k.l - m0 }, y0, y, mal(mix3(hell, dunkel, 0.36), 0.95), 7);
    if (k.seite === OST) for (const v of [-6.6, -11.2]) schlitz(k, 1.5, k.l - 1.5, v, 0.9);
    if (k.seite === SUED) { schlitz(k, k.l * 0.42, k.l - 1, -11.4, 0.8); feld(k, 0, k.l, h.u - 0.3, h.u + 0.5, DUNKEL, 0.25); }
  });
  platte(p, h.o - 0.05, f[4]);
  [[-38, -42.6], [-30.5, -43.6], [-23, -44.6], [-15, -45.7], [-7.5, -46.7]].forEach(([x, z]) => kuppel(x, h.o - 0.05, z, 1.3, 0.55));
  const grau = C(0x8f9496); kasten(-39.2, -36, h.o + 0.25, h.o + 0.8, -50, -48.4, grau, { unten: DUNKEL }); kasten(-39.1, -36.1, h.o - 0.05, h.o + 0.25, -49.4, -49, DUNKEL); kasten(-37, -36, h.o, h.o + 0.35, -54.9, -53.9, grau);
}
function kuppel(x, y, z, r, hoch) {
  const NW = 10, NH = 2, e = (i, j) => { const w = i / NW * 6.2832, v = j / NH * 1.5708; return [Math.cos(v) * Math.cos(w), Math.sin(v), -Math.cos(v) * Math.sin(w)]; }, P = q => [x + r * q[0], y + hoch * q[1], z + r * q[2]];
  for (let i = 0; i < NW; i++) for (let j = 0; j < NH; j++) { const q = [e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1)]; if (j === NH - 1) dreieck(P(q[0]), P(q[1]), P(q[2]), C(0xd3d4cf), 0, [q[0], q[1], q[2]]); else viereck(...q.map(P), C(0xc4c6c3), 0, q); }
}
// Dunkles Fensterband, in Scheiben geteilt
function schlitz(k, m0, m1, y, ho) { const n = Math.max(1, Math.round((m1 - m0) / 2.4)), b = (m1 - m0) / n, d = mal(GLAS, 2); for (let i = 0; i < n; i++) feld(k, m0 + b * i + 0.05, m0 + b * (i + 1) - 0.05, y, y + ho, [GLAS, GLAS, d, d], 0.25); }
// Niedrige weisse Bauten im Norden: Sockel, Fugen zwischen den Platten, schmale Fensterbänder; die Anbauten der Halle haben verglaste Eingänge
function niedrig(h) {
  const p = umriss(h.p), f = farben(h), oben = h.o - 0.12, anbau = /^halle/.test(h.id); koerper(p, fuss(p), oben, f);
  kanten(p).forEach(k => {
    if (k.seite === NORD || k.l < 3) return;
    const u = Math.max(hoehe(k.a[0], k.a[1]), hoehe(k.b[0], k.b[1])), fuge = mal(f[k.seite], 0.62), n = Math.max(1, Math.round(k.l / 5.5)), tuer = anbau ? k.seite === SUED || k.seite === WEST && h.id === 'halle-vorbau-2' : k.l > 10 && k.l < 13;
    if (!tuer) for (let i = 1; i < n; i++) feld(k, k.l * i / n - 0.03, k.l * i / n + 0.03, u + 0.5, oben - 2.2, fuge, 0.25);
    feld(k, 0, k.l, u - 1.5, u + 0.5, mal(DUNKEL, 1.6), 0.25);
    if (tuer) {                                  // Eingang: Glas mit Pfosten, darüber ein Vordach
      const m0 = k.l * 0.2, m1 = k.l * 0.8, d = mal(GLAS, 2.4); for (let i = 0; i < 4; i++) feld(k, lerp(m0, m1, i / 4) + 0.06, lerp(m0, m1, (i + 1) / 4) - 0.06, u + 0.5, u + 3.1, [GLAS, GLAS, d, d], 0.25);
      const P = (m, y, d) => auf(k, m, y, d); viereck(P(m0 - 0.4, u + 3.5, 1.6), P(m1 + 0.4, u + 3.5, 1.6), P(m1 + 0.4, u + 3.5, 0), P(m0 - 0.4, u + 3.5, 0), WEISS); feld(k, m0 - 0.4, m1 + 0.4, u + 3.25, u + 3.5, mal(WEISS, 0.9), 1.6);
    } else if (k.l > 9 || anbau) schlitz(k, k.l * 0.1, k.l * 0.9, oben - 2.1, 0.8);
  });
}

// Bau mit Solardach: Felder aus Modulen, dazwischen das helle Dach; zwei Lüftungen (Foto w08)
function solardach(h) {
  niedrig(h);
  const p = umriss(h.p), i = versetzt(p, 1), modul = C(0x4d5766), y = h.o + 0.35, c = Math.cos(-0.12), s = Math.sin(-0.12), dreh = (u, v) => [u * c - v * s, u * s + v * c];
  for (let v = -100; v < -36; v += 1.95) for (let u = -30; u < 60; u += 6.9) {
    const e = [[u, v + 1.7], [u + 6.6, v + 1.7], [u + 6.6, v], [u, v]].map(q => dreh(...q));
    if (e.every(q => innen(i, ...q))) { const t = 0.9 + 0.25 * R(); viereck(...e.map(q => [q[0], y, q[1]]), [mal(modul, t), mal(modul, t), mal(modul, t * 1.35), mal(modul, t * 1.35)]); }
  }
  kasten(13, 15.4, h.o, h.o + 1.7, -66, -64, C(0x6d7173)); kasten(16, 18.4, h.o, h.o + 1.7, -66, -64, C(0x6d7173)); kasten(20, 24, h.o, h.o + 1.3, -59, -57, C(0xa9abaa));
}
// Langbau im Nordosten: fünf Geschosse mit Loggien im Süden, zurückgesetzte Attika, Treppentürme im Norden
function langbau(h) {
  const f = farben(h), p = umriss(h.p), g = (h.h - h.u) / 5;
  koerper(p, fuss(p), h.h - 0.12, f, { breit: 8 }); attika(h, f);
  kanten(p).forEach(k => {
    if (k.seite !== SUED && k.seite !== WEST) return;
    stockwerke(h.h - g * 0.5, 5, g, (y, s) => {
      if (k.seite === WEST) { [3.5, 14].forEach(m => { const an = R() < 0.18; feld(k, m - 2, m + 2, y - 0.9, y + 1, an ? warm[(R() * 4) | 0] : mal(DUNKEL, 1.2), 0.2, an ? LICHT() : 0); feld(k, m - 2, m + 2, y - 1.1, y - 0.2, mal(f[WEST], 0.9), 0.32); }); return; }
      verteilt(k.l, 8.6).forEach((m, i) => {   // jede sechste Loggia leuchtet; im vorderen Drittel stehen drei fest
        const an = i < 3 ? (i * 2 + s) % 5 === 1 : R() < 0.17;
        feld(k, m - 2.6, m + 2.6, y - 0.9, y + 1, an ? warm[(R() * 4) | 0] : [mal(DUNKEL, 1.4), mal(DUNKEL, 1.4), mal(DUNKEL, 0.8), mal(DUNKEL, 0.8)], 0.2, an ? LICHT() : 0); feld(k, m - 2.6, m + 2.6, y - 1.2, y - 0.3, mal(f[SUED], 0.92), 0.32);
        if (!an && R() < 0.45) feld(k, m - 2.2, m + 2.2, y + 0.45, y + 1, WEISS, 0.42);                              // Markise
      });
    });
  });
  for (let z = -54.6; z > -65; z -= 2.6) for (let x = 56; x < 122; x += 11) { const v = z - (x - 56) * 0.05; viereck([x, h.o + 0.3, v], [x + 10.4, h.o + 0.3, v - 0.5], [x + 10.4, h.o + 0.75, v - 2.6], [x, h.o + 0.75, v - 2.1], C(0x434c59)); }        // Solarmodule
  h.t.forEach(t => koerper(rechteck(t[0] - t[2] / 2, t[0] + t[2] / 2, t[1] - t[2] / 2, t[1] + t[2] / 2), fuss(p), t[3], f, { breit: 9 }));
}

// Attika des Langbaus nach Foto 09: ein Dach, das weit über die Terrassen ragt, darunter die Wand im Schatten, Trennwände, dunkle Fenster
function attika(h, f) {
  const a = umriss(h.a), dach = versetzt(a, -1.3), y = h.o - 0.42, schatten = f.map(q => mal(q, 0.5));
  koerper(a, h.h, y, schatten, { rand: null, breit: 9 }); koerper(dach, y, h.o - 0.12, [WEISS, WEISS, WEISS, WEISS, f[4]].map(q => mal(q, 0.9)), { breit: 40 });
  kanten(a).forEach(k => {
    if (k.seite !== SUED && k.seite !== WEST) return;
    const n = Math.round(k.l / 8);
    for (let i = 0; i <= n; i++) {
      const m = k.l * i / n, P = (y, d) => auf(k, m, y, d); if (i < n) { const an = R() < 0.14; feld(k, m + 1, m + k.l / n - 1.6, h.h + 0.1, y - 0.15, an ? warm[1] : mal(GLAS, 1.2), 0.25, an ? LICHT() : 0); }
      viereck(P(h.h, 0), P(h.h, 1.2), P(y, 1.2), P(y, 0), mal(f[SUED], 0.8)); viereck(P(h.h, 1.2), P(h.h, 0), P(y, 0), P(y, 1.2), mal(f[SUED], 0.8));
    }
  });
}

// Langer weisser Bau jenseits der Weststrasse: Bandfenster mit dunklen Storen, Sichtschutzwände auf dem Dach (Foto 03)
function weisserBlock(h) {
  const f = farben(h), p = umriss(h.p), g = 2.9;
  koerper(p, fuss(p), h.o - 1.1, f, { breit: 8 });
  kanten(p).forEach(k => {
    if (k.seite !== OST && k.seite !== SUED) return;
    stockwerke(h.o - 2.9, 3, g, y => verteilt(k.l, 7.5).forEach(m => { feld(k, m - 3, m + 3, y - 0.6, y + 0.7, GLAS, 0.25); if (R() < 0.12) fenster(k, m, y, 2, 1.2, { an: true }); }));
    verteilt(k.l, 9).forEach((m, i) => feld(k, m - 3.4, m + 3.4, h.o - 1.1, h.o, i % 2 ? C(0x8ea3b3) : WEISS, -0.6));
  });
}
// Weisse Säule aus Balkonen: Brüstungen hell, die Öffnungen dazwischen dunkel. reihen: Mitte jedes Geschosses
function balkone(k, m0, m1, unten, oben, reihen) {
  const weiss = C(0xc9cbcc);
  feld(k, m0, m1, unten, oben, weiss, 0.3);
  reihen.forEach(y => { feld(k, m0 + 0.25, m1 - 0.25, y - 0.2, y + 0.9, [mal(DUNKEL, 1.9), mal(DUNKEL, 1.9), DUNKEL, DUNKEL], 0.55); if (R() < 0.14) fenster(k, lerp(m0, m1, 0.6), y + 0.3, 1.6, 0.9, { an: true }); });
}
const reihenVon = (h, n) => { const g = (h.o - h.u) / n; return Array.from({ length: n }, (_, i) => h.o - g * (i + 0.55)); };
// Cremegelber Block im Norden (Fotos 04 und w08): Balkonsäule, Fenster, Fensterpaare, Balkonsäule, rechts ein tieferer Teil mit Balkonen
function punkthaus(h) {
  const f = farben(h), p = umriss(h.p), r = reihenVon(h, 8), q = h.p, knick = (i, j) => [lerp(q[i], q[j], 0.82), lerp(q[i + 1], q[j + 1], 0.82)], [m, n] = [knick(0, 2), knick(6, 4)];
  koerper(umriss([q.slice(0, 2), m, n, q.slice(6)]), fuss(p), h.o - 0.12, f, { breit: 8 }); koerper(umriss([m, q.slice(2, 4), q.slice(4, 6), n]), fuss(p), h.o - 1.62, f, { breit: 8 });
  kanten(p).forEach(k => {
    if (k.seite === WEST) r.forEach(y => zeile(k, y, [6], 0.9, 1.1, 0.1));
    if (k.seite !== SUED) return;
    balkone(k, 2.6, 7.2, h.u, h.o - 0.3, r); balkone(k, 20.2, 24.6, h.u, h.o - 0.3, r); feld(k, 25.2, k.l, h.u, h.o - 1.5, mal(f[SUED], 0.8), 0.28); balkone(k, 26, 30.2, h.u, h.o - 1.8, r.slice(1));
    r.forEach(y => zeile(k, y, [8.5, 12.4, 14.7, 18], 1.6, 1.15, 0.2, { rahmen: true }));
  });
  const [x, z] = mitte(p); kasten(x - 2.4, x + 1.4, h.o, h.o + 1.5, z - 2, z + 1, C(0xa9a598));
}
// Langer hellgelber Block daneben (Foto w08): Balkonsäulen und Fensterpaare im Wechsel
function zeileNord(h) {
  const f = farben(h), p = umriss(h.p), r = reihenVon(h, 4);
  koerper(p, fuss(p), h.o - 0.12, f, { breit: 9 });
  const k = kanten(p).find(q => q.seite === SUED);
  for (let m = 3; m < k.l - 9; m += 14.5) { balkone(k, m, m + 4, h.u, h.o - 0.3, r); r.forEach(y => zeile(k, y, [m + 6, m + 9.6, m + 12.2], 1.6, 1.1, 0.16)); }
}
function balkonhaus(h) {
  const p = umriss(h.p), f = farben(h); koerper(p, fuss(p), h.o - 0.12, f, { breit: 9 });
  const k = kanten(p).find(q => q.seite === SUED); reihenVon(h, 4).forEach(y => { feld(k, 0.4, k.l - 0.4, y - 0.1, y + 0.9, mal(DUNKEL, 1.6), 0.3); });
}
// Giebelhaus auf beliebigem Umriss mit vier Ecken; der First läuft von der Mitte der ersten zur Mitte der dritten Kante, die Giebel stehen dort
export function giebelhaus(p, unten, traufe, first, wandfarbe, dachfarbe, an = 0.12, zeilen = 2) {
  const k = kanten(p), M = i => auf(k[i], k[i].l / 2, first), a = M(0), b = M(2), w = [mal(dachfarbe, 0.86), mal(dachfarbe, 0.86), mal(dachfarbe, 1.12), mal(dachfarbe, 1.12)], e = versetzt(p, -0.5), E = i => [e[i][0], traufe - 0.25, e[i][1]];
  k.forEach(s => wand(s, unten, traufe, wandfarbe, 12));
  dreieck([p[0][0], traufe, p[0][1]], [p[1][0], traufe, p[1][1]], a, wandfarbe); dreieck([p[2][0], traufe, p[2][1]], [p[3][0], traufe, p[3][1]], b, wandfarbe);
  const A = [a[0] + k[0].n[0] * 0.5, first, a[2] + k[0].n[1] * 0.5], B = [b[0] + k[2].n[0] * 0.5, first, b[2] + k[2].n[1] * 0.5];
  viereck(E(1), E(2), B, A, w); viereck(E(3), E(0), A, B, w);
  k.forEach(s => { const m = auf(s, s.l / 2, 0); if (s.n[0] * (8 - m[0]) + s.n[1] * -m[2] > 0) for (let i = 0; i < zeilen; i++) zeile(s, traufe - 1.4 - 2.8 * i, verteilt(s.l, 3.8), 1.2, 1.3, an); });
}

const giebel = zeilen => h => { const p = umriss(h.p), i = kanten(p).findIndex(k => k.seite === NORD); giebelhaus([...p.slice(i), ...p.slice(0, i)], fuss(p), h.o, h.first, farben(h)[0], farben(h)[4], 0.12, zeilen); };
const BAUART = {
  'reihe-west': () => {}, 'reihe-mitte': reiheMitte, 'reihe-ost': reiheOst, 'halle-nord': halle, 'langbau-nordost': langbau, 'weisser-block-nordwest': weisserBlock, 'punkthaus-nord': punkthaus,
  'bau-solardach': solardach, 'zeile-nord': zeileNord, 'balkonhaus-nord': balkonhaus,
  'giebelhaus-suedwest': giebel(3),
  'ziegelturm': h => { raster(h, umriss(h.p), farben(h), { takt: 3, br: 2.5, ho: 1.2, an: 0.16 }); const [x, z] = mitte(umriss(h.p)); kasten(x - 3.4, x + 1.8, h.o, 7.6, z - 3, z + 3, farben(h)[2]); },
  'haus-loggien-west': loggienhaus, 'haus-loggien-west-sued': loggienhaus,
  'heller-bau': h => koerper(umriss(h.p), h.u - 1, h.o, farben(h), { breit: 9 })
};
// Weisses Haus im Westen mit breiten dunklen Loggien (Foto w11). Der südliche Teil trägt eine Dachterrasse mit Glasbrüstung, der hohe Kuppeln
function loggienhaus(h) {
  const p = umriss(h.p), sued = /sued$/.test(h.id); raster(h, p, farben(h), { takt: 6.6, br: 4.2, ho: 2.0, an: 0.1 });
  if (sued) kanten(p).forEach(k => { if (k.seite === OST || k.seite === SUED) feld(k, 0.3, k.l - 0.3, h.o, h.o + 1, C(0x9db0b2), -0.4); });
  else for (const t of [0.35, 0.55, 0.75]) { const x = lerp(h.p[0], h.p[2], t) - 5, z = lerp(h.p[1], h.p[3], t); kasten(x - 0.9, x + 0.9, h.o, h.o + 0.55, z - 0.9, z + 0.9, WEISS); }
}
// Zwei grosse weisse Wohnblöcke im Südosten (Foto w04): im Norden Fensterreihen, im Westen wenige Fenster und über Eck dunkle Loggien
function siedlung(h) {
  const p = umriss(h.p), f = farben(h), oben = h.h || h.o, n = h.g, g = (oben - h.u) / n; koerper(p, fuss(p), oben - 0.12, f, { breit: 9 });
  if (h.a) { const a = umriss(h.a); koerper(a, oben, h.o - 0.12, f, { breit: 20 }); kanten(a).forEach(k => { if (k.seite === WEST) feld(k, k.l * 0.45, k.l - 0.6, oben + 0.2, h.o - 0.4, mal(DUNKEL, 1.6), 0.25); }); }
  kanten(p).forEach(k => {
    if (k.seite === NORD) stockwerke(oben - g * 0.5, n, g, y => zeile(k, y, verteilt(k.l, 6.2), 2.2, 1.35, 0.12));
    if (k.seite === WEST) stockwerke(oben - g * 0.5, n, g, y => { fenster(k, k.l * 0.26, y, 2.3, 1.2, { an: R() < 0.14 }); fenster(k, k.l * 0.52, y, 1, 1.2, { an: R() < 0.1 }); feld(k, k.l * 0.68, k.l, y - 0.9, y + 1, [mal(DUNKEL, 2), mal(DUNKEL, 2), mal(DUNKEL, 1.1), mal(DUNKEL, 1.1)], 0.25); });
  });
}
// Moderne Flachdachhäuser hinter den Blöcken (Foto 12): weisser Dachrahmen, je Geschoss ein breites Fensterband zwischen Holzfeldern
function flachbau(h) {
  const p = umriss(h.p), f = farben(h), g = (h.o - h.u) / 2, holz = [C(0x6e4030), C(0x7d4c38), C(0x5e382c)]; koerper(p, fuss(p), h.o - 0.5, f, { rand: null, breit: 9 });
  koerper(versetzt(p, -0.5), h.o - 0.5, h.o - 0.12, [WEISS, WEISS, WEISS, WEISS, f[4]], { rand: WEISS, breit: 20 });
  kanten(p).forEach(k => {
    const m = auf(k, k.l / 2, 0); if (k.n[0] * (8 - m[0]) - k.n[1] * m[2] <= 0) return;
    for (let s = 0; s < 2; s++) for (let i = 0, n = Math.max(3, Math.round(k.l / 1.6)); i < n; i++) {
      const u = h.o - g * (s + 1) + 0.5, an = R() < 0.07, glas = rauh(i + h.p[0], s) > 0.42;
      feld(k, k.l * (i + 0.04) / n, k.l * (i + 0.96) / n, u, h.o - g * s - 0.7, glas ? (an ? warm[0] : [GLAS, GLAS, mal(GLAS, 2), mal(GLAS, 2)]) : holz[(rauh(i, s + h.p[1]) * 3) | 0], 0.25, glas && an ? LICHT() : 0);
    }
  });
}
const ART = [[/^flachbau-/, flachbau], [/^block/, block], [/^wuerfel-/, wuerfel], [/^siedlung-/, siedlung], [/^halle-vorbau/, niedrig], [/^giebelhaus-nord/, giebel(2)]];

export function haeuser() {
  for (const h of HAEUSER) {
    const fn = BAUART[h.id] || (ART.find(a => a[0].test(h.id)) || [])[1];
    if (fn) fn(h); else raster(h, umriss(h.p), farben(h), /^(hochhaus|buero)/.test(h.id) ? { takt: 3, br: 2.7, ho: 1.4, an: 0.12 } : {});
  }
  quartiere();
}

/* ---------- Freie Füllung ausserhalb des vermessenen Gebiets ---------- */
export const GIEBEL = mitte(umriss(finde('giebelhaus-suedwest').p));      // das einzige gemessene Haus zwischen den erfundenen im Westen
const ZIEGEL = [C(0x563c33), C(0x4f3e3f), C(0x4c4745), C(0x5e4034)], PUTZ = [C(0xb8b5ac), C(0xb8b2a4), C(0xc0b69c), C(0xadaaa4)];
export const HAUSPLAETZE = [];                   // [x, z, Radius]: hier stehen keine erfundenen Bäume
function setze(x, z, dreh, firstUeber, dach) {
  const a = 4.2 + R() * 1.8, b = 5 + R() * 2.5, c = Math.cos(dreh), s = Math.sin(dreh), p = umriss([[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]));
  if (HAUSPLAETZE.some(h => Math.hypot(h[0] - x, h[1] - z) < h[2] + 9)) return false;
  HAUSPLAETZE.push([x, z, 9]);
  const u = hoehe(x, z), first = firstUeber === null ? u + 8.5 + R() * 2 : firstUeber;
  // Der First läuft über die lange Seite: Die erste Kante muss eine kurze sein
  const k = kanten(p), q = k[0].l < k[1].l ? p : [p[1], p[2], p[3], p[0]];
  giebelhaus(q, u - 1.5, first - 2.4 - R(), first, PUTZ[(R() * 4) | 0], dach || ZIEGEL[(R() * 4) | 0]);
  return true;
}
function quartiere() {
  const [gx, gz] = GIEBEL;
  for (const o of DINGE.filter(d => d.gebiet)) {                         // Giebelhäuser im Westen: Gebiet und Firsthöhe stehen im Plan, die Plätze sind frei
    const p = umriss(o.p), x = p.map(q => q[0]), z = p.map(q => q[1]), soll = /nordwest/.test(o.id) ? 10 : 15, dach = C(o.f);
    for (let i = 0, n = 0; i < 400 && n < soll; i++) {
      const u = lerp(Math.min(...x), Math.max(...x), R()), v = lerp(Math.min(...z), Math.max(...z), R());
      if (innen(p, u, v) && Math.hypot(u - gx, v - gz) > 24 && Math.hypot(u + 200, v - 125) > 32 && setze(u, v, R() * 0.6 - 0.3, o.o - 1.2 + R() * 2, n % 3 ? null : mal(dach, 0.42))) n++;
    }
  }
  for (const [von, bis, r0, r1, soll] of [[-57.5, -40, 235, 292, 13], [-76, -63, 215, 292, 9], [-7, 3, 190, 292, 9]]) {       // dichte Stadt links und rechts vom Silo (Foto 09) und zwischen Halle und cremegelbem Block (Foto 04)
    for (let i = 0, n = 0; i < 200 && n < soll; i++) { const g = lerp(von, bis, R()) * Math.PI / 180, r = lerp(r0, r1, R()); if (setze(8 - Math.sin(g) * r, -Math.cos(g) * r, R() * 3, null, C(R() < 0.6 ? 0x7a4032 : 0x55504e))) n++; }
  }
  for (let i = 0, n = 0; i < 600 && n < 38; i++) {                       // weiter draussen, ohne die Lagen aus dem Plan und das Feld im Süden
    const w = R() * 6.2832, r = 170 + 120 * R(), x = 8 + Math.cos(w) * r, z = Math.sin(w) * r;
    if ((z > 95 && x > -160 && x < 170) || (x > -165 && x < 160 && z > -170) || (x > -2 && x < 145 && z < -120 && z > -305) || (x > 155 && x < 185 && z < -85 && z > -120) || (x < -125 && z > -45 && z < 200) || (x > 165 && z > 20 && z < 135)) continue;
    if (setze(x, z, R() * 3, null, null)) n++;
  }
}
