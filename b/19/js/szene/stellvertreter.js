// Stellvertreter-Szene: vereinfachte Quader und Zylinder für Schattenstrahlen und Himmelssicht. Dazu das Gehen: begehbare
// Flächen, Hindernisse, Bodenhöhe. Zahlen: docs/TERRASSE-AUFBAU.md, Abschnitt 5.
// Für das ganze Projekt höchstens 40 Einträge; belegt sind alle 40. Wer einen Platz braucht, streicht «kraeuterwagen».
// Weggelassen, weil sie weder Schatten noch Himmelssicht merklich ändern: Bordstein, Markisenrohr, Tür zur Terrasse, Nachbarhäuser.
// Ohne Platz und darum ohne Schatten: Bank Nord am grauen Tisch, Lehnen der vier Metallstühle, Rückenpolster des Sofas, Beistelltisch, Regal, drei der vier Figuren, Töpfe, kleine
// Olivenbäume, Laternen, Abstellecke.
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
  q('dach', 6.89, 21.95, DIM.H, 2.7, -8.64, 2.48, [0.45, 0.45, 0.42]),
  q('haus', 8.37, 21.85, 0, DIM.H, -8.4, 0, [0.6, 0.59, 0.57]),
  q('fenster', DIM.win[0][0], DIM.win[2][1], 0.03, 2.05, -0.02, 0.01, [0.04, 0.04, 0.05]),
  q('reduit', 7.08, 8.37, 0, DIM.H, -8.46, -6.42, [0.6, 0.59, 0.57]),
  q('turm', 8.37, 11.5, 0, 3.94, -10.38, -8.4, [0.55, 0.53, 0.5]),          // der Absatz oben fehlt, von unten sieht man ihn nicht
  q('trennwand-ost', 21.85, 21.95, 0, DIM.H, 0, DIM.trennwandZ, [0.6, 0.59, 0.57]),
  q('gelaender-sued', -0.22, 21.85, 0.02, 1.03, 2.38, 2.4, [0.1, 0.1, 0.11], 0.3),
  q('gelaender-west-streifen', -0.23, -0.21, 0.02, 1.03, TER.versatzZ, 2.39, [0.1, 0.1, 0.11], 0.3),
  q('gelaender-west', -0.38, -0.36, 0, 1, -10.25, TER.versatzZ, [0.1, 0.1, 0.11], 0.15),     // bis y 0,54 geschlossen, darüber Lochblech: im Mittel die Hälfte des Durchlasses
  q('gelaender-nord', -0.37, 8.37, 0, 1, -10.26, -10.24, [0.1, 0.1, 0.11], 0.15),
  zyl('stuetze-1', 10.3, 2.12, 0.075, 0, DIM.H, [0.06, 0.06, 0.07]),
  zyl('stuetze-2', 14.81, 2.12, 0.075, 0, DIM.H, [0.06, 0.06, 0.07]),
  zyl('stuetze-3', 19.33, 2.12, 0.075, 0, DIM.H, [0.06, 0.06, 0.07]),
  q('tisch-weiss', 17.59, 18.31, 0.71, 0.75, 0.07, 0.79, [0.75, 0.74, 0.7]),
  zyl('stuhl-ost', 18.42, 0.43, 0.23, 0.38, 0.47, [0.6, 0.55, 0.5]),
  q('stuhl-ost-lehne', 18.59, 18.71, 0.52, 0.88, 0.20, 0.66, [0.75, 0.74, 0.7], 0.4),
  zyl('stuhl-west', 16.97, 0.43, 0.23, 0.38, 0.47, [0.6, 0.55, 0.5]),
  q('stuhl-west-lehne', 16.68, 16.80, 0.52, 0.88, 0.20, 0.66, [0.75, 0.74, 0.7], 0.4),
  q('tisch-schwarz', 14.65, 15.55, 0.69, 0.72, 0.02, 1.60, [0.05, 0.05, 0.05], 0.4),     // Streckmetall: ein Teil des Lichts fällt durch
  q('stuehle-schwarz', 14.28, 16.00, 0.36, 0.40, 0.17, 1.58, [0.35, 0.35, 0.36], 0.5),   // die vier Sitze am schwarzen Tisch in einem, halb durchlässig wegen der Lücken dazwischen
  q('sofa', 20.05, 21.25, 0.20, 0.40, -0.08, 0.78, [0.45, 0.2, 0.25]),
  q('schraenke', 9.42, 10.62, 0.04, 0.875, -0.18, 0.14, [0.05, 0.05, 0.06]),
  q('tisch-grau', 1.17, 2.83, 0.66, 0.74, 0.585, 1.575, [0.45, 0.43, 0.38]),
  q('bank-sued', 1.395, 2.665, 0.35, 0.415, 1.495, 1.845, [0.45, 0.43, 0.38]),
  q('grill', 7.14, 7.70, 0.66, 1.05, 0.21, 0.73, [0.05, 0.05, 0.05]),
  q('ofen-2', 8.07, 8.63, 0.66, 0.98, 0.105, 0.675, [0.12, 0.12, 0.12]),
  q('ofen-1', 8.70, 9.34, 0.68, 1.02, 0.095, 0.725, [0.45, 0.45, 0.45]),
  q('lounge-sued', 5.95, 7.55, 0.2, 0.44, -2, -1.2, [0.55, 0.52, 0.47]),
  q('lounge-west', 7.55, 8.20, 0.2, 0.44, -3.6, -1.2, [0.55, 0.52, 0.47]),   // endet vor der Lehne: bis zur Wand gezogen, zeichnet er dort einen schwarzen Fleck
  q('couchtisch', 6.25, 7.15, 0.28, 0.36, -3.05, -2.4, [0.33, 0.21, 0.13]),
  q('hochbeet-beine', 7.545, 8.175, 0.65, 0.90, -1.02, -0.24, [0.45, 0.28, 0.14]),
  q('kraeuterwagen', 8.05, 8.42, 0.68, 0.91, -4.84, -4.01, [0.09, 0.10, 0.12]),
  zyl('feuerschale', TER.feuer[0], TER.feuer[2], TER.schale.rand, TER.schale.y - 0.06, TER.schale.y, [0.22, 0.1, 0.06]),
  q('gartenbank', -0.08, 0.46, 0.57, 0.60, -9.42, -7.88, [0.2, 0.17, 0.14], 0.15),
  zyl('hase', 2.18, -8.79, 0.085, 0.17, 0.41, [0.36, 0.34, 0.28]),        // sitzt neben der Schale: der einzige lange Schatten am Feuer
  zyl('olive-gross', 0.27, 1.16, 0.4, 0.95, 1.8, [0.1, 0.13, 0.07], 0.45)
];
STELLVERTRETER.forEach(o => {
  o.wirft = !/^(platte-|begruenung|fenster)/.test(o.name);
  o.ao = !/^(gelaender|fenster)/.test(o.name);
  o.saum = /^(gartenbank|olive)/.test(o.name) ? 0.22 : /^feuerschale/.test(o.name) ? 0.17 : /^hase/.test(o.name) ? 0.05 : 0;
});
if (STELLVERTRETER.length > MAX_EINTRAEGE) throw new Error('Zu viele Stellvertreter: ' + STELLVERTRETER.length);

/* ---------- Gehen ---------- */
// Begehbar für die Mitte der Person, Rechtecke [x0, x1, z0, z1], sie dürfen sich überlappen. Der Abstand zu Wand und Geländer
// ist eingerechnet, der zu den Hindernissen (ABSTAND) nicht. Die Begrünung ist nur über die Trittplatten offen.
export const BEGEHBAR = [
  [0.12, 21.55, 0.42, 1.95],                     // Balkonstreifen
  [4.32, 8.10, -7.85, 0.42],                     // Sitzplatz mit Schwelle
  [0.61, 3.21, 1.70, 2.12],                      // dem Südgeländer entlang: Die Bank am grauen Tisch sperrt sonst den Weg ans Westende
  // die sechs Trittplatten, von Ost nach West: T1 mit dem Betonband, T2, T3, T4, dann nach Norden T5 und T6 bei der Gartenbank.
  // Die kniehohen Wegleuchten daneben sind keine Hindernisse: Mit ihnen wäre der Weg zu eng, und man schaut darüber hinweg
  [3.00, 4.32, -8.25, -7.50],
  [2.30, 3.36, -8.30, -7.65],
  [1.65, 2.70, -8.06, -7.35],
  [0.90, 2.05, -7.80, -7.35],
  [0.62, 1.30, -8.30, -7.40],
  [0.62, 1.10, -9.10, -8.10]
];
export const ABSTAND = 0.25;                     // Körperradius: so nah kommt die Mitte der Person an ein Hindernis

// Hindernisse am Boden: Rechteck { name, x0, x1, z0, z1 } oder Kreis { name, x, z, r }
const eck = (name, x0, x1, z0, z1) => ({ name, x0, x1, z0, z1 }), kreis = (name, x, z, r) => ({ name, x, z, r });
export const HINDERNISSE = [
  eck('haus', 8.37, 21.85, -8.60, 0),
  eck('reduit', 7.08, 8.37, -8.46, -6.42),
  eck('tisch-weiss', 17.59, 18.31, 0.07, 0.79),
  // Der schwarze Tisch reicht bis z 1,60. Mit diesem Umriss bliebe zur Stütze 2 weniger als die Breite einer Person, und der ganze Westen wäre
  // abgeschnitten. Darum endet das Hindernis 15 cm vor der Tischkante
  eck('tisch-schwarz', 14.65, 15.55, 0.02, 1.45),
  eck('stuhl-ws', 14.18, 14.84, 0.885, 1.435), eck('stuhl-wn', 14.25, 14.91, 0.145, 0.695),
  eck('stuhl-os', 15.39, 16.05, 0.975, 1.525), eck('stuhl-on', 15.44, 16.10, 0.025, 0.575),              // stuhl-on steht vor dem Türflügel des zweiten Fensters: Die Tür ist von aussen und von innen verstellt (Entscheide 70 und 78)
  eck('sofa', 20.04, 21.27, -0.13, 0.80), eck('beistelltisch', 19.705, 19.995, -0.085, 0.285), eck('regal', 21.52, 21.83, 0.07, 0.67),
  eck('schraenke', 9.42, 10.62, -0.18, 0.152),
  eck('ofen-1', 8.70, 9.34, 0.07, 0.86),
  eck('ofen-2', 8.07, 8.63, 0.10, 0.69),
  eck('grill', 7.14, 8.04, 0.20, 0.77),
  eck('tisch-grau', 1.172, 2.835, 0.58, 1.58),                           // 7 mm schmaler als die Platte: Sonst fände die Karte den Weg zwischen Tisch und Olivenbaum nicht (Raster 20 cm)
  eck('bank-nord', 1.545, 2.855, 0.16, 0.53),
  eck('bank-sued', 1.39, 2.67, 1.49, 1.845),                             // reicht bis z 1,85: Mit den 5 mm mehr fände die Wegsuche der Karte (Raster 20 cm) nicht daran vorbei
  eck('lounge-sued', 5.95, 7.55, -2.00, -1.20),
  eck('lounge-west', 7.55, 8.34, -3.60, -1.20),
  eck('couchtisch', 6.25, 7.15, -3.05, -2.40),
  eck('kraeuterwagen', 7.98, 8.37, -4.86, -3.96),                         // mit den Rädern; der Türflügel nördlich davon bleibt frei
  eck('hochbeet-beine', 7.545, 8.175, -1.02, -0.24),
  ...DIM.colX.map((x, i) => kreis('stuetze-' + (i + 1), x, DIM.colZ, 0.08)),
  kreis('stuhl-ost', 18.42, 0.43, 0.28), kreis('stuhl-west', 16.97, 0.43, 0.28),
  kreis('feuerschale', TER.feuer[0], TER.feuer[2], 0.36), eck('gartenbank', -0.16, 0.52, -9.50, -7.80), kreis('hase', 2.18, -8.79, 0.10),
  kreis('terrakottaschale', 0.68, -0.18, 0.24),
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
  for (let k = 0; k < 3; k++) {                  // zwei Hindernisse können sich gegenseitig schieben (schwarzer Tisch und Stütze)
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
  return TER.granitY;                                                     // Betonband
}

export function init(ctx) { ctx.stellvertreter = STELLVERTRETER; }
