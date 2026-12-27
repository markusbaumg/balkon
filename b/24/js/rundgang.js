// Rundgang: zuerst der Kette entlang durch ihre Lichtszenen, dann vom Tag bis in die Nacht über Balkon und Dachterrasse, rund 248 s
// (docs/TERRASSE-AUFBAU.md, Abschnitt 6; Entscheide 43, 46, 48 und 70).
//   ctx.rundgang = { an, setze(true | false) }   setze(true) beginnt immer vorn; nur der Knopf setzt einen angehaltenen Rundgang fort
//   fahrplan(t) → { x, z, yaw, pitch }   Ort und Blick (Radiant) zur Zeit t in Sekunden, ohne Zustand; DAUER, PUNKTE, LIVE: für Prüfungen
//   lichtplan(t) → { szene, live }       Lichtszene und, während sich das Licht live ändert, der Wert dazu, etwa { bright: 0.4 }. Ebenfalls ohne
//                                        Zustand: Wer an beliebiger Stelle fortsetzt, sieht dasselbe Licht wie bei einem Lauf ohne Halt
// Der Weg ist gegen die Hindernisse geprüft und wird direkt abgefahren, ohne schritt(). Die Augenhöhe führt ui/steuerung.js nach.
//
// Eine Regel für alles, was man unterwegs berührt:
//   umschauen (im Bild wischen)                      der Rundgang geht weiter, der Blick kehrt nach 3,5 s zurück
//   Licht selbst wählen                              bleibt so, der Rundgang geht weiter und wechselt das Licht nicht mehr
//   gehen (Steuerkreis, Karte, Tasten), Knopf, Esc   der Rundgang hält an, man steht, wo man ist
// Das eigene Licht kehrt nach dem Ende zurück, sobald man von der Feuerschale weggeht (FORT) oder neu startet; vorher brennt sie weiter. Beim Anhalten in
// den ersten FRUEH Sekunden kehrt es sofort zurück. Später angehalten, bleibt das Licht der Szene (mitten in einer Änderung live geht der Wert
// auf den der Szene zurück); das eigene bleibt gemerkt bis nach dem nächsten Rundgang. Wer inzwischen selbst wählt, dessen Wahl gilt.
import { S, setze } from './zustand.js';
import * as szenen from './ui/szenen.js';
import { notiz } from './ui/notiz.js';
import { $, angDiff, clamp, smooth } from './helfer.js';

const TEMPO = 0.62, DREHUNG = 35;                // m/s und Grad/s, Höchstwerte
const ECKEN = 1.2;                               // Glättung in s: Mittel über dieses Zeitfenster rundet Ecken, Anlaufen und Anhalten
// x, z, yaw, pitch (Grad), Pause in s, Lichtszene, Änderung live. Blick und Pausen sind nach den Bildern gewählt (384 × 832): Das Licht, das
// die Szene nennt, ist zu sehen, bei den Szenen der Kette die Kette selbst. Der erste Punkt ist der Standort beim Öffnen der Seite.
// yaw läuft über 180 hinaus weiter (262 = −98): So dreht der Blick über das Geländer nach Süden statt der Hauswand entlang. Ab der Abendsonne
// läuft er unter null weiter (−264 = 96): vom Steingarten über den Turm und die Westfront nach Süden, dann in die Abendglut.
// Tag und Abendsonne enden am Punkt nach ihrer letzten Zeile (Entscheid 37).
// Neue Szene: Eintrag in SZENEN (ui/szenen.js), hier eine Zeile, dazu die Reihenfolge in tools/erwartung.json, Abschnitt «rundgang».
const HIN = 4, HALT = 1;                       // s: Eine Änderung geht so lange hin, hält so lange und geht gleich lang zurück
const dimmt = { feld: 'bright', wert: 0.2, nach: 1.5, text: 'Die Kette dimmt' };
const kuehlt = { feld: 'tone', wert: 0.95, nach: 3, text: 'Von Warmweiss zu Kaltweiss' };      // beginnt, wenn die Blende der Szene und ihr Name vorbei sind
const TABELLE = [
  [21.00, 1.25, 90, -2, 6, 'warm-hell'],              //  1 Ostende, Blick unter der ganzen Kette hindurch
  [18.70, 1.72, 96, 4, 13, 'warm-hell', dimmt],       //  2 beim weissen Tisch
  [17.50, 1.72, 92, 5, 14, 'warm-gedimmt', kuehlt],   //  3 am weissen Tisch vorbei
  [16.70, 1.72, 100, 8, 7, 'eine-farbe'],             //  4 vor dem schwarzen Tisch, eine Kugel aus der Nähe, dahinter die Reihe
  [16.25, 1.88, 90, 5, 0, 'eine-farbe'],              //  5 zwischen Stuhl und Geländer hindurch
  [15.80, 1.88, 90, 5, 0, 'eine-farbe'],              //  6
  [15.30, 1.79, 90, 5, 0, 'eine-farbe'],              //  7 zwischen Tisch und Stütze: 19 cm zur Tischkante, 25 cm zur Stütze, mehr gibt der Durchgang nicht her. Der Abstieg endet hier, weil die Glättung 37 cm vorausgreift
  [14.30, 1.79, 84, 5, 0, 'eine-farbe'],              //  8
  [13.65, 1.70, 80, 5, 0, 'eine-farbe'],              //  9
  [13.65, 1.20, 45, 3, 9, 'eine-farbe'],              // 10 westlich des schwarzen Tischs, die Kette gespiegelt in der Fensterfront
  [13.30, 1.70, 97, 5, 11, 'bunt'],                   // 11 zurück am Geländer
  [10.90, 1.70, 262, 6, 12, 'verlauf'],               // 12 vor der Hausecke, Blick zurück der Kette entlang
  [9.60, 1.20, 200, 2, 0, 'verlauf'],                 // 13 vor den Schränken
  [8.30, 1.20, 130, 0, 0, 'verlauf'],                 // 14 an Öfen und Grill entlang hinaus
  [5.40, 1.20, 55, -5, 4.5, 'tag'],                   // 15 Balkonstreifen, Blick über die Dachterrasse
  [5.00, -4.90, 88, -14, 5, 'tag'],                   // 16 Sitzplatz, Blick auf Frosch und Schnecke im Blutgras
  [5.60, -6.60, 28, -20, 5, 'tag'],                   // 17 näher am Steingarten: Kies, Granitscheiben und Polster, dahinter die Reihe Blutgras
  // Die Sonne im Rücken: Westfront golden, darauf der Schatten der Girlande und der Dachkante. Gegen die Sonne gesehen ist die Terrasse blass.
  [4.80, -5.50, -135, -3, 7, 'abendsonne'],           // 18 zurück am Sitzplatz, die Westfront und die Lounge in der Sonne
  [5.00, -2.55, -264, 1, 7, 'daemmerung'],            // 19 neben der Lounge, die Abendglut über dem Blutgras
  [5.60, 1.60, -105, 6, 9, 'blaue-stunde'],           // 20 zurück am Südgeländer, die Kette vor dem Himmel
  [4.95, 1.20, -90, 4, 10, 'nacht'],                  // 21 die Kette unter dem Dach, darüber Sterne
  [4.95, 1.20, -88, 3, 9, 'nur-deckenlampen'],        // 22 gleicher Punkt, die Lampen unter dem Dach
  [5.60, 1.60, 48, -6, 8, 'laternen'],                // 23 am Südgeländer, Laterne auf der Ecke des Betonbands
  [4.95, 0.10, 15, -5, 0, 'laternen'],                // 24 über die Schwelle
  [4.75, -6.40, 24, -16, 10, 'laternen'],             // 25 Sitzplatz Nord: Laterne mit ihrem Lichtfleck
  [4.25, -7.72, 78, -12, 3, 'feuerschale'],           // 26 Rand, Blick zur Feuerschale; dazu gehen Laternen und Solarlichter an (SCHLUSS)
  [3.20, -8.02, 75, -18, 0, 'feuerschale'],           // 27 Trittplatte T1
  [2.50, -7.86, 55, -32, 18, 'feuerschale']           // 28 Schluss auf Trittplatte T2, vor der Feuerschale
];

// Zeitplan: Ankunft und Abgang je Punkt. Eine Strecke dauert so lange, wie Gehen und Drehen mindestens brauchen.
export const PUNKTE = [];
export const LIVE = [];                          // Änderungen live: { feld, von, wert, text, an, hin, her, ab }, Zeiten im Fahrplan
TABELLE.forEach(([x, z, yaw, pitch, pause, szene, live], i) => {
  const v = PUNKTE[i - 1];
  const an = v ? v.ab + Math.max(Math.hypot(x - v.x, z - v.z) / TEMPO, Math.abs(yaw - v.yaw) / DREHUNG) : 0;
  PUNKTE.push({ nr: i + 1, x, z, yaw, pitch, szene, an, ab: an + pause });
  if (live) {
    const beginn = an + live.nach, hin = beginn + HIN, her = hin + HALT;
    LIVE.push({ feld: live.feld, von: szenen.SZENEN.find(s => s.name === szene).werte[live.feld], wert: live.wert, text: live.text, an: beginn, hin, her, ab: her + HIN });
  }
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

// Das Licht zur Zeit t. Helligkeit in gleichen Verhältnissen: So dimmt sie für das Auge gleichmässig.
const ENDE = Object.fromEntries(szenen.EIGENER_HIMMEL.map(n => [n, PUNKTE[PUNKTE.map(p => p.szene).lastIndexOf(n) + 1].an]));      // wann «tag» und «abendsonne» enden
export function lichtplan(t) {
  let { szene } = PUNKTE[0];
  for (const p of PUNKTE) if (p.an <= t) szene = p.szene;
  const l = LIVE.find(e => t >= e.an && t < e.ab);
  if (!l) return { szene, live: null };
  const u = smooth(l.an, l.hin, t) * (1 - smooth(l.her, l.ab, t));
  return { szene, live: { [l.feld]: l.feld === 'bright' ? l.von * Math.pow(l.wert / l.von, u) : l.von + (l.wert - l.von) * u } };
}

const NAH = 0.3, VORLAUF = 0.4, HEIMWEG = 1.5;   // Wer weiter weg steht, geht zuerst hin; geht das nicht, wird abgeblendet und versetzt
const FRUEH = 10;                                // s: vorher angehalten, gibt es nichts fortzusetzen
const FORTSETZEN = 120000;                       // so lange (ms) bietet der Knopf nach dem Anhalten das Fortsetzen an
const LICHT = ['night', 'chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns', 'solar', 'scene'];
const SCHLUSS = { lanterns: true, solar: true };  // brennt am Schluss mit dem Feuer; wer die Szene «Feuerschale» selbst wählt, sieht nur das Feuer
const FORT = 3;                                  // m: So weit vom Schlusspunkt weg kehrt das eigene Licht zurück, das ist zurück auf den Platten
const ABEND = 0.8;                               // «Draussen», wenn jemand am Tag eine Lampe geschaltet hat: wie «Warm hell»

// lauf: { ab: Beginn im Fahrplan, hin: noch auf dem Weg zum Anfang, t, dx, dz, yaw, pitch: Plan des letzten Bilds,
//         szene: zuletzt gesetzt, live: gerade geführte Änderung, griffe, vonSelbst, warOffen }
let lauf = null, halt = null, haltUhr = 0;       // halt: { t } des angehaltenen Rundgangs
let eigenes = null;                              // { licht, griffe }: was vor dem Rundgang eingestellt war; gilt, solange niemand selbst Licht wählt
let zurueck = null;                              // { licht, griffe, scene, von }: kehrt mit dem nächsten Bild zurück; mit von: [x, z] erst FORT davon weg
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
    if (zurueck && gilt(zurueck)) szenen.kehreZurueck(zurueck.licht);     // noch an der Feuerschale: Der Weg zum Anfang führt durch das eigene Licht
    zurueck = null;
    if (!eigenes || eigenes.griffe !== szenen.griffe) {                   // mitten in einer Blende zählt ihr Ziel, nicht der Zwischenstand
      const jetzt = szenen.ziel();
      eigenes = { licht: Object.fromEntries(LICHT.map(k => [k, jetzt[k]])), griffe: szenen.griffe };
    }
    szenen.EIGENER_HIMMEL.forEach(szenen.holeHimmel);                     // die zwei hellen Himmel laden jetzt und sind da, bevor der Tag kommt
    lauf = { ab, t: ab, hin: false, dx: 0, dz: 0, szene: null, live: null, griffe: szenen.griffe, vonSelbst: true, warOffen: S.open };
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
    if (lauf.live && lauf.vonSelbst && szenen.griffe === lauf.griffe && S.scene === lauf.szene) {        // sonst stünde «Warm hell» fast dunkel da
      szenen.kehreZurueck({ ...szenen.SZENEN.find(s => s.name === lauf.szene).werte, scene: lauf.szene });
    }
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
    const { licht, von } = zurueck;              // wer jetzt noch selbst wählt, dessen Werte gelten; die übrigen blendet ui/szenen.js zu Ende
    if (!gilt(zurueck)) zurueck = null;
    else if (!von || Math.hypot(S.x - von[0], S.z - von[1]) > FORT) { zurueck = null; szenen.kehreZurueck(licht); }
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

// Schluss: Man steht an der Feuerschale, sie brennt weiter, und man kann weitergehen. Das Licht von vorher kehrt erst dann zurück.
function ende(ctx) {
  kehreHeim([S.x, S.z]);
  ctx.rundgang.setze(false);
  notiz('Rundgang zu Ende');
}
function kehreHeim(von) {
  if (lauf.vonSelbst && szenen.griffe === lauf.griffe) zurueck = { licht: eigenes.licht, griffe: szenen.griffe, scene: S.scene, von };
  eigenes = null;
}

// Das Licht des Plans. Hat inzwischen jemand selbst Licht oder Szene gewählt, hört die Automatik für diesen Lauf auf.
function szene(t) {
  // Der Tag bleibt sonst stehen, wenn man eine Lampe schaltet (Entscheid 25). Im Rundgang fiele damit jeder Abend aus: Am Punkt nach dem Tag
  // wird darum der Himmel Abend, die gewählten Lampen bleiben. Ebenso nach der Abendsonne. Wer eine der beiden selbst gewählt hat, behält sie.
  if (szenen.lampeImTag && t >= ENDE[S.scene]) szenen.abend(ABEND);
  if (!lauf.vonSelbst) return;
  if (szenen.griffe !== lauf.griffe || lauf.szene !== null && S.scene !== lauf.szene) { lauf.vonSelbst = false; return; }
  const { szene: soll, live } = lichtplan(t);
  if (soll !== lauf.szene) { lauf.szene = soll; szenen.waehle(soll, soll === 'feuerschale' ? SCHLUSS : live); }
  const l = live ? LIVE.find(e => t >= e.an && t < e.ab) : null;
  if (l && l !== lauf.live && t - l.an < 0.5) notiz(l.text, 3000);        // wer mittendrin fortsetzt, sieht den Namen der Szene
  if (live) szenen.fuehre(live);
  else if (lauf.live) szenen.fuehre({ [lauf.live.feld]: lauf.live.von }); // das letzte Bild der Änderung liegt knapp vor ihrem Ende
  lauf.live = l;
}
