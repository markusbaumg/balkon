// Testzugang window.SIM für die Werkzeuge und die Konsole.
//   ready            true, sobald das erste Bild steht
//   state, dim       Zustand (lesen) und Masse
//   set(o)           Werte setzen: alle Schlüssel des Zustands, dazu yawDeg und pitchDeg in Grad. Wirkt sofort auf den Zustand;
//                    das zurückgegebene Versprechen liefert info(), sobald das neue Bild auf der Leinwand
//                    ist, samt allem, was dafür nachgeladen wird (ctx.warteAuf).
//   info()           Zahlen zum letzten Bild
//   tour(an)         Rundgang starten oder stoppen
//   move(x, z)       ein Schritt mit Kollisionsprüfung, gibt [x, z] zurück
// yawDeg 90 = Blick nach Westen, 0 = zur Fassade, 180 = zum Geländer, −90 = nach Osten.
import { S, setze } from './zustand.js';
import { DIM } from './masse.js';
import { schritt } from './szene/stellvertreter.js';

export function init(ctx) {
  window.SIM = {
    ready: false, state: S, dim: DIM,
    async set(o) {
      o = Object.assign({}, o);
      if (o.yawDeg != null) o.yaw = o.yawDeg * Math.PI / 180;
      if (o.pitchDeg != null) o.pitch = o.pitchDeg * Math.PI / 180;
      setze(o, { merken: false });
      await ctx.naechstesBild();
      while (ctx.laedt.size) { await Promise.all(ctx.laedt); await ctx.naechstesBild(); }
      return this.info();
    },
    info() {
      const m = ctx.renderer.info.memory;
      return { ...ctx.bild, geometries: m.geometries, textures: m.textures, pixelRatio: ctx.pixelRatio, fov: ctx.camera.fov, backend: ctx.backend, fps: ctx.fps };
    },
    tour(an) { ctx.rundgang.setze(an); },
    move(x, z) { const p = schritt(S.x, S.z, x, z); setze({ x: p[0], z: p[1] }); return [S.x, S.z]; }
  };
}
