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
  floorZ: 2.19,                                  // Bodenbelag bis zur offenen Rinne im Süden
  randZ: 2.28, rinneTief: -0.03,                 // Rinne bis hier, 9 cm breit; ihr Grund
  rinneZ: 2.46, rinneY: 0.02,                    // dahinter der Aufsatz mit den Fussplatten: Aussenkante, Oberkante; hier beginnt das Blech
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
  blende: [2.40, 2.65, 2.72, 2.99], aufkantung: 0.19,                     // Unterkante, Oberkante Blende, Blech, Aufkantung; diese ist zurückgesetzt
  deckenfugen: [8.40, 10.90, 12.63, 15.51, 19.84],                        // Querfugen in der Decke
  tropfnase: [6.99, 2.26],                       // Rille in der Decke: Beginn x, Tiefe z
  bodenfugen: [6.99, 12.71, 19.84],              // Fugen im Bodenbelag: die erste dunkel und kaum zu sehen, die anderen weiss
  colX: [10.30, 14.81, 19.33], colZ: 2.12, colR: 0.075,                   // Stützen
  wall: [[8.37, 9.38], [14.71, 15.65], [17.67, 18.63], [21.42, 21.85]],   // Wandstücke der Südfassade
  // Fenster: von, bis, Pfosten (je Westkante und Ostkante). Der erste ist ein Doppelpfosten. Teilung aus dem Plan, Ränder aus Plan und Winterfotos
  win: [[9.38, 14.71, [[11.12, 11.32], [12.01, 12.09], [12.77, 12.85]]], [15.65, 17.67, [[16.42, 16.50]]], [18.63, 21.42, [[19.43, 19.51]]]],
  licht: [[9.45, 14.64], [15.72, 17.60], [18.70, 21.35]],                 // lichte Breite je Fenster zwischen den Rahmen
  tuer: [[1, 2], [0], [0]],                      // Türflügel je Fenster: Nummer des Felds von Westen; der erste ist der Durchgang. Alles andere ist festes Glas
  trennwandZ: 2.21,                              // hier endet die Trennwand im Osten; bis zum Geländer bleibt ein Spalt
  chain: { x0: 8.37, pitch: 0.70, n: 20, z: slabZ - KETTE_KANTE, y: 2.24, r: 0.029 },  // erste Kugel, Abstand, Anzahl, Höhe, Kugelradius; Tiefe je Kugel: ketteZ(i)
  markise: { z: 2.33, y: 2.33, r: 0.0475, x0: 10.20, x1: 14.65,           // Tuchrohr; im Westen folgt die helle Endkappe bis 10,15
    stange: { z: 2.39, y: 2.29, r: 0.02, x0: 10.15, x1: 14.70 },          // Fallstange
    konsolen: [10.36, 12.46, 14.63], konsoleZ: [2.26, 2.38], konsoleY: 2.26, seile: [10.4, 12.5, 14.6] },
  markiseWest: { x: [6.89, 7.12], y: [2.19, 2.36], z: [-5.90, -1.90] },   // eingefahrene Gelenkarmmarkise, vorn bündig mit der Dachkante, 4 cm unter der Decke (Fotos w19, w33)
  socket: { x: 9.15, y: 0.38 }, socket2: { x: 9.15, y: 1.05 }, socketWest: { z: -3.60, y: 0.89 },   // Steckdosen; an der ersten hängt die Kette
  lampen: [[17.07, 1.24], [12.55, 1.24], [8.04, 1.24], [8.06, -3.02]], lampR: 0.135,         // Deckenlampen: Orte x, z, die vierte über der Lounge an der Westfront (Entscheid 73); lampR: Radius der Lichtquelle, nicht der Haube
  lampRing: { r: 0.14, h: 0.07 }, haube: { r: 0.112, h: 0.035 }           // Ring an der Decke; darunter die Haube, sichtbarer Radius und Tiefe
};

// Offene Terrasse westlich und nördlich der Wohnung
export const TER = {
  wX: -0.37,                                     // Geländer im Westen
  nZ: -10.25,                                    // Geländer im Norden
  plattenW: -0.68, plattenN: -10.55,             // Aussenkanten der Betonplatte
  versatzZ: 0.08,                                // hier springt das Westgeländer von −0,37 auf −0,22
  curbX: 8.37, curbZ: [-0.02, 0.15], curbY: 0.16,                         // Bordstein: Ostende, Tiefe, Höhe
  kies: { x: [-0.22, 4.05], z: [-0.38, -0.02], y: 0.08 },
  plantX: 3.70,                                  // Ostkante der Begrünung im Westen
  plantS: -0.74, plantN: -8.44,                  // Südkante der Begrünung im Westen, Südkante der Begrünung im Norden
  plantY: 0.17,                                  // mittlere Höhe der Begrünung; genau: gruenY(x, z)
  granitY: 0.18,                                 // Oberkante des Betonbands (früher für Granit gehalten, daher der Name)
  band: [[-0.37, 3.70, -0.74, -0.38], [3.70, 4.07, -8.44, -0.38], [4.07, 7.08, -8.44, -8.09]],   // Betonband Süd, West, Nord: x0, x1, z0, z1. West läuft durch beide Ecken
  bandFugen: [[0.70, 2.20], [-6.93, -5.42, -3.91, -2.40, -0.89], [5.56]],                        // Stossfugen dazu, 1 cm: Süd in x (gesetzt), West in z, Nord in x
  paveX: 4.07,                                   // Beginn der Platten (Sitzplatz)
  paveN: -8.09, paveS: -0.02, paveY: 0.09,
  stein: [(8.37 - 4.07) / 17, 0.50],             // Platte des Sitzplatzes in x und z: 17 Reihen zu 25 cm, jede zweite um eine halbe Platte versetzt
  rost: [4.17, -4.87, 0.15, 0.20],               // Einlaufrost: Mitte x, z, Breite in x und z
  fussmatte: [4.26, -7.75, 0.38, 0.64],          // Kokosmatte am Anfang der Trittplatten: ebenso
  reduit: [7.08, 8.37, -8.46, -6.42],            // x0, x1, z0, z1
  tuerReduit: { x: [7.32, 8.16], y: [0.10, 2.17] },
  tuerWest: { z: [-5.88, -3.85], y: [0.17, 2.15], glasX: 8.60, licht: [-5.79, -3.93], pfosten: [-5.08, -5.00] },     // Tür zur Terrasse: im Norden der Türflügel, im Süden festes Glas; Glasebene 23 cm hinter der Fassade
  turm: { x: [8.37, 11.50], unten: [-10.38, -8.40, 3.04], oben: [-10.23, -8.13, 3.94] },           // z0, z1, Oberkante
  gelaender: { blech: 1.00, handlauf: 1.21, zu: 0.54,                    // Oberkanten von Blech, Handlauf und geschlossenem Feld; Pfosten, gemessen
    west: [-9.83, -8.62, -7.43, -6.27, -5.08, -3.90, -2.73, -1.55, -0.40], nord: [0.07, 1.27, 2.45, 3.64, 4.81, 5.98, 7.17, 8.31] },
  tritte: [[3.16, -8.15, 2], [2.50, -7.86, 33], [1.85, -7.55, 16], [1.10, -7.60, -18], [0.68, -8.29, 0], [0.72, -8.93, -6]],   // Trittplatten T1 bis T6: Mitte x, z, Drehung in Grad (wie rotation.y)
  trittA: 0.40,                                  // ihre Kantenlänge
  trittY: 0.170,                                 // ihre Oberkante: eingewachsen, der Bewuchs ringsum liegt 6 mm tiefer
  wegleuchten: [[3.19, -7.86], [2.66, -7.61], [1.94, -7.33], [0.99, -7.31]], linseY: 0.295,           // Solarlichter L1 bis L4 neben den Platten: Fuss x, z; Mitte der weissen Unterseite über dem Bewuchs
  // Steingarten im Norden, wo früher das grosse Hochbeet stand
  kiesfeld: [[3.70, -8.75], [3.40, -8.83], [3.30, -9.30], [3.40, -9.72], [5.00, -9.74], [6.10, -9.70], [6.25, -9.30], [6.89, -9.15], [6.90, -8.47], [4.00, -8.47]],   // Umriss x, z; den gewellten Rand rechnet kiesAbstand()
  kiesY: 0.195,                                  // Oberkante der Flusskiesel, 3 cm über dem Pflanzboden; am Rand läuft sie flach aus
  scheiben: [[3.64, -9.06], [4.43, -9.35], [5.41, -9.29], [6.38, -8.91]], scheibeR: 0.205, scheibeY: 0.203,       // Granitscheiben S1 bis S4: Mitte x, z; Radius, Oberkante
  dunkel: [6.92, 8.37, -10.12, -8.44], dunkelY: 0.17,                     // Platten beim Turm: x0, x1, z0, z1; Oberkante. Darauf steht die Abstellecke; nur zwei davon sind dunkel
  nordstreifen: { x0: 3.30, z1: -9.75 },         // Erde mit niedrigem Gras am Nordgeländer: ab x0 nach Osten bis zu den dunklen Platten, vom Geländer bis z1. Westlich davon wächst Sedum
  laternen: [[3.81, 0.38, -0.61], [3.83, 0.38, -8.29]],                   // Mitte der Flamme [x, y, z]; die Laterne steht auf dem Betonband (y 0,18)
  feuer: [1.63, 0.60, -8.46],                    // Mitte der Flamme in der Feuerschale, 18 cm über ihrem Rand
  schale: { rand: 0.295, y: 0.42, fuss: 0.45, dreh: -6 }                  // Feuerschale: Radius und Höhe des Rands, Kante des Fusses, Drehung in Grad
};

// Höhe der Begrünung bei (x, z): leicht gewellt zwischen 0,15 und 0,18, rund um die Feuerschale 4 cm tiefer. Was darin steht, fragt hier.
export function gruenY(x, z) {
  const d = Math.max(0, quadratAbstand(x, z, TER.feuer[0], TER.feuer[2], TER.schale.fuss, TER.schale.dreh)), t = Math.max(0, 1 - d / 0.45);
  return 0.165 + 0.010 * Math.sin(x * 2.3 + z * 1.1) + 0.005 * Math.sin(x * 5.1 - z * 4.3 + 1.7) - 0.040 * t * t * (3 - 2 * t);
}

// Abstand von (x, z) zum Rand eines gedrehten Quadrats mit Mitte (mx, mz), Kante a und Drehung in Grad; negativ = darin
export function quadratAbstand(x, z, mx, mz, a, grad) {
  const w = grad * Math.PI / 180, c = Math.cos(w), s = Math.sin(w), dx = x - mx, dz = z - mz, p = Math.abs(dx * c - dz * s) - a / 2, q = Math.abs(dx * s + dz * c) - a / 2;
  return Math.hypot(Math.max(0, p), Math.max(0, q)) + Math.min(0, Math.max(p, q));
}
export const trittAbstand = (x, z) => Math.min(...TER.tritte.map(t => quadratAbstand(x, z, t[0], t[1], TER.trittA, t[2])));       // zur nächsten Trittplatte

// Abstand zum unregelmässigen Rand des Kiesfelds in m, negativ = darin
export function kiesAbstand(x, z) {
  const P = TER.kiesfeld;
  let d = Infinity, drin = false;
  P.forEach(([ax, az], i) => {
    const [bx, bz] = P[(i + 1) % P.length], ux = bx - ax, uz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - t * ux, z - az - t * uz));
    if (az > z !== bz > z && x < (z - az) / uz * ux + ax) drin = !drin;
  });
  return (drin ? -d : d) + 0.030 * Math.sin(x * 9.1 + z * 4.7) + 0.022 * Math.sin(z * 17.3 - x * 6.1 + 0.8);
}

// Wächst bei (x, z) Sedum? Nein auf Trittplatten, Kiesfeld samt Scheiben, dunklen Platten und Nordstreifen, unter dem Fuss der Feuerschale
// und neben der Begrünung. Boden (szene/terrasse.js) und Blüten (moebel/begruenung.js) fragen beide hier. saum: so weit bleibt daneben frei
export function sedumWaechst(x, z, saum = 0) {
  const { wX, nZ, plantX, plantS, plantN, nordstreifen: N, schale, feuer } = TER;
  if (x < wX + saum || z < nZ + saum || z > (x > plantX - saum ? plantN : plantS) - saum) return false;
  if (x > N.x0 - saum && (z < N.z1 + saum || x > 4.1)) return false;                              // Nordstreifen; östlich von 4,10 liegt nur Kies, Erde oder Platte
  return trittAbstand(x, z) > saum && kiesAbstand(x, z) > saum && quadratAbstand(x, z, feuer[0], feuer[2], schale.fuss, schale.dreh) > saum + 0.04;
}

// Mitte des Durchgangs vor Fenster i der Südfront (x). Davor liegen die Fussmatten.
export const tuerMitte = i => { const r = [DIM.licht[i][0], ...DIM.win[i][2].flat(), DIM.licht[i][1]], k = 2 * DIM.tuer[i][0]; return (r[k] + r[k + 1]) / 2; };

export const AUGE = 1.62;                        // Augenhöhe beim Gehen
export const TEMPO = 1.5;                        // Gehtempo in m/s
