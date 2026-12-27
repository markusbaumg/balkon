// Bedienleiste unten. Kopfzeile mit den zwei wichtigsten Schaltern, darunter vier Fächer: Kette, Lampen, Szenen, Anzeige.
// Lichtregler schreiben mit vonHand() in den Zustand (das beendet die Lichtszene); die Anzeige folgt dem Zustand, egal wer ihn geändert hat.
import { S, setze, beiAenderung } from '../zustand.js';
import { ketteKelvin, lampeKelvin, quellen } from '../lichtquellen.js';
import * as szenen from './szenen.js';
import * as anzeige from './anzeige.js';
import { hell } from './karte.js';
import { $ } from '../helfer.js';

const nachtName = t => t < 0.2 ? 'Abend' : t < 0.45 ? 'Dämmerung' : t < 0.8 ? 'Blaue Stunde' : 'Nacht';
const FARBEN = [[12, 'Rot'], [42, 'Orange'], [68, 'Gelb'], [95, 'Hellgrün'], [150, 'Grün'], [188, 'Türkis'], [218, 'Hellblau'], [258, 'Blau'], [290, 'Violett'], [338, 'Pink'], [361, 'Rot']];
const farbName = h => { const d = h % 1 * 360; return FARBEN.find(n => d < n[0])[1]; };
const tonFeld = () => S.mode === 'white' ? 'tone' : S.mode === 'color' ? 'hue' : 'shift';       // der dritte Regler wirkt je nach Lichtfarbe
const DUNKEL = 0.005;                            // darunter steht am Regler «aus», und der Schalter gilt als aus
const brennt = (an, hell) => S[an] && S[hell] >= DUNKEL;
const prozent = v => v < DUNKEL ? 'aus' : Math.round(v * 100) + ' %';
// Was die Stufen tun, steht in render/renderer.js (Pixeldichte)
const STUFE = {
  auto: 'Scharf im Stehen, beim Gehen wenn möglich.',
  niedrig: 'Weniger scharf, dafür flüssig. Schont den Akku.',
  hoch: 'Immer scharf. Kann beim Gehen ruckeln.',
  foto: 'Im Stehen so scharf wie möglich, sonst wie Auto.'
};
const UMBRUCH = { Abendsonne: 'Abend\u00ADsonne', Dämmerung: 'Dämme\u00ADrung', Deckenlampen: 'Decken\u00ADlampen', Feuerschale: 'Feuer\u00ADschale' };       // Trennstellen für schmale Knöpfe
const kelvin = k => Math.round(k / 50) * 50 + ' K';
const alle = (wo, was) => document.querySelectorAll(wo + ' ' + (was || 'button'));

export function init(ctx) {
  const { vonHand } = szenen;
  szenen.init(ctx);
  // Wer an einem Licht dreht, das aus ist, will es sehen: Der Griff schaltet es ein.
  regler('night', v => vonHand({ night: v }));
  regler('bright', v => vonHand({ bright: v, chainOn: true }));
  regler('tone', v => vonHand({ [tonFeld()]: v, chainOn: true }));
  regler('lampBright', v => vonHand({ lampBright: v, lamps: true }));
  regler('lampTone', v => vonHand({ lampTone: v, lamps: true }));
  alle('#modes').forEach(b => b.addEventListener('click', () => vonHand({ mode: b.dataset.mode, chainOn: true })));
  $('chain').addEventListener('click', () => schalter('chainOn', 'bright'));
  $('lamps').addEventListener('click', () => schalter('lamps', 'lampBright'));
  ['fire', 'lanterns', 'solar'].forEach(k => $(k).addEventListener('click', () => vonHand({ [k]: !S[k] })));
  alle('#quality').forEach(b => b.addEventListener('click', () => setze({ quality: b.dataset.stufe })));
  $('fold').addEventListener('click', () => setze({ open: !S.open }));
  alle('#tabs').forEach(b => b.addEventListener('click', () => oeffne(b.dataset.fach)));
  if (ctx.fach) oeffne(ctx.fach);                 // nach einem Wechsel des Renderers wieder dort, wo man gewählt hat
  anzeige.init(ctx);
  auswahl(ctx);
  for (let i = 0; i < quellen(S).filter(q => q.art === 'kugel').length; i++) $('kugeln').append(document.createElement('i'));
  new ResizeObserver(() => document.documentElement.style.setProperty('--ph', $('panel').offsetHeight + 'px')).observe($('panel'));   // Steuerkreis und Knopf sitzen über der Leiste

  anzeigen(); klappen();
  beiAenderung(anzeigen, ['night', 'chainOn', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampBright', 'lampTone', 'fire', 'lanterns', 'solar', 'scene', 'quality']);
  beiAenderung(klappen, ['open']);
}

export function update(ctx) { anzeige.update(ctx); }

function oeffne(fach) {
  alle('#tabs').forEach(b => b.setAttribute('aria-pressed', b.dataset.fach === fach));
  alle('#rows', '.fach').forEach(f => { f.hidden = f.dataset.fach !== fach; });
}

// Ein und aus. Steht die Helligkeit auf null, sähe man vom Einschalten nichts: dann mit der Vorgabe beginnen.
function schalter(an, hell) {
  const teil = { [an]: !brennt(an, hell) };
  if (teil[an] && S[hell] < 0.02) teil[hell] = hell === 'bright' ? 0.8 : 1;
  szenen.vonHand(teil);
}

function regler(id, setzen) {
  const el = $(id);
  el.addEventListener('input', () => setzen(el.value / 100));
  ['pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, () => el.blur()));   // nach dem Ziehen gehören die Pfeiltasten wieder dem Gehen
}

function auswahl(ctx) {                          // die dreizehn Szenen, nach Gruppen
  const gruppen = {};
  szenen.SZENEN.forEach(s => {
    let g = gruppen[s.gruppe];
    if (!g) {
      g = gruppen[s.gruppe] = document.createElement('div');
      g.setAttribute('role', 'group'); g.setAttribute('aria-label', s.gruppe);
      $('scenes').append(g);
    }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.szene = s.name; b.textContent = UMBRUCH[s.titel] || s.titel;
    b.addEventListener('click', () => { szenen.waehleVonHand(s.name); ctx.eingabe.hinweisWeg(); });
    g.append(b);
  });
}

const text = (id, t) => { const el = $(id); if (el.textContent !== t) el.textContent = t; };
const gedrueckt = (el, an) => { if (el.getAttribute('aria-pressed') !== String(an)) el.setAttribute('aria-pressed', an); };
function stelle(id, wert, wort) {
  const el = $(id), v = String(Math.round(wert * 100));
  if (el.value !== v) el.value = v;
  text(id + 'V', wort);
  if (el.getAttribute('aria-valuetext') !== wort) el.setAttribute('aria-valuetext', wort);
}

function anzeigen() {
  gedrueckt($('chain'), brennt('chainOn', 'bright'));
  gedrueckt($('lamps'), brennt('lamps', 'lampBright'));
  ['fire', 'lanterns', 'solar'].forEach(k => gedrueckt($(k), S[k]));
  stelle('night', S.night, szenen.EIGENER_HIMMEL.includes(S.scene) ? szenen.SZENEN.find(s => s.name === S.scene).titel : nachtName(S.night));      // ihr Himmel steht ausserhalb des Reglers
  stelle('bright', S.bright, prozent(S.bright));
  stelle('tone', S[tonFeld()], S.mode === 'white' ? kelvin(ketteKelvin(S.tone)) : S.mode === 'color' ? farbName(S.hue) : Math.round(S.shift * 100) + ' %');
  $('tone').classList.toggle('hue', S.mode === 'color');
  $('tone').classList.toggle('schieben', S.mode === 'multi' || S.mode === 'grad');
  text('toneL', S.mode === 'white' ? 'Weisston' : S.mode === 'color' ? 'Farbton' : 'Verschieben');
  kugeln();
  // Regler eines Lichts, das aus ist, treten zurück. Sie bleiben bedienbar: Der Griff schaltet es ein.
  document.querySelectorAll('#rows [data-licht]').forEach(e => e.classList.toggle('ruht', !S[e.dataset.licht]));
  stelle('lampBright', S.lampBright, prozent(S.lampBright));
  stelle('lampTone', S.lampTone, kelvin(lampeKelvin(S.lampTone)));
  alle('#modes').forEach(b => { const an = b.dataset.mode === S.mode; b.classList.toggle('on', an); gedrueckt(b, an); });
  alle('#scenes').forEach(b => gedrueckt(b, b.dataset.szene === S.scene));
  alle('#quality').forEach(b => gedrueckt(b, b.dataset.stufe === S.quality));
  text('stufeT', STUFE[S.quality]);
}

// Die 20 Kugeln in ihren Farben, von der Hausecke (links) bis zum Ostende: zeigt, was Farbart und Regler tun.
function kugeln() {
  if (!S.open) return;                           // eingeklappt sieht sie niemand; klappen() holt es nach
  const punkte = $('kugeln').children;
  quellen(S).filter(q => q.art === 'kugel').forEach((q, i) => {
    punkte[i].style.background = q.an ? `rgb(${q.farbe.map(hell)})` : '#4a5266';
    punkte[i].style.opacity = q.an ? 0.4 + 0.6 * S.bright : 1;
  });
}
function klappen() { $('fold').setAttribute('aria-expanded', S.open); $('rows').hidden = !S.open; kugeln(); }
