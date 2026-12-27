// Lichtszenen: dreizehn benannte Voreinstellungen in vier Gruppen, mit weichem Übergang und kurz eingeblendetem Namen.
//   SZENEN                    die Tabelle, Reihenfolge wie in der Auswahl
//   waehle(name)              setzt S.scene sofort, Schalter und Farbart ebenso, und blendet die Zahlen über DAUER Sekunden
//   waehle(name, live)        dasselbe, aber einzelne Zahlen gehen zu live statt zum Wert der Szene (Rundgang mitten in einer Änderung fortgesetzt)
//   fuehre(teil)              der Rundgang führt Zahlen Bild für Bild: ohne zu speichern, ohne Griff, die Szene behält ihren Namen
//   waehleVonHand(name)       wie waehle(name), aus der Auswahl und gespeichert; der Rundgang wechselt die Szenen danach nicht mehr
//   griffe                    zählt, wie oft jemand selbst Licht oder Szene gewählt hat
//   vonHand(teil)             Griff zu einem Regler: setzt die Werte, speichert sie und stellt S.scene auf '' (in «tag» und «abendsonne» nur der Regler «Draussen»)
//   kehreZurueck(licht)       blendet zu einem ganzen Satz Lichtwerte samt Namen, ohne zu speichern und ohne Meldung: das eigene Licht nach dem Rundgang
//   ziel()                    der Zustand, wie er nach der laufenden Blende sein wird
//   EIGENER_HIMMEL            Szenen mit eigenem Himmel ausserhalb des Reglers «Draussen»: «tag» und «abendsonne»
//   holeHimmel(name)          lädt den Himmel einer solchen Szene, wenn er noch fehlt
//   lampeImTag, abend(night)  für den Rundgang: Lampe geschaltet, während er eine davon zeigt; nur der Himmel wird Abend, die Lampen bleiben
//   ctx.szenen = { SZENEN, waehle, vonHand }
// Belichtung: render/renderer.js, dort steht jede Szene mit einem festen Wert. Himmel: szene/umgebung/himmel.js.
import { S, merkeWerte, setze } from '../zustand.js';
import { notiz } from './notiz.js';

const DAUER = 1.5, NAME_MS = 2200;
const OHNE_SPEICHERN = { merken: false };
const WARM = 500 / 4300;                         // Deckenlampen 2700 K
const ZAHLEN = ['night', 'bright', 'tone', 'hue', 'shift', 'lampBright', 'lampTone'];
const KREIS = ['hue', 'shift'];                  // 0 und 1 sind dieselbe Farbe: den kürzeren Weg nehmen

// Jede Szene nennt nur, was von der Grundstellung abweicht; gesetzt werden immer alle Werte.
const GRUND = { night: 1, chainOn: true, bright: 0.8, mode: 'white', tone: 0.155, hue: 0.58, shift: 0, lamps: false, lampBright: 1, lampTone: WARM, fire: false, lanterns: false, solar: false };
const sz = (name, titel, gruppe, werte) => ({ name, titel, gruppe, werte: { ...GRUND, ...werte } });
export const SZENEN = [
  sz('tag', 'Tag', 'Tageszeiten', { night: 0, chainOn: false }),
  sz('abendsonne', 'Abendsonne', 'Tageszeiten', { night: 0, chainOn: false }),
  sz('daemmerung', 'Dämmerung', 'Tageszeiten', { night: 0.3, bright: 0.65 }),
  sz('blaue-stunde', 'Blaue Stunde', 'Tageszeiten', { night: 0.5, bright: 0.65 }),
  sz('nacht', 'Nacht', 'Tageszeiten', { lanterns: true, solar: true }),                                         // alles, was abends brennt: So liegt auch der Westteil nicht im Dunkeln
  sz('warm-hell', 'Warm hell', 'Warmweiss', { night: 0.8, bright: 1 }),                       // 2700 K
  sz('warm-gedimmt', 'Warm gedimmt', 'Warmweiss', { night: 0.8, bright: 0.4, tone: 0.045 }),  // 2200 K
  sz('eine-farbe', 'Eine Farbe', 'Farben', { night: 0.9, mode: 'color' }),
  sz('bunt', 'Bunt', 'Farben', { night: 0.9, mode: 'multi' }),
  sz('verlauf', 'Verlauf', 'Farben', { night: 0.9, mode: 'grad' }),
  sz('nur-deckenlampen', 'Deckenlampen', 'Weitere Lichter', { night: 0.85, chainOn: false, lamps: true }),
  sz('feuerschale', 'Feuerschale', 'Weitere Lichter', { night: 0.9, chainOn: false, fire: true }),
  sz('laternen', 'Laternen', 'Weitere Lichter', { chainOn: false, lanterns: true, solar: true })
];
export const EIGENER_HIMMEL = ['tag', 'abendsonne'];
const eigen = name => EIGENER_HIMMEL.includes(name);

let still = false, blende = null;                 // blende: { t, werte: { night: { von, weg, ziel, zuletzt }, … } }

let kontext = null;
export function init(ctx) {
  still = ctx.still; kontext = ctx;
  ctx.szenen = { SZENEN, waehle, vonHand };
}

export function waehle(name, live) {
  const s = SZENEN.find(e => e.name === name);
  if (!s) return false;
  lampeImTag = false; tagVomRundgang = eigen(name);
  blendeZu({ ...s.werte, ...live, scene: name });
  if (!still) notiz(s.titel, NAME_MS);
  return true;
}
export function kehreZurueck(licht) { lampeImTag = tagVomRundgang = false; blendeZu(licht); }

// Schalter, Farbart und Name gelten sofort, die Zahlen über DAUER Sekunden. Eine laufende Blende endet, wo sie gerade steht.
function blendeZu(alle) {
  const sofort = {}, werte = {};
  for (const k in alle) {
    const ziel = alle[k], von = S[k];
    if (still || !ZAHLEN.includes(k)) sofort[k] = ziel;
    else if (ziel !== von) werte[k] = { von, ziel, weg: KREIS.includes(k) ? (ziel - von + 1.5) % 1 - 0.5 : ziel - von, zuletzt: von };
  }
  blende = Object.keys(werte).length ? { t: 0, werte } : null;
  setze(sofort, OHNE_SPEICHERN);
}

// Läuft noch eine Blende, geht sie zum neuen Ziel weiter; sonst gilt der Wert sofort.
export function fuehre(teil) {
  const sofort = {};
  for (const k in teil) {
    const w = blende && blende.werte[k];
    if (w) { w.ziel = teil[k]; w.weg = w.ziel - w.von; } else sofort[k] = teil[k];
  }
  setze(sofort, OHNE_SPEICHERN);
}

export function ziel() {
  const z = { ...S };
  if (blende) for (const k in blende.werte) if (S[k] === blende.werte[k].zuletzt) z[k] = blende.werte[k].ziel;       // sonst hat jemand den Wert inzwischen selbst gesetzt
  return z;
}

export let griffe = 0;
// Wer eine Szene selbst wählt, stellt damit sein Licht ein: Ihre Werte und ihr Name stehen danach im Speicher und gelten nach dem
// Neuladen wieder. Der Rundgang nimmt waehle(), er speichert nichts.
export function waehleVonHand(name) {
  griffe++;
  if (!waehle(name)) return false;
  tagVomRundgang = false;
  holeHimmel(name);                              // fehlt er noch (Netzfehler), stösst jeder Tipp das Laden sofort wieder an
  merkeWerte({ ...SZENEN.find(e => e.name === name).werte, scene: name });
  return true;
}
export function holeHimmel(name) { if (EIGENER_HIMMEL.includes(name) && kontext && kontext.himmelTag) kontext.himmelTag(name); }      // szene/umgebung/himmel.js

// Ausnahme «tag» und «abendsonne»: Nur diese Szenen haben einen hellen Himmel (ANTWORTEN.md, Entscheid 48). Wer dort eine Lampe schaltet, soll nicht
// im Abend stehen; erst der Regler «Draussen» verlässt sie und führt zum Abendhimmel, von 0 (Abend) an.
export let lampeImTag = false;                   // wahr, wenn jemand eine Lampe geschaltet hat, während der Rundgang «tag» oder «abendsonne» zeigt
let tagVomRundgang = false;                      // falsch auch, wenn die Szene die eigene ist und aus dem Speicher oder nach einem Rundgang zurückkommt
export function vonHand(teil) {
  const imTag = eigen(S.scene) && !('night' in teil);
  griffe++; lampeImTag = imTag && tagVomRundgang;
  setze(imTag ? teil : { ...teil, scene: '' });
}
export function abend(night) { lampeImTag = false; blendeZu({ night, scene: '' }); }

export function update(dt) {
  if (!blende || !dt) return;
  blende.t += dt;
  const u = Math.min(1, blende.t / DAUER), e = u * u * (3 - 2 * u), teil = {};
  for (const k in blende.werte) {
    const w = blende.werte[k];
    if (S[k] !== w.zuletzt) { delete blende.werte[k]; continue; }         // jemand hat den Wert inzwischen selbst gesetzt: der gilt
    teil[k] = w.zuletzt = u === 1 ? w.ziel : KREIS.includes(k) ? (w.von + w.weg * e + 1) % 1 : w.von + w.weg * e;
  }
  if (u === 1) blende = null;
  setze(teil, OHNE_SPEICHERN);
}
