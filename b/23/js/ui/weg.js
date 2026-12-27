// Wegsuche für die Karte: ein Raster über den begehbaren Flächen, geprüft an denselben Umrissen wie schritt() in szene/stellvertreter.js.
// Flächen und Hindernisse kommen damit von selbst aus der Geometrie.
//   suche(x0, z0, x1, z1) → [[x, z], …]   Eckpunkte des Wegs, ohne den Start. Ist das Ziel nicht erreichbar, endet der Weg
//                                         an der nächsten Stelle, die es ist.
import { ABSTAND, BEGEHBAR, HINDERNISSE, abstand } from '../szene/stellvertreter.js';

const R = 0.2;                                   // Rasterweite in m
const frei = (x, z) => BEGEHBAR.some(a => x >= a[0] && x <= a[1] && z >= a[2] && z <= a[3]) && HINDERNISSE.every(u => abstand(u, x, z).d >= ABSTAND);

let netz = null;                                 // entsteht beim ersten Gebrauch, die Geometrie ist danach fest
function baue() {
  const x0 = Math.min(...BEGEHBAR.map(a => a[0])), x1 = Math.max(...BEGEHBAR.map(a => a[1]));
  const z0 = Math.min(...BEGEHBAR.map(a => a[2])), z1 = Math.max(...BEGEHBAR.map(a => a[3]));
  const nx = Math.floor((x1 - x0) / R) + 1, nz = Math.floor((z1 - z0) / R) + 1, offen = new Uint8Array(nx * nz);
  const ort = i => [x0 + i % nx * R, z0 + Math.floor(i / nx) * R];
  for (let i = 0; i < offen.length; i++) offen[i] = frei(...ort(i)) ? 1 : 0;
  netz = { nx, nz, offen, ort };
}

function sicht(a, b) {                           // gerade Strecke ganz frei?
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.1);
  for (let i = 1; i <= n; i++) if (!frei(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false;
  return true;
}

export function suche(x0, z0, x1, z1) {
  if (sicht([x0, z0], [x1, z1])) return [[x1, z1]];
  if (!netz) baue();
  const { nx, nz, offen, ort } = netz;
  const naechste = (x, z, taugt) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < offen.length; i++) {
      if (!taugt(i)) continue;
      const p = ort(i), d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const start = naechste(x0, z0, i => offen[i]);
  if (start < 0) return [];
  // Kürzeste Wege vom Start zu allen erreichbaren Feldern
  const laenge = new Float32Array(offen.length).fill(Infinity), her = new Int32Array(offen.length).fill(-1), reihe = [start];
  laenge[start] = 0;
  for (let k = 0; k < reihe.length; k++) {
    const i = reihe[k], ix = i % nx, iz = Math.floor(i / nx);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const jx = ix + dx, jz = iz + dz, j = jz * nx + jx;
      if (!dx && !dz || jx < 0 || jz < 0 || jx >= nx || jz >= nz || !offen[j]) continue;
      const l = laenge[i] + (dx && dz ? Math.SQRT2 : 1);
      if (l < laenge[j] - 1e-3) { laenge[j] = l; her[j] = i; reihe.push(j); }
    }
  }
  const ende = naechste(x1, z1, i => laenge[i] < Infinity), felder = [];
  for (let i = ende; i >= 0; i = her[i]) felder.unshift(ort(i));
  if (frei(x1, z1) && sicht(ort(ende), [x1, z1])) felder.push([x1, z1]);
  // Raster glätten: nur die Punkte behalten, an denen die Sicht auf den nächsten abreisst
  const weg = [];
  let von = [x0, z0];
  for (let i = 1; i < felder.length; i++) if (!sicht(von, felder[i])) { von = felder[i - 1]; weg.push(von); }
  weg.push(felder[felder.length - 1]);
  return weg;
}
