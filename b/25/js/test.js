// Testzugang window.SIM für die Werkzeuge und die Konsole, dazu die Messung am Handy (?bench=1, siehe messung.js).
//   ready            true, sobald das erste Bild steht
//   state, dim       Zustand (lesen) und Masse
//   set(o)           Werte setzen: alle Schlüssel des Zustands, dazu yawDeg und pitchDeg in Grad. Wirkt sofort auf den Zustand;
//                    das zurückgegebene Versprechen liefert info(), sobald das neue Bild auf der Leinwand
//                    ist, samt allem, was dafür nachgeladen wird (ctx.warteAuf). Ungültige Werte werden übergangen.
//   kamera(o)        nur für den Fotovergleich: { fovV, roll } in Grad gelten statt der Kamera der App, bis kamera() ohne Angabe
//                    sie zurückgibt. fovV: senkrechter Bildwinkel. roll: positiv = Kamera gegen den Uhrzeigersinn gekippt
//   info()           Zahlen zum letzten Bild; programme: Shader, die bis jetzt übersetzt sind; belichtung: laufende Belichtung;
//                    renderer und strahlen: gespeicherter Wunsch, Angabe der Adresse und was wirklich läuft; sonne: Weg ihres Schattens, warum, Sparschritt
//   tour(an)         Rundgang starten oder stoppen
//   rundgang         läuft der Rundgang?
//   move(x, z)       ein Schritt mit Kollisionsprüfung, gibt [x, z] zurück
//   fronttuer(id, grad)  Türflügel der Fassade auf 0 bis 90 Grad stellen, Versprechen wie bei set(); ohne Angabe die Liste { id: Grad }.
//                    Gilt, bis die Wohnung die Türen selbst bewegt. Zum Gehen bleiben sie zu
//   jedesBild(n)     nur jedes n-te Bild wirklich zeichnen, 0 = keines, 1 = alle. Für Prüfungen im Zeitraffer
//   messung          Ergebnis der Messung, null bis zum Ende; messlauf: wo sie gerade steht, null ohne Messung
//   szene(name)      ganze Lichtszene wählen wie in der Leiste, mit allen Lichtwerten; Versprechen wie bei set()
// Nur für Prüfungen am Bild (tools/pruefungen.js):
//   punkt(x, y, z)   wo ein Ort der Terrasse im Bild liegt: { x, y } von 0 bis 1 ab links oben, vorn: liegt er vor der Kamera
//   nurLampen(ids)   nur diese Lampen aus quellen() geben Licht, etwa ['deckenlampe-1']; ohne Angabe wieder alle
//   schatten(an)     Lampenschatten und Umgebungsverdeckung aus- und wieder einschalten. Übersetzt die Materialien einmal neu
// yawDeg 90 = Blick nach Westen, 0 = zur Fassade, 180 = zum Geländer, −90 = nach Osten.
import { Vector3 } from 'three/webgpu';
import { float, vec3 } from 'three/tsl';
import { S, setze } from './zustand.js';
import { DIM } from './masse.js';
import { clamp } from './helfer.js';
import { schritt } from './szene/stellvertreter.js';
import * as messung from './messung.js';
import { gelten, lage } from './render/strahlen/index.js';
import { laeuft } from './ui/anzeige.js';
import * as szenen from './ui/szenen.js';

const GRAD = Math.PI / 180;
const zahl = v => typeof v === 'number' && isFinite(v);

// Was setze() durchlässt, die Kamera oder das Licht aber mit NaN füllen würde: unendliche Zahlen und ein Blick über den Zenit hinaus.
function pruefe(o) {
  const gut = {};
  for (const k in o) if (typeof o[k] !== 'number' || zahl(o[k])) gut[k] = o[k];
  if (zahl(gut.yawDeg)) gut.yaw = gut.yawDeg * GRAD;
  if (zahl(gut.pitchDeg)) gut.pitch = gut.pitchDeg * GRAD;
  if (zahl(gut.pitch)) gut.pitch = clamp(gut.pitch, -Math.PI / 2, Math.PI / 2);
  return gut;
}

export function init(ctx) {
  let eigene = null, jedes = 1, takt = 0, lampen = null, schattenVorher = null;

  // main.js stellt die Kamera unmittelbar vor zeichne(); hier ist die letzte Stelle, an der sie sich ändern lässt.
  const zeichne = ctx.nach.zeichne;
  ctx.nach.zeichne = function () {
    if (eigene) {
      ctx.camera.rotation.z = eigene.roll * GRAD;
      if (ctx.camera.fov !== eigene.fovV) { ctx.camera.fov = eigene.fovV; ctx.camera.updateProjectionMatrix(); }
    }
    if (!(jedes === 1 || (jedes > 1 && takt++ % jedes === 0))) return;
    const aus = lampen ? ctx.licht.vorrat.filter(p => p.visible && !lampen.has(p)) : [];
    aus.forEach(p => { p.visible = false; });    // nur für dieses Bild
    try { zeichne.call(ctx.nach); } finally { aus.forEach(p => { p.visible = true; }); }
  };

  const fertigesBild = async () => {
    await ctx.naechstesBild();
    while (ctx.laedt.size) { await Promise.all(ctx.laedt); await ctx.naechstesBild(); }
    return window.SIM.info();
  };

  window.SIM = {
    ready: false, state: S, dim: DIM, messung: null,
    async set(o) {
      setze(pruefe(o || {}), { merken: false });
      return fertigesBild();
    },
    szene(name) { return szenen.waehle(name) ? fertigesBild() : Promise.reject(new Error('Unbekannte Lichtszene: ' + name)); },
    async kamera(o) {
      const fovV = o && zahl(o.fovV) ? clamp(o.fovV, 5, 150) : null, roll = o && zahl(o.roll) ? o.roll : null;
      const war = eigene;
      eigene = null;
      if (war) window.dispatchEvent(new Event('resize'));                 // main.js rechnet den Bildwinkel der App neu
      if (fovV !== null || roll !== null) eigene = { fovV: fovV === null ? ctx.camera.fov : fovV, roll: roll || 0 };
      await ctx.naechstesBild();
      return this.info();
    },
    info() {
      const m = ctx.renderer.info.memory;
      return { ...ctx.bild, geometries: m.geometries, textures: m.textures, programme: m.programs, pixelRatio: ctx.pixelRatio, fov: ctx.camera.fov, backend: ctx.backend, fps: ctx.fps, belichtung: ctx.renderer.toneMappingExposure,
        renderer: { wunsch: S.renderer, adresse: ctx.param.get('r'), laeuft: laeuft(ctx), webgpu: ctx.webgpu },
        strahlen: { wunsch: S.strahlen, adresse: ctx.param.get('rt'), lage: lage(ctx), gelten: gelten(), bereit: ctx.strahlen ? ctx.strahlen.zustand : '', verspaetung: ctx.strahlen && ctx.strahlen.verspaetung ? { ...ctx.strahlen.verspaetung } : null },
        sonne: ctx.sonne.info() };
    },
    fronttuer(id, grad) {
      if (id === undefined) return Object.fromEntries(ctx.fronttueren.map(t => [t.id, Math.round(t.glas.userData.winkel / GRAD * 1e6) / 1e6]));
      const t = ctx.fronttueren.find(t => t.id === id);
      if (!t || !zahl(grad)) return Promise.reject(new Error('Unbekannte Fronttür oder kein Winkel: ' + id + ', ' + grad));
      t.setze(clamp(grad, 0, 90) * GRAD);
      return fertigesBild();
    },
    tour(an) { ctx.rundgang.setze(an); },
    get rundgang() { return !!ctx.rundgang.an; },
    move(x, z) {
      if (zahl(x) && zahl(z)) { const p = schritt(S.x, S.z, x, z); setze({ x: p[0], z: p[1] }); }
      return [S.x, S.z];
    },
    get messlauf() { return messung.lauf(); },
    punkt(x, y, z) {
      const p = new Vector3(x, y, z).applyMatrix4(ctx.camera.matrixWorldInverse), vorn = p.z < 0;
      p.applyMatrix4(ctx.camera.projectionMatrix);
      return { x: p.x / 2 + 0.5, y: 0.5 - p.y / 2, vorn };
    },
    nurLampen(ids) {
      lampen = Array.isArray(ids) ? new Set(ctx.quellen(S).map((q, i) => ids.includes(q.id) ? ctx.licht.vorrat[i] : null).filter(Boolean)) : null;
      return ctx.naechstesBild();
    },
    schatten(an) {
      const durchgang = ctx.nach.szene, s = ctx.schatten;
      if (!s || !an === !!schattenVorher) return ctx.naechstesBild();
      if (an) {                                  // was vorher galt, gilt wieder: die eigene Quelle oder die der Strahlen
        durchgang.contextNode = schattenVorher.kontext; s.puffer.autoUpdate = schattenVorher.rechnet; durchgang.needsUpdate = true;
        schattenVorher = null;
      } else {
        schattenVorher = { kontext: durchgang.contextNode, rechnet: s.puffer.autoUpdate };
        s.setze({ lampenSicht: vec3(1), ao: float(1) });
      }
      return ctx.naechstesBild();
    },
    jedesBild(n) { jedes = zahl(n) ? Math.max(0, Math.round(n)) : 1; takt = 0; ctx.neuZeichnen(); }
  };
  messung.init(ctx);
}

export function update(ctx) { messung.update(ctx); }
