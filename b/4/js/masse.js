// Alle Masse in Metern, an einer Stelle. Herkunft: docs/MASSE.md (Grundriss, Fotos) und docs/TERRASSE.md.
// x: entlang des Balkons, 0 = Westende, 21,85 = Ostende. z: Tiefe, 0 = Fassade, positiv Richtung Geländer. y: Höhe.

const slabZ = 2.48;                              // Aussenkante der Decke

// Lage der Lichterkette, fest (ANTWORTEN.md): 20 Kugeln ab der Hausecke nach Osten. Wird das Markisenrohr
// neu gemessen, genügt es, KETTE_KANTE und DIM.markise anzupassen; Kugeln, Licht, Kabel und Haken folgen.
const KETTE_KANTE = 0.10;                        // Abstand der Kette von der Deckenkante nach innen
// Tiefe z der Kugel i (0 bis 19). Licht, Leuchtkörper, Fassungen und Kabel fragen hier. Heute eine Gerade; Spur B setzt
// den Versatz hinter dem Markisenrohr (docs/TERRASSE-AUFBAU.md, «Markise Süd und Lichterkette»: Kugeln 4 bis 10 bei z 2,22).
export const ketteZ = i => slabZ - KETTE_KANTE;

export const DIM = {
  len: 21.85,                                    // Balkonlänge
  floorZ: 2.20,                                  // Bodenbelag bis zum hellen Randstreifen; danach 6 cm Streifen und 12 cm Bordstein
  railZ: 2.39,                                   // Geländer: Lochblech aussen am Bordstein (Foto)
  slabZ,
  H: 2.40,                                       // lichte Höhe (Annahme: Standard in der Schweiz, nicht gemessen)
  winH: 2.05,                                    // Oberkante der Fensteröffnungen, darüber Sturz
  glasZ: -0.23,                                  // Glasebene der Südfassade
  aptX: 8.37,                                    // Westkante der Wohnung
  roofX: 6.89,                                   // Dachkante im Westen
  colX: [10.30, 14.81, 19.33], colZ: 2.12, colR: 0.07,                    // Stützen
  wall: [[8.37, 9.31], [14.77, 15.58], [17.78, 18.59], [21.51, 21.85]],   // Wandstücke der Südfassade
  win: [[9.31, 14.77, [11.30, 12.05, 12.80]], [15.58, 17.78, [16.46]], [18.59, 21.51, [19.45]]],   // Fenster: von, bis, Pfosten
  chain: { x0: 8.37, pitch: 0.70, n: 20, z: slabZ - KETTE_KANTE, y: 2.24, r: 0.03 },   // erste Kugel, Abstand, Anzahl, Lage, Kugelradius
  markise: { z: 2.45, y: 2.34, r: 0.05 },        // Markisenrohr, vorläufig: aussen an der Deckenkante, damit die Kette auf der Hausseite hängt
  socket: { x: 8.96, y: 0.25 },                  // Steckdose (Annahme)
  lampX: [17.07, 12.55, 8.04], lampZ: 1.24, lampR: 0.13                   // Deckenlampen: Feldmitte zwischen den Stützen
};

// Terrasse, geschätzt und noch nachzumessen (docs/TERRASSE.md). Spur B übernimmt.
export const TER = {
  wX: 0,                                         // Westrand
  curbX: 6.89,                                   // Bordstein bis hier
  plantX: 3.72,                                  // Ostkante der Begrünung
  paveX: 4.07,                                   // Beginn der Platten (Sitzplatz)
  paveN: -8.07,                                  // Nordkante der Platten
  nZ: -10.4,                                     // Nordrand
  reduit: [7.10, 8.37, -8.40, -6.50],            // x0, x1, z0, z1
  laternen: [[3.9, 0.35, -0.78], [3.9, 0.35, -8.25]],                     // Mitte der Flamme [x, y, z]; lichtquellen.js liest sie, vorläufig
  feuer: [1.5, 0.55, -8.6]                       // Mitte der Flamme in der Feuerschale, vorläufig
};

export const AUGE = 1.62;                        // Augenhöhe beim Gehen
export const TEMPO = 1.5;                        // Gehtempo in m/s
