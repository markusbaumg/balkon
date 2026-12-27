// Messung am Handy. Die Adresse entscheidet, ohne ?bench= geschieht hier nichts:
//   ?bench=1        kurzer Weg durch die schwersten Orte und Ansichten, rund 70 s
//   ?bench=lang     der ganze Rundgang, rund 240 s
//   ?bench=stufen   derselbe kurze Weg dreimal: niedrig, auto, hoch
//   &quality=hoch   Bildqualität (auto, niedrig, hoch, foto), sonst auto; die gespeicherte Wahl zählt nicht und bleibt erhalten
// Gemessen wird der Abstand zwischen zwei Takten mit performance.now(), jeder Takt zeichnet. Es zählen nur Bilder, vor denen sich die
// Kamera bewegt hat. Beim kurzen Weg bleiben das Einlaufen und die ersten 0,6 s nach einem Ortswechsel draussen.
//   mittel      Anzahl Bilder durch ihre Dauer
//   langsamste  Mittel des langsamsten Hundertstels der Bilder, mindestens eines
//   unter30     Anteil der Bilder über GRENZE ms. Etwas mehr als 1000/30, weil die Zeitpunkte um einen Bruchteil schwanken:
//               Genau 30 Bilder/s hält die Vorgabe ein.
// Kommen die Strahlen erst nach der Frist dazu (render/strahlen), zählen die Bilder nicht, in denen sie übersetzt und eingeblendet werden; der Text
// nennt ihre Zahl, und bei wie vielen der gezählten Bilder die Strahlen noch fehlten.
// Der Text bleibt im Speicher (LETZTE): Wer die Seite vor dem Kopieren verlässt, findet ihn unter dem Ergebnis der nächsten Messung.
// Das Ergebnis steht auch in SIM.messung, der Stand unterwegs in SIM.messlauf. Der Weg (ABSCHNITTE, ort) ist für die Prüfungen exportiert.
import { S, STUFEN, setze } from './zustand.js';
import { AUGE } from './masse.js';
import { bodenY } from './szene/stellvertreter.js';
import { SZENEN, waehle } from './ui/szenen.js';
import { DAUER } from './rundgang.js';
import { lage } from './render/strahlen/index.js';

const EINLAUF = 2, WECHSEL = 0.6, GEHEN = 9;     // s: vor der ersten Zählung, nach jedem Ortswechsel, je Abschnitt gezählt
export const GRENZE = 34.3;                      // ms
const GRAD = Math.PI / 180;
const LETZTE = 'balkon-messung';                 // Schlüssel im localStorage: { zeit, text }. Nicht sessionStorage: Ein Tab aus dem Chat geht beim Verlassen zu

// Seit den neuen Möbeln vom 26.12.2026 (Winterfotos) führen «Kette», «Alle Lichter» und «Feuer» anders durch, und die Solarlichter brennen mit:
// Messwerte von vorher und nachher sind nicht vergleichbar. Der graue Tisch steht seit Entscheid 74 weiter westlich, «Alle Lichter» weicht ihm dort aus.
// Kurzer Weg. weg: x, z, Blick und Neigung in Grad, in gleichen Zeiten durchlaufen. Alles frei begehbar (npm run gehen prüft es).
export const ABSCHNITTE = [
  { name: 'Kette', szene: 'warm-hell', weg: [[21, 1.6, 90, 1], [18.6, 1.66, 84, 3], [16.6, 1.7, 94, 1]] },                   // ganzer Balkon im Bild
  { name: 'Fenster', szene: 'verlauf', weg: [[14, 1.7, 24, 1], [12.4, 1.7, 0, 2], [10.9, 1.7, -30, 1]] },                    // Spiegelung: die Szene wird zweimal gezeichnet
  { name: 'Deckenlampen', szene: 'nur-deckenlampen', weg: [[9.6, 1.14, -88, 3], [8.1, 1.14, -84, 4], [6.6, 1.14, -80, 3]] },
  { name: 'Alle Lichter', dazu: { chainOn: true, lamps: true, fire: true, lanterns: true, solar: true }, szene: 'nacht', weg: [[5.4, 1.5, -75, 0], [3.18, 1.94, -72, -1], [2.98, 2.105, -70, -2], [1.15, 2.105, -61, -4], [0.9, 1.94, -60, -4], [0.72, 1.62, -62, -2]] },   // am grauen Tisch entlang zum Westende
  { name: 'Feuer', szene: 'feuerschale', weg: [[4.25, -7.72, 75, -10], [3.2, -8.02, 80, -13], [2.5, -7.86, 55, -18], [1.85, -7.55, 10, -21], [1.1, -7.6, -28, -24]] },
  { name: 'Tag', szene: 'tag', weg: [[4.75, -6.4, -120, 0], [4.95, -4.6, -140, 1], [5, -2.6, -110, -3]] },
  { name: 'Drehung', szene: 'nacht', weg: [[9.6, 1.14, 90, -2], [9.6, 1.14, 450, -2]] }                                      // einmal um sich selbst
];
const vorlauf = i => i ? WECHSEL : EINLAUF;
export const dauer = i => vorlauf(i) + GEHEN;

// Ort und Blick t Sekunden nach Beginn eines Abschnitts
export function ort(i, t) {
  const weg = ABSCHNITTE[i].weg, u = Math.min(1, Math.max(0, t / dauer(i))) * (weg.length - 1), k = Math.min(weg.length - 2, Math.floor(u)), f = u - k;
  const [x, z, yaw, pitch] = weg[k].map((v, n) => v + (weg[k + 1][n] - v) * f);
  return { x, z, yaw: yaw * GRAD, pitch: pitch * GRAD };
}

/* ---------- Ablauf ---------- */
let phase = 'aus';                               // aus → laedt → laeuft → fertig
let art, runden, nr = 0, i = 0, abschnittBeginn = 0;
let letzter = 0, beginn = 0, verdeckt = 0, pausen = 0, zaehlt = false, davor = '', wechsel = 0, groessen = 0, verdecktBeimLaden = false;
let vorher, start, geraet, sperre = null, schutz = null, zeile = null, balken = null, tafel = null, letzteAnzeige = 0;

export function init(ctx) {
  const wunsch = ctx.param.get('bench');
  if (!wunsch || wunsch === '0' || ctx.still) return;
  art = wunsch === 'lang' || wunsch === 'stufen' ? wunsch : 'kurz';
  phase = 'laedt';
  verdecktBeimLaden = document.hidden;
  document.addEventListener('visibilitychange', () => { if (phase === 'laedt' && document.hidden) verdecktBeimLaden = true; });
  stil(); baueSchutz();
  // Kommt kein Bild mehr, ginge die Schleife trotzdem weiter und zählte schnelle Bilder, die niemand sieht. Die Meldung und ihr Knopf gehören dann
  // render/renderer.js und index.html.
  const verlust = ctx.renderer.onDeviceLost, laden = window.ladefehler;
  ctx.renderer.onDeviceLost = function (info) { brichAb(); verlust.call(this, info); };
  window.ladefehler = () => { brichAb(); laden(); };
  starte(ctx).catch(e => { phase = 'aus'; zeile.textContent = 'Die Messung liess sich nicht starten. Lade die Seite neu.'; console.error(e); });
}

function brichAb() {
  if (phase !== 'laedt' && phase !== 'laeuft') return;
  phase = 'aus';
  schutz.remove();
  if (sperre) sperre.release().catch(() => {});
}
// render/renderer.js merkt sich, wann der Grafikspeicher zuletzt verloren ging, und lädt danach neu: Die Messung hat dann von vorn begonnen
function neuNachVerlust() {
  try { return Date.now() - (+sessionStorage.getItem('balkon-verlust') || 0) < 600000; } catch (e) { return false; }
}

const alleBilder = r => [...r.teile.values()];
const neueRunde = quality => ({ quality, teile: new Map(), langsam: { ms: 0, wo: '' } });

async function starte(ctx) {
  await ctx.naechstesBild();
  start = { erstesBild: performance.now() / 1000 };                       // ab dem Aufruf der Seite
  // Erst mit SIM.ready hat main.js auch das Spiegelbild angemeldet; sind die Texturen schon da, wäre ctx.laedt vorher kurz leer
  while (!window.SIM.ready || ctx.laedt.size) { await Promise.all(ctx.laedt); await ctx.naechstesBild(); }
  start.fertig = performance.now() / 1000;
  start.ohneStrahlen = !!ctx.strahlen && ctx.strahlen.zustand !== 'da';
  // Der Tageshimmel lädt sonst mitten im Lauf, im ganzen Rundgang (bench=lang) auch der der Abendsonne. Kommen sie nicht, beginnt die Messung nach 20 s trotzdem.
  if (ctx.himmelTag) { await Promise.race([Promise.all((art === 'lang' ? ['tag', 'abendsonne'] : ['tag']).map(n => ctx.himmelTag(n))).catch(() => {}), new Promise(r => setTimeout(r, 20000))]); await ctx.naechstesBild(); }
  geraet = await lies(ctx);
  await wach();
  if (phase !== 'laedt') return;                                          // inzwischen abgebrochen
  document.addEventListener('visibilitychange', () => {                   // verdeckte Seite: Die Pause zählt nicht als langsames Bild
    if (phase !== 'laeuft') return;
    letzter = 0;
    if (document.hidden) { pausen++; verdeckt = performance.now(); }
    else { if (verdeckt) { const pause = performance.now() - verdeckt; abschnittBeginn += pause; beginn += pause; } verdeckt = 0; wach(); }
  });
  window.addEventListener('resize', () => { if (phase === 'laeuft') groessen++; });
  const quality = ctx.param.get('quality'), gewaehlt = STUFEN.includes(quality) ? quality : 'auto';
  vorher = { ...S };
  runden = (art === 'stufen' ? ['niedrig', 'auto', 'hoch'] : [gewaehlt]).map(neueRunde);
  start.shader = programme(ctx); start.verdeckt = verdecktBeimLaden;
  ctx.eingabe.halt();
  setze({ quality: runden[0].quality, open: false }, { merken: false });
  beginn = performance.now(); letzter = 0; phase = 'laeuft';
  if (art === 'lang') {
    ctx.rundgang.setze(true);
    if (!ctx.rundgang.an) throw new Error('Der Rundgang läuft nicht an.');
  } else abschnitt(0);
  ctx.neuZeichnen();
}

function abschnitt(n) {
  i = n; abschnittBeginn = performance.now();
  const a = ABSCHNITTE[i], p = ort(i, 0);
  waehle(a.szene);
  if (a.dazu) setze({ ...a.dazu }, { merken: false });
  setze({ ...p, eye: AUGE + bodenY(p.x, p.z) }, { merken: false });
}

const pose = () => [S.x, S.z, S.yaw, S.pitch].join();
const titel = s => (SZENEN.find(e => e.name === s) || { titel: 'von Hand' }).titel;
const teilName = () => art === 'lang' ? titel(S.scene) : ABSCHNITTE[i].name;

export function update(ctx) {
  if (phase !== 'laeuft') return;
  const jetzt = performance.now(), runde = runden[nr];
  if (letzter) nimm(ctx, runde, jetzt - letzter);                         // Der Abstand gehört zum vorigen Bild. test.js läuft zuerst, S ist also noch dessen Zustand
  davor = pose();
  letzter = document.hidden ? 0 : jetzt;
  if (jetzt - letzteAnzeige > 500) { letzteAnzeige = jetzt; zeigeStand(ctx, jetzt); }
  ctx.neuZeichnen();
  if (art === 'lang') { if (!ctx.rundgang.an) beende(ctx, jetzt); return; }

  let t = (jetzt - abschnittBeginn) / 1000;
  if (t >= dauer(i)) {                                                    // höchstens ein Abschnitt weiter je Bild: Auch auf einem sehr langsamen Gerät fehlt keiner
    runde.ende = ctx.pixelRatio; runde.stufe = ctx.bild.stufe;
    if (i + 1 < ABSCHNITTE.length) abschnitt(i + 1);
    else if (nr + 1 < runden.length) { nr++; setze({ quality: runden[nr].quality }, { merken: false }); abschnitt(0); }
    else { beende(ctx, jetzt); return; }
    t = 0;
  }
  setze(ort(i, t), { merken: false });
  zaehlt = t >= vorlauf(i);
}

function nimm(ctx, runde, ms) {
  const holtNach = !!ctx.strahlen && ctx.strahlen.holtNach;
  if (art !== 'lang' && !zaehlt) { if ((i || nr) && !holtNach) wechsel = Math.max(wechsel, ms); return; }
  const name = teilName(), dichte = ctx.pixelRatio;
  let g = runde.teile.get(name);
  if (!g) runde.teile.set(name, g = { ms: [], calls: 0, triangles: 0, dichte: [dichte, dichte], stand: 0, stufen: null, strahlen: 0, fehlten: 0, ausgelassen: 0 });
  if (art === 'lang' && pose() === davor) { g.stand++; return; }          // steht: zählt nicht
  if (holtNach) { g.ausgelassen++; return; }
  g.ms.push(ms);
  if (ctx.strahlen && ctx.strahlen.an) g.strahlen++;                  // Bilder mit Strahlen: Die Leiter kann sie unterwegs aufgeben
  else if (['spaet', 'laedt'].includes(lage(ctx))) g.fehlten++;
  g.calls = Math.max(g.calls, ctx.bild.calls); g.triangles = Math.max(g.triangles, ctx.bild.triangles);
  g.dichte = [Math.min(g.dichte[0], dichte), Math.max(g.dichte[1], dichte)];
  if (ms > runde.langsam.ms) runde.langsam = { ms, wo: name };
  const stufe = ctx.bild.stufe;                  // Laststufe der Automatik (render/last.js); fehlt sie, steht nichts im Text
  if (Number.isFinite(stufe)) g.stufen = g.stufen ? [Math.min(g.stufen[0], stufe), Math.max(g.stufen[1], stufe)] : [stufe, stufe];
}

function beende(ctx, jetzt) {
  runden[nr].ende = ctx.pixelRatio; runden[nr].stufe = ctx.bild.stufe;
  phase = 'fertig';
  if (sperre) sperre.release().catch(() => {});
  const m = werteAus(ctx, (jetzt - beginn) / 1000);
  setze(vorher, { merken: false });
  schutz.remove();
  window.SIM.messung = m;
  document.getElementById('szene').classList.add('gone');                 // eine Meldung aus dem Lauf gehört nicht über das Ergebnis
  const letzte = holeLetzte();                   // zuerst lesen, dann überschreiben
  try { localStorage.setItem(LETZTE, JSON.stringify({ zeit: m.zeit, text: m.text })); } catch (e) { /* gesperrter Speicher */ }
  zeige(m, letzte);
}
function holeLetzte() {
  try { const l = JSON.parse(localStorage.getItem(LETZTE)); return l && typeof l.text === 'string' && typeof l.zeit === 'string' ? l : null; } catch (e) { return null; }
}

// Für Prüfungen: wo die Messung steht und wo die Kamera gerade sein soll
export function lauf() {
  if (phase === 'aus') return null;
  const da = phase === 'laeuft' && art !== 'lang';
  return { phase, art, runde: nr, abschnitt: da ? i : null, name: phase === 'laeuft' ? teilName() : null, zaehlt, soll: da && letzter ? ort(i, (letzter - abschnittBeginn) / 1000) : null };
}

/* ---------- Zahlen ---------- */
export function rechne(ms) {
  const n = ms.length;
  if (!n) return { bilder: 0, mittel: 0, langsamste: 0, unter30: 0, p50: 0, p95: 0, p99: 0 };
  const lang = ms.slice().sort((a, b) => a - b), summe = a => a.reduce((s, v) => s + v, 0), k = Math.ceil(n / 100);
  const p = q => lang[Math.min(n - 1, Math.ceil(q * n) - 1)];             // so viele Bilder sind höchstens so lang
  return { bilder: n, mittel: n * 1000 / summe(ms), langsamste: k * 1000 / summe(lang.slice(n - k)), unter30: ms.filter(v => v > GRENZE).length / n, p50: p(0.5), p95: p(0.95), p99: p(0.99) };
}
const spanneVon = l => l.length ? [Math.min(...l.map(s => s[0])), Math.max(...l.map(s => s[1]))] : null;
function fasse(teile) {
  return {
    ...rechne(teile.flatMap(g => g.ms)), calls: Math.max(...teile.map(g => g.calls)), triangles: Math.max(...teile.map(g => g.triangles)),
    dichte: spanneVon(teile.map(g => g.dichte)), stufen: spanneVon(teile.map(g => g.stufen).filter(Boolean)),
    ...Object.fromEntries(['strahlen', 'fehlten', 'ausgelassen'].map(k => [k, teile.reduce((s, g) => s + g[k], 0)]))
  };
}
const programme = ctx => ctx.renderer.info.memory.programs;

function werteAus(ctx, sekunden) {
  const fertig = runden.map(r => ({
    quality: r.quality, langsam: r.langsam, ende: r.ende, stufe: r.stufe, gesamt: fasse(alleBilder(r)),
    szenen: [...r.teile].map(([name, g]) => ({ name, ...fasse([g]), stand: g.stand }))
  }));
  const m = {
    art, runden: fertig, szenen: fertig.flatMap(r => r.szenen), gesamt: fasse(runden.flatMap(alleBilder)), sekunden, pausen, groessen, wechsel, start: { ...start, neueShader: programme(ctx) - start.shader },
    strahlenZustand: ctx.strahlen ? ctx.strahlen.zustand : 'aus', verspaetung: ctx.strahlen && ctx.strahlen.verspaetung ? { ...ctx.strahlen.verspaetung } : null, geraet, backend: ctx.backend, breite: ctx.canvas.width, hoehe: ctx.canvas.height, adresse: location.search || '?', wach: !!sperre, verlust: neuNachVerlust(),
    zeit: new Date().toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }),
    ungueltig: navigator.webdriver ? 'automatischer Testlauf' : /swiftshader|llvmpipe|software/i.test(geraet.gpu) ? 'Grafik in Software gerechnet' : ''
  };
  m.text = alsText(m);
  return m;
}

/* ---------- Gerät ---------- */
// Der Rundgang dauert länger, als der Bildschirm ohne Berührung anbleibt.
async function wach() {
  try { sperre = await navigator.wakeLock.request('screen'); } catch (e) { sperre = null; }     // fehlt ohne https oder im Stromsparmodus
}

async function lies(ctx) {
  window.SIM.jedesBild(0);                       // für die Bildfrequenz: rund eine Sekunde lang nichts zeichnen
  const takt = await hertz();
  window.SIM.jedesBild(1);
  const g = { browser: navigator.userAgent, modell: '', gpu: grafik(ctx), hertz: takt, kerne: navigator.hardwareConcurrency || 0, speicher: navigator.deviceMemory || 0 };
  g.bildschirm = [screen.width, screen.height]; g.dichte = window.devicePixelRatio || 1;
  try {                                          // Chrome kürzt den User-Agent; Modell und Fassung gibt es nur auf Anfrage und nur über https
    const d = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList']), c = (d.fullVersionList || []).find(b => /Chrome/.test(b.brand)) || (d.fullVersionList || [])[0];
    g.modell = [d.model, (d.platform || '') + ' ' + (d.platformVersion || ''), c ? c.brand + ' ' + c.version : ''].map(t => t.trim()).filter(Boolean).join(', ');
  } catch (e) { /* anderer Browser */ }
  const ordner = import.meta.url.match(/\/b\/(\d+)\//);                    // veröffentlicht liegt jeder Build in b/<Nummer>/, daneben build.json (wie assets/version.js)
  g.build = ordner ? +ordner[1] : null; g.stand = '';
  if (ordner) try {
    const a = await fetch(new URL('../build.json', import.meta.url));
    if (a.ok) g.stand = String((await a.json()).sha || '');
  } catch (e) { /* die Nummer genügt */ }
  return g;
}

function grafik(ctx) {
  try {
    const b = ctx.renderer.backend;
    if (b.gl) {
      const e = b.gl.getExtension('WEBGL_debug_renderer_info');
      return String(b.gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : b.gl.RENDERER));
    }
    const a = b.device && b.device.adapterInfo;
    return a ? [a.vendor, a.architecture, a.device, a.description].filter(Boolean).join(' ') : 'unbekannt';
  } catch (e) { return 'unbekannt'; }
}

// Bildwechsel des Bildschirms. Gemessen wird, während nichts gezeichnet wird: Nach dem Laden verfeinern die Strahlen noch das stehende Bild, und dann
// misst man sie statt des Bildschirms (Ergebnis vom 26.12.2026: 31 Hz auf einem Bildschirm mit 60). Ein Abstand zählt nur, wenn der Hauptfaden
// an beiden Enden gleich nach dem Takt wieder frei war. 0 = unbekannt: lieber keine Zahl als eine falsche.
const ABSTAENDE = 60, VERSUCHE = 240, FREI = 6;  // so viele Abstände; Takte höchstens; ms bis der Faden frei ist
export async function hertz() {
  const kanal = new MessageChannel(), gut = [];
  let davor = null;
  for (let n = 0; n < VERSUCHE && gut.length < ABSTAENDE; n++) {
    const zeit = await new Promise(r => requestAnimationFrame(r)), beginn = performance.now();
    await new Promise(r => { kanal.port1.onmessage = r; kanal.port2.postMessage(0); });
    const frei = performance.now() - Math.min(zeit, beginn) < FREI;
    if (frei && davor) gut.push(zeit - davor);
    davor = frei ? zeit : null;
  }
  kanal.port1.close();
  return bildfrequenz(gut);
}
// Ausgelassene Takte verlängern einen Abstand auf ein Vielfaches. Darum zuerst das untere Viertel, dann die Mitte aller Abstände in seiner Nähe.
// Die Hälfte aller Abstände muss dort liegen, sonst gilt es nicht.
export function bildfrequenz(abstaende) {
  const d = abstaende.slice().sort((a, b) => a - b), t = d[Math.floor(d.length / 4)], nahe = d.filter(v => v > t * 0.8 && v < t * 1.3);
  if (d.length < ABSTAENDE / 2 || !(t > 2) || nahe.length < d.length / 2) return 0;
  return Math.round(1000 / nahe[nahe.length >> 1]);
}

/* ---------- Text ---------- */
// Ein Block für den Chat: eine Angabe je Zeile, ohne Tabulatoren und ohne Zeichen, die ein Chat als Formatierung liest.
const tausend = n => Math.round(n).toLocaleString('de-CH');
const zahl = (n, stellen = 1) => String(+n.toFixed(n < 100 ? stellen : 0)).replace('.', ',');
const prozent = a => zahl(a * 100) + ' %';
const spanne = ([a, b]) => zahl(a, 2) === zahl(b, 2) ? zahl(a, 2) : zahl(a, 2) + ' bis ' + zahl(b, 2);
const TITEL = { kurz: 'kurzer Weg', lang: 'ganzer Rundgang', stufen: 'kurzer Weg in drei Stufen' };

function werte(g) {
  return [zahl(g.mittel) + ' Bilder/s', 'langs. 1 % ' + zahl(g.langsamste), 'unter 30: ' + prozent(g.unter30), 'ms ' + [g.p50, g.p95, g.p99].map(v => zahl(v, 0)).join('/'),
    'Dichte ' + spanne(g.dichte), ...(g.stufen ? ['Laststufe ' + spanne(g.stufen)] : []), tausend(g.calls) + ' Aufrufe', tausend(g.triangles / 1000) + 'k Dreiecke'].join('; ');
}
// Ob Strahlen liefen, sagt die Adresse nicht: Sie sind Voreinstellung, «niedrig» hat keine, und die Leiter gibt sie auf, wenn es ruckelt
function strahlenText(m, g) {
  const weg = g.bilder - g.strahlen - g.fehlten;
  if (!g.strahlen) return m.strahlenZustand === 'fehlt' ? 'Strahlen nicht geladen' : !g.fehlten ? 'Strahlen aus' : weg ? 'Strahlen zuerst noch nicht geladen, dann aufgegeben' : 'Strahlen noch nicht geladen';
  return 'Strahlen ein' + (g.fehlten ? ', noch nicht geladen bei ' + prozent(g.fehlten / g.bilder) + ' der Bilder' : '') + (weg ? ', aufgegeben bei ' + prozent(weg / g.bilder) + ' der Bilder' : '');
}
function alsText(m) {
  const g = m.geraet, z = [], marke = m.ungueltig ? '[ungültig] ' : '';
  if (m.ungueltig) z.push('UNGÜLTIG: ' + m.ungueltig + '. Die Bildraten bedeuten nichts.');
  z.push('Balkon 3D, Messung: ' + TITEL[m.art] + ', ' + (g.build ? 'V' + g.build + (g.stand ? ' (' + g.stand + ')' : '') : 'lokal') + ', ' + m.zeit);
  z.push('Adresse: ' + m.adresse);
  m.runden.forEach(r => {
    z.push('');
    z.push('Qualität ' + r.quality + ', ' + strahlenText(m, r.gesamt) + ', in Bewegung:');
    z.push(marke + 'Gesamt: ' + werte(r.gesamt));
    r.szenen.forEach(s => z.push(marke + s.name + ': ' + (s.bilder ? werte(s) : s.ausgelassen ? 'kein Bild gezählt, die Strahlen kamen dazu' : 'keine Bewegung')));
    z.push('Längstes Bild: ' + marke + zahl(r.langsam.ms, 0) + ' ms (' + (r.langsam.wo || 'keines') + '); Pixeldichte am Schluss ' + zahl(r.ende, 2) + (Number.isFinite(r.stufe) ? ', Laststufe ' + r.stufe : ''));
  });
  z.push('');
  z.push('Start: erstes Bild nach ' + marke + zahl(m.start.erstesBild) + ' s, alles ' + (m.start.ohneStrahlen ? 'ausser den Strahlen ' : '') + 'geladen nach ' + zahl(m.start.fertig) + ' s; ' + m.start.shader + ' Shader, im Lauf ' + m.start.neueShader + ' neue' + (m.start.verdeckt ? '; Seite war beim Laden verdeckt, die Startzeiten gelten nicht' : ''));
  const v = m.verspaetung;
  if (v) z.push('Strahlen verspätet: ' + (m.strahlenZustand === 'fehlt' ? 'nicht geladen' : v.bereit ? 'bereit nach ' + zahl(v.bereit) + ' s, mit ' + v.programme + ' neuen Shadern' : v.beginn ? 'am Schluss noch in Vorbereitung' : v.dateien ? 'geladen, aber nicht gebraucht' : 'am Schluss noch nicht geladen') + '; ' + tausend(m.gesamt.ausgelassen) + ' Bilder dabei nicht gezählt');
  if (m.verlust) z.push('Achtung: Der Grafikspeicher ging kurz vorher verloren, die Seite hat neu geladen und die Messung neu begonnen.');
  if (m.art !== 'lang') z.push('Längstes Bild beim Ortswechsel: ' + marke + zahl(m.wechsel, 0) + ' ms');
  z.push('Lauf: ' + Math.round(m.sekunden) + ' s, ' + tausend(m.gesamt.bilder) + ' Bilder gezählt, ' + m.pausen + ' mal unterbrochen, ' + m.groessen + ' mal Bildschirm gedreht oder Grösse geändert, Bildschirm ' + (m.wach ? 'wach gehalten' : 'nicht wach gehalten'));
  z.push('Grafik: ' + m.backend + ', ' + g.gpu);
  z.push('Bildschirm: ' + g.bildschirm.join(' × ') + ', Pixeldichte ' + zahl(g.dichte, 2) + ', ' + (g.hertz ? g.hertz + ' Hz' : 'Bildfrequenz unbekannt') + '; Zeichenfläche am Schluss ' + m.breite + ' × ' + m.hoehe);
  z.push('Gerät: ' + [g.modell, g.kerne ? g.kerne + ' Kerne' : '', g.speicher ? g.speicher + ' GB' : ''].filter(Boolean).join(', '));
  z.push('Browser: ' + g.browser);
  z.push('Erklärung: «langs. 1 %» = Bildrate im langsamsten Hundertstel; «unter 30» = Anteil Bilder über ' + zahl(GRENZE) + ' ms; «ms» = Bildzeit, die 50/95/99 % der Bilder einhalten.');
  return z.join('\n');
}

/* ---------- Anzeige ---------- */
function element(art, klasse, text) {
  const e = document.createElement(art);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}

// Liegt während der Messung über allem: Berührungen erreichen weder Bild noch Knöpfe, Tasten auch nicht.
function baueSchutz() {
  schutz = element('div', 'messung-schutz');
  const karte = element('div', 'messung-lauf'), spur = element('div', 'messung-spur');
  zeile = element('div', '', 'Messung: Die Szene lädt noch.'); balken = element('i');
  zeile.setAttribute('role', 'status');
  spur.append(balken);
  karte.append(zeile, element('small', '', 'Handy liegen lassen. Berühren stört nicht.'), spur);
  schutz.append(karte);
  document.body.append(schutz);
  window.addEventListener('keydown', e => { if (phase === 'laedt' || phase === 'laeuft') e.stopImmediatePropagation(); }, true);
}
function zeigeStand(ctx, jetzt) {
  const vorbei = (jetzt - beginn) / 1000;
  let ganz, was;
  if (art === 'lang') { ganz = DAUER; was = titel(S.scene); } else {
    const eine = ABSCHNITTE.reduce((s, _, n) => s + dauer(n), 0);
    ganz = eine * runden.length; was = (runden.length > 1 ? 'Qualität ' + runden[nr].quality + ', ' : '') + ABSCHNITTE[i].name;
  }
  const rest = Math.max(1, Math.round(ganz - vorbei));
  zeile.textContent = 'Messung läuft: ' + was + ', noch ' + rest + ' s';
  balken.style.width = Math.min(100, vorbei / ganz * 100).toFixed(1) + '%';
}

function knopf(text, klasse, fn) {
  const k = element('button', klasse, text);
  k.type = 'button';
  k.addEventListener('click', fn);
  return k;
}
// Text zum Kopieren: Feld, Kopieren und die Antwort darauf
function kopierbar(text, zeilen, name) {
  const feld = element('textarea'), antwort = element('p', 'antwort', '');
  antwort.setAttribute('role', 'status');
  feld.readOnly = true; feld.value = text; feld.rows = zeilen; feld.setAttribute('aria-label', name);
  const kopiere = async () => {
    let gut = false;
    try { await navigator.clipboard.writeText(text); gut = true; } catch (e) {                      // fehlt ohne https oder ist verboten
      feld.focus(); feld.select(); feld.setSelectionRange(0, feld.value.length);
      try { gut = document.execCommand('copy'); } catch (f) { /* bleibt markiert */ }
    }
    antwort.textContent = gut ? 'Kopiert. Jetzt in den Chat einfügen.' : 'Der Text ist markiert: lange darauf drücken und «Kopieren» wählen.';
  };
  return { feld, antwort, kopiere };
}
function zeige(m, letzte) {
  tafel = element('div', 'messung');
  tafel.id = 'messung';
  const { feld, antwort, kopiere } = kopierbar(m.text, 12, 'Ergebnis als Text');
  const tab = element('table'), zeilen = (zellen, art, klasse) => {
    const tr = element('tr', klasse);
    zellen.forEach(z => tr.append(element(art, '', z)));
    tab.append(tr);
  };
  const knoepfe = element('div', 'knoepfe');
  knoepfe.append(knopf('Kopieren', 'gross', kopiere));
  if (navigator.share) knoepfe.append(knopf('Teilen', 'gross zweit', () => { navigator.share({ title: 'Balkon 3D, Messung', text: m.text }).catch(e => { if (e.name !== 'AbortError') kopiere(); }); }));

  zeilen(['In Bewegung', 'Bilder/s', 'langs. 1 %', 'unter 30'], 'th');
  const reihe = (name, g, klasse) => zeilen([name, zahl(g.mittel), zahl(g.langsamste), prozent(g.unter30)], 'td', klasse + (g.langsamste < 30 ? ' tief' : ''));
  m.runden.forEach(r => {
    reihe(m.runden.length > 1 ? 'Qualität ' + r.quality : 'Gesamt', r.gesamt, 'summe');
    r.szenen.filter(s => s.bilder).forEach(s => reihe(s.name, s, ''));
  });

  tafel.append(element('h1', '', 'Messung fertig'));
  if (m.ungueltig) tafel.append(element('p', 'ungueltig', 'Ungültig: ' + m.ungueltig + '. Die Bildraten bedeuten nichts.'));
  tafel.append(element('p', '', 'Kopiere den Text und schicke ihn zurück.'), knoepfe, antwort, tab, feld,
    knopf('Schliessen', '', () => { tafel.remove(); }), knopf('Nochmals messen', '', () => { location.reload(); }));
  if (letzte) {                                  // eigener, abgesetzter Teil am Schluss, damit niemand die beiden Ergebnisse verwechselt
    const alt = kopierbar(letzte.text, 4, 'Letzte Messung als Text'), teil = element('section', 'letzte');
    teil.append(element('h2', '', 'Letzte Messung, ' + letzte.zeit), element('p', '', 'Das ist das Ergebnis von damals, nicht das neue von oben.'),
      knopf('Letzte Messung kopieren', '', alt.kopiere), alt.antwort, alt.feld);
    tafel.append(teil);
  }
  document.body.append(tafel);
}

function stil() {
  const css = element('style');
  css.textContent =
    '.messung-schutz{position:fixed;z-index:40;inset:0;touch-action:none}' +
    '.messung-lauf{position:absolute;left:12px;right:12px;top:calc(max(12px,env(safe-area-inset-top)) + 92px);max-width:420px;margin:0 auto;box-sizing:border-box;padding:10px 14px;border-radius:14px;background:#0d1221;border:1px solid rgba(255,255,255,.14);font-weight:700;font-variant-numeric:tabular-nums}' +
    '.messung-lauf small{display:block;margin:2px 0 8px;font-size:12px;font-weight:500;color:#a3acc2}' +
    '.messung-spur{height:4px;border-radius:2px;background:rgba(255,255,255,.14);overflow:hidden}.messung-spur i{display:block;width:0;height:100%;background:#ffb454}' +
    '.messung{position:fixed;z-index:40;inset:0;box-sizing:border-box;overflow:auto;touch-action:pan-y;padding:max(16px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom));background:#070b16;color:#eef1f8;font-size:14px;font-variant-numeric:tabular-nums}' +
    '.messung h1{margin:0 0 4px;font-size:20px}' +
    '.messung .letzte{margin-top:28px;padding-top:16px;border-top:1px solid rgba(255,255,255,.14)}.messung h2{margin:0 0 4px;font-size:16px}.messung .letzte .antwort{margin:8px 0 0}' +
    '.messung p{margin:0 0 12px;color:#a3acc2}.messung .antwort{min-height:19px;color:#eef1f8;font-weight:700}.messung .ungueltig{color:#ffb454;font-weight:700}' +
    '.messung .knoepfe{display:flex;gap:10px;margin-bottom:8px}' +
    '.messung table{width:100%;border-collapse:collapse}' +
    '.messung th{color:#a3acc2;font-size:12px;font-weight:600}' +
    '.messung th,.messung td{padding:5px 0 5px 8px;border-bottom:1px solid rgba(255,255,255,.14);text-align:right;white-space:nowrap}' +
    '.messung th:first-child,.messung td:first-child{padding-left:0;text-align:left}' +
    '.messung .summe td{font-weight:700}.messung .tief td{color:#ffb454}' +
    '.messung textarea{display:block;width:100%;box-sizing:border-box;margin:14px 0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#0d1221;color:#eef1f8;font:12px/1.45 ui-monospace,Menlo,monospace;resize:none;touch-action:pan-y;-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}' +
    '.messung button{min-height:44px;margin-right:10px;padding:0 20px;border-radius:22px;border:1px solid #ffb454;background:none;color:#ffb454;font-weight:700;touch-action:manipulation}' +
    '.messung .gross{flex:1;min-height:56px;margin:0;border-radius:28px;background:#ffb454;color:#1a1205;font-size:18px}.messung .zweit{background:none;color:#ffb454}';
  document.head.append(css);
}
