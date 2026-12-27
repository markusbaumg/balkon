// Laststufen: Wird die App zu langsam, gibt sie in fester Reihenfolge Qualität ab, bis sie wieder flüssig läuft. Nur Logik, ohne Three.js;
// render/renderer.js füttert sie mit Bildzeiten und setzt die Pixeldichte. Tabelle und Regeln: docs/spuren/p-leistung.md.
//   ctx.last = { stufe, werte, gehen, beiWechsel(fn, was), strahlen(fn) }
//     stufe   was gerade gilt, 0 = volle Qualität
//     werte   { dichte, spiegel, strahlen, schatten, hof }: Pixeldichte; Auflösung des Spiegelbilds (Anteil, 0 = kein Spiegelbild); Faktor auf
//             die Auflösung der Strahlen (0 = keine, es gelten die gerechneten Schatten); Faktor auf die der gerechneten Schatten; Faktor auf
//             den Lichthof (0 = keiner); sonne: Sparschritt der Sonne 0 bis 2, siehe SONNE_SPART
//     gehen   Stufe, die in Bewegung gilt
//     ruht    true, solange nur gezeichnet wird, um das stehende Bild zu verfeinern (render/strahlen): Diese Bilder zählen nicht
//     beiWechsel(fn, ['schatten'])   ruft fn(werte, stufe) sofort und bei jedem Wechsel. Erst wenn jemand «schatten» oder «hof» übernimmt,
//             gehören deren Stufen zur Leiter; sonst wären es Stufen ohne Wirkung.
//     strahlen(fn)   render/strahlen meldet sich an, sobald es bereit ist. fn(qualität): Gibt es in dieser Stufe der Bildqualität Strahlen?
// Reihenfolge: Die Strahlen werden mit dem ersten Schritt gröber, zusammen mit der Pixeldichte (Entscheide 44 und 47), und gehen als Erstes
// ganz, wenn es ans Opfern geht. Ohne Strahlen ändert Stufe 7 nichts und wird übersprungen.
export const LEITER = [
  { dichte: 2, spiegel: 0.5, strahlen: 1, schatten: 1, hof: 1, sonne: 0 },
  { dichte: 1.75, spiegel: 0.5, strahlen: 0.75, schatten: 1, hof: 1, sonne: 0 },
  { dichte: 1.5, spiegel: 0.5, strahlen: 0.75, schatten: 1, hof: 1, sonne: 0 },
  { dichte: 1.5, spiegel: 0.35, strahlen: 0.75, schatten: 1, hof: 1, sonne: 0 },
  { dichte: 1.5, spiegel: 0.35, strahlen: 0.6, schatten: 0.75, hof: 1, sonne: 0 },
  { dichte: 1.25, spiegel: 0.35, strahlen: 0.6, schatten: 0.75, hof: 1, sonne: 0 },
  { dichte: 1, spiegel: 0.35, strahlen: 0.6, schatten: 0.75, hof: 1, sonne: 0 },
  { dichte: 1, spiegel: 0.35, strahlen: 0, schatten: 0.75, hof: 1, sonne: 0 },
  { dichte: 1, spiegel: 0, strahlen: 0, schatten: 0.6, hof: 1, sonne: 0 },
  { dichte: 1, spiegel: 0, strahlen: 0, schatten: 0.6, hof: 0, sonne: 0 }
];
// Bis Stufe 6 kostet es nur Schärfe; das darf schon bei knapper Reserve geschehen. Ab hier gehen Strahlen, Spiegelbild und Lichthof verloren:
// erst, wenn es wirklich unter 30 Bilder/s fällt. Ein Handy, das mit festen 33 ms läuft, behält sie so. Darum zählt hier auch das Mittel der letzten
// OPFERZEIT Sekunden, zwei ausgelassene Bilder in einer Sekunde sind noch kein Grund. Geopfert wird eines nach dem anderen.
const OPFER = 7, UNTER_30 = 0.0345, OPFERZEIT = 3;             // Stufe, s je Bild, s
// «niedrig» und «hoch» sind fest. Nur die Strahlen gehen auch dort, wenn es unter 30 Bilder/s fällt: Sie dürfen nie der Grund dafür sein (Entscheid 44).
const NIEDRIG = { dichte: 1, spiegel: 0, strahlen: 1, schatten: 1, hof: 1, sonne: 0 };                // die Schatten haben für «niedrig» schon eine eigene Auflösung
const fest2 = voll => ({ stufen: [voll, { ...voll, strahlen: 0 }], opfer: 1 });
const TAFEL = { niedrig: fest2(NIEDRIG), hoch: fest2(LEITER[0]) }, AUTO = { stufen: LEITER, opfer: OPFER };

// Lichtszene «abendsonne»: Sonne und Strahlen zusammen kosten am meisten. Darum gibt zuerst die Sonne nach, bevor sonst etwas gröber wird:
//   1  im Spiegelbild kein gerechneter Schatten der Sonne, unter dem Dach scheint sie dort einfach nicht
//   2  dazu halb so viele Proben im Filter ihres Schattens
//   3  dazu keine Strahlen: Ihr Schatten bleibt, es fehlt der Abpraller
// Danach folgt die gewöhnliche Leiter ab Stufe 1. Gezählt werden die drei Schritte für sich (sonnenschritt()); «stufe» meint immer die gewöhnliche Leiter.
// «niedrig» beginnt mit dem letzten Schritt. ?sonnenstufe=0 bis 3 hält einen Schritt fest, zum Messen.
const SONNE_SPART = 3, sonnig = (w, n) => ({ ...w, sonne: Math.min(n, 2), strahlen: n === SONNE_SPART ? 0 : w.strahlen });       // der dritte ändert an der Sonne selbst nichts mehr
const SONNENTAFEL = { niedrig: fest2(sonnig(NIEDRIG, SONNE_SPART)), hoch: TAFEL.hoch };
const SONNENAUTO = { stufen: [0, 1, 2, 3].map(n => sonnig(LEITER[0], n)).concat(LEITER.slice(1).map(w => sonnig(w, SONNE_SPART))), opfer: OPFER + SONNE_SPART };

const RUHE = 0.5;                                // s: so lange muss die Kamera stehen, bis die volle Qualität gilt
const LAHM = 0.028, SEHR_LAHM = 0.042, FLOTT = 0.0215;                    // s je Bild: darüber eine oder zwei Stufen hinab (Reserve vor 30 Bildern/s); darunter darf es später wieder hinauf
const MESSZEIT = 0.9, MESSBILDER = 15;           // so viel braucht ein Mittelwert
// Stocken: Der Mittelwert merkt nicht, wenn einzelne Bilder lange dauern (gemessen: 6 % über 34,3 ms bei 22 ms im Mittel). Darum zählt auch ihr
// Anteil an den letzten Sekunden (STOCKFENSTER). Sie müssen sich auf VERTEILT Blöcke verteilen: Ein einzelner Hänger ist kein Stocken.
// Die erste Stufe gibt es rasch ab; für jede weitere schaut es doppelt so lang hin, denn kleine Anteile schwanken stark. Wer wegen Stockens
// hinabging, versucht es erst nach STOCKFRIST wieder: Im Mittel sah die obere Stufe ja flüssig aus, das Bild spränge sonst hin und her.
const STOCKT = 0.0343, ANTEIL = 0.05;            // s je Bild wie GRENZE in messung.js; ab diesem Anteil eine Stufe hinab, unter der Hälfte gilt es als flüssig
const BLOCK = 0.5, STOCKFENSTER = [4, 8], VERTEILT = 4, STOCKFRIST = 120000;                // s, s auf Stufe 0 und darunter, Blöcke, ms
const GENUG = 6, UNTERWEGS = 15;                 // s flüssig, bis es hinauf geht: beim Anhalten, oder ohne Halt (Rundgang)
const FRIST = 30000, LAENGSTE = 480000;          // ms: Was zu langsam war, wird erst nach dieser Frist wieder versucht; scheitert der Versuch, doppelt so spät
const BEWAEHRT = 60;                             // s flüssig, danach gilt ein Versuch als gelungen

// dichte(): höchste Pixeldichte, die Bildschirm und ?pr= erlauben. fest: Testmodus, immer volle Qualität. sonnenstufe: fester Schritt oder null. uhr(): ms
export function baue({ dichte, fest = false, sonnenstufe = null, uhr = () => performance.now() }) {
  let gehen = 0, zuLangsam = -1, versuch = -1, sperre = 0, frist = FRIST;
  let ruhe = 1e9, lage = '', standLahm = false, letzte = -1e9, auslassen = 0, gut = 0, qualitaet = 'auto', schluessel = '';
  let sonne = false, gemerkt = 0, gewohnt = null;                          // gilt die Leiter der Abendsonne? Schritt, bei dem sie zuletzt stand; Stand der gewöhnlichen Leiter vor der Abendsonne
  // Bildzeiten in Bewegung und im Stand (Feuer) getrennt: Wer nur kurz wischt oder einen Schritt macht, sammelt über mehrere Male, bis der Mittelwert reicht.
  const geht = { summe: 0, anzahl: 0, bei: 0, bloecke: [] }, steht = { summe: 0, anzahl: 0, bloecke: [] }, leere = m => { m.summe = m.anzahl = 0; m.bloecke = []; };
  const horcher = [], kennt = new Set(['dichte']);
  let mitStrahlen = () => false;

  const tafel = () => sonne ? SONNENTAFEL[qualitaet] || SONNENAUTO : TAFEL[qualitaet] || AUTO, leiter = () => tafel() === AUTO || tafel() === SONNENAUTO;
  const nummer = s => tafel() === SONNENAUTO ? Math.max(0, s - SONNE_SPART) : s;
  const wert = (s, k) => { const t = tafel().stufen[s], w = (sonne && sonnenstufe !== null ? sonnig(t, sonnenstufe) : t)[k]; return k === 'dichte' ? Math.min(dichte(), w) : k === 'strahlen' && !mitStrahlen(qualitaet) ? 0 : w; };
  const alle = s => Object.fromEntries(Object.keys(LEITER[0]).map(k => [k, wert(s, k)]));
  // nächste Stufe in Richtung r, die auf diesem Gerät etwas ändert
  const naechste = (s, r) => {
    for (let i = s + r; i >= 0 && i < tafel().stufen.length; i += r) if ([...kennt].some(k => wert(i, k) !== wert(s, k))) {
      if (r > 0) return i;
      while (i > 0 && [...kennt].every(k => wert(i - 1, k) === wert(i, k))) i--;                             // gleichwertige Stufen: die niedrigste Nummer
      return i;
    }
    return -1;
  };
  const jetzt = () => {
    if (fest && qualitaet !== 'foto') return [0, alle(0)];
    if (!leiter()) return [gehen, alle(gehen)];
    const still = fest || ruhe >= RUHE;
    if (qualitaet === 'foto' && still) return [0, { ...alle(0), dichte: Math.min(dichte(), 3) }];
    if (!still || standLahm) return [gehen, alle(gehen)];
    // Im Stand voll. Nur was auf den tiefsten Stufen ganz fehlt, bleibt aus (Strahlen, Spiegelbild, Lichthof): Es würde sonst bei jedem Halt auftauchen und verschwinden.
    const voll = alle(0), jetzige = alle(gehen);
    ['strahlen', 'spiegel', 'hof'].forEach(k => { if (!jetzige[k]) voll[k] = 0; });
    voll.sonne = jetzige.sonne;                  // auch die Schatten der Sonne im Fensterglas
    return [0, voll];
  };
  const melde = () => {
    const [stufe, werte] = jetzt(), neu = nummer(stufe) + JSON.stringify(werte);
    if (neu === schluessel) return false;
    schluessel = neu;
    last.stufe = nummer(stufe); last.werte = werte; last.gehen = nummer(gehen); leere(steht); auslassen = 2;
    if (geht.bei !== gehen) { leere(geht); geht.bei = gehen; }
    horcher.forEach(fn => fn(werte, last.stufe));
    return true;
  };
  const hinab = (s, schritte, mittel, stockt, dauernd) => {
    let ziel = s;
    for (let i = 0; i < schritte; i++) { const n = naechste(ziel, 1); if (n < 0 || (n >= tafel().opfer && (i || !dauernd || mittel <= UNTER_30))) break; ziel = n; }
    if (ziel === s) return;
    frist = versuch === s ? Math.min(LAENGSTE, frist * 2) : frist;
    if (stockt) frist = Math.max(frist, STOCKFRIST);
    zuLangsam = s; versuch = -1; sperre = uhr() + frist; gehen = ziel;
  };
  const hinauf = () => {
    const ziel = naechste(gehen, -1);
    if (ziel < 0 || (ziel <= zuLangsam && uhr() < sperre)) return;
    gehen = versuch = ziel; gut = 0;
  };

  // Ein Bild in die Blöcke eintragen. Gibt zurück, welcher Anteil stockt und ob das Fenster voll ist und die langsamen Bilder verteilt liegen.
  const fenster = () => STOCKFENSTER[gehen ? 1 : 0];
  const trage = (m, dt) => {
    let b = m.bloecke[m.bloecke.length - 1];
    if (!b || b.dauer >= BLOCK) { m.bloecke.push(b = { dauer: 0, bilder: 0, lahme: 0 }); if (m.bloecke.length > fenster() / BLOCK) m.bloecke.shift(); }
    b.dauer += dt; b.bilder++; if (dt > STOCKT) b.lahme++;
  };
  const stockung = m => {
    const s = k => m.bloecke.reduce((a, b) => a + b[k], 0), bilder = s('bilder'), dauer = s('dauer');
    return { anteil: bilder ? s('lahme') / bilder : 0, mittel: bilder ? dauer / bilder : 0, gilt: dauer >= fenster() && m.bloecke.filter(b => b.lahme).length >= VERTEILT };
  };

  // Liegt auch das Mittel der letzten OPFERZEIT Sekunden unter 30 Bildern/s? Nein, solange die Blöcke noch nicht so weit zurückreichen.
  const unter30 = m => {
    let dauer = 0, bilder = 0;
    for (let i = m.bloecke.length - 1; i >= 0 && dauer < OPFERZEIT; i--) { dauer += m.bloecke[i].dauer; bilder += m.bloecke[i].bilder; }
    return dauer >= OPFERZEIT && dauer / bilder > UNTER_30;
  };

  // Eine andere Leiter. Hinein: gleiche Lage darauf suchen; was am Abend zu langsam war, ist es mit der Sonne erst recht. Hinaus: weiter, wo die gewöhnliche
  // Leiter stand. Dass die Abendsonne zu langsam war, sagt über die anderen Szenen nichts, sonst blieben sie danach minutenlang grob.
  // Das gilt auch in «hoch» und «niedrig»: Ihre zwei Stufen haben mit und ohne Sonne dieselben Nummern, darum dort ohne Versatz.
  const wechsleLeiter = an => {
    const versatz = leiter() ? SONNE_SPART : 0, hin = n => n < 0 ? -1 : n + versatz;
    sonne = an; gut = 0; last.vergiss();
    if (an) { gewohnt = { gehen, zuLangsam, versuch, sperre, frist }; gehen = gehen ? gehen + versatz : gemerkt; zuLangsam = Math.max(hin(zuLangsam), gemerkt - 1); versuch = hin(versuch); }
    else { gemerkt = Math.min(gehen, SONNE_SPART); ({ gehen, zuLangsam, versuch, sperre, frist } = gewohnt || { gehen: 0, zuLangsam: -1, versuch: -1, sperre: 0, frist: FRIST }); }
  };

  const last = {
    // Sparschritt der Sonne, der gerade gilt, 0 bis 3
    sonnenschritt() {
      if (!sonne) return 0;
      if (sonnenstufe !== null) return sonnenstufe;
      if (!leiter()) return qualitaet === 'niedrig' ? SONNE_SPART : 0;
      return fest || (qualitaet === 'foto' && ruhe >= RUHE) ? 0 : Math.min(gehen, SONNE_SPART);
    },
    stufe: 0, werte: LEITER[0], gehen: 0, ruht: false,
    beiWechsel(fn, was = []) { was.forEach(k => kennt.add(k)); horcher.push(fn); fn(last.werte, last.stufe); },
    strahlen(fn) { mitStrahlen = fn; kennt.add('strahlen'); },
    vergiss() { leere(geht); leere(steht); auslassen = 2; },                   // die nächsten zwei Bildzeiten gehören noch zum Vorher
    // vor jedem Takt; ort: Zeichenkette, die sich mit der Kamera ändert. imLicht: scheint die Sonne der Szene «abendsonne»? true, wenn sich etwas geändert hat
    takt(dt, ort, stufe, imLicht = false) {
      if (imLicht !== sonne) wechsleLeiter(imLicht);
      if (stufe !== qualitaet) { qualitaet = stufe; gehen = gemerkt = 0; gewohnt = null; zuLangsam = versuch = -1; frist = FRIST; sperre = 0; standLahm = false; gut = 0; last.vergiss(); }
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
      trage(m, dt);
      const s = stockung(m), stockt = s.gilt && s.anteil >= ANTEIL;
      if (!stockt && (m.summe < MESSZEIT || m.anzahl < MESSBILDER)) return;
      const dauer = m.summe, mittel = stockt ? s.mittel : m.summe / m.anzahl, dauernd = unter30(m);
      m.summe = m.anzahl = 0;
      if (stockt || mittel > LAHM) {
        if (stockt) m.bloecke = [];              // was danach kommt, zeigt erst, ob es geholfen hat; beim Wechsel der Stufe leert melde() sie
        gut = 0;
        if (bewegt || standLahm || !leiter()) hinab(gehen, mittel > SEHR_LAHM ? 2 : 1, mittel, stockt, dauernd);
        else if (qualitaet === 'auto') {         // steht, aber etwas bewegt sich: dieselbe Stufe wie beim Gehen, und wenn die noch die volle ist, eine tiefer
          standLahm = true;
          if (gehen === 0) hinab(0, 1, mittel, stockt, dauernd);
        }
      } else if (mittel < FLOTT && s.anteil < ANTEIL / 2 && (bewegt || standLahm)) {
        gut += dauer;
        if (versuch === gehen && gut > BEWAEHRT) {
          if (versuch <= zuLangsam) frist = FRIST;                         // liegt sie tiefer als die, die zu langsam war, sagt das über jene nichts
          versuch = -1;
        }
      }
    }
  };
  melde();
  return last;
}
