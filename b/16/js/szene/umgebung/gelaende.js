// Gelände, Nachbarhäuser, Bäume, Hügel und Kran in einem einzigen Netz: ein Zeichenaufruf. Masse aus docs/TERRASSE-AUFBAU.md,
// Abschnitt 8. Die Lampen der Terrasse reichen nicht so weit, deshalb rechnet das Material ohne Lichter: Himmelslicht je
// Himmelsrichtung, etwas Dunst in der Ferne, dazu erleuchtete Fenster. Alles im Eckpunkt gerechnet, der Bildpunkt kostet fast nichts.
// Farbe je Eckpunkt: r, g, b = Reflexion; w = Leuchten: 0 keines, > 0 erleuchtetes Fenster, −1 Warnlicht am Kran, −2 Warnlicht am Silo.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, mix, normalLocal, positionLocal, uniform, varying, vec3 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../../helfer.js';
import { licht } from './himmel.js';

export const GRUND = -12.5;                      // Gelände unter dem Balkonboden
export const KRAN = new THREE.Vector3(-57, 16.3, 46);
export const stufen = { fenster: uniform(0), blink: uniform(1), strasse: uniform(0) };                       // Fenster in cd/m², Warnlicht 0 bis 1, Schein der Strassenlampen in cd/m²

const AUGE = [8, 1.6, 0];                        // von hier aus gelten die Winkel der Hügelkette
const HUEGEL = [[-180, 4.5], [-163, 4.5], [-156, 4.2], [-147, 4.9], [-141, 4.6], [-135, 3.4], [-120, 2.4], [-100, 1.4], [-70, 0.8], [-56, 1.0], [-45, 2.1], [-30, 2.4], [-20, 2.1], [-11, 2.1], [-6, 2.7],
  [-1, 3.6], [7, 3.9], [15, 3.6], [20, 3.0], [30, 2.2], [47, 2.5], [51, 2.2], [95, 1.8], [105, 2.0], [120, 2.5], [150, 3.1], [176, 3.7], [180, 4.5]];
const WALD = [[95, 120], [40, 60], [-150, -139], [174, 180], [-180, -176]];                                   // hier ist der Kamm bewaldet

export function baue() {
  const pos = [], nor = [], far = [], R = rng(23);
  const C = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  const mal = (c, f) => c.map(v => v * f);
  // f: eine Farbe oder je Ecke eine; nn: Normalen je Ecke, sonst gilt die der Fläche
  const dreieck = (a, b, c, f, w = 0, nn = null) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) { const q = f[0].length ? f[i] : f; if (nn) nor.push(...nn[i]); else nor.push(n[0] / l, n[1] / l, n[2] / l); far.push(q[0], q[1], q[2], w); }
  };
  const viereck = (a, b, c, d, f, w, nn) => {                             // gegen den Uhrzeigersinn von aussen
    const e = (v, i, j, k) => v && v[0].length ? [v[i], v[j], v[k]] : v;
    dreieck(a, b, c, e(f, 0, 1, 2), w, e(nn, 0, 1, 2)); dreieck(a, c, d, e(f, 0, 2, 3), w, e(nn, 0, 2, 3));
  };
  const rauh = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  // Weiches Rauschen 0 bis 1. um: nach so vielen Einheiten in a beginnt es von vorn, für alles, was rundum läuft
  const weich = (a, b, um = 0) => { const i = Math.floor(a), j = Math.floor(b), u = smooth(0, 1, a - i), v = smooth(0, 1, b - j), h = (x, y) => rauh(um ? ((x % um) + um) % um : x, y); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  // Quader mit eigenen Farben: dach, dazu n, o, s, w je Seite. Die Unterseite entfällt, ausser unten ist gesetzt.
  const kasten = (x0, x1, y0, y1, z0, z1, f, mehr = {}) => {
    viereck([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], mehr.dach || f);
    viereck([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mehr.s || f);
    viereck([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], mehr.n || f);
    viereck([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], mehr.o || f);
    viereck([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], mehr.w || f);
    if (mehr.unten) viereck([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mehr.unten);
  };
  // Hauswände in Feldern von rund 5 m: Der Putz ist nie überall gleich hell, unter dem Dach und am Boden etwas dunkler (Fotos 07 und 12)
  const waende = (x0, x1, y0, y1, z0, z1, f, mehr = {}) => {
    const nx = Math.ceil((x1 - x0) / 5), ny = Math.ceil((y1 - y0) / 4.5), nz = Math.ceil((z1 - z0) / 5);
    const ton = (c, p) => mal(c, (0.90 + 0.20 * weich(p[0] * 0.23 + p[2] * 0.31, p[1] * 0.27 + p[2] * 0.11)) * (p[1] > y1 - 0.01 ? 0.90 : 1) * (0.92 + 0.08 * smooth(y0, y0 + 5, p[1])));
    const seite = (n, ort, c) => {
      for (let i = 0; i < n; i++) for (let j = 0; j < ny; j++) {
        const e = [ort(i / n, j / ny), ort((i + 1) / n, j / ny), ort((i + 1) / n, (j + 1) / ny), ort(i / n, (j + 1) / ny)];
        viereck(...e, e.map(p => ton(c, p)));
      }
    };
    const Y = v => lerp(y0, y1, v);
    seite(nx, (u, v) => [lerp(x0, x1, u), Y(v), z1], mehr.s || f); seite(nx, (u, v) => [lerp(x1, x0, u), Y(v), z0], mehr.n || f);
    seite(nz, (u, v) => [x1, Y(v), lerp(z1, z0, u)], mehr.o || f); seite(nz, (u, v) => [x0, Y(v), lerp(z0, z1, u)], mehr.w || f);
    viereck([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], mehr.dach || f);
  };
  const GLAS = C(0x2a323c), STORE = C(0x8d9093), RAHMEN = C(0xa9a59b), warm = [C(0xffb765), C(0xffc583), C(0xffa850), C(0xffe0b0)];
  // Fenster auf einer Seite: u läuft entlang der Wand, y ist die Mitte. Sie stehen 25 cm vor der Wand (nah: 8 cm), sonst reicht im Spiegelbild
  // der Fensterscheiben die Tiefengenauigkeit nicht, und die Wand schneidet Ecken weg.
  // Rundum läuft ein schmaler Rahmen: oben im Schatten des Sturzes, unten die helle Fensterbank; dem nahen Nachbarhaus und fernen Häusern fehlt er. Das Glas spiegelt oben den Himmel; vor
  // einigen dunklen Fenstern ist der Storen halb oder ganz unten.
  const fenster = (b, seite, u, y, br, ho, an) => {
    const e = b.nah ? 0.08 : 0.25, f = an ? warm[(R() * 4) | 0] : GLAS, w = an ? 0.5 + R() * 0.7 : 0, y0 = y - ho / 2, y1 = y + ho / 2;
    const P = { s: (h, v, d) => [u + h, v, b.z1 + d], n: (h, v, d) => [u - h, v, b.z0 - d], o: (h, v, d) => [b.x1 + d, v, u - h], w: (h, v, d) => [b.x0 - d, v, u + h] }[seite];
    const feld = (ya, yb, f) => viereck(P(-br / 2, ya, e), P(br / 2, ya, e), P(br / 2, yb, e), P(-br / 2, yb, e), f, w);
    const wurf = rauh(u * 3.1 + y, y * 1.7 + br), zu = an || b.nah || wurf > 0.3 ? 0 : wurf < 0.1 ? 1 : 0.45, ym = lerp(y1, y0, zu), hell = mal(GLAS, b.nah ? 1 : 1.9);
    if (zu < 1) feld(y0, ym, an ? f : [GLAS, GLAS, hell, hell]);
    if (zu > 0) feld(ym, y1, STORE);
    if (b.nah || b.fern) return;
    const g = 0.09, i = [P(-br / 2, y0, e), P(br / 2, y0, e), P(br / 2, y1, e), P(-br / 2, y1, e)], a = [P(-br / 2 - g, y0 - g, e), P(br / 2 + g, y0 - g, e), P(br / 2 + g, y1 + g, e), P(-br / 2 - g, y1 + g, e)];
    for (let k = 0; k < 4; k++) viereck(a[k], a[(k + 1) % 4], i[(k + 1) % 4], i[k], mal(RAHMEN, [1.25, 0.8, 0.35, 0.8][k]));
  };
  const flachdach = C(0x77766f);
  // Wohnblock mit Flachdach, Dachrand und Fensterreihen; an = Anteil erleuchteter Fenster
  const block = b => {
    waende(b.x0, b.x1, GRUND, b.y, b.z0, b.z1, b.f, { ...b.mehr, dach: b.dach || flachdach });
    const r = b.mehr && b.mehr.rand || mal(b.f, 0.8);
    kasten(b.x0 - 0.12, b.x1 + 0.12, b.y, b.y + 0.12, b.z0 - 0.12, b.z1 + 0.12, r, { dach: b.dach || flachdach, unten: r });
    let k = 0;
    for (const s of b.seiten || 'nosw') {
      const l0 = s === 'n' || s === 's' ? b.x0 : b.z0, l1 = s === 'n' || s === 's' ? b.x1 : b.z1, t = b.takt || 3.4;
      for (let y = b.y - 1.6; y > GRUND + 1; y -= 2.9) for (let u = l0 + t / 2; u < l1 - 1; u += t)
        fenster(b, s, u, y, b.br || 1.4, b.ho || 1.3, k++ > 0 && R() < (b.an ?? 0.07));
    }
  };
  const giebel = (x0, x1, y, z0, z1, first, wand, dach, laengs, unten = GRUND) => {                // laengs: First entlang x
    waende(x0, x1, unten, y, z0, z1, wand);
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, h = y + first, o = 0.5; dach = [mal(dach, 0.86), mal(dach, 0.86), mal(dach, 1.12), mal(dach, 1.12)];
    if (laengs) {
      viereck([x0 - o, y - 0.2, z1 + o], [x1 + o, y - 0.2, z1 + o], [x1 + o, h, zm], [x0 - o, h, zm], dach); viereck([x1 + o, y - 0.2, z0 - o], [x0 - o, y - 0.2, z0 - o], [x0 - o, h, zm], [x1 + o, h, zm], dach);
      dreieck([x1, y, z1], [x1, y, z0], [x1, h, zm], wand); dreieck([x0, y, z0], [x0, y, z1], [x0, h, zm], wand);
    } else {
      viereck([x1 + o, y - 0.2, z1 + o], [x1 + o, y - 0.2, z0 - o], [xm, h, z0 - o], [xm, h, z1 + o], dach); viereck([x0 - o, y - 0.2, z0 - o], [x0 - o, y - 0.2, z1 + o], [xm, h, z1 + o], [xm, h, z0 - o], dach);
      dreieck([x0, y, z1], [x1, y, z1], [xm, h, z1], wand); dreieck([x1, y, z0], [x0, y, z0], [xm, h, z0], wand);
    }
  };
  const ico = n => new THREE.IcosahedronGeometry(1, n).attributes.position.array, kugel = ico(1), kronen = [kugel, ico(3), ico(9)];
  // Baumkrone als unregelmässige Kugel, unten schmaler, mit Ästen als Beulen. Farbe und Normale gehören zur Ecke, nicht zum Dreieck: weiche
  // Laubmassen statt Kanten; innen, in den Mulden und unten dunkler. fein: 0 fern, 1 näher, 2 die grossen Bäume im Südwesten
  const baum = (x, z, spitze, r, f, fein = 0) => {
    const k = kronen[fein], h = Math.min(spitze - GRUND, r * 2.6), y = spitze - h / 2, a = R() * 6.28;
    const ecke = i => {
      const q = [k[i], k[i + 1], k[i + 2]], grob = Math.sin(q[0] * 5 + a) * Math.sin(q[1] * 6 + a * 2) + 0.7 * Math.sin(q[2] * 8 + q[0] * 5 + a), zack = rauh(Math.round(q[0] * 97) + a, Math.round(q[1] * 89) + Math.round(q[2] * 83) * 1.7) - 0.5;
      const m = 0.84 + 0.10 * grob + 0.20 * zack, l = Math.hypot(q[0] / r, q[1] * 2 / h, q[2] / r);
      return { p: [x + q[0] * r * m, y + q[1] * h / 2 * m, z + q[2] * r * m], n: [q[0] / r / l, q[1] * 2 / h / l, q[2] / r / l], f: mal(f, Math.max(0.3, 0.92 + 0.26 * grob + 1.1 * zack + 0.28 * q[1])) };
    };
    for (let i = 0; i < k.length; i += 9) { const e = [ecke(i), ecke(i + 3), ecke(i + 6)]; dreieck(e[0].p, e[1].p, e[2].p, e.map(v => v.f), 0, e.map(v => v.n)); }
    kasten(x - 0.3, x + 0.3, GRUND, y, z - 0.3, z + 0.3, C(0x3a2f26));
  };

  /* ---------- Boden und Strassen ---------- */
  const strasse = C(0x4a4b4e), wege = C(0x7b7a75), gruen = [C(0x43522f), C(0x4a5a35), C(0x3d4a2c), C(0x55603c)];
  const rasen = Array.from({ length: 256 }, () => gruen[(R() * 4) | 0]);    // Rasen und Gärten: Farbe alle 45 m, dazwischen weich, mit feineren Flecken
  const grund = (a, b) => {
    const i = Math.floor(a), j = Math.floor(b), t = (x, y) => rasen[(x & 15) * 16 + (y & 15)], u = a - i, v = b - j, k = 0.84 + 0.32 * weich(a * 3 + 20, b * 3 + 20);
    return [0, 1, 2].map(c => k * lerp(lerp(t(i, j)[c], t(i + 1, j)[c], u), lerp(t(i, j + 1)[c], t(i + 1, j + 1)[c], u), v));
  };
  for (let i = -16; i < 16; i++) for (let j = -16; j < 16; j++) {
    const o = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]]; viereck(...o.map(([x, z]) => [x * 22.5, GRUND, z * 22.5]), o.map(([x, z]) => grund(x / 2, z / 2)));
  }
  const flaeche = (x0, x1, z0, z1, f, y = 0.25) => viereck([x0, GRUND + y, z1], [x1, GRUND + y, z1], [x1, GRUND + y, z0], [x0, GRUND + y, z0], f);
  flaeche(-300, 300, 14, 20.5, strasse); flaeche(-300, 300, -40, -34, strasse); flaeche(-300, 300, 50, 56, strasse); flaeche(-300, 300, -115, -108, strasse);
  flaeche(27, 33, -300, 300, strasse, 0.3); flaeche(-41, -35, -300, 300, strasse, 0.3);
  flaeche(-5.9, -1.2, -34, 14, wege, 0.28); flaeche(-30, 27, 11.6, 13.4, wege, 0.28); flaeche(2, 22, 21.5, 27, C(0x5a5a5a), 0.28); flaeche(-34, 26, -33, -24, C(0x5d5c5a), 0.28);

  for (let x = -120; x < 130; x += 7) flaeche(x, x + 3, 17.1, 17.4, C(0xa9a9a4), 0.32);                       // Mittellinie
  const hecke = C(0x2f3d24); [[-30, -7, 10.2, 11.2], [-0.4, 26, 9.6, 10.6], [-0.4, 0.6, -22.4, -12], [2, 26, 21, 21.4], [-34, 26, -23.4, -22.4], [24.6, 25.6, -22, 9]].forEach(a => kasten(a[0], a[1], GRUND, GRUND + 1.5, a[2], a[3], hecke));
  const auto = (x, z, laengs, f) => {                                     // Wagenkasten und Kabine
    const l = laengs ? 2.2 : 0.9, b = laengs ? 0.9 : 2.2, y = GRUND + 0.55;
    kasten(x - l, x + l, y, y + 0.55, z - b, z + b, f); kasten(x - l * (laengs ? 0.55 : 0.85), x + l * (laengs ? 0.5 : 0.85), y + 0.55, y + 1.05, z - b * (laengs ? 0.85 : 0.5), z + b * (laengs ? 0.85 : 0.55), C(0x20242a), { dach: f });
  };
  const lacke = [C(0x2b2d31), C(0x8a8d90), C(0xb9bab8), C(0x3d4a63), C(0x6b2622), C(0x55575a)];
  for (let i = 0; i < 7; i++) if (i !== 2 && i !== 5) auto(3.6 + i * 2.75, 24.2, false, lacke[i % 6]);
  for (let i = 0; i < 16; i++) if (i % 5 !== 3 && i % 7 !== 5) auto(-31 + i * 3.1, -28.5, false, lacke[(i * 5) % 6]);
  auto(-9, 15.6, true, lacke[1]); auto(17, 19, true, lacke[0]);

  /* ---------- Unser Haus unter der Attika ---------- */
  const putz = C(0x8d8d8f);
  kasten(-0.68, 23, GRUND, -0.4, -10.55, 2.44, C(0x9fae7c), { dach: putz });

  /* ---------- Westliches Nachbarhaus: unsere Attika, gespiegelt und 0,45 m höher ---------- */
  const lind = C(0x9fae7c), blech = C(0x55595f), beton = C(0xa3a5a6), stahl = C(0x3a3d44), hell = C(0xc4c6c7), gras = C(0x6d6a48);
  kasten(-29, -6.19, GRUND, 0.80, -10.65, -0.1, lind, { dach: C(0x4a5138) });
  kasten(-29, -6.6, GRUND, 0.45, -0.1, 2.36, lind, { dach: C(0x8e9093) });
  kasten(-6.40, -6.15, 0.80, 0.92, -10.70, -0.1, hell);
  kasten(-6.55, -6.49, 0.92, 1.45, -10.3, -0.1, blech); kasten(-6.68, -6.62, 0.2, 1.45, -0.1, 2.36, blech); kasten(-29, -6.62, 0.2, 1.45, 2.32, 2.38, blech); kasten(-29, -6.5, 0.92, 1.45, -10.33, -10.27, blech);
  kasten(-6.56, -6.48, 1.64, 1.67, -10.3, -0.1, hell, { unten: hell });
  for (let z = -10.3; z < -0.1; z += 1.2) kasten(-6.55, -6.45, 0.92, 1.66, z - 0.02, z + 0.02, hell);
  for (let z = -10.2; z < 2.3; z += 0.45) kasten(-6.62, -6.46, 0.95, 1.43, z - 0.05, z + 0.05, mal(blech, 0.72));                          // dunklere Lamellen im Blech
  kasten(-28, -15.24, 0.45, 2.85, -8.6, -0.1, putz);
  kasten(-28.8, -13.76, 2.85, 3.15, -8.74, 2.38, beton, { unten: C(0x8f8e89) });
  kasten(-28.6, -13.95, 3.15, 3.43, -8.55, 2.19, hell, { dach: gras });
  for (let i = 0; i < 46; i++) { const x = -14.2 - R() * 14, z = -8.3 + R() * 10.2, h = 0.12 + R() * 0.22; dreieck([x - 0.05, 3.43, z], [x + 0.05, 3.43, z + 0.05], [x + 0.03, 3.43 + h, z], C(0x8a8050)); dreieck([x + 0.05, 3.43, z + 0.05], [x - 0.05, 3.43, z], [x + 0.03, 3.43 + h, z], C(0x8a8050)); }
  kasten(-18.4, -15.24, 0.45, 3.45, -10.48, -8.5, mal(putz, 0.85), { dach: hell }); kasten(-18.4, -15.24, 3.45, 4.35, -10.33, -8.23, mal(putz, 0.85)); kasten(-18.44, -15.2, 4.35, 4.39, -10.37, -8.19, stahl);
  const nach = { x0: -28, x1: -15.24, z0: -8.6, z1: -0.1, nah: true };
  fenster(nach, 'o', -4.95, 1.62, 1.85, 2.1, true); fenster(nach, 'o', -2.6, 1.62, 1.75, 2.1, false);                                      // Schiebetür nach Osten
  kasten(-15.24, -15.18, 0.5, 2.7, -3.85, -3.62, stahl);
  kasten(-15.24, -14.95, 2.62, 2.78, -6.1, -1.5, hell, { unten: hell });                                                                   // Markise darüber
  [[-17.2, 1.8, true], [-20.4, 2.6, false], [-24.4, 2.6, false]].forEach(([x, b, an]) => fenster(nach, 's', x, 1.5, b, 2.0, an));
  [-17.2, -21.7, -26.2].forEach(x => kasten(x - 0.07, x + 0.07, 0.45, 2.85, 1.95, 2.09, stahl));

  /* ---------- Gelbe Blöcke im Südwesten, mit Loggien ---------- */
  const orange = C(0xd9952e), beige = C(0xcdb98a);
  [{ x0: -25, x1: -13.5, z0: 24, z1: 38, y: 4.6, an: 3 }, { x0: -62, x1: -45, z0: 26, z1: 40, y: 6.0, an: 2 }].forEach(b => {
    waende(b.x0, b.x1, GRUND, b.y, b.z0, b.z1, orange, { n: beige, dach: flachdach });
    kasten(b.x0 - 0.15, b.x1 + 0.15, b.y, b.y + 0.15, b.z0 - 0.15, b.z1 + 0.15, C(0x8d8a83), { unten: beige });
    let n = 0;
    for (let y = b.y - 1.5, g = 0; y > GRUND + 1; y -= 2.9, g++) {
      const xn = b.x1 - 3.4; fenster(b, 'n', xn, y, 0.7, 1.5, g === 1 && n++ < b.an); fenster(b, 'n', xn - 1.7, y, 0.7, 1.5, false);
      fenster(b, 'o', b.z0 + 3, y, 1.8, 1.5, g === 0 && n++ < b.an);
      viereck([b.x1 + 0.2, y - 1.0, b.z0 + 9.6], [b.x1 + 0.2, y - 1.0, b.z0 + 5.4], [b.x1 + 0.2, y + 1.0, b.z0 + 5.4], [b.x1 + 0.2, y + 1.0, b.z0 + 9.6], C(0x5a4a34));          // Loggia als dunkle Nische
      kasten(b.x1, b.x1 + 0.32, y - 1.15, y - 0.15, b.z0 + 5.4, b.z0 + 9.6, mal(orange, 0.92));
      fenster(b, 'o', b.z0 + 12, y, 1.4, 1.5, g === 2 && n++ < b.an);
    }
  });

  /* ---------- Kran: Gittermast und Ausleger quer zum Blick ---------- */
  const gelb = C(0xb8913a), stab = (a, b, d = 0.11) => {                  // dünner Vierkant zwischen zwei Punkten
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(), g = new THREE.BoxGeometry(d, l, d);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(l))).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    const p = g.toNonIndexed().attributes.position.array;
    for (let i = 0; i < p.length; i += 9) dreieck([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]], gelb);
  };
  const kx = KRAN.x, kz = KRAN.z, q = [-0.58, -0.81];                    // Richtung des Auslegers, quer zur Achse Balkon–Kran; vom Balkon aus nach rechts (Foto 01)
  [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]].forEach(([a, b]) => stab([kx + a, GRUND, kz + b], [kx + a, 13.6, kz + b]));
  for (let y = -2, i = 0; y < 13; y += 1.6, i++) { const s = i % 2 ? 0.7 : -0.7; stab([kx - s, y, kz + 0.7], [kx + s, y + 1.6, kz + 0.7], 0.08); stab([kx + 0.7, y, kz - s], [kx + 0.7, y + 1.6, kz + s], 0.08); }
  const arm = t => [kx + q[0] * t, 13.6 + Math.max(0, t) * 0.05, kz + q[1] * t];
  for (let t = -7; t < 20; t += 1.8) { const a = arm(t), b = arm(t + 1.8), m = arm(t + 0.9); m[1] += 0.9; stab(a, b); if (t > 0) { stab(a, m, 0.07); stab(m, b, 0.07); const n = arm(t + 2.7); n[1] += 0.9; stab(m, n, 0.08); } }
  stab([kx, 13.6, kz], [kx, 16, kz], 0.3); stab([kx, 16, kz], [arm(17)[0], arm(17)[1] + 0.9, arm(17)[2]], 0.06); stab([kx, 16, kz], arm(-7), 0.06);
  kasten(kx - 0.8 - q[0] * 6.4, kx + 0.8 - q[0] * 6.4, 12.0, 13.6, kz - 0.8 - q[1] * 6.4, kz + 0.8 - q[1] * 6.4, C(0x6d6c69), { unten: C(0x6d6c69) });
  const lampe = (x, y, z, r, w) => { for (let i = 0; i < kugel.length; i += 9) dreieck([x + kugel[i] * r, y + kugel[i + 1] * r, z + kugel[i + 2] * r], [x + kugel[i + 3] * r, y + kugel[i + 4] * r, z + kugel[i + 5] * r], [x + kugel[i + 6] * r, y + kugel[i + 7] * r, z + kugel[i + 8] * r], [1, 0.05, 0.02], w); };
  lampe(kx, KRAN.y, kz, 0.28, -1);

  /* ---------- Süden und Südosten ---------- */
  const creme = C(0xc3ae86);
  waende(-1, 13, GRUND, 4.0, 29, 41, creme, { dach: flachdach }); kasten(-1.15, 13.15, 4.0, 4.12, 28.85, 41.15, C(0x8d8a83), { unten: creme });
  const b0 = { x0: -1, x1: 13, z0: 29, z1: 41 }; fenster(b0, 'n', 6.7, 1.95, 0.5, 1.3, false); fenster(b0, 'n', 4.3, 1.95, 1.1, 1.3, false);
  const rosa = C(0xc9b3a4), rosa2 = C(0xcfc0a6);
  [{ x0: 44, x1: 61, z0: 60, z1: 72, y: 3.6 }, { x0: 42, x1: 60, z0: 85, z1: 97, y: 4.9 }, { x0: 35, x1: 45, z0: 82, z1: 94, y: 5.1 }].forEach((b, i) => {
    block({ ...b, f: i ? rosa2 : rosa, seiten: 'nw', takt: 3.6, an: 0.13 });
    for (let y = b.y - 2.4; y > GRUND; y -= 2.9) kasten(b.x0 - 1.4, b.x0, y - 0.55, y + 0.45, b.z0 + 0.5, b.z0 + 4.6, mal(rosa, 0.7), { unten: C(0x50483f) });
  });
  kasten(-12, -2, GRUND, 2.2, 72, 82, C(0xc9c9c5), { dach: flachdach, n: C(0x7e5c42) }); kasten(-13, -1, 2.2, 2.5, 71, 83, C(0xdadad6), { unten: C(0xaaa89f) });
  fenster({ z0: 72 }, 'n', -8.6, 0.6, 3.4, 1.8, true); fenster({ z0: 72 }, 'n', -4.4, 0.6, 2.6, 1.8, false);

  /* ---------- Westen: Giebelhäuser ---------- */
  const ziegel = [C(0x6e4032), C(0x7a4a38), C(0x5f3a30)], weiss = C(0xbdbab2);
  [[-52, -43, -3.4, 2, 10, 2.8, 1], [-66, -57, -3.0, -5, 3, 2.7, 0], [-79, -69, -2.6, 8, 17, 2.5, 1], [-53, -45, -4.2, 13, 20, 2.7, 0], [-68, -60, -2.8, 12, 20, 2.7, 0], [-81, -72, -2.9, -6, 3, 2.9, 1]].forEach((h, i) => {
    giebel(h[0], h[1], h[2], h[3], h[4], h[5], weiss, ziegel[i % 3], h[6] === 1);
    fenster({ x1: h[1] }, 'o', (h[3] + h[4]) / 2, h[2] - 1.4, 1.2, 1.3, i % 3 === 0);
  });

  /* ---------- Norden: Halle, Blöcke, Hochhäuser ---------- */
  const well = [C(0x9da1a3), C(0x7f8486)];
  const halle = (y0, y1, f) => {                                          // Band rundum. Helle und dunkle Bänder liegen in einer Ebene: nichts steht vor, nichts reisst im Spiegelbild
    viereck([-60, y0, -43], [0.3, y0, -43], [0.3, y1, -43], [-60, y1, -43], f); viereck([0.3, y0, -43], [0.3, y0, -65], [0.3, y1, -65], [0.3, y1, -43], f);
    viereck([0.3, y0, -65], [-60, y0, -65], [-60, y1, -65], [0.3, y1, -65], f); viereck([-60, y0, -65], [-60, y0, -43], [-60, y1, -43], [-60, y1, -65], f);
  };
  let rand = 2.0;
  for (let y = 1.7; y > -6; y -= 0.6) { halle(y, rand, well[0]); halle(y - 0.24, y, well[1]); rand = y - 0.24; }
  halle(GRUND, rand, well[0]); viereck([-60, 2, -43], [0.3, 2, -43], [0.3, 2, -65], [-60, 2, -65], C(0x8b8e90));
  kasten(-44, -38, 2.0, 2.7, -57, -51, C(0xb4babd)); kasten(-20, -14, 2.0, 2.7, -57, -51, C(0xb4babd));
  [[-31, 7.2], [-25.5, 9.4], [-20, 6.0], [-15, 6.6]].forEach(([x, y]) => kasten(x - 0.12, x + 0.12, GRUND, y, -75.1, -74.9, C(0x8b8d8f)));    // Masten hinter der Halle
  block({ x0: 19, x1: 32, z0: -210, z1: -197, y: 5.9, f: C(0x8a4f3a), seiten: 'sw', an: 0.16, fern: true });
  block({ x0: 25, x1: 45, z0: -130, z1: -118, y: 3.9, f: C(0xcdb77f), seiten: 'sw', takt: 2.9, br: 1.7, an: 0.24, fern: true }); kasten(33, 38, 3.9, 6.2, -127, -122, C(0xcdb77f));
  block({ x0: 72, x1: 84, z0: -260, z1: -246, y: 11, f: C(0x9a9a98), seiten: 'sw', takt: 3, br: 2.7, ho: 1.5, an: 0.1, fern: true });
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, p = (w, y) => [103 + 5 * Math.cos(w), y, -231 + 5 * Math.sin(w)]; viereck(p(b, GRUND), p(a, GRUND), p(a, 6), p(b, 6), C(0xb7a888)); dreieck([103, 6.4, -231], p(b, 6), p(a, 6), flachdach); }
  block({ x0: 110, x1: 119, z0: -195, z1: -185, y: 6.7, f: C(0xc9bd98), seiten: 'sw', an: 0.05, fern: true });
  const silo = C(0x8f887b);
  kasten(213, 224, GRUND, 11, -140, -120, silo, { dach: flachdach }); kasten(215, 222, 11, 15.5, -136, -124, silo); kasten(217, 220, 15.5, 18, -133, -127, silo); kasten(218.3, 218.7, 18, 22, -130.2, -129.8, stahl);
  lampe(218.5, 22.3, -130, 0.6, -2);
  for (let i = 0; i < 4; i++) {                                           // Reihenhäuser unter dem Geländer im Nordosten
    const x = 15 + i * 14.2, z = -45 + (i % 2) * 3, b = { x0: x, x1: x + 12.6, z0: z, z1: z + 14, y: 0.1 + (i % 3) * 0.2, f: C(0xb9a988) };
    block({ ...b, seiten: 'sw', takt: 3.1, br: 1.9, an: 0.08 });
    for (let u = x + 3; u < x + 12; u += 3.1) kasten(u, u + 0.08, b.y - 2.6, b.y - 0.5, z + 14, z + 15.6, C(0x8c9a9c));
  }

  /* ---------- Einfache Häuser in den Lücken ---------- */
  const belegt = [[-31, 24, -13, 13], [-28, -10, 21, 41], [-65, -42, 23, 43], [-4, 16, 26, 44], [32, 64, 57, 100], [-15, 1, 69, 85], [-84, -40, -9, 23], [-63, 3, -78, -40], [16, 35, -213, -194], [22, 48, -133, -115], [69, 87, -263, -243], [96, 122, -238, -182], [210, 227, -143, -117], [12, 74, -48, -22], [-60, -50, 40, 60]];
  const strassen = [[-300, 300, 13, 21.5], [-300, 300, -41, -33], [-300, 300, 49, 57], [-300, 300, -116, -107], [26, 34, -300, 300], [-42, -34, -300, 300]];
  const putze = [C(0xb8b2a4), C(0xa9a294), C(0xc0b69c), C(0xb3a79a), C(0x9f9c96)];
  for (let i = 0, n = 0; i < 1500 && n < 105; i++) {
    const w = R() * 6.2832, r = 38 + 230 * Math.sqrt(R()), x = 8 + Math.cos(w) * r, z = Math.sin(w) * r, a = 4.5 + R() * 4, b = 4.5 + R() * 4;
    if ([...belegt, ...strassen].some(o => x + a > o[0] && x - a < o[1] && z + b > o[2] && z - b < o[3])) continue;
    belegt.push([x - a - 2, x + a + 2, z - b - 2, z + b + 2]); n++;
    const y = -5.6 + R() * 3.4 + (r > 150 ? 0.8 : 0), f = putze[(R() * 5) | 0];
    if (R() < 0.62) giebel(x - a, x + a, y, z - b, z + b, 2.2 + R(), f, ziegel[(R() * 3) | 0], R() < 0.5); else waende(x - a, x + a, GRUND, y + 1.4, z - b, z + b, f, { dach: flachdach });
    const s = Math.abs(x - 8) > Math.abs(z) ? (x > 8 ? 'w' : 'o') : (z > 0 ? 'n' : 's'), h = { x0: x - a, x1: x + a, z0: z - b, z1: z + b, fern: r > 90 }, m = s === 'w' || s === 'o' ? z : x;
    fenster(h, s, m - 2, y - 1.4, 1.2, 1.3, R() < 0.3); fenster(h, s, m + 2, y - 1.4, 1.2, 1.3, R() < 0.12); fenster(h, s, m, y - 4.2, 1.6, 1.3, R() < 0.1);
  }

  /* ---------- Bäume ---------- */
  belegt.push([-34, 26, -33.5, -22.4], [2, 22, 21, 27]);                   // keine Bäume auf den Parkplätzen
  const laub = [C(0x2f3d22), C(0x38472a), C(0x2a3820), C(0x414a2a)];
  baum(-35, 28, 2, 5, laub[0], 2); baum(-40, 35, 2, 5.5, laub[1], 2); baum(-31, 45, 0.6, 5, laub[2], 2); baum(-7.5, -150, 7.2, 6, laub[2]);
  for (let i = 0, n = 0; i < 900 && n < 95; i++) {
    const w = R() * 6.2832, r = 17 + 190 * Math.sqrt(R()), x = 8 + Math.cos(w) * r, z = Math.sin(w) * r, g = 1.8 + R() * 2.4;
    if ([...belegt, ...strassen].some(o => x + g > o[0] && x - g < o[1] && z + g > o[2] && z - g < o[3])) continue;
    n++; baum(x, z, GRUND + 5 + R() * 6, g, laub[(R() * 4) | 0], r < 75 ? 1 : 0);
  }

  /* ---------- Hügel: hinter dem flachen Gelände ansteigend, Wald und Felder ---------- */
  // Farbe und Normale je Ecke. Wiesen und Äcker sind unregelmässige Felder, dazwischen Hecken und Waldstücke, dazu ein paar Höfe (Fotos 07 und 12).
  const NA = 660, NR = 13, R0 = 300, R1 = 820, FELDER = 54, feld = [C(0x44603a), C(0x4d6a40), C(0x5d7a48), C(0x7b7a4c), C(0x3e5836), C(0x68824c)], wald = C(0x1a2f26);
  const rund = i => ((i % NA) + NA) % NA;
  const forst = (i, t) => {                                               // 0 Feld, 1 Wald
    const a = rund(i) / NA, n = 0.60 * weich(a * 44, t * 3.4 + 5, 44) + 0.40 * weich(a * 260, t * 9 + 9, 260);
    return Math.max(smooth(0.545, 0.575, n), istWald(180 - a * 360) ? smooth(0.70, 0.82, t + (n - 0.5) * 0.4) : 0);
  };
  const punkt = (i, j) => {
    const v = rund(i), innen = j > 0 && j < NR, t = (j + (innen ? (rauh(v, j + 40) - 0.5) * 0.7 : 0)) / NR, a = (i + (innen ? (rauh(v, j + 80) - 0.5) * 0.7 : 0)) / NA, yaw = 180 - (a - Math.floor(a)) * 360, g = yaw * Math.PI / 180, r = R0 + (R1 - R0) * t;
    const w = forst(i, j / NR), e = winkel(yaw) + (j === NR ? rauh(v, 3) * (0.05 + 0.24 * w) - 0.07 : 0);
    const ziel = AUGE[1] + Math.tan(e * Math.PI / 180) * R1, y = lerp(GRUND - 0.3, ziel, Math.pow(t, 1.15)) + (innen ? (weich(a * 36, t * 4.5, 36) - 0.5) * 20 * t * (1 - t) + w * (1.5 + 3 * rauh(v, j)) * (1 - t) : 0);
    return [AUGE[0] - Math.sin(g) * r, y, AUGE[2] - Math.cos(g) * r];
  };
  const farbe = (i, j) => {
    const v = rund(i), t = j / NR, a = v / NA * FELDER + 1.2 * (weich(v / NA * 40, t * 4, 40) - 0.5) + t * 1.5, b = t * 7;
    let d1 = 9, d2 = 9, nr = 0;                                           // nächster und zweitnächster Feldmittelpunkt
    for (let x = Math.floor(a) - 1; x < Math.floor(a) + 2; x++) for (let y = Math.floor(b) - 1; y < Math.floor(b) + 2; y++) {
      const k = ((x % FELDER) + FELDER) % FELDER, d = Math.hypot(x + 0.15 + 0.7 * rauh(k, y + 11) - a, y + 0.15 + 0.7 * rauh(k, y + 23) - b);
      if (d < d1) { d2 = d1; d1 = d; nr = rauh(k, y + 31); } else if (d < d2) d2 = d;
    }
    const hecke = nr > 0.35 ? 0.75 * smooth(0.16, 0.06, d2 - d1) : 0, w = Math.max(forst(i, t), hecke), f = feld[(nr * 6) | 0], korn = rauh(v, j + 7);
    return f.map((c, n) => lerp(c * (0.92 + 0.16 * korn), wald[n] * (0.55 + 0.75 * korn), w) * 0.78);
  };
  const netzpunkte = [], farben = [], normalen = [];
  for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) { netzpunkte.push(punkt(i, j)); farben.push(farbe(i, j)); }
  const nr = (i, j) => clamp(j, 0, NR) * NA + rund(i);
  for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) {
    const [l, r, u, o] = [nr(i - 1, j), nr(i + 1, j), nr(i, j - 1), nr(i, j + 1)].map(k => netzpunkte[k]), p = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], q = [o[0] - u[0], o[1] - u[1], o[2] - u[2]];
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l0 = Math.hypot(...n); normalen.push(mal(n, 1 / l0));
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) {
    const k = [nr(i, j), nr(i + 1, j), nr(i + 1, j + 1), nr(i, j + 1)]; viereck(...k.map(n => netzpunkte[n]), k.map(n => farben[n]), 0, k.map(n => normalen[n]));
  }
  const hoefe = [];
  for (let k = 0; k < 90 && hoefe.length < 20; k++) {                       // Höfe auf den Feldern
    const i = Math.floor(rauh(k, 501) * NA), j = 4 + Math.floor(rauh(k, 502) * (NR - 6)); if (forst(i, j / NR) > 0.05 || hoefe.some(h => Math.abs(h - i) < 12)) continue;
    const [x, y, z] = netzpunkte[nr(i, j)], a = 4 + 3 * rauh(k, 503); hoefe.push(i);
    if (z < 0 && x > 0 && x < 70) continue;                               // stünde hinter dem roten Block und sähe aus wie ein Anbau daran
    giebel(x - a, x + a, y + 3.2, z - a * 0.7, z + a * 0.7, 3.4, rauh(k, 504) < 0.6 ? weiss : C(0x6b5444), ziegel[(rauh(k, 505) * 3) | 0], k % 2 === 0, y - 8);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(far, 4));
  const netz = new THREE.Mesh(g, material());
  netz.name = 'gelaende'; netz.frustumCulled = false; netz.renderOrder = 5;                                 // nach der Terrasse: Verdecktes kostet so keine Bildpunkte
  return netz;
}

function istWald(yaw) { return WALD.some(w => yaw >= w[0] && yaw <= w[1]); }
function winkel(yaw) {                           // Höhe der Hügelkette in Grad, weich zwischen den Stützwerten
  for (let i = 1; i < HUEGEL.length; i++) if (yaw <= HUEGEL[i][0]) { const a = HUEGEL[i - 1], b = HUEGEL[i]; return lerp(a[1], b[1], smooth(0, 1, clamp((yaw - a[0]) / (b[0] - a[0]), 0, 1))); }
  return HUEGEL[HUEGEL.length - 1][1];
}

function material() {
  const f = attribute('color', 'vec4'), n = normalLocal, q = n.mul(n), w = f.w;
  const oben = licht.oben.mul(n.y.greaterThan(0).select(1, 0.12));
  const L = n.x.lessThan(0).select(licht.west, licht.ost).mul(q.x).add(oben.mul(q.y)).add(n.z.greaterThan(0).select(licht.sued, licht.nord).mul(q.z));
  const fern = positionLocal.sub(cameraPosition).length().mul(-1 / 8000).exp().oneMinus();
  const leuchten = w.greaterThan(0).select(w.mul(stufen.fenster), w.lessThan(-1.5).select(stufen.fenster.mul(2), w.lessThan(-0.5).select(stufen.fenster.mul(2.5).mul(stufen.blink), 0)));
  const matt = w.equal(0).select(vec3(f.rgb), w.greaterThan(0).select(vec3(0.05), vec3(0.1, 0.01, 0.01)));
  const tief = positionLocal.y.smoothstep(GRUND, -3).oneMinus();          // unten zwischen den Häusern kommt weniger Himmel an, dafür das Licht der Strassenlampen
  const schein = matt.mul(vec3(1, 0.74, 0.48)).mul(stufen.strasse).mul(tief.mul(0.9).add(0.1)).mul(fern.oneMinus());
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'gelaende'; m.lights = false; m.fog = false;
  m.colorNode = varying(mix(matt.mul(L).mul(tief.mul(-0.55).add(1)), licht.dunst, fern).add(schein).add(f.rgb.mul(leuchten)));
  return m;
}
