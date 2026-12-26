// Strahlen, Phase 3 und 4. STUMMEL: tut nichts, auch mit ?rt=1 nicht. Spur F lädt hier ihre Module nach, damit sie ohne
// ?rt=1 niemand herunterlädt. Eingang: ctx.stellvertreter, ctx.quellen(S), ctx.nach (Durchgang und Ausgabe), ctx.licht.vorrat
// (im Strahlenmodus abschalten, damit das direkte Licht nicht doppelt zählt).
export async function init(ctx) {
  if (ctx.param.get('rt') !== '1') return;
  // await import('./….js')
}
