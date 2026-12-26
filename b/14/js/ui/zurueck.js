// Zurück-Geste des Handys. Wer am Bildrand wischt, um sich umzuschauen, verlässt sonst aus Versehen die Seite.
// Ein zusätzlicher Eintrag im Verlauf fängt die erste Geste ab: Sie schliesst die grosse Karte oder die Leiste und sagt in jedem
// Fall, dass die nächste die Seite verlässt. Danach wacht der Schutz erst mit der nächsten Berührung wieder auf.
// Der Eintrag entsteht erst bei einer Berührung; Einträge ohne Berührung überspringt Chrome.
import { S, setze } from '../zustand.js';
import { notiz } from './notiz.js';

const FRIST = 2600;                              // ms, in denen die zweite Geste die Seite verlässt; so lange steht auch der Hinweis
let ab = 0, neuLaden = null;

export function init(ctx) {
  if (ctx.still) return;
  const wacht = () => !!(history.state && history.state.balkon);
  const marke = e => e.target instanceof Element && e.target.closest('#version');
  const wache = e => {
    if (marke(e) || wacht() || performance.now() < ab) return;
    try { history.pushState({ balkon: true }, ''); } catch (e) { /* ohne Verlauf kein Schutz */ }
  };
  ['pointerup', 'click'].forEach(n => window.addEventListener(n, wache, true));        // Wischen endet ohne click
  // Die Marke oben rechts (assets/version.js) lädt die Seite unter neuer Adresse. Bliebe der Eintrag dabei stehen, läge die alte Fassung
  // danach im Verlauf und die Zurück-Geste öffnete sie wieder: zuerst den Eintrag wegräumen, dann den Klick durchlassen.
  window.addEventListener('click', e => {
    const knopf = marke(e);
    if (!knopf || !wacht()) return;
    e.stopImmediatePropagation(); neuLaden = knopf; history.back();
  }, true);
  window.addEventListener('popstate', () => {
    if (neuLaden) { const knopf = neuLaden; neuLaden = null; ab = performance.now() + 5000; knopf.click(); return; }
    if (wacht()) return;                         // vorwärts
    if (ctx.karteZu()) { /* geschlossen */ } else if (S.open) setze({ open: false });
    else ab = performance.now() + FRIST;         // nach dem Schliessen nicht: Dort soll schon die nächste Berührung den Schutz wieder aufbauen
    notiz('Nochmals zurück verlässt die Seite', FRIST);
  });
}
