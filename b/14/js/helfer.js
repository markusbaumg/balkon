// Kleine Helfer ohne Abhängigkeiten, von allen Modulen nutzbar.
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Zufallszahlen mit festem Startwert: gleiche Szene bei jedem Laden.
export function rng(seed) {
  return function () {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Lädt eine Datei und gibt ihren Inhalt als Blob. Eine Anfrage, auf die nichts mehr kommt, bliebe sonst minutenlang offen. Abgebrochen
// wird nur bei Stillstand, nicht nach fester Zeit: Langsame Verbindungen dürfen so lange laden, wie sie wollen. Und solange für eine
// der Dateien noch etwas eintrifft, gilt das Netz für alle als lebendig, denn der Server darf eine nach der anderen schicken.
const STILLSTAND = 20000, wartend = new Set();     // ms ohne ein einziges neues Byte
export async function holeDatei(url) {
  const abbruch = new AbortController(), teile = [];
  let uhr;
  const lebt = () => { clearTimeout(uhr); uhr = setTimeout(() => abbruch.abort(new Error('Seit ' + STILLSTAND / 1000 + ' s kommt nichts mehr: ' + url)), STILLSTAND); };
  wartend.add(lebt); lebt();
  try {
    const antwort = await fetch(url, { signal: abbruch.signal });
    if (!antwort.ok) throw new Error('Antwort ' + antwort.status + ': ' + url);
    const leser = antwort.body.getReader();
    for (let s = await leser.read(); !s.done; s = await leser.read()) { teile.push(s.value); wartend.forEach(fn => fn()); }
    return new Blob(teile, { type: antwort.headers.get('Content-Type') || '' });
  } finally { wartend.delete(lebt); clearTimeout(uhr); }
}

// Meldung über der ganzen Bühne: beim Laden, bei Fehlern, bei verlorenem Grafikspeicher.
export function meldung(titel, text) {
  const l = $('load'), kasten = document.createElement('div'), b = document.createElement('b');
  b.textContent = titel;
  kasten.append(b, text);
  l.replaceChildren(kasten);
  l.classList.remove('gone');
}
export function meldungWeg() { $('load').classList.add('gone'); }
