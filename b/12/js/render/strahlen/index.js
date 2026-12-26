// Strahlen, Phase 3 und 4: weiche Schatten aller Lampen und ein diffuser Abpraller, wählbar mit ?rt=1 in der Adresse.
// Diese Datei lädt den Rest erst dann nach; ohne ?rt=1 wird nichts davon geladen oder übersetzt. Einbau: einbau.js.
let einbau = null;
export async function init(ctx) {
  if (ctx.param.get('rt') !== '1') return;
  let modul;
  try { modul = await import('./einbau.js'); }
  catch (e) { console.warn('Strahlen nicht geladen, es bleibt bei den gerechneten Schatten:', e.message); return; }      // Netz weg: Die Seite soll trotzdem starten
  modul.init(ctx);
  einbau = modul;
}
export function update(ctx) { if (einbau) einbau.update(ctx); }
