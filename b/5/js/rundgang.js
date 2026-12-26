// Rundgang. Stand v1: eine gerade Linie vom einen Balkonende zum anderen. Spur D ersetzt ihn durch Wegpunkte und Lichtszenen.
//   ctx.rundgang = { an, setze(true | false) }
import { S, setze } from './zustand.js';
import { DIM } from './masse.js';
import { $, angDiff } from './helfer.js';

let lauf = null;                                 // { dir: -1 nach Westen | 1 nach Osten, t: Sekunden }

export function init(ctx) {
  ctx.rundgang = {
    get an() { return !!lauf; },
    setze(an) {
      if (!!an === !!lauf) return;
      lauf = an ? { dir: S.x > DIM.len / 2 ? -1 : 1, t: 0 } : null;
      $('tour').classList.toggle('on', !!lauf);
      $('tour').textContent = lauf ? 'Rundgang stoppen' : 'Rundgang starten';
    }
  };
  $('tour').addEventListener('click', () => { ctx.rundgang.setze(!lauf); ctx.eingabe.hinweisWeg(); });
}

export function update(ctx, dt) {
  if (!lauf || !dt) return;
  lauf.t += dt;
  const { dir, t } = lauf, ziel = dir < 0 ? 0.9 : 20.9;
  const x = S.x + dir * 0.85 * dt, fertig = dir < 0 ? x <= ziel : x >= ziel;
  const neu = { x: fertig ? ziel : x, z: S.z + (1.52 - S.z) * Math.min(1, dt * 1.2) };
  if (performance.now() - ctx.eingabe.letzterBlick > 3500) {              // Kopf dreht sich sanft mit, solange niemand wischt
    const w = ctx.reduziert ? 0 : 1;                                      // prefers-reduced-motion: geradeaus schauen, kein Schwenken
    const yaw = -dir * (Math.PI / 2 + 0.14 + w * 0.36 * Math.sin(t * 0.42));
    neu.yaw = S.yaw + angDiff(yaw, S.yaw) * Math.min(1, dt * 1.5);
    neu.pitch = S.pitch + (0.09 + w * 0.07 * Math.sin(t * 0.31) - S.pitch) * Math.min(1, dt * 1.5);
  }
  setze(neu);
  if (fertig) ctx.rundgang.setze(false);
}
