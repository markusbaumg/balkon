// Bedienleiste unten: Regler, Lichtfarbe, Deckenlampen, Einklappen. Regler schreiben mit setze() in den Zustand;
// die Anzeige folgt dem Zustand, egal wer ihn geändert hat.
import { S, setze, beiAenderung } from '../zustand.js';
import { ketteKelvin } from '../lichtquellen.js';
import { $ } from '../helfer.js';

const nachtName = t => t < 0.2 ? 'Abend' : t < 0.45 ? 'Dämmerung' : t < 0.8 ? 'Blaue Stunde' : 'Nacht';
const FARBEN = [[12, 'Rot'], [42, 'Orange'], [68, 'Gelb'], [95, 'Hellgrün'], [150, 'Grün'], [188, 'Türkis'], [218, 'Hellblau'], [258, 'Blau'], [290, 'Violett'], [338, 'Pink'], [361, 'Rot']];
const farbName = h => { const d = h % 1 * 360; return FARBEN.find(n => d < n[0])[1]; };
const tonFeld = () => S.mode === 'white' ? 'tone' : S.mode === 'color' ? 'hue' : 'shift';       // der dritte Regler wirkt je nach Lichtfarbe
const chips = () => document.querySelectorAll('#modes .chip');

export function init() {
  ['night', 'bright'].forEach(k => $(k).addEventListener('input', e => setze({ [k]: e.target.value / 100 })));
  $('tone').addEventListener('input', e => setze({ [tonFeld()]: e.target.value / 100 }));
  chips().forEach(b => b.addEventListener('click', () => setze({ mode: b.dataset.mode })));
  $('lamps').addEventListener('click', () => setze({ lamps: !S.lamps }));
  $('fold').addEventListener('click', () => setze({ open: !S.open }));
  window.addEventListener('resize', hoehe);
  anzeigen();
  beiAenderung(anzeigen, ['night', 'bright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'open']);
}

function anzeigen() {
  $('night').value = Math.round(S.night * 100); $('nightV').textContent = nachtName(S.night);
  $('bright').value = Math.round(S.bright * 100); $('brightV').textContent = S.bright < 0.005 ? 'aus' : Math.round(S.bright * 100) + ' %';
  chips().forEach(b => { const an = b.dataset.mode === S.mode; b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); });
  const ton = $('tone'); ton.value = Math.round(S[tonFeld()] * 100); ton.classList.toggle('hue', S.mode !== 'white');
  $('toneL').textContent = S.mode === 'white' ? 'Weisston' : S.mode === 'color' ? 'Farbton' : 'Farben';
  $('toneV').textContent = S.mode === 'white' ? Math.round(ketteKelvin(S.tone) / 50) * 50 + ' K' : S.mode === 'color' ? farbName(S.hue) : 'drehen';
  ['night', 'bright', 'tone'].forEach(id => $(id).setAttribute('aria-valuetext', $(id + 'V').textContent));
  $('lamps').setAttribute('aria-pressed', S.lamps);
  $('fold').setAttribute('aria-expanded', S.open); $('rows').hidden = !S.open;
  hoehe();
}
function hoehe() { document.documentElement.style.setProperty('--ph', $('panel').offsetHeight + 'px'); }     // Steuerkreis und Knopf sitzen über der Leiste
