// Rundgang: 23 Wegpunkte über die ganze Terrasse mit Lichtszenen, rund 240 s (docs/TERRASSE-AUFBAU.md, Abschnitt 6).
//   ctx.rundgang = { an, setze(true | false) }   setze(true) beginnt immer vorn; nur der Knopf setzt einen angehaltenen Rundgang fort
//   fahrplan(t) → { x, z, yaw, pitch }   Ort und Blick (Radiant) zur Zeit t in Sekunden, ohne Zustand; DAUER, PUNKTE: für Prüfungen
// Der Weg ist gegen die Hindernisse geprüft und wird direkt abgefahren, ohne schritt(). Die Augenhöhe führt ui/steuerung.js nach.
//
// Eine Regel für alles, was man unterwegs berührt:
//   umschauen (im Bild wischen)                      der Rundgang geht weiter, der Blick kehrt nach 3,5 s zurück
//   Licht selbst wählen                              bleibt so, der Rundgang geht weiter und wechselt das Licht nicht mehr
//   gehen (Steuerkreis, Karte, Tasten), Knopf, Esc   der Rundgang hält an, man steht, wo man ist
// Das eigene Licht kehrt am Ende zurück, ebenso beim Anhalten in den ersten FRUEH Sekunden. Später angehalten, bleibt das Licht stehen;
// das eigene bleibt gemerkt und kehrt am Ende des nächsten Rundgangs zurück, ausser jemand hat inzwischen selbst gewählt.
import { S, setze } from './zustand.js';
import * as szenen from './ui/szenen.js';
import { notiz } from './ui/notiz.js';
import { $, angDiff, clamp, smooth } from './helfer.js';

const TEMPO = 0.62, DREHUNG = 45;                // m/s und Grad/s, Höchstwerte
const ECKEN = 1.2;                               // Glättung in s: Mittel über dieses Zeitfenster rundet Ecken, Anlaufen und Anhalten
// x, z, yaw, pitch (Grad), Pause in s, Lichtszene. Blick und Pausen sind nach den Bildern gewählt (384 × 832): Das Licht, das die
// Szene nennt, ist zu sehen. Der erste Punkt ist der Standort beim Öffnen der Seite.
// yaw läuft ab Punkt 6 über 180 hinaus weiter (276 = −84): So dreht der Blick beim Grill über das Geländer nach Süden statt der Hauswand entlang.
const TABELLE = [
  [21.00, 1.25, 90, -2, 14, 'tag'],                   //  1 Ostende, Blick über den ganzen Balkon
  [17.90, 1.72, 88, 2, 10, 'daemmerung'],             //  2 beim weissen Tisch, Blick zur Abendglut
  [13.70, 1.72, 104, 2, 10, 'blaue-stunde'],          //  3 am Geländer, Kette vor dem Himmel
  [11.40, 1.65, -48, 5, 13, 'warm-hell'],             //  4 Fensterfront, Spiegelung der Kette
  [10.40, 1.20, 110, 5, 10, 'warm-gedimmt'],          //  5 Hausecke, die ersten Kugeln vor dem Abendhimmel
  [6.60, 1.14, 276, 3, 8, 'warm-gedimmt'],            //  6 westlich des Grills, Blick zurück unter das Dach
  [6.60, 1.14, 280, 5, 10, 'nur-deckenlampen'],       //  7 gleicher Punkt
  [5.60, 1.60, 408, -6, 10, 'nacht'],                 //  8 Balkonstreifen, Laterne auf der Granitecke
  [4.95, 0.10, 375, -5, 0, 'nacht'],                  //  9 über die Schwelle
  [5.00, -2.50, 221, 3, 8, 'nacht'],                  // 10 Lounge, dahinter die Kette unter dem Dach
  [4.75, -6.40, 382, -16, 11, 'laternen'],            // 11 Sitzplatz Nord: Laterne mit ihrem Lichtfleck
  [4.25, -7.72, 438, -12, 4, 'feuerschale'],          // 12 Rand, Blick zur Feuerschale
  [3.35, -7.80, 432, -16, 0, 'feuerschale'],          // 13 Trittplatte 1
  [2.37, -7.46, 412, -21, 0, 'feuerschale'],          // 14 Trittplatte 3
  [1.10, -7.40, 332, -24, 14, 'feuerschale'],         // 15 an der Feuerschale
  [2.37, -7.46, 245, -7, 0, 'feuerschale'],           // 16 zurück, Trittplatte 3
  [3.35, -7.80, 208, 1, 0, 'eine-farbe'],             // 17 zurück, Trittplatte 1
  [4.38, -7.65, 203, 2, 0, 'eine-farbe'],             // 18 zurück am Rand (8 cm östlicher als im Aufmass: der Weg bleibt so auf der begehbaren Fläche)
  [4.95, -3.20, 213, 3, 5, 'eine-farbe'],             // 19 Sitzplatz, die Kette leuchtet farbig unter dem Dach
  [5.00, -0.30, 235, 4, 0, 'eine-farbe'],             // 20 über die Schwelle
  [5.90, 1.14, 268, 4, 8, 'eine-farbe'],              // 21 Balkonstreifen, Blick unter das Dach
  [9.60, 1.14, 272, 4, 12, 'bunt'],                   // 22 Hausecke, Blick der Kette entlang
  [10.90, 1.70, 262, 6, 18, 'verlauf']                // 23 Schluss unter der Kette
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

const NAH = 0.3, VORLAUF = 0.4, HEIMWEG = 1.5;   // Wer weiter weg steht, geht zuerst hin; geht das nicht, wird abgeblendet und versetzt
const FRUEH = 10;                                // s: vorher angehalten, gibt es nichts fortzusetzen
const FORTSETZEN = 120000;                       // so lange (ms) bietet der Knopf nach dem Anhalten das Fortsetzen an
const LICHT = ['night', 'chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns', 'scene'];
const ABEND = 0.8;                               // «Draussen», wenn jemand am Tag eine Lampe geschaltet hat: wie «Warm hell»

// lauf: { ab: Beginn im Fahrplan, hin: noch auf dem Weg zum Anfang, t, dx, dz, yaw, pitch: Plan des letzten Bilds,
//         szene: zuletzt gesetzt, griffe, vonSelbst, warOffen }
let lauf = null, halt = null, haltUhr = 0;       // halt: { t } des angehaltenen Rundgangs
let eigenes = null;                              // { licht, griffe }: was vor dem Rundgang eingestellt war; gilt, solange niemand selbst Licht wählt
let zurueck = null;                              // { licht, griffe, scene }: kehrt mit dem nächsten Bild zurück
const gilt = z => z.griffe === szenen.griffe && z.scene === S.scene;

export function init(ctx) {
  const beschrifte = () => {
    $('tour').classList.toggle('on', !!lauf);
    $('tour').textContent = lauf ? 'Rundgang stoppen' : halt ? 'Rundgang fortsetzen' : 'Rundgang starten';
    if (lauf) fuelle(lauf.t); else $('tour').style.removeProperty('--p');
  };
  const vergiss = () => { clearTimeout(haltUhr); halt = null; };
  const starte = weiter => {
    const ab = weiter && halt ? halt.t : 0;
    if (!eigenes || eigenes.griffe !== szenen.griffe) {                   // mitten in einer Blende zählt ihr Ziel, nicht der Zwischenstand
      const jetzt = zurueck && gilt(zurueck) ? zurueck.licht : szenen.ziel();
      eigenes = { licht: Object.fromEntries(LICHT.map(k => [k, jetzt[k]])), griffe: szenen.griffe };
    }
    zurueck = null;
    if (ctx.himmelTag) ctx.himmelTag();          // der Tageshimmel der ersten Szene; bis er da ist, geht es schon los
    lauf = { ab, t: ab, hin: false, dx: 0, dz: 0, szene: null, griffe: szenen.griffe, vonSelbst: true, warOffen: S.open };
    vergiss();
    const p = fahrplan(ab, ctx.reduziert), weg = Math.hypot(S.x - p.x, S.z - p.z);
    lauf.yaw = p.yaw; lauf.pitch = p.pitch;
    ctx.eingabe.halt();
    if (weg <= NAH) ankommen(p);
    else if (ctx.reduziert) blende();
    else {
      lauf.hin = true;
      ctx.eingabe.geheZu(p.x, p.z, true);
      if (!ab && weg > 3) notiz('Beginn am Ostende');
    }
    setze({ open: false }, { merken: false });                            // freie Sicht; gespeichert bleibt, was man selbst eingestellt hat
    wach();
  };
  const stoppe = () => {
    if (lauf.hin) ctx.eingabe.halt();
    const t = Math.max(lauf.t, lauf.ab);         // auch auf dem Rückweg zur Stelle und während der Blende geht der Stand nicht verloren
    if (t <= FRUEH) kehreHeim();
    else if (t < DAUER) {
      halt = { t };
      haltUhr = setTimeout(() => { halt = null; beschrifte(); }, FORTSETZEN);
    }
    lauf = null;
    $('blende').classList.remove('zu');
    schlafen();
  };
  const schalte = (an, weiter) => {
    if (!!an === !!lauf) return;
    if (an) starte(weiter); else stoppe();
    beschrifte();
  };
  ctx.rundgang = { get an() { return !!lauf; }, setze: an => schalte(an, false) };
  $('tour').addEventListener('click', () => {
    const warOffen = lauf && lauf.warOffen;
    schalte(!lauf, true); ctx.eingabe.hinweisWeg();
    if (warOffen) setze({ open: true }, { merken: false });               // nur beim Knopf: Am Steuerkreis würde die Leiste den Kreis unter dem Finger verschieben
  });
  document.addEventListener('visibilitychange', () => { if (lauf && !document.hidden) wach(); });
}

function ankommen(p) { lauf.hin = false; lauf.dx = S.x - p.x; lauf.dz = S.z - p.z; }
function blende() { lauf.hin = false; lauf.t = lauf.ab - VORLAUF; $('blende').classList.add('zu'); }

// Vier Minuten ohne Berührung: Sonst schaltet das Handy unterwegs den Bildschirm aus. Geht nur über https.
let sperre = null;
async function wach() {
  try {
    const s = await navigator.wakeLock.request('screen');
    if (lauf && !sperre) { sperre = s; s.addEventListener('release', () => { if (sperre === s) sperre = null; }); } else s.release();
  } catch (e) { /* Stromsparmodus oder kein https: Der Rundgang läuft trotzdem */ }
}
function schlafen() { if (sperre) { sperre.release().catch(() => {}); sperre = null; } }

export function update(ctx, dt) {
  szenen.update(dt);
  if (zurueck && dt) {                           // erst ein Bild nach dem Ende: Die Messung (messung.js) zählt sonst eine Szene zu viel
    if (gilt(zurueck)) szenen.kehreZurueck(zurueck.licht);                // wer jetzt noch selbst wählt, dessen Werte gelten; die übrigen blendet ui/szenen.js zu Ende
    zurueck = null;
  }
  if (!lauf || !dt) return;
  if (lauf.hin) {
    if (ctx.eingabe.ziel) return;                // ui/steuerung.js geht den Weg zum Anfang
    const p = fahrplan(lauf.ab, ctx.reduziert);
    if (Math.hypot(S.x - p.x, S.z - p.z) > 2 * NAH) blende(); else ankommen(p);
  }
  const vorher = lauf.t, t = lauf.t += dt, seit = t - lauf.ab;
  if (seit < 0) return;                          // die Blende schliesst sich
  const p = fahrplan(t, ctx.reduziert), rest = 1 - smooth(0, HEIMWEG, seit);
  const neu = { x: p.x + lauf.dx * rest, z: p.z + lauf.dz * rest };
  if (vorher < lauf.ab) {
    neu.yaw = p.yaw; neu.pitch = p.pitch;
    $('blende').classList.remove('zu');
  } else {
    // Wer wischt, führt den Kopf selbst; nach 3,5 s kehrt er weich zum Plan zurück, nie schneller als DREHUNG.
    const k = smooth(3500, 5500, performance.now() - ctx.eingabe.letzterBlick);
    if (k > 0) {
      const max = DREHUNG * Math.PI / 180 * k * dt, nach = Math.min(1, 1.5 * dt);
      const folge = (soll, davor, ist) => ist + clamp(soll - davor + angDiff(davor, ist) * nach, -max, max);
      neu.yaw = folge(p.yaw, lauf.yaw, S.yaw);
      neu.pitch = folge(p.pitch, lauf.pitch, S.pitch);
    }
  }
  lauf.yaw = p.yaw; lauf.pitch = p.pitch;
  setze(neu);
  szene(t);
  fuelle(t);
  if (t >= DAUER) ende(ctx);
}

// Der Knopf füllt sich von links: so weit ist der Rundgang.
function fuelle(t) {
  const anteil = (100 * Math.max(0, t) / DAUER).toFixed(1) + '%', knopf = $('tour').style;
  if (knopf.getPropertyValue('--p') !== anteil) knopf.setProperty('--p', anteil);
}

// Schluss: Man bleibt unter der Kette stehen und kann weitergehen. Das Licht von vorher kehrt zurück, ausser man hat unterwegs selbst gewählt.
function ende(ctx) {
  kehreHeim();
  ctx.rundgang.setze(false);
  notiz('Rundgang zu Ende');
}
function kehreHeim() {
  if (lauf.vonSelbst && szenen.griffe === lauf.griffe) zurueck = { licht: eigenes.licht, griffe: szenen.griffe, scene: S.scene };
  eigenes = null;
}

// Die Szene des zuletzt erreichten Punkts. Hat inzwischen jemand selbst Licht oder Szene gewählt, hört die Automatik für diesen Lauf auf.
function szene(t) {
  // Der Tag bleibt sonst stehen, wenn man eine Lampe schaltet (Entscheid 25). Im Rundgang fiele damit jeder Abend aus: Am zweiten Punkt wird
  // darum der Himmel Abend, die gewählten Lampen bleiben. Wer die Szene «Tag» selbst gewählt hat, behält sie.
  if (szenen.lampeImTag && S.scene === 'tag' && t >= PUNKTE[1].an) szenen.abend(ABEND);
  if (!lauf.vonSelbst) return;
  if (szenen.griffe !== lauf.griffe || lauf.szene !== null && S.scene !== lauf.szene) { lauf.vonSelbst = false; return; }
  let soll = PUNKTE[0].szene;
  for (const p of PUNKTE) if (p.an <= t) soll = p.szene;
  if (soll !== lauf.szene) { lauf.szene = soll; szenen.waehle(soll); }
}
