// Solarlichter: was an ihnen leuchtet (Entscheid 64). Ein Schalter (S.solar) für alle, live und ohne neuen Shader: Er ändert nur Uniforms.
//   solar-linsen   weisse Unterseiten der vier Wegleuchten; ihr Licht auf dem Boden kommt aus quellen() wie bei jeder Lampe
//   solar-kugeln   Kugeln der Bogenlichter: glimmen nur, ihr Licht auf dem Boden wäre zu schwach, um es zu rechnen
//   girlande-kugeln  weisse Papierkugeln unter der Markise West (Entscheid 70): glimmen warmweiss, beleuchten nichts
//   laterne-glas   bunte Scheiben der Hängelaterne: glimmen in ihrer eigenen Farbe und beleuchten nichts
// Gesucht wird nach dem Namen von Netz oder Material; was fehlt, fehlt ohne Meldung. Ausgeschaltet sind es gewöhnliche Oberflächen.
import { diffuseColor, uniform, vec3 } from 'three/tsl';
import { S, beiAenderung } from '../zustand.js';
import { SOLAR_K, LM_SOLAR, weiss } from '../lichtquellen.js';
import { gedaempft, gestaucht, leuchtet } from './leuchten.js';

const KUGEL_LM = 0.08, SCHEIBE = 25, PAPIER = 9;  // Lichtstrom einer Kugel ⌀ 2 cm; Leuchtdichte der bunten Scheiben und der Papierkugeln in cd/m². Alles nach dem Bild gewählt
const matt = (lm, flaeche) => lm / (Math.PI * flaeche);                   // Leuchtdichte einer matten Fläche
const WARM = vec3(...weiss(SOLAR_K));
// Leuchtdichte und Anteil am Lichthof sind Uniforms: So teilen sich Linsen und Kugeln einen Shader. Aus heisst Leuchtdichte null.
const STUECKE = [];
const schalte = () => STUECKE.forEach(([u, hell]) => { u.value = S.solar ? hell : 0; });
function leuchtdichte(hell) { const u = uniform(0); STUECKE.push([u, hell]); return u; }

const TEILE = {
  'solar-linsen': m => leuchtet(m, gedaempft(WARM, leuchtdichte(matt(LM_SOLAR, Math.PI * 0.05 ** 2))), null, uniform(0.35)),
  'solar-kugeln': m => leuchtet(m, gedaempft(WARM, leuchtdichte(matt(KUGEL_LM, 4 * Math.PI * 0.01 ** 2))), null, uniform(1)),
  'girlande-kugeln': m => leuchtet(m, gedaempft(WARM, leuchtdichte(PAPIER)).mul(diffuseColor.rgb), null, uniform(0.5)),     // die Rippen bleiben sichtbar
  'laterne-glas': m => {
    const f = diffuseColor.rgb, farbe = f.div(f.r.max(f.g).max(f.b).max(1e-4));                             // eigene Farbe, auf volle Helligkeit gebracht
    return leuchtet(m, farbe.mul(WARM).mul(gestaucht(leuchtdichte(SCHEIBE))).mul(0.15).div(diffuseColor.a.max(0.2)), null, 0.6);      // Mischen multipliziert mit der Deckkraft
  }
};

// Lässt die Netze in «szene» mitleuchten. Zurück kommt, was neu dazukam; ein zweiter Aufruf ändert nichts.
// Wer ein solches Netz erst nach dem Start baut, ruft haengeAn() ohne Angabe: Dann gilt die Szene der App.
const fertig = new WeakSet();
export let wurzel = null;
export function haengeAn(szene = wurzel) {
  const neu = [];
  szene.traverse(o => {
    const m = o.isMesh && !Array.isArray(o.material) && o.material, name = m && [o.name, m.name].find(n => n in TEILE);
    if (!name || fertig.has(m)) return;
    TEILE[name](m); fertig.add(m); neu.push(name);
  });
  schalte();
  return neu;
}

export function init(ctx) {
  wurzel = ctx.scene;
  haengeAn();
  beiAenderung(schalte, ['solar']);
}
