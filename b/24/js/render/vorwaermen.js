// Shader übersetzen, ohne dass die Seite steht. Three.js übersetzt sonst beim ersten Zeichnen, einen nach dem anderen, und wartet auf jeden.
// renderer.compileAsync kann das besser, erreicht aber weder das Spiegelbild noch Schattenpuffer und Lichthof. Deshalb hier: Bilder zur
// Probe über den gewöhnlichen Weg (ctx.nach.zeichne), die nichts malen, aber jeden Shader in Auftrag geben. Der Browser übersetzt sie
// nebeneinander (KHR_parallel_shader_compile, unter WebGPU createRenderPipelineAsync).
//   szene(…)     vor dem ersten Bild: alles, was die Hauptkamera irgendwo auf der Terrasse sehen kann, auch das ausgeschaltete Feuer
//   spiegel(…)   gleich nach dem ersten Bild, in kleinen Stücken: die Szene im Fensterglas
//   strahlen(…)  danach: die Durchgänge der Strahlen, einer je Bild
// Greift in zwei interne Stellen von Three.js 0.188 ein (backend.createRenderPipeline, _pipelines.isReady); bei einem Wechsel der Version prüfen.
import * as THREE from 'three/webgpu';
import { beginneProbe } from './spiegel.js';

const JE_BILD = 4;                               // so viele neue Materialien je Probebild; dazwischen kann der Browser malen
const HOECHSTENS = 20000;                        // ms warten; danach erscheinen fehlende Teile, sobald sie fertig sind

// Ab hier gehen alle Aufträge nebeneinander hinaus. Die Vorfilterung des Himmels (PMREM) rechnet nur einmal und braucht ihre Shader sofort.
function nebeneinander(renderer, malen) {
  const b = renderer.backend, p = renderer._pipelines, erzeuge = b.createRenderPipeline, bereit = p.isReady, pmrem = renderer.getPMREMGenerator(), auftraege = [], stand = { fertig: 0 };
  let sofort = 0;
  const wege = ['fromEquirectangular', 'fromCubemap'].map(n => [n, pmrem[n]]);
  wege.forEach(([n, fn]) => { pmrem[n] = function (...a) { sofort++; try { return fn.apply(this, a); } finally { sofort--; } }; });
  b.createRenderPipeline = function (objekt, liste) {
    if (sofort) return erzeuge.call(this, objekt, liste);
    const neu = [];
    erzeuge.call(this, objekt, neu);
    neu.forEach(v => auftraege.push(v.then(() => { stand.fertig++; })));
  };
  if (!malen) p.isReady = function (objekt) { return sofort > 0 && bereit.call(this, objekt); };
  return {
    auftraege, stand,
    malen() { delete p.isReady; },
    ende() { delete p.isReady; delete b.createRenderPipeline; wege.forEach(([n]) => delete pmrem[n]); }
  };
}
// RTTNode setzt bei jedem Material, das ihn liest, sein eigenes neu auf: Jeder neue Shader der Szene hätte den Schattenpuffer, den teuersten
// von allen, nochmals übersetzt. Einmal genügt, sein Inhalt hängt nicht vom Leser ab.
function einmal(puffer) {
  const rtt = puffer.setup, lesen = Object.getPrototypeOf(Object.getPrototypeOf(puffer)).setup;                 // RTTNode.setup und TextureNode.setup
  let da = false;
  puffer.setup = function (builder) { if (da) return lesen.call(this, builder); da = true; return rtt.call(this, builder); };
}
const spaetestens = (versprechen, ms) => Promise.race([versprechen, new Promise(r => setTimeout(r, ms))]);

// Netze nach Material geordnet, in Stücken von JE_BILD Materialien
function stuecke(szene) {
  const jeMaterial = new Map();
  szene.traverse(o => { if (o.isMesh && o.name !== 'spiegelprobe') jeMaterial.set(o.material, [...(jeMaterial.get(o.material) || []), o]); });
  const gruppen = [...jeMaterial.values()], liste = [];
  while (gruppen.length) liste.push(gruppen.splice(0, JE_BILD).flat());
  return liste;
}

// zeichne(): ein Bild über den gewöhnlichen Weg, einmal je Takt. takt(): Versprechen auf den nächsten Takt.
// dazwischen(): Arbeit für die Zeit, in der der Browser übersetzt. sag(anteil): Fortschritt 0 bis 1
export async function szene(ctx, zeichne, takt, dazwischen, sag) {
  if (ctx.schatten) einmal(ctx.schatten.puffer);
  // Der Schlüssel eines Knotens hängt in r188 davon ab, was vorher schon einen hatte. Mit den Strahlen wechselte der des Himmels deshalb nach
  // dem ersten Probebild, sein Shader wurde mitten im Übersetzen gelöscht, und der Start wartete die vollen 20 s. Einmal erzwungen, bleibt er gleich.
  if (ctx.scene.backgroundNode) ctx.scene.backgroundNode.getCacheKey(true);
  const n = nebeneinander(ctx.renderer, false), teile = stuecke(ctx.scene), alle = teile.flat();
  try {
    for (let i = 0; i < teile.length; i++) {
      await takt();
      const vorher = alle.map(o => [o, o.visible, o.frustumCulled]);
      alle.forEach(o => { o.visible = teile[i].includes(o); o.frustumCulled = false; });
      try { zeichne(); } finally { vorher.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); }
      sag((i + 1) / teile.length * 0.4);
    }
    dazwischen();
    const uhr = setInterval(() => sag(0.4 + 0.6 * n.stand.fertig / Math.max(1, n.auftraege.length)), 100);
    await spaetestens(Promise.all(n.auftraege), HOECHSTENS);
    clearInterval(uhr);
    Promise.all(n.auftraege).then(ctx.neuZeichnen);                       // kam einer zu spät: nachholen
  } finally { n.ende(); }
}

// Läuft neben dem gewöhnlichen Betrieb: Jedes Bild gibt ein weiteres Stück in Auftrag.
export async function spiegel(ctx) {
  const n = nebeneinander(ctx.renderer, true), probe = beginneProbe(ctx);
  try {
    for (const teil of stuecke(ctx.scene)) { probe.zeige(teil.filter(o => !o.userData.ohneSpiegel)); await ctx.naechstesBild(); }
    probe.zeige([]);
    await spaetestens(Promise.all(n.auftraege), HOECHSTENS);
  } finally { n.ende(); probe.ende(); }
}

// proben: Durchgänge, die ihren Shader in Auftrag geben und noch nichts malen (render/strahlen/strahlen.js). Hier gibt es keine Höchstdauer:
// Vor dem letzten Shader dürfen die Strahlen nicht gelten, und solange sie fehlen, stehen die gerechneten Schatten da. Wie lange das die
// Laststufen anhält, begrenzt main.js.
export async function strahlen(ctx, proben) {
  const n = nebeneinander(ctx.renderer, true);
  try { for (const probe of proben) { probe(); await ctx.naechstesBild(); } } finally { n.ende(); }
  await Promise.all(n.auftraege);
}
