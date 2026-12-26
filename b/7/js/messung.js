// Messung am Handy: ?bench=1 fährt den Rundgang einmal ab und zeigt am Ende eine Tabelle für einen Screenshot.
// Ohne ?bench=1 geschieht hier nichts. Gemessen wird der Abstand zwischen zwei Takten mit performance.now(), jeder Takt zeichnet.
//   Bilder/s    Mittel: Anzahl Bilder durch ihre Dauer
//   langsamste  Mittel des langsamsten Hundertstels der Bilder, mindestens eines
// Das Ergebnis steht auch in SIM.messung.
import { S } from './zustand.js';

const NAMEN = { '': 'von Hand', daemmerung: 'Dämmerung', 'eine-farbe': 'Eine Farbe', 'blaue-stunde': 'Blaue Stunde', 'nur-deckenlampen': 'Nur Deckenlampen' };
const name = s => NAMEN[s] || (s.charAt(0).toUpperCase() + s.slice(1)).replace(/-/g, ' ');

let phase = 'aus';                               // aus → wartet → laeuft → fertig
let gruppen, letzter = 0, beginn = 0, pausen = 0, dichte, sperre = null, tafel = null;

export function init(ctx) {
  if (ctx.param.get('bench') !== '1' || ctx.still) return;
  stil();
  tafel = element('div', 'messung-lauf', 'Messung läuft bis zum Ende des Rundgangs. Bitte nichts berühren.');
  document.body.append(tafel);
  starte(ctx).catch(e => { phase = 'aus'; tafel.textContent = 'Die Messung liess sich nicht starten.'; console.error(e); });
}

async function starte(ctx) {
  await ctx.naechstesBild();
  while (ctx.laedt.size) { await Promise.all(ctx.laedt); await ctx.naechstesBild(); }
  await wach();
  document.addEventListener('visibilitychange', () => {                   // verdeckte Seite: Die Pause zählt nicht als langsames Bild
    if (phase !== 'laeuft') return;
    letzter = 0;
    if (document.hidden) pausen++; else wach();
  });
  gruppen = new Map(); dichte = [ctx.pixelRatio, ctx.pixelRatio];
  ctx.rundgang.setze(true);
  if (!ctx.rundgang.an) throw new Error('Der Rundgang läuft nicht an.');
  beginn = performance.now(); letzter = 0; phase = 'laeuft';
  ctx.neuZeichnen();
}

export function update(ctx) {
  if (phase !== 'laeuft') return;
  const jetzt = performance.now();
  if (letzter) {                                 // Der Abstand gehört zum vorigen Bild; test.js läuft vor dem Rundgang, S.scene ist also noch dessen Szene
    let g = gruppen.get(S.scene);
    if (!g) gruppen.set(S.scene, g = { dauer: [], calls: 0, triangles: 0 });
    g.dauer.push(jetzt - letzter);
    g.calls = Math.max(g.calls, ctx.bild.calls); g.triangles = Math.max(g.triangles, ctx.bild.triangles);
    dichte = [Math.min(dichte[0], ctx.pixelRatio), Math.max(dichte[1], ctx.pixelRatio)];
  }
  letzter = jetzt;
  if (ctx.rundgang.an) { ctx.neuZeichnen(); return; }
  phase = 'fertig';
  if (sperre) sperre.release().catch(() => {});
  window.SIM.messung = werteAus(ctx, (jetzt - beginn) / 1000);
  zeige(window.SIM.messung);
}

// Der Rundgang dauert länger, als der Bildschirm ohne Berührung anbleibt.
async function wach() {
  try { sperre = await navigator.wakeLock.request('screen'); } catch (e) { sperre = null; }     // fehlt ohne https oder im Stromsparmodus
}

function rechne(liste) {
  const summe = a => a.reduce((s, v) => s + v, 0), n = Math.max(1, Math.ceil(liste.length / 100));
  const lang = liste.slice().sort((a, b) => b - a).slice(0, n);
  return { bilder: liste.length, mittel: liste.length * 1000 / summe(liste), langsamste: n * 1000 / summe(lang) };
}
function werteAus(ctx, sekunden) {
  const szenen = [...gruppen].map(([scene, g]) => ({ scene, ...rechne(g.dauer), calls: g.calls, triangles: g.triangles }));
  const alle = [...gruppen.values()], nummer = import.meta.url.match(/\/b\/(\d+)\//);
  return {
    szenen, gesamt: { ...rechne(alle.flatMap(g => g.dauer)), calls: Math.max(...alle.map(g => g.calls)), triangles: Math.max(...alle.map(g => g.triangles)) },
    sekunden, pausen, backend: ctx.backend, dichte, breite: ctx.canvas.width, hoehe: ctx.canvas.height,
    build: nummer ? +nummer[1] : null, qualitaet: S.quality, wach: !!sperre, zeit: new Date().toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' })
  };
}

/* ---------- Anzeige ---------- */
function element(art, klasse, text) {
  const e = document.createElement(art);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}
const tausend = n => Math.round(n).toLocaleString('de-CH');
const rate = n => n.toFixed(n < 100 ? 1 : 0).replace('.', ',');

function zeige(m) {
  tafel.remove();
  tafel = element('div', 'messung');
  tafel.id = 'messung';
  const tab = element('table'), zeile = (zellen, art, klasse) => {
    const tr = element('tr', klasse);
    zellen.forEach(z => tr.append(element(art, '', z)));
    tab.append(tr);
  };
  zeile(['Lichtszene', 'Bilder/s', 'langs. 1 %', 'Aufrufe'], 'th');
  m.szenen.forEach(s => zeile([name(s.scene), rate(s.mittel), rate(s.langsamste), tausend(s.calls)], 'td', s.langsamste < 30 ? 'tief' : ''));
  zeile(['Ganzer Rundgang', rate(m.gesamt.mittel), rate(m.gesamt.langsamste), tausend(m.gesamt.calls)], 'td', 'summe' + (m.gesamt.langsamste < 30 ? ' tief' : ''));

  const pr = v => String(+v.toFixed(2)).replace('.', ','), liste = element('dl');
  [
    ['Version', m.build ? 'V' + m.build : 'lokal'],
    ['Grafik', m.backend],
    ['Auflösung', m.breite + ' × ' + m.hoehe + ', Pixeldichte ' + (m.dichte[0] === m.dichte[1] ? pr(m.dichte[0]) : pr(m.dichte[0]) + ' bis ' + pr(m.dichte[1]))],
    ['Qualität', m.qualitaet],
    ['Dreiecke', 'höchstens ' + tausend(m.gesamt.triangles)],
    ['Messung', Math.round(m.sekunden) + ' s, ' + tausend(m.gesamt.bilder) + ' Bilder' + (m.pausen ? ', ' + m.pausen + '× unterbrochen' : '')],
    ['Zeit', m.zeit]
  ].forEach(([k, v]) => liste.append(element('dt', '', k), element('dd', '', v)));

  const zu = element('button', '', 'Schliessen');
  zu.type = 'button';
  zu.addEventListener('click', () => { tafel.remove(); });
  tafel.append(element('h1', '', 'Messung'), tab, liste,
    element('p', '', '«langs. 1 %» ist die Bildrate im langsamsten Hundertstel der Bilder. Unter 30 erscheint die Zeile orange.'), zu);
  document.body.append(tafel);
}

function stil() {
  const css = element('style');
  css.textContent =
    '.messung-lauf{position:fixed;z-index:40;left:50%;top:84px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 48px);box-sizing:border-box;padding:7px 12px;border-radius:12px;background:#0d1221;font-size:12px;text-align:center;pointer-events:none}' +
    '.messung{position:fixed;z-index:40;inset:0;box-sizing:border-box;overflow:auto;touch-action:pan-y;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:#070b16;color:#eef1f8;font-size:14px;font-variant-numeric:tabular-nums}' +
    '.messung h1{margin:0 0 8px;font-size:20px}' +
    '.messung table{width:100%;border-collapse:collapse}' +
    '.messung th{color:#a3acc2;font-size:12px;font-weight:600}' +
    '.messung th,.messung td{padding:5px 0 5px 8px;border-bottom:1px solid rgba(255,255,255,.14);text-align:right;white-space:nowrap}' +
    '.messung th:first-child,.messung td:first-child{padding-left:0;text-align:left}' +
    '.messung .summe td{font-weight:700}.messung .tief td{color:#ffb454}' +
    '.messung dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:14px 0}.messung dt{color:#a3acc2}.messung dd{margin:0}' +
    '.messung p{margin:0 0 14px;color:#a3acc2;font-size:12px}' +
    '.messung button{min-height:44px;padding:0 20px;border-radius:22px;border:1px solid #ffb454;background:none;color:#ffb454;font-weight:700}';
  document.head.append(css);
}
