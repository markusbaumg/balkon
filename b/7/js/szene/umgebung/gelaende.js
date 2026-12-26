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
  const dreieck = (a, b, c, f, w = 0) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) { nor.push(n[0] / l, n[1] / l, n[2] / l); far.push(f[0], f[1], f[2], w); }
  };
  const viereck = (a, b, c, d, f, w) => { dreieck(a, b, c, f, w); dreieck(a, c, d, f, w); };                   // gegen den Uhrzeigersinn von aussen
  // Quader mit eigenen Farben: dach, dazu n, o, s, w je Seite. Die Unterseite entfällt, ausser unten ist gesetzt.
  const kasten = (x0, x1, y0, y1, z0, z1, f, mehr = {}) => {
    viereck([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], mehr.dach || f);
    viereck([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mehr.s || f);
    viereck([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], mehr.n || f);
    viereck([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], mehr.o || f);
    viereck([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], mehr.w || f);
    if (mehr.unten) viereck([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mehr.unten);
  };
  const GLAS = C(0x2a323c), warm = [C(0xffb765), C(0xffc583), C(0xffa850), C(0xffe0b0)];
  // Fenster auf einer Seite: u läuft entlang der Wand, y ist die Mitte
  const fenster = (b, seite, u, y, br, ho, an) => {
    const e = b.fern ? 0.2 : 0.04, f = an ? warm[(R() * 4) | 0] : GLAS, w = an ? 0.5 + R() * 0.7 : 0, a = u - br / 2, c = u + br / 2, y0 = y - ho / 2, y1 = y + ho / 2;
    if (seite === 's') viereck([a, y0, b.z1 + e], [c, y0, b.z1 + e], [c, y1, b.z1 + e], [a, y1, b.z1 + e], f, w);
    if (seite === 'n') viereck([c, y0, b.z0 - e], [a, y0, b.z0 - e], [a, y1, b.z0 - e], [c, y1, b.z0 - e], f, w);
    if (seite === 'o') viereck([b.x1 + e, y0, c], [b.x1 + e, y0, a], [b.x1 + e, y1, a], [b.x1 + e, y1, c], f, w);
    if (seite === 'w') viereck([b.x0 - e, y0, a], [b.x0 - e, y0, c], [b.x0 - e, y1, c], [b.x0 - e, y1, a], f, w);
  };
  const flachdach = C(0x77766f);
  // Wohnblock mit Flachdach, Dachrand und Fensterreihen; an = Anteil erleuchteter Fenster
  const block = b => {
    kasten(b.x0, b.x1, GRUND, b.y, b.z0, b.z1, b.f, { ...b.mehr, dach: b.dach || flachdach });
    const r = b.mehr && b.mehr.rand || mal(b.f, 0.8);
    kasten(b.x0 - 0.12, b.x1 + 0.12, b.y, b.y + 0.12, b.z0 - 0.12, b.z1 + 0.12, r, { dach: b.dach || flachdach, unten: r });
    let k = 0;
    for (const s of b.seiten || 'nosw') {
      const l0 = s === 'n' || s === 's' ? b.x0 : b.z0, l1 = s === 'n' || s === 's' ? b.x1 : b.z1, t = b.takt || 3.4;
      for (let y = b.y - 1.6; y > GRUND + 1; y -= 2.9) for (let u = l0 + t / 2; u < l1 - 1; u += t)
        fenster(b, s, u, y, b.br || 1.4, b.ho || 1.3, k++ > 0 && R() < (b.an ?? 0.07));
    }
  };
  const giebel = (x0, x1, y, z0, z1, first, wand, dach, laengs) => {     // laengs: First entlang x
    kasten(x0, x1, GRUND, y, z0, z1, wand);
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, h = y + first, o = 0.5;
    if (laengs) {
      viereck([x0 - o, y - 0.2, z1 + o], [x1 + o, y - 0.2, z1 + o], [x1 + o, h, zm], [x0 - o, h, zm], dach); viereck([x1 + o, y - 0.2, z0 - o], [x0 - o, y - 0.2, z0 - o], [x0 - o, h, zm], [x1 + o, h, zm], dach);
      dreieck([x1, y, z1], [x1, y, z0], [x1, h, zm], wand); dreieck([x0, y, z0], [x0, y, z1], [x0, h, zm], wand);
    } else {
      viereck([x1 + o, y - 0.2, z1 + o], [x1 + o, y - 0.2, z0 - o], [xm, h, z0 - o], [xm, h, z1 + o], dach); viereck([x0 - o, y - 0.2, z0 - o], [x0 - o, y - 0.2, z1 + o], [xm, h, z1 + o], [xm, h, z0 - o], dach);
      dreieck([x0, y, z1], [x1, y, z1], [xm, h, z1], wand); dreieck([x1, y, z0], [x0, y, z0], [xm, h, z0], wand);
    }
  };
  const kugel = new THREE.IcosahedronGeometry(1, 1).attributes.position.array, fein = new THREE.IcosahedronGeometry(1, 3).attributes.position.array;
  // Baumkrone als unregelmässige Kugel, unten schmaler; gross: feiner geteilt, für die Bäume in der Nähe
  const baum = (x, z, spitze, r, f, gross) => {
    const k = gross ? fein : kugel, h = Math.min(spitze - GRUND, r * 2.6), y = spitze - h / 2, a = R() * 6.28;
    const p = i => {
      const q = [k[i], k[i + 1], k[i + 2]], m = 0.82 + 0.14 * Math.sin(q[0] * 5 + a) * Math.sin(q[1] * 6 + a * 2) + 0.1 * Math.sin(q[2] * 11 + q[0] * 9) + (gross ? 0.09 * Math.sin(q[1] * 23 + q[0] * 19) : 0);
      return [x + q[0] * r * m, y + q[1] * h / 2 * m, z + q[2] * r * m];
    };
    for (let i = 0; i < k.length; i += 9) dreieck(p(i), p(i + 3), p(i + 6), mal(f, 0.7 + R() * 0.5));
    kasten(x - 0.3, x + 0.3, GRUND, y, z - 0.3, z + 0.3, C(0x3a2f26));
  };

  /* ---------- Boden und Strassen ---------- */
  const strasse = C(0x4a4b4e), wege = C(0x7b7a75), gruen = [C(0x43522f), C(0x4a5a35), C(0x3d4a2c), C(0x55603c)];
  for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) {             // Rasen und Gärten in grossen Feldern
    const a = i * 45, b = j * 45; viereck([a, GRUND, b + 45], [a + 45, GRUND, b + 45], [a + 45, GRUND, b], [a, GRUND, b], gruen[(R() * 4) | 0]);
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
  const nach = { x0: -28, x1: -15.24, z0: -8.6, z1: -0.1 };
  fenster(nach, 'o', -4.95, 1.62, 1.85, 2.1, true); fenster(nach, 'o', -2.6, 1.62, 1.75, 2.1, false);                                      // Schiebetür nach Osten
  kasten(-15.24, -15.18, 0.5, 2.7, -3.85, -3.62, stahl);
  kasten(-15.24, -14.95, 2.62, 2.78, -6.1, -1.5, hell, { unten: hell });                                                                   // Markise darüber
  [[-17.2, 1.8, true], [-20.4, 2.6, false], [-24.4, 2.6, false]].forEach(([x, b, an]) => fenster(nach, 's', x, 1.5, b, 2.0, an));
  [-17.2, -21.7, -26.2].forEach(x => kasten(x - 0.07, x + 0.07, 0.45, 2.85, 1.95, 2.09, stahl));

  /* ---------- Gelbe Blöcke im Südwesten, mit Loggien ---------- */
  const orange = C(0xd9952e), beige = C(0xcdb98a);
  [{ x0: -25, x1: -13.5, z0: 24, z1: 38, y: 4.6, an: 3 }, { x0: -62, x1: -45, z0: 26, z1: 40, y: 6.0, an: 2 }].forEach(b => {
    kasten(b.x0, b.x1, GRUND, b.y, b.z0, b.z1, orange, { n: beige, dach: flachdach });
    kasten(b.x0 - 0.15, b.x1 + 0.15, b.y, b.y + 0.15, b.z0 - 0.15, b.z1 + 0.15, C(0x8d8a83), { unten: beige });
    let n = 0;
    for (let y = b.y - 1.5, g = 0; y > GRUND + 1; y -= 2.9, g++) {
      const xn = b.x1 - 3.4; fenster(b, 'n', xn, y, 0.7, 1.5, g === 1 && n++ < b.an); fenster(b, 'n', xn - 1.7, y, 0.7, 1.5, false);
      fenster(b, 'o', b.z0 + 3, y, 1.8, 1.5, g === 0 && n++ < b.an);
      viereck([b.x1 + 0.03, y - 1.0, b.z0 + 9.6], [b.x1 + 0.03, y - 1.0, b.z0 + 5.4], [b.x1 + 0.03, y + 1.0, b.z0 + 5.4], [b.x1 + 0.03, y + 1.0, b.z0 + 9.6], C(0x5a4a34));          // Loggia als dunkle Nische
      kasten(b.x1 + 0.03, b.x1 + 0.15, y - 1.15, y - 0.15, b.z0 + 5.4, b.z0 + 9.6, mal(orange, 0.92));
      fenster({ ...b, x1: b.x1 + 0.02 }, 'o', b.z0 + 12, y, 1.4, 1.5, g === 2 && n++ < b.an);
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
  kasten(-1, 13, GRUND, 4.0, 29, 41, creme, { dach: flachdach }); kasten(-1.15, 13.15, 4.0, 4.12, 28.85, 41.15, C(0x8d8a83), { unten: creme });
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
    fenster({ x1: h[1], fern: false }, 'o', (h[3] + h[4]) / 2, h[2] - 1.4, 1.2, 1.3, i % 3 === 0);
  });

  /* ---------- Norden: Halle, Blöcke, Hochhäuser ---------- */
  const well = [C(0x9da1a3), C(0x7f8486)];
  kasten(-60, 0.3, GRUND, 2.0, -65, -43, well[0], { dach: C(0x8b8e90) });
  for (let y = 1.7; y > -6; y -= 0.6) { viereck([-60, y - 0.24, -42.95], [0.35, y - 0.24, -42.95], [0.35, y, -42.95], [-60, y, -42.95], well[1]); viereck([0.35, y - 0.24, -43], [0.35, y - 0.24, -65], [0.35, y, -65], [0.35, y, -43], well[1]); }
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
  const waende = [C(0xb8b2a4), C(0xa9a294), C(0xc0b69c), C(0xb3a79a), C(0x9f9c96)];
  for (let i = 0, n = 0; i < 1500 && n < 105; i++) {
    const w = R() * 6.2832, r = 38 + 230 * Math.sqrt(R()), x = 8 + Math.cos(w) * r, z = Math.sin(w) * r, a = 4.5 + R() * 4, b = 4.5 + R() * 4;
    if ([...belegt, ...strassen].some(o => x + a > o[0] && x - a < o[1] && z + b > o[2] && z - b < o[3])) continue;
    belegt.push([x - a - 2, x + a + 2, z - b - 2, z + b + 2]); n++;
    const y = -5.6 + R() * 3.4 + (r > 150 ? 0.8 : 0), f = waende[(R() * 5) | 0];
    if (R() < 0.62) giebel(x - a, x + a, y, z - b, z + b, 2.2 + R(), f, ziegel[(R() * 3) | 0], R() < 0.5); else kasten(x - a, x + a, GRUND, y + 1.4, z - b, z + b, f, { dach: flachdach });
    const s = Math.abs(x - 8) > Math.abs(z) ? (x > 8 ? 'w' : 'o') : (z > 0 ? 'n' : 's'), h = { x0: x - a, x1: x + a, z0: z - b, z1: z + b, fern: r > 90 }, m = s === 'w' || s === 'o' ? z : x;
    fenster(h, s, m - 2, y - 1.4, 1.2, 1.3, R() < 0.3); fenster(h, s, m + 2, y - 1.4, 1.2, 1.3, R() < 0.12); fenster(h, s, m, y - 4.2, 1.6, 1.3, R() < 0.1);
  }

  /* ---------- Bäume ---------- */
  const laub = [C(0x2f3d22), C(0x38472a), C(0x2a3820), C(0x414a2a)];
  baum(-35, 28, 2, 5, laub[0], true); baum(-40, 35, 2, 5.5, laub[1], true); baum(-31, 45, 0.6, 5, laub[2], true); baum(-7.5, -150, 7.2, 6, laub[2]);
  for (let i = 0, n = 0; i < 900 && n < 95; i++) {
    const w = R() * 6.2832, r = 17 + 190 * Math.sqrt(R()), x = 8 + Math.cos(w) * r, z = Math.sin(w) * r, g = 1.8 + R() * 2.4;
    if ([...belegt, ...strassen].some(o => x + g > o[0] && x - g < o[1] && z + g > o[2] && z - g < o[3])) continue;
    n++; baum(x, z, GRUND + 5 + R() * 6, g, laub[(R() * 4) | 0]);
  }

  /* ---------- Hügel: hinter dem flachen Gelände ansteigend, Wald und Felder ---------- */
  const NA = 180, NR = 9, R0 = 300, R1 = 820, feld = [C(0x44603a), C(0x4d6a40), C(0x567046), C(0x6c7044), C(0x3e5836)], wald = [C(0x182c24), C(0x1c3329), C(0x15271f)];
  const rauh = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const weich = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = smooth(0, 1, a - i), v = smooth(0, 1, b - j), h = (x, y) => rauh((x + NA) % NA, y); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  const punkt = (i, j) => {
    const yaw = 180 - (i % NA) / NA * 360, g = yaw * Math.PI / 180, t = j / NR, r = R0 + (R1 - R0) * t, e = winkel(yaw) + (j === NR ? (rauh(i % NA, 3) - 0.5) * (istWald(yaw) ? 0.34 : 0.14) : 0);
    const ziel = AUGE[1] + Math.tan(e * Math.PI / 180) * R1, y = lerp(GRUND - 0.3, ziel, Math.pow(t, 1.15)) + (j > 0 && j < NR ? (weich(i / 5, j / 2) - 0.5) * 5 * t * (1 - t) * 4 : 0);
    return [AUGE[0] - Math.sin(g) * r, y, AUGE[2] - Math.cos(g) * r];
  };
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) {
    const yaw = 180 - (i + 0.5) / NA * 360, n = weich(i / 4 + 7, j / 1.6), baeume = (j >= NR - 2 && istWald(yaw)) || n > 0.56;
    const f = baeume ? wald[(rauh(i, j) * 3) | 0] : feld[(rauh((i / 2) | 0, j) * 5) | 0];
    viereck(punkt(i, j), punkt(i + 1, j), punkt(i + 1, j + 1), punkt(i, j + 1), mal(f, 0.72));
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
