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

// Meldung über der ganzen Bühne: beim Laden, bei Fehlern, bei verlorenem Grafikspeicher.
export function meldung(titel, text) {
  const l = $('load'), kasten = document.createElement('div'), b = document.createElement('b');
  b.textContent = titel;
  kasten.append(b, text);
  l.replaceChildren(kasten);
  l.classList.remove('gone');
}
export function meldungWeg() { $('load').classList.add('gone'); }
