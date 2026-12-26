// Stellvertreter-Szene: vereinfachte Quader und Zylinder für Schattenstrahlen, Himmelssicht und das Gehen.
// Für das ganze Projekt höchstens 40 Einträge. Belegt: 20 (Balkon). Frei für die Terrasse: 20.
//   { name, form: 'quader',   min: [x, y, z], max: [x, y, z],               albedo: [r, g, b], durchlass, hindernis }
//   { name, form: 'zylinder', mitte: [x, z], radius, y: [unten, oben],      albedo: [r, g, b], durchlass, hindernis }
// Quader stehen achsparallel, Zylinder senkrecht. albedo linear. durchlass: Anteil Licht, der durchgeht (Lochblech).
// hindernis: true hält beim Gehen auf; es zählt der Umriss am Boden. Mit kreise: [[x, z, Radius], …] gelten beim Gehen diese Kreise
// statt des Umrisses: An einem Kreis gleitet man vorbei, vor der flachen Seite eines Quaders bleibt man bei geradem Gang stehen.
import { DIM, TER } from '../masse.js';
import { clamp } from '../helfer.js';

export const MAX_EINTRAEGE = 40;
const { len: L, H, winH, slabZ, railZ, aptX, roofX } = DIM;
const PUTZ = [0.15, 0.15, 0.16], BODEN = [0.27, 0.28, 0.29], DECKE = [0.47, 0.46, 0.43], STAHL = [0.06, 0.07, 0.1], WEISS = [0.81, 0.79, 0.73], GRAU = [0.17, 0.18, 0.19];
const q = (name, x0, x1, y0, y1, z0, z1, albedo, mehr) => ({ name, form: 'quader', min: [x0, y0, z0], max: [x1, y1, z1], albedo, durchlass: 0, hindernis: false, ...mehr });
const zyl = (name, x, z, radius, y0, y1, albedo, mehr) => ({ name, form: 'zylinder', mitte: [x, z], radius, y: [y0, y1], albedo, durchlass: 0, hindernis: false, ...mehr });
const HINDERNIS = { hindernis: true };

export const STELLVERTRETER = [
  // Balkon
  q('boden', 0, L, -0.1, 0, 0, railZ, BODEN),
  q('decke', roofX, 22.3, H, H + 0.3, -9.2, slabZ, DECKE),
  q('gelaender-sued', 0, L, 0.02, 1.03, railZ - 0.01, railZ + 0.01, STAHL, { durchlass: 0.3 }),
  q('gelaender-west', -0.02, 0, 0.14, 1.12, 0, 2.40, STAHL, { durchlass: 0.3 }),
  q('ostwand', L, 22.1, 0, H, -0.3, railZ + 0.01, PUTZ),
  ...DIM.wall.map((w, i) => q('wand-' + i, w[0], w[1], 0, H, DIM.glasZ, 0, PUTZ)),
  q('sturz', aptX, L, winH, H, DIM.glasZ, 0, PUTZ),
  q('wohnung', aptX, 22.1, 0, H, -9.2, DIM.glasZ, [0.02, 0.02, 0.025]),            // hinter der Glasebene dunkel
  ...DIM.colX.map((x, i) => zyl('stuetze-' + i, x, DIM.colZ, DIM.colR, 0, H, STAHL, HINDERNIS)),
  q('tisch-weiss', 17.48, 18.20, 0.69, 0.72, 0.56, 1.28, WEISS, { hindernis: true, kreise: [[17.84, 0.92, 0.36]] }),
  zyl('stuhl-ost', 18.47, 0.47, 0.30, 0.40, 0.65, WEISS, HINDERNIS),
  zyl('stuhl-west', 16.78, 0.45, 0.30, 0.40, 0.65, WEISS, HINDERNIS),
  q('tisch-grau', 12.80, 14.40, 0.71, 0.74, 0.38, 1.18, GRAU, { hindernis: true, kreise: [[13.15, 0.7, 0.5], [14.05, 0.7, 0.5]] }),
  zyl('grill', 7.70, 0.70, 0.30, 0.56, 1.04, [0.004, 0.004, 0.004], { hindernis: true, kreise: [[7.7, 0.7, 0.33]] }),
  q('reduit', TER.reduit[0], TER.reduit[1], 0, H, TER.reduit[2], TER.reduit[3], PUTZ)
];
if (STELLVERTRETER.length > MAX_EINTRAEGE) throw new Error('Zu viele Stellvertreter: ' + STELLVERTRETER.length);

/* ---------- Gehen ---------- */
// Begehbare Rechtecke (x0, x1, z0, z1), sie dürfen sich überlappen: Balkon, Sitzplatz südlich des Reduits, Sitzplatz daneben
export const BEGEHBAR = [[0.35, 21.5, 0.32, 1.92], [4.35, 8.05, -6.2, 0.4], [4.35, 6.8, -7.7, 0.4]];
const ABSTAND = 0.22;                            // so nah kommt das Auge an ein Hindernis

export function aufFlaeche(x, z) {               // nächster Punkt auf einer begehbaren Fläche
  let best = null, bd = Infinity;
  BEGEHBAR.forEach(a => {
    const cx = clamp(x, a[0], a[1]), cz = clamp(z, a[2], a[3]), d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < bd) { bd = d; best = [cx, cz]; }
  });
  return best;
}
// Umrisse zum Gehen: Kreis [x, z, Radius] oder Rechteck { x0, x1, z0, z1 }
const umrisse = o => o.kreise || (o.form === 'zylinder' ? [[o.mitte[0], o.mitte[1], o.radius]] : [{ x0: o.min[0], x1: o.max[0], z0: o.min[2], z1: o.max[2] }]);
// Kürzester Weg aus einem Umriss: { d: Abstand (negativ = darin), nx, nz: Richtung nach aussen }
function abstand(u, x, z) {
  if (Array.isArray(u)) {
    const dx = x - u[0], dz = z - u[1], l = Math.hypot(dx, dz);
    return l < 1e-4 ? { d: -u[2], nx: 0, nz: 1 } : { d: l - u[2], nx: dx / l, nz: dz / l };
  }
  const dx = x - clamp(x, u.x0, u.x1), dz = z - clamp(z, u.z0, u.z1), l = Math.hypot(dx, dz);
  if (l > 1e-6) return { d: l, nx: dx / l, nz: dz / l };
  const seite = [[x - u.x0, -1, 0], [u.x1 - x, 1, 0], [z - u.z0, 0, -1], [u.z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
  return { d: -seite[0], nx: seite[1], nz: seite[2] };
}
const HINDERNISSE = STELLVERTRETER.filter(o => o.hindernis).flatMap(umrisse);
// Ein Schritt von (vonX, vonZ) nach (x, z). Gleitet an Hindernissen entlang; endet er trotzdem in einem, bleibt man stehen.
export function schritt(vonX, vonZ, x, z) {
  let p = aufFlaeche(x, z);
  HINDERNISSE.forEach(u => {
    const a = abstand(u, p[0], p[1]);
    if (a.d < ABSTAND) p = [p[0] + a.nx * (ABSTAND - a.d), p[1] + a.nz * (ABSTAND - a.d)];
  });
  p = aufFlaeche(p[0], p[1]);
  return HINDERNISSE.some(u => abstand(u, p[0], p[1]).d < ABSTAND - 0.002) ? [vonX, vonZ] : p;
}

// Höhe des Bodens unter (x, z) in Metern über dem Balkonboden. Bedienung und Rundgang legen die Augenhöhe darauf (S.eye = AUGE + bodenY).
// Heute überall 0; Spur B trägt Sitzplatz, Schwelle und Trittplatten ein (docs/TERRASSE-AUFBAU.md, Abschnitt 5).
export function bodenY(x, z) { return 0; }

export function init(ctx) { ctx.stellvertreter = STELLVERTRETER; }
