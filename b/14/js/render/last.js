// Laststufen: Wird die App zu langsam, gibt sie in fester Reihenfolge Qualität ab, bis sie wieder flüssig läuft. Nur Logik, ohne Three.js;
// render/renderer.js füttert sie mit Bildzeiten und setzt die Pixeldichte. Tabelle und Regeln: docs/spuren/p-leistung.md.
//   ctx.last = { stufe, werte, gehen, beiWechsel(fn, was) }
//     stufe   was gerade gilt, 0 = volle Qualität
//     werte   { dichte, spiegel, schatten, hof }: Pixeldichte; Auflösung des Spiegelbilds (Anteil, 0 = kein Spiegelbild);
//             Faktor auf die Auflösung der Schatten; Faktor auf den Lichthof (0 = keiner)
//     gehen   Stufe, die in Bewegung gilt
//     ruht    true, solange nur gezeichnet wird, um das stehende Bild zu verfeinern (render/strahlen): Diese Bilder zählen nicht
//     beiWechsel(fn, ['schatten'])   ruft fn(werte, stufe) sofort und bei jedem Wechsel. Erst wenn jemand «schatten» oder «hof» übernimmt,
//             gehören deren Stufen zur Leiter; sonst wären es Stufen ohne Wirkung.
export const LEITER = [
  { dichte: 2, spiegel: 0.5, schatten: 1, hof: 1 },
  { dichte: 1.75, spiegel: 0.5, schatten: 1, hof: 1 },
  { dichte: 1.5, spiegel: 0.5, schatten: 1, hof: 1 },
  { dichte: 1.5, spiegel: 0.35, schatten: 1, hof: 1 },
  { dichte: 1.5, spiegel: 0.35, schatten: 0.75, hof: 1 },
  { dichte: 1.25, spiegel: 0.35, schatten: 0.75, hof: 1 },
  { dichte: 1, spiegel: 0.35, schatten: 0.75, hof: 1 },
  { dichte: 1, spiegel: 0, schatten: 0.75, hof: 1 },
  { dichte: 1, spiegel: 0, schatten: 0.6, hof: 1 },
  { dichte: 1, spiegel: 0, schatten: 0.6, hof: 0 }
];
const NIEDRIG = { dichte: 1, spiegel: 0, schatten: 1, hof: 1 };            // die Schatten haben für «niedrig» schon eine eigene Auflösung

const RUHE = 0.5;                                // s: so lange muss die Kamera stehen, bis die volle Qualität gilt
const LAHM = 0.028, SEHR_LAHM = 0.042, FLOTT = 0.0215;                    // s je Bild: darüber eine oder zwei Stufen hinab (Reserve vor 30 Bildern/s); darunter darf es später wieder hinauf
const MESSZEIT = 0.9, MESSBILDER = 15;           // so viel braucht ein Mittelwert
// Bis Stufe 6 kostet es nur Schärfe; das darf schon bei knapper Reserve geschehen. Ab hier gehen Spiegelbild und Lichthof verloren:
// erst, wenn es wirklich unter 30 Bilder/s fällt. Ein Handy, das mit festen 33 ms läuft, behält sie so.
const OPFER = 7, UNTER_30 = 0.0345;
const GENUG = 6, UNTERWEGS = 15;                 // s flüssig, bis es hinauf geht: beim Anhalten, oder ohne Halt (Rundgang)
const FRIST = 30000, LAENGSTE = 480000;          // ms: Was zu langsam war, wird erst nach dieser Frist wieder versucht; scheitert der Versuch, doppelt so spät
const BEWAEHRT = 60;                             // s flüssig, danach gilt ein Versuch als gelungen

// dichte(): höchste Pixeldichte, die Bildschirm und ?pr= erlauben. fest: Testmodus, immer volle Qualität. uhr(): ms
export function baue({ dichte, fest = false, uhr = () => performance.now() }) {
  let gehen = 0, zuLangsam = -1, versuch = -1, sperre = 0, frist = FRIST;
  let ruhe = 1e9, lage = '', standLahm = false, letzte = -1e9, auslassen = 0, gut = 0, qualitaet = 'auto', schluessel = '';
  // Bildzeiten in Bewegung und im Stand (Feuer) getrennt: Wer nur kurz wischt oder einen Schritt macht, sammelt über mehrere Male, bis der Mittelwert reicht.
  const geht = { summe: 0, anzahl: 0, bei: 0 }, steht = { summe: 0, anzahl: 0 }, leere = m => { m.summe = m.anzahl = 0; };
  const horcher = [], kennt = new Set(['dichte']);

  const wert = (s, k) => k === 'dichte' ? Math.min(dichte(), LEITER[s].dichte) : LEITER[s][k];
  // nächste Stufe in Richtung r, die auf diesem Gerät etwas ändert
  const naechste = (s, r) => {
    for (let i = s + r; i >= 0 && i < LEITER.length; i += r) if ([...kennt].some(k => wert(i, k) !== wert(s, k))) {
      if (r > 0) return i;
      while (i > 0 && [...kennt].every(k => wert(i - 1, k) === wert(i, k))) i--;                             // gleichwertige Stufen: die niedrigste Nummer
      return i;
    }
    return -1;
  };
  const jetzt = () => {
    if (qualitaet === 'niedrig') return [0, { ...NIEDRIG, dichte: Math.min(dichte(), 1) }];
    if (qualitaet === 'hoch') return [0, { ...LEITER[0], dichte: wert(0, 'dichte') }];
    const still = fest || ruhe >= RUHE;
    if (qualitaet === 'foto' && still) return [0, { ...LEITER[0], dichte: Math.min(dichte(), 3) }];
    if (fest) return [0, { ...LEITER[0], dichte: wert(0, 'dichte') }];
    if (!still || standLahm) return [gehen, { ...LEITER[gehen], dichte: wert(gehen, 'dichte') }];
    // Im Stand voll. Nur ein ausgeschaltetes Spiegelbild und ein ausgeschalteter Lichthof bleiben aus: Sie würden sonst bei jedem Halt auftauchen und verschwinden.
    return [0, { ...LEITER[0], dichte: wert(0, 'dichte'), spiegel: LEITER[gehen].spiegel ? LEITER[0].spiegel : 0, hof: LEITER[gehen].hof }];
  };
  const melde = () => {
    const [stufe, werte] = jetzt(), neu = stufe + JSON.stringify(werte);
    if (neu === schluessel) return false;
    schluessel = neu;
    last.stufe = stufe; last.werte = werte; last.gehen = gehen; leere(steht); auslassen = 2;
    if (geht.bei !== gehen) { leere(geht); geht.bei = gehen; }
    horcher.forEach(fn => fn(werte, stufe));
    return true;
  };
  const hinab = (s, schritte, mittel) => {
    let ziel = s;
    for (let i = 0; i < schritte; i++) { const n = naechste(ziel, 1); if (n < 0 || (n >= OPFER && mittel <= UNTER_30)) break; ziel = n; }
    if (ziel === s) return;
    frist = versuch === s ? Math.min(LAENGSTE, frist * 2) : frist;
    zuLangsam = s; versuch = -1; sperre = uhr() + frist; gehen = ziel;
  };
  const hinauf = () => {
    const ziel = naechste(gehen, -1);
    if (ziel < 0 || (ziel <= zuLangsam && uhr() < sperre)) return;
    gehen = versuch = ziel; gut = 0;
  };

  const last = {
    stufe: 0, werte: LEITER[0], gehen: 0, ruht: false,
    beiWechsel(fn, was = []) { was.forEach(k => kennt.add(k)); horcher.push(fn); fn(last.werte, last.stufe); },
    vergiss() { leere(geht); leere(steht); auslassen = 2; },                   // die nächsten zwei Bildzeiten gehören noch zum Vorher
    // vor jedem Takt; ort: Zeichenkette, die sich mit der Kamera ändert. true, wenn sich etwas geändert hat
    takt(dt, ort, stufe) {
      if (stufe !== qualitaet) { qualitaet = stufe; gehen = 0; zuLangsam = versuch = -1; frist = FRIST; sperre = 0; standLahm = false; gut = 0; last.vergiss(); }
      if (ort !== lage) { lage = ort; if (ruhe >= RUHE) auslassen = 2; ruhe = 0; } else {
        const vorher = ruhe;
        ruhe += dt;
        if (vorher < RUHE && ruhe >= RUHE) { if (gut > GENUG) hinauf(); leere(steht); auslassen = 2; }
      }
      if ((ruhe < RUHE || standLahm) && gut > UNTERWEGS) hinauf();
      if (standLahm && uhr() - letzte > 1000) standLahm = false;          // nichts bewegt sich mehr: Ein einzelnes Bild darf dauern
      return melde();
    },
    // für jedes Bild einer laufenden Folge, auch wenn im Stand nur das Feuer flackert. dt in s, höchstens 0,05
    messe(dt) {
      letzte = uhr();
      if (last.ruht) return;
      if (auslassen > 0) { auslassen--; return; }
      const bewegt = ruhe < RUHE, m = bewegt ? geht : steht;
      m.summe += dt; m.anzahl++;
      if (m.summe < MESSZEIT || m.anzahl < MESSBILDER) return;
      const dauer = m.summe, mittel = m.summe / m.anzahl;
      leere(m);
      if (qualitaet !== 'auto' && qualitaet !== 'foto') return;
      if (mittel > LAHM) {
        gut = 0;
        if (bewegt || standLahm) hinab(gehen, mittel > SEHR_LAHM ? 2 : 1, mittel);
        else if (qualitaet === 'auto') {         // steht, aber etwas bewegt sich: dieselbe Stufe wie beim Gehen, und wenn die noch die volle ist, eine tiefer
          standLahm = true;
          if (gehen === 0) hinab(0, 1, mittel);
        }
      } else if (mittel < FLOTT && (bewegt || standLahm)) {
        gut += dauer;
        if (versuch === gehen && gut > BEWAEHRT) { versuch = -1; frist = FRIST; }
      }
    }
  };
  melde();
  return last;
}
