// Rundgang: 23 Wegpunkte über die ganze Terrasse mit Lichtszenen, rund 240 s (docs/TERRASSE-AUFBAU.md, Abschnitt 6).
//   ctx.rundgang = { an, setze(true | false) }
//   fahrplan(t) → { x, z, yaw, pitch }   Ort und Blick (Radiant) zur Zeit t in Sekunden, ohne Zustand; DAUER, PUNKTE: für Prüfungen
// Der Weg ist gegen die Hindernisse geprüft und wird direkt abgefahren, ohne schritt(). Die Augenhöhe führt ui/steuerung.js nach.
import { S, setze } from './zustand.js';
import * as szenen from './ui/szenen.js';
import { $, angDiff, clamp, smooth } from './helfer.js';

const TEMPO = 0.62, DREHUNG = 45;                // m/s und Grad/s, Höchstwerte
const ECKEN = 1.2;                               // Glättung in s: Mittel über dieses Zeitfenster rundet Ecken, Anlaufen und Anhalten
// x, z, yaw, pitch (Grad), Pause in s, Lichtszene. Die Neigung steht nicht in der Bauanleitung, sie ist hier gewählt.
const TABELLE = [
  [21.00, 1.60, 90, 1, 14, 'tag'],                    //  1 Ostende, Blick über den ganzen Balkon
  [17.90, 1.72, 88, 2, 10, 'daemmerung'],             //  2 weisser Tisch
  [13.70, 1.72, 90, 0, 10, 'blaue-stunde'],           //  3 grauer Tisch, Blick der Kette entlang zum Abendhimmel
  [11.40, 1.65, -30, 0, 14, 'warm-hell'],             //  4 Fensterfront, Spiegelung der Kette
  [9.60, 1.14, 85, -6, 10, 'warm-gedimmt'],           //  5 Hausecke mit Öfen und Grill
  [6.60, 1.14, -80, 3, 10, 'warm-gedimmt'],           //  6 westlich des Grills, Blick zurück unter das Dach
  [6.60, 1.14, -80, 5, 10, 'nur-deckenlampen'],       //  7 gleicher Punkt
  [4.90, 1.20, 90, -8, 10, 'nacht'],                  //  8 vor dem Ecktisch
  [4.95, 0.10, 40, -4, 0, 'nacht'],                   //  9 über die Schwelle
  [5.00, -2.55, -95, -8, 8, 'nacht'],                 // 10 Lounge
  [4.75, -6.40, 22, -16, 8, 'laternen'],              // 11 Sitzplatz Nord: Laterne mit ihrem Lichtfleck im Bild
  [4.25, -7.72, 75, -10, 4, 'laternen'],              // 12 Rand, Blick zur Feuerschale
  [3.35, -7.80, 85, -12, 0, 'laternen'],              // 13 Trittplatte 1
  [2.37, -7.46, 80, -14, 0, 'feuerschale'],           // 14 Trittplatte 3
  [1.10, -7.40, -28, -24, 18, 'feuerschale'],         // 15 an der Feuerschale
  [2.37, -7.46, -85, -10, 0, 'feuerschale'],          // 16 zurück, Trittplatte 3
  [3.35, -7.80, -100, -6, 0, 'feuerschale'],          // 17 zurück, Trittplatte 1
  [4.38, -7.65, -140, -2, 0, 'feuerschale'],          // 18 zurück am Rand (8 cm östlicher als im Aufmass: der Weg bleibt so auf der begehbaren Fläche)
  [4.95, -4.60, -150, 1, 8, 'eine-farbe'],            // 19 Sitzplatz, Blick zum Balkon
  [5.00, -0.30, -150, 0, 0, 'eine-farbe'],            // 20 über die Schwelle
  [5.90, 1.14, -100, 2, 0, 'eine-farbe'],             // 21 Balkonstreifen
  [9.60, 1.14, -88, 4, 12, 'bunt'],                   // 22 Hausecke, Blick der Kette entlang
  [11.60, 1.70, -85, 4, 18, 'verlauf']                // 23 Schluss unter der Kette
];

// Zeitplan: Ankunft und Abgang je Punkt. Eine Strecke dauert so lange, wie Gehen und Drehen mindestens brauchen.
export const PUNKTE = [];
TABELLE.forEach(([x, z, yaw, pitch, pause, szene], i) => {
  const v = PUNKTE[i - 1];
  const an = v ? v.ab + Math.max(Math.hypot(x - v.x, z - v.z) / TEMPO, Math.abs(yaw - v.yaw) / DREHUNG) : 0;
  PUNKTE.push({ nr: i + 1, x, z, yaw, pitch, szene, an, ab: an + pause });
});
export const DAUER = PUNKTE[PUNKTE.length - 1].ab;

// Streckenzug [[t, Wert], …], gemittelt über ein gleitendes Zeitfenster. Über das Integral gerechnet, also ohne Stufen.
function geglaettet(feld) {
  const z = [];
  PUNKTE.forEach(p => { if (!z.length || p.an > z[z.length - 1][0]) z.push([p.an, p[feld]]); if (p.ab > p.an) z.push([p.ab, p[feld]]); });
  const n = z.length - 1, summe = [0];
  for (let i = 1; i <= n; i++) summe[i] = summe[i - 1] + (z[i][0] - z[i - 1][0]) * (z[i][1] + z[i - 1][1]) / 2;
  const integral = t => {
    if (t <= z[0][0]) return (t - z[0][0]) * z[0][1];
    if (t >= z[n][0]) return summe[n] + (t - z[n][0]) * z[n][1];
    let i = 1;
    while (z[i][0] < t) i++;
    const [t0, a] = z[i - 1], [t1, b] = z[i], s = t - t0;
    return summe[i - 1] + a * s + (b - a) / (t1 - t0) * s * s / 2;
  };
  return t => (integral(t + ECKEN / 2) - integral(t - ECKEN / 2)) / ECKEN;
}
const KURVE = { x: geglaettet('x'), z: geglaettet('z'), yaw: geglaettet('yaw'), pitch: geglaettet('pitch') };

export function fahrplan(t, ruhig) {
  let yaw = KURVE.yaw(t), pitch = KURVE.pitch(t);
  const p = PUNKTE.find(q => t >= q.an && t < q.ab);
  if (p && !ruhig) {                             // im Stehen schaut man sich langsam um
    const u = (t - p.an) / (p.ab - p.an), h = smooth(0, 0.25, u) * (1 - smooth(0.75, 1, u));
    yaw += 8 * h * Math.sin(2 * Math.PI * u); pitch += 2 * h * Math.sin(4 * Math.PI * u);
  }
  return { x: KURVE.x(t), z: KURVE.z(t), yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180 };
}

const NAH = 2, VORLAUF = 0.4, HEIMWEG = 2.5;     // bis 2 m geht man zum ersten Punkt hinüber, von weiter weg wird abgeblendet und versetzt
let lauf = null;                                 // { t, dx, dz, yaw, pitch: Plan des letzten Bilds, szene: zuletzt gesetzt, vonSelbst, warOffen }

export function init(ctx) {
  const setzeRundgang = an => {
    if (!!an === !!lauf) return;
    if (an) {
      const p = fahrplan(0, ctx.reduziert), dx = S.x - p.x, dz = S.z - p.z, nah = Math.hypot(dx, dz) <= NAH;
      lauf = { t: nah ? 0 : -VORLAUF, dx: nah ? dx : 0, dz: nah ? dz : 0, yaw: p.yaw, pitch: p.pitch, szene: null, griffe: szenen.griffe, vonSelbst: true, warOffen: S.open };
      if (!nah) $('blende').classList.add('zu');
      ctx.eingabe.halt();
      setze({ open: false }, { merken: false });                          // freie Sicht; gespeichert bleibt, was man selbst eingestellt hat
    } else {
      lauf = null;
      $('blende').classList.remove('zu');
    }
    $('tour').classList.toggle('on', !!lauf);
    $('tour').textContent = lauf ? 'Rundgang stoppen' : 'Rundgang starten';
  };
  ctx.rundgang = { get an() { return !!lauf; }, setze: setzeRundgang };
  $('tour').addEventListener('click', () => {
    const warOffen = lauf && lauf.warOffen;
    setzeRundgang(!lauf); ctx.eingabe.hinweisWeg();
    if (warOffen) setze({ open: true }, { merken: false });               // nur beim Knopf: Am Steuerkreis würde die Leiste den Kreis unter dem Finger verschieben
  });
}

export function update(ctx, dt) {
  szenen.update(dt);
  if (!lauf || !dt) return;
  const vorher = lauf.t, t = lauf.t += dt;
  if (t < 0) return;                             // die Blende schliesst sich
  const p = fahrplan(t, ctx.reduziert), rest = 1 - smooth(0, HEIMWEG, t);
  const neu = { x: p.x + lauf.dx * rest, z: p.z + lauf.dz * rest };
  if (vorher < 0) {
    neu.yaw = p.yaw; neu.pitch = p.pitch;
    $('blende').classList.remove('zu');
  } else {
    // Wer wischt, führt den Kopf selbst; nach 3,5 s kehrt er weich zum Plan zurück, nie schneller als DREHUNG.
    const k = smooth(3500, 5500, performance.now() - ctx.eingabe.letzterBlick);
    if (k > 0) {
      const max = DREHUNG * Math.PI / 180 * k * dt, zurueck = Math.min(1, 1.5 * dt);
      const folge = (soll, davor, ist) => ist + clamp(soll - davor + angDiff(davor, ist) * zurueck, -max, max);
      neu.yaw = folge(p.yaw, lauf.yaw, S.yaw);
      neu.pitch = folge(p.pitch, lauf.pitch, S.pitch);
    }
  }
  lauf.yaw = p.yaw; lauf.pitch = p.pitch;
  setze(neu);
  szene(t);
  if (t >= DAUER) ctx.rundgang.setze(false);
}

// Die Szene des zuletzt erreichten Punkts. Hat inzwischen jemand selbst Licht oder Szene gewählt, hört die Automatik für diesen Lauf auf.
function szene(t) {
  if (!lauf.vonSelbst) return;
  if (szenen.griffe !== lauf.griffe || lauf.szene !== null && S.scene !== lauf.szene) { lauf.vonSelbst = false; return; }
  let soll = PUNKTE[0].szene;
  for (const p of PUNKTE) if (p.an <= t) soll = p.szene;
  if (soll !== lauf.szene) { lauf.szene = soll; szenen.waehle(soll); }
}
