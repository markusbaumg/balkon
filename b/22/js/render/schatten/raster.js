// Vorauswahl für die Schatten: Welche Stellvertreter können zwischen einer Raumzelle und einer Lampe stehen?
// Reine Geometrie, einmal beim Start gerechnet, ohne Three.js. Kein Licht steckt darin: An, Aus, Helligkeit und Farbe ändern
// nichts an der Tabelle. Neu rechnen muss man nur, wenn ein Stellvertreter oder eine Lampe den Platz wechselt.
//
//   baueRaster(stellvertreter, quellen) → { nx, ny, nz, breite, hoehe, daten, nah, … }
//     daten: Uint8, 4 Einträge je (Zelle, Lampe): Nummer des Stellvertreters + 1, 0 = leer, dicht von vorn gefüllt
//     nah:   Uint8, 4 Einträge je (Zelle, Lage 0 oder 1): die nächsten Stellvertreter für die Umgebungsverdeckung
//
// In der Höhe vier Lagen bis knapp unter die Decke, darüber eine einzige für alles auf dem Dach und am Turm. Die Grenze liegt
// unter der Decke, damit das Dach nur oben in der Tabelle steht: Darunter kann es zwischen Punkt und Lampe nie im Weg sein.
export const MIN = [-0.5, -0.02, -10.6], ZELLE = [0.5, 0.60375, 0.5], N = [46, 5, 27];
export const UNTER_DECKE = MIN[1] + 4 * ZELLE[1];                         // y 2,395
const OBEN = 4.2, REICHWEITE = 0.8;

export const huelle = o => o.form === 'zylinder'
  ? { min: [o.mitte[0] - o.radius, o.y[0], o.mitte[1] - o.radius], max: [o.mitte[0] + o.radius, o.y[1], o.mitte[1] + o.radius] }
  : { min: o.min, max: o.max };

// Schneidet die konvexe Hülle von Zelle und Lampe den Quader? Sie besteht aus allen Zwischenquadern der beiden; je Achse ergeben
// die zwei Bedingungen ein Stück der Strecke 0 bis 1. Bleibt etwas übrig, steht er im Weg.
function imWeg(zMin, zMax, lMin, lMax, b) {
  let t0 = 0, t1 = 1;
  for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) {
    const c0 = s ? b.min[a] - zMax[a] : zMin[a] - b.max[a], c1 = s ? b.min[a] - lMax[a] : lMin[a] - b.max[a];
    if (c0 > 0) { if (c1 > 0) return false; t0 = Math.max(t0, c0 / (c0 - c1)); } else if (c1 > 0) t1 = Math.min(t1, c0 / (c0 - c1));
    if (t0 > t1) return false;
  }
  return true;
}
function abstand(zMin, zMax, b) {
  let s = 0;
  for (let a = 0; a < 3; a++) { const d = Math.max(0, b.min[a] - zMax[a], zMin[a] - b.max[a]); s += d * d; }
  return Math.sqrt(s);
}

export function baueRaster(liste, quellen) {
  const t = performance.now(), [nx, ny, nz] = N, breite = nx * nz, hoehe = ny * quellen.length;
  const daten = new Uint8Array(breite * hoehe * 4), nah = new Uint8Array(breite * ny * 2 * 4);
  const h = liste.map(huelle), zahlen = { eintraege: breite * hoehe, hoechstens: 0, imMittel: 0, zuViele: 0 };
  // Eine Lampe, die in einem Stellvertreter steckt, wirft an ihm keinen Schatten. Flache Leuchten haben keine Höhe.
  const lampen = quellen.map(q => {
    const dy = q.art === 'deckenlampe' ? 0 : q.radius, lMin = [q.pos[0] - q.radius, q.pos[1] - dy, q.pos[2] - q.radius], lMax = [q.pos[0] + q.radius, q.pos[1] + dy, q.pos[2] + q.radius];
    return { lMin, lMax, kommt: liste.map((o, k) => k).filter(k => liste[k].wirft && !(q.ohne && q.ohne.test(liste[k].name)) && !q.pos.every((v, a) => v > h[k].min[a] - 1e-4 && v < h[k].max[a] + 1e-4)) };
  });
  const zMin = [0, 0, 0], zMax = [0, 0, 0];
  for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    [ix, iy, iz].forEach((v, a) => { zMin[a] = MIN[a] + v * ZELLE[a]; zMax[a] = zMin[a] + ZELLE[a]; });
    if (iy === ny - 1) zMax[1] = OBEN;
    const spalte = ix + nx * iz, fern = h.map(b => abstand(zMin, zMax, b));
    lampen.forEach((q, l) => {
      const treffer = q.kommt.filter(k => imWeg(zMin, zMax, q.lMin, q.lMax, h[k]));
      zahlen.hoechstens = Math.max(zahlen.hoechstens, treffer.length); zahlen.imMittel += treffer.length / zahlen.eintraege;
      // Haben mehr als vier Platz, zählen die dichten vor den durchlässigen und die nahen vor den fernen
      if (treffer.length > 4) { zahlen.zuViele++; treffer.sort((a, b) => fern[a] + 3 * liste[a].durchlass - fern[b] - 3 * liste[b].durchlass); }
      for (let s = 0; s < Math.min(4, treffer.length); s++) daten[((l * ny + iy) * breite + spalte) * 4 + s] = treffer[s] + 1;
    });
    const naechste = liste.map((o, k) => k).filter(k => liste[k].ao && fern[k] < REICHWEITE).sort((a, b) => fern[a] - fern[b]);
    naechste.slice(0, 8).forEach((k, s) => { nah[(((s >> 2) * ny + iy) * breite + spalte) * 4 + (s & 3)] = k + 1; });
  }
  zahlen.ms = performance.now() - t;
  return { nx, ny, nz, breite, hoehe, daten, nah, reichweite: REICHWEITE, zahlen };
}
