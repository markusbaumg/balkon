// Alle Masse in Metern, an einer Stelle. Herkunft jeder Zahl: docs/TERRASSE-AUFBAU.md (Plan und Fotos), docs/MASSE.md.
// x: entlang des Balkons, 0 = Westende, 21,85 = Ostende. z: Tiefe, 0 = Fassade, positiv Richtung Geländer. y: Höhe über dem Balkonboden.

const slabZ = 2.48;                              // Aussenkante der Decke

// Lage der Lichterkette, fest (ANTWORTEN.md): 20 Kugeln ab der Hausecke nach Osten, 10 cm innerhalb der Deckenkante.
// Wo das Markisenrohr diesen Platz belegt (Kugeln 4 bis 10, i = 3 bis 9), hängt sie direkt dahinter.
const KETTE_KANTE = 0.10;                        // Abstand der Kette von der Deckenkante nach innen
const KETTE_ROHR_Z = 2.22;                       // Tiefe hinter dem Rohr: 1 cm Luft zu den Konsolen, 3 cm zum Rohr
// Tiefe z der Kugel i (0 bis 19). Licht, Leuchtkörper, Fassungen, Kabel und Haken fragen hier.
export const ketteZ = i => i >= 3 && i <= 9 ? KETTE_ROHR_Z : slabZ - KETTE_KANTE;

export const DIM = {
  len: 21.85,                                    // Balkonlänge
  westX: -0.22,                                  // Geländer am Westende des Balkonstreifens
  bodenX: -0.04,                                 // hier beginnt der Bodenbelag im Westen, davor die Rinne
  floorZ: 2.20,                                  // Bodenbelag bis zum hellen Randstreifen
  randZ: 2.28, randY: 0.01,                      // Randstreifen bis hier, danach die Rinne mit den Fussplatten
  rinneZ: 2.46, rinneY: -0.05,
  railZ: 2.39,                                   // Lochblech im Süden
  railY: 1.03,                                   // seine Oberkante
  slabZ,
  H: 2.40,                                       // lichte Höhe (Annahme: Standard in der Schweiz, nicht gemessen)
  winH: 2.05,                                    // Oberkante der Fensteröffnungen, darüber Sturz
  glasZ: -0.23,                                  // Glasebene der Südfassade: 20 cm Leibung
  sockel: 0.15,                                  // Betonsockel der Fassaden
  aptX: 8.37,                                    // Westkante der Wohnung
  roofX: 6.89,                                   // Dachkante im Westen
  roofOst: 21.95, roofN: -8.64,                  // Dachkanten im Osten und Norden
  blende: [2.40, 2.67, 2.70, 2.98], aufkantung: 0.19,                     // Unterkante, Oberkante Blende, Blech, Aufkantung; diese ist zurückgesetzt
  deckenfugen: [8.40, 10.90, 12.60],             // Querfugen in der Decke
  tropfnase: [6.99, 2.26],                       // Rille in der Decke: Beginn x, Tiefe z
  bodenfugen: [6.85, 12.57],                     // Fugen im Bodenbelag: dunkel, hell gefüllt
  colX: [10.30, 14.81, 19.33], colZ: 2.12, colR: 0.075,                   // Stützen
  wall: [[8.37, 9.31], [14.77, 15.58], [17.78, 18.59], [21.51, 21.85]],   // Wandstücke der Südfassade
  win: [[9.31, 14.77, [11.30, 12.05, 12.80]], [15.58, 17.78, [16.46]], [18.59, 21.51, [19.45]]],   // Fenster: von, bis, Pfosten
  licht: [[9.45, 14.70], [15.71, 17.70], [18.74, 21.43]],                 // lichte Breite je Fenster zwischen den Rahmen
  chain: { x0: 8.37, pitch: 0.70, n: 20, z: slabZ - KETTE_KANTE, y: 2.24, r: 0.029 },  // erste Kugel, Abstand, Anzahl, Höhe, Kugelradius; Tiefe je Kugel: ketteZ(i)
  markise: { z: 2.33, y: 2.33, r: 0.0475, x0: 10.42, x1: 14.65,           // Tuchrohr
    stange: { z: 2.39, y: 2.29, r: 0.02, x0: 10.35, x1: 14.70 },          // Fallstange
    konsolen: [10.36, 12.46, 14.63], konsoleZ: [2.26, 2.38], konsoleY: 2.26, seile: [10.4, 12.5, 14.6] },
  markiseWest: { x: [6.95, 7.15], y: [2.22, 2.36], z: [-5.95, -1.92] },   // eingefahrene Gelenkarmmarkise, 6 cm hinter der Dachkante, 4 cm unter der Decke (Fotos 09, 10, 13)
  socket: { x: 8.99, y: 0.35 }, socket2: { x: 8.99, y: 1.01 }, socketWest: { z: -3.60, y: 0.89 },   // Steckdosen; an der ersten hängt die Kette
  lampX: [17.07, 12.55, 8.04], lampZ: 1.24, lampR: 0.135,                 // Deckenlampen, Radius der Haube
  lampRing: { r: 0.15, h: 0.05 }                 // Ring an der Decke; die Haube beginnt an seiner Unterkante (y 2,35) und ist 5 cm tief
};

// Offene Terrasse westlich und nördlich der Wohnung
export const TER = {
  wX: -0.37,                                     // Geländer im Westen
  nZ: -10.25,                                    // Geländer im Norden
  plattenW: -0.68, plattenN: -10.55,             // Aussenkanten der Betonplatte
  versatzZ: -0.20,                               // hier springt das Westgeländer von −0,37 auf −0,22
  curbX: 8.37, curbZ: [-0.02, 0.15], curbY: 0.16,                         // Bordstein: Ostende, Tiefe, Höhe
  kies: { x: [-0.22, 4.05], z: [-0.38, -0.02], y: 0.08 },
  plantX: 3.70,                                  // Ostkante der Begrünung im Westen
  plantS: -0.74, plantN: -8.44,                  // Südkante der Begrünung im Westen, Südkante der Begrünung im Norden
  plantY: 0.17,                                  // mittlere Höhe der Begrünung; genau: gruenY(x, z)
  granitY: 0.18,
  granit: [[-0.37, 4.07, -0.74, -0.38], [3.70, 4.07, -8.44, -0.74], [4.07, 7.08, -8.44, -8.09]],   // Bänder x0, x1, z0, z1
  paveX: 4.07,                                   // Beginn der Platten (Sitzplatz)
  paveN: -8.09, paveS: -0.02, paveY: 0.09,
  reduit: [7.08, 8.37, -8.46, -6.42],            // x0, x1, z0, z1
  tuerReduit: { x: [7.36, 8.18], y: [0.10, 2.10] },
  tuerWest: { z: [-5.92, -3.85], y: [0.12, 2.15], glasX: 8.60 },          // Schiebetür, Glasebene 23 cm hinter der Fassade
  turm: { x: [8.37, 11.50], unten: [-10.38, -8.40, 3.04], oben: [-10.23, -8.13, 3.94] },           // z0, z1, Oberkante
  gelaender: { blech: 1.00, handlauf: 1.21 },
  splittN: 0.50,                                 // Breite des weissen Streifens am Nordgeländer
  lava: { x: 1.57, z: -8.28, r: 1.0 },           // Lavasplitt um die Feuerschale
  tritte: [[3.43, -7.80], [2.90, -7.72], [2.37, -7.46], [1.84, -7.30], [1.07, -7.40]],              // Trittplatten, 0,50 × 0,40; 1 und 4 um 8 und 4 cm verschoben, sonst lägen sie übereinander
  trittY: 0.170,                                 // ihre Oberkante: eingewachsen, der Bewuchs ringsum liegt 6 mm tiefer
  laternen: [[3.82, 0.38, -0.62], [3.89, 0.38, -8.27]],                   // Mitte der Flamme [x, y, z]; die Laterne steht auf dem Granit (y 0,18)
  feuer: [1.57, 0.68, -8.28]                     // Mitte der Flamme in der Feuerschale
};

// Höhe der Begrünung bei (x, z): leicht gewellt zwischen 0,15 und 0,18. Was darin steht, fragt hier.
export const gruenY = (x, z) => 0.165 + 0.010 * Math.sin(x * 2.3 + z * 1.1) + 0.005 * Math.sin(x * 5.1 - z * 4.3 + 1.7);

export const AUGE = 1.62;                        // Augenhöhe beim Gehen
export const TEMPO = 1.5;                        // Gehtempo in m/s
