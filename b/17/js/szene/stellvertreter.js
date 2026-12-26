// Stellvertreter-Szene: vereinfachte Quader und Zylinder für Schattenstrahlen und Himmelssicht. Dazu das Gehen: begehbare
// Flächen, Hindernisse, Bodenhöhe. Zahlen: docs/TERRASSE-AUFBAU.md, Abschnitt 5.
// Für das ganze Projekt höchstens 40 Einträge; belegt sind alle 40. Wer einen Platz braucht, streicht «bank-grau».
// Weggelassen, weil sie weder Schatten noch Himmelssicht merklich ändern: Bordstein, Markisenrohr, Schiebetür West, Nachbarhäuser.
//   { name, form: 'quader',   min: [x, y, z], max: [x, y, z],               albedo: [r, g, b], durchlass, hindernis }
//   { name, form: 'zylinder', mitte: [x, z], radius, y: [unten, oben],      albedo: [r, g, b], durchlass, hindernis }
// Quader stehen achsparallel, Zylinder senkrecht. albedo linear. durchlass: Anteil Licht, der durchgeht (Lochblech).
// wirft: hält Lampenlicht auf (render/schatten). Böden und aufgesetzte Scheiben nicht: Im begehbaren Raum steht nie etwas dahinter.
// ao: zählt für die Umgebungsverdeckung. Geländer nicht (als dichter Quader wäre das Lochblech zu dunkel), Scheiben auch nicht.
// saum: So weit um den Stellvertreter (m) blendet sein Schatten ein. Für Möbel, deren Teile aus dem groben Umriss ragen; sonst zeichnet er
// sich auf ihnen als harte Linie ab. Der Boden muss weiter weg liegen als der Saum.
// Ist ein Stellvertreter breiter als der Fuss seines Gegenstands, muss er über dem Boden beginnen: Was in ihm steckt, bekommt von ihm keinen Schatten.
// Ebenso oben: Liegt die Sitzfläche oder Platte unter der Oberkante, endet der Schatten auf ihr an einer harten Linie.
// hindernis: true, wenn das Stück auch beim Gehen aufhält; der Umriss dafür steht in HINDERNISSE und kann grösser sein.
import { DIM, TER } from '../masse.js';
import { clamp } from '../helfer.js';

export const MAX_EINTRAEGE = 40;
const q = (name, x0, x1, y0, y1, z0, z1, albedo, durchlass = 0) => ({ name, form: 'quader', min: [x0, y0, z0], max: [x1, y1, z1], albedo, durchlass });
const zyl = (name, x, z, radius, y0, y1, albedo, durchlass = 0) => ({ name, form: 'zylinder', mitte: [x, z], radius, y: [y0, y1], albedo, durchlass });

export const STELLVERTRETER = [
  q('platte-balkon', -0.22, 21.95, -0.3, 0, -0.38, 2.46, [0.42, 0.42, 0.43]),
  q('platte-sitzplatz', 3.7, 8.37, -0.3, 0.09, -8.44, 0, [0.3, 0.29, 0.28]),
  q('begruenung-west', -0.68, 3.7, -0.3, 0.17, -10.55, -0.38, [0.14, 0.15, 0.07]),
  q('begruenung-nord', 3.7, 8.37, -0.3, 0.17, -10.55, -8.44, [0.25, 0.25, 0.2]),
  q('dach', 6.89, 21.95, 2.4, 2.7, -8.64, 2.48, [0.45, 0.45, 0.42]),
  q('haus', 8.37, 21.85, 0, 2.4, -8.4, 0, [0.6, 0.59, 0.57]),
  q('fenster', 9.31, 21.51, 0.03, 2.05, -0.02, 0.01, [0.04, 0.04, 0.05]),
  q('reduit', 7.08, 8.37, 0, 2.4, -8.46, -6.42, [0.6, 0.59, 0.57]),
  q('turm-unten', 8.37, 11.5, 0, 3.04, -10.38, -8.4, [0.55, 0.53, 0.5]),
  q('turm-oben', 8.37, 11.5, 3.04, 3.94, -10.23, -8.13, [0.55, 0.53, 0.5]),
  q('trennwand-ost', 21.85, 21.95, 0, 2.4, 0, 2.39, [0.6, 0.59, 0.57]),
  q('gelaender-sued', -0.22, 21.85, -0.05, 1.03, 2.38, 2.4, [0.1, 0.1, 0.11], 0.3),
  q('gelaender-west-streifen', -0.23, -0.21, 0, 1.03, -0.2, 2.39, [0.1, 0.1, 0.11], 0.3),
  q('gelaender-west', -0.38, -0.36, 0, 1, -10.25, -0.2, [0.1, 0.1, 0.11], 0.3),
  q('gelaender-nord', -0.37, 8.37, 0, 1, -10.26, -10.24, [0.1, 0.1, 0.11], 0.3),
  zyl('stuetze-1', 10.3, 2.12, 0.075, 0, 2.4, [0.06, 0.06, 0.07]),
  zyl('stuetze-2', 14.81, 2.12, 0.075, 0, 2.4, [0.06, 0.06, 0.07]),
  zyl('stuetze-3', 19.33, 2.12, 0.075, 0, 2.4, [0.06, 0.06, 0.07]),
  q('tisch-weiss', 17.48, 18.2, 0.68, 0.72, 0.56, 1.28, [0.75, 0.74, 0.7]),
  q('tisch-grau', 12.9, 14.5, 0.66, 0.74, 0.47, 1.37, [0.3, 0.28, 0.27]),
  q('bank-grau', 12.9, 14.3, 0.38, 0.45, 0.04, 0.36, [0.3, 0.28, 0.27]),
  zyl('stuhl-ost', 18.47, 0.47, 0.23, 0.38, 0.47, [0.6, 0.55, 0.5]),
  q('stuhl-ost-lehne', 18.41, 18.79, 0.52, 0.88, 0.17, 0.42, [0.75, 0.74, 0.7], 0.4),
  zyl('stuhl-west', 16.78, 0.45, 0.23, 0.38, 0.47, [0.6, 0.55, 0.5]),
  q('stuhl-west-lehne', 16.48, 16.68, 0.52, 0.88, 0.14, 0.59, [0.75, 0.74, 0.7], 0.3),
  zyl('sessel-ost', 3.55, 1.15, 0.26, 0.38, 1, [0.16, 0.13, 0.1], 0.35),
  zyl('sessel-nord', 2.35, 0.5, 0.26, 0.38, 1, [0.16, 0.13, 0.1], 0.35),
  zyl('sessel-west', 1.5, 1.1, 0.26, 0.38, 1, [0.16, 0.13, 0.1], 0.35),
  q('ofen-1', 8.65, 9.27, 0.66, 1.1, 0.12, 0.78, [0.45, 0.45, 0.45]),
  q('grill', 6.92, 7.6, 0.7, 1.05, 0.17, 0.83, [0.05, 0.05, 0.05]),
  q('ofen-2', 8.07, 8.59, 0.66, 0.97, 0.21, 0.77, [0.12, 0.12, 0.12]),
  q('ecktisch', 1.82, 2.98, 0.68, 0.72, 0.76, 1.4, [0.33, 0.21, 0.13]),
  q('lounge-sued', 5.95, 7.55, 0.2, 0.44, -2, -1.2, [0.55, 0.52, 0.47]),
  q('lounge-west', 7.55, 8.34, 0.2, 0.44, -3.6, -1.2, [0.55, 0.52, 0.47]),
  q('couchtisch', 6.25, 7.15, 0.28, 0.36, -3.05, -2.4, [0.33, 0.21, 0.13]),
  q('hochbeet-beine', 6.6, 7.05, 0.69, 0.94, -7.65, -6.95, [0.45, 0.28, 0.14]),
  q('hochbeet-gross', 4.55, 6.5, 0.18, 0.86, -9.95, -8.9, [0.35, 0.2, 0.12]),
  zyl('feuerschale', 1.57, -8.28, 0.31, 0.43, 0.5, [0.22, 0.1, 0.06]),
  q('gartenbank', -0.22, 0.35, 0.54, 0.6, -8.99, -7.91, [0.35, 0.24, 0.14], 0.15),
  zyl('olive-gross', 0.27, 1.16, 0.4, 0.95, 1.8, [0.1, 0.13, 0.07], 0.45)
];
STELLVERTRETER.forEach(o => {
  o.wirft = !/^(platte-|begruenung|fenster)/.test(o.name);
  o.ao = !/^(gelaender|fenster)/.test(o.name);
  o.saum = /^(sessel|gartenbank|feuerschale|olive)/.test(o.name) ? 0.22 : 0;
});
if (STELLVERTRETER.length > MAX_EINTRAEGE) throw new Error('Zu viele Stellvertreter: ' + STELLVERTRETER.length);

/* ---------- Gehen ---------- */
// Begehbar für die Mitte der Person, Rechtecke [x0, x1, z0, z1], sie dürfen sich überlappen. Der Abstand zu Wand und Geländer
// ist eingerechnet, der zu den Hindernissen (ABSTAND) nicht. Die Begrünung ist nur über die Trittplatten offen.
export const BEGEHBAR = [
  [0.12, 21.55, 0.42, 1.95],                     // Balkonstreifen
  [4.32, 8.10, -7.85, 0.42],                     // Sitzplatz mit Schwelle
  [3.05, 4.32, -8.00, -7.50],                    // über das Granitband auf die erste Platte
  [1.55, 3.20, -7.80, -7.05],                    // Trittplatten Mitte
  [0.80, 1.60, -7.72, -7.10]                     // Trittplatten am Feuer
];
export const ABSTAND = 0.25;                     // Körperradius: so nah kommt die Mitte der Person an ein Hindernis

// Hindernisse am Boden: Rechteck { name, x0, x1, z0, z1 } oder Kreis { name, x, z, r }
const eck = (name, x0, x1, z0, z1) => ({ name, x0, x1, z0, z1 }), kreis = (name, x, z, r) => ({ name, x, z, r });
export const HINDERNISSE = [
  eck('haus', 8.37, 21.85, -8.60, 0),
  eck('reduit', 7.08, 8.37, -8.46, -6.42),
  eck('tisch-weiss', 17.48, 18.20, 0.56, 1.28),
  eck('tisch-grau', 12.90, 14.50, 0.47, 1.37),
  eck('bank-grau', 12.90, 14.30, 0.04, 0.36),
  eck('ofen-1', 8.65, 9.27, 0.12, 0.78),
  eck('grill', 6.92, 8.02, 0.17, 0.83),
  eck('ofen-2', 8.07, 8.59, 0.21, 0.77),
  eck('ecktisch', 1.82, 2.98, 0.76, 1.40),
  eck('lounge-sued', 5.95, 7.55, -2.00, -1.20),
  eck('lounge-west', 7.55, 8.34, -3.60, -1.20),
  eck('couchtisch', 6.25, 7.15, -3.05, -2.40),
  eck('hochbeet-beine', 6.60, 7.05, -7.65, -6.95),
  eck('hochbeet-gross', 4.55, 6.50, -9.95, -8.90),
  ...DIM.colX.map((x, i) => kreis('stuetze-' + (i + 1), x, DIM.colZ, 0.08)),
  kreis('stuhl-ost', 18.47, 0.47, 0.28), kreis('stuhl-west', 16.78, 0.45, 0.28),
  kreis('sessel-ost', 3.55, 1.15, 0.33), kreis('sessel-nord', 2.35, 0.50, 0.33), kreis('sessel-west', 1.50, 1.10, 0.33),
  kreis('feuerschale', 1.57, -8.28, 0.36), eck('gartenbank', -0.24, 0.37, -9.05, -7.85),
  kreis('olive-gross', 0.27, 1.16, 0.26), kreis('olive-suedwest', 0.14, 1.93, 0.16), kreis('olive-nord', 0.14, 0.31, 0.16),
  ...TER.laternen.map((l, i) => kreis('laterne-' + i, l[0], l[2], 0.12))
];
STELLVERTRETER.forEach(o => { o.hindernis = HINDERNISSE.some(h => h.name === o.name); });

export function aufFlaeche(x, z) {               // nächster Punkt auf einer begehbaren Fläche
  let best = null, bd = Infinity;
  BEGEHBAR.forEach(a => {
    const cx = clamp(x, a[0], a[1]), cz = clamp(z, a[2], a[3]), d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < bd) { bd = d; best = [cx, cz]; }
  });
  return best;
}
// Kürzester Weg aus einem Umriss: { d: Abstand (negativ = darin), nx, nz: Richtung nach aussen }
export function abstand(u, x, z) {
  if (u.r) {
    const dx = x - u.x, dz = z - u.z, l = Math.hypot(dx, dz);
    return l < 1e-4 ? { d: -u.r, nx: 0, nz: 1 } : { d: l - u.r, nx: dx / l, nz: dz / l };
  }
  const dx = x - clamp(x, u.x0, u.x1), dz = z - clamp(z, u.z0, u.z1), l = Math.hypot(dx, dz);
  if (l > 1e-6) return { d: l, nx: dx / l, nz: dz / l };
  const seite = [[x - u.x0, -1, 0], [u.x1 - x, 1, 0], [z - u.z0, 0, -1], [u.z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
  return { d: -seite[0], nx: seite[1], nz: seite[2] };
}
const frei = (x, z) => HINDERNISSE.every(u => abstand(u, x, z).d >= ABSTAND - 0.002);
const begehbar = (x, z) => BEGEHBAR.some(a => x >= a[0] && x <= a[1] && z >= a[2] && z <= a[3]);

// Nächster freier Punkt. Wer in einem Hindernis steht (Rundgang dort gestoppt, SIM.set), käme mit kleinen Schritten nicht heraus.
function freierPunkt(x, z) {
  const m = aufFlaeche(x, z);
  if (frei(m[0], m[1])) return m;
  for (let r = 0.05; r < 3; r += 0.05) for (let k = 0; k < 32; k++) {
    const px = m[0] + Math.cos(k * Math.PI / 16) * r, pz = m[1] + Math.sin(k * Math.PI / 16) * r;
    if (begehbar(px, pz) && frei(px, pz)) return [px, pz];
  }
  return m;
}

const TEIL = 0.10;                               // längere Schritte werden zerlegt, damit niemand durch ein Hindernis springt
// Ein Schritt von (vonX, vonZ) nach (x, z). Gleitet an Hindernissen und Rändern entlang; endet er trotzdem in einem, bleibt man stehen.
export function schritt(vonX, vonZ, x, z) {
  const n = Math.max(1, Math.ceil(Math.hypot(x - vonX, z - vonZ) / TEIL)), dx = (x - vonX) / n, dz = (z - vonZ) / n;
  let p = begehbar(vonX, vonZ) && frei(vonX, vonZ) ? [vonX, vonZ] : freierPunkt(vonX, vonZ);
  for (let i = 0; i < n; i++) {
    const neu = teilschritt(p[0], p[1], dx, dz);
    if (neu[0] === p[0] && neu[1] === p[1]) break;
    p = neu;
  }
  return p;
}
function teilschritt(x, z, dx, dz) {
  const weg = Math.hypot(dx, dz);
  let p = aufFlaeche(x + dx, z + dz), kante = null;
  for (let k = 0; k < 3; k++) {                  // zwei Hindernisse können sich gegenseitig schieben (Olivenbaum und Sessel West)
    HINDERNISSE.forEach(u => {
      const a = abstand(u, p[0], p[1]);
      if (a.d >= ABSTAND) return;
      if (!u.r) kante = { u, a };
      p = [p[0] + a.nx * (ABSTAND - a.d), p[1] + a.nz * (ABSTAND - a.d)];
    });
    p = aufFlaeche(p[0], p[1]);
  }
  if (!frei(p[0], p[1])) p = [x, z];
  // Frontal vor einem Tisch: statt stehen zu bleiben, seitlich zur näheren Ecke ausweichen, wenn es dort weitergeht.
  if (kante && Math.hypot(p[0] - x, p[1] - z) < weg * 0.3) p = ausweichen(kante, x, z, dx, dz, weg) || p;
  return p;
}
function ausweichen({ u, a }, x, z, dx, dz, weg) {
  if (a.nx && a.nz) return null;                 // an der Ecke gleitet man schon
  if (-(dx * a.nx + dz * a.nz) < weg * 0.7) return null;                  // schräg angelaufen: das Gleiten genügt
  const laengs = a.nx ? [u.z0, u.z1, z] : [u.x0, u.x1, x], rand = ABSTAND + 0.01;
  const ziele = [laengs[0] - rand, laengs[1] + rand].sort((s, t) => Math.abs(s - laengs[2]) - Math.abs(t - laengs[2]));
  for (const ziel of ziele) {
    const zx = a.nx ? x : ziel, zz = a.nx ? ziel : z;                     // neben der Ecke, dann einen Schritt daran vorbei
    if (!begehbar(zx, zz) || !frei(zx, zz) || !frei(zx - a.nx * 0.3, zz - a.nz * 0.3)) continue;
    const l = Math.min(weg * 0.7, Math.abs(ziel - laengs[2])) * Math.sign(ziel - laengs[2]);
    const p = a.nx ? [x, z + l] : [x + l, z];
    if (begehbar(p[0], p[1]) && frei(p[0], p[1])) return p;
  }
  return null;
}

// Höhe des Bodens unter (x, z) in Metern über dem Balkonboden. Bedienung und Rundgang legen die Augenhöhe darauf (S.eye = AUGE + bodenY)
// und führen sie weich nach; hier springt sie an den Kanten.
export function bodenY(x, z) {
  if (z >= TER.curbZ[1] || x > DIM.aptX) return 0;                        // Balkonstreifen
  if (z >= TER.curbZ[0]) return TER.curbY;                                // Bordstein: 16 cm hinauf, 7 cm hinunter
  if (x > TER.paveX && z > TER.paveN) return TER.paveY;                   // Sitzplatz
  if (z > TER.kies.z[0] && x < TER.kies.x[1]) return TER.kies.y;
  if (x < TER.plantX && z < TER.plantS || z < TER.plantN) return TER.trittY;                    // Begrünung: Man geht auf den Trittplatten
  return TER.granitY;                                                     // Granitband
}

export function init(ctx) { ctx.stellvertreter = STELLVERTRETER; }
