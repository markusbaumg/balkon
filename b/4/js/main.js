// Start und Schleife. Baut ctx, ruft die Module in fester Reihenfolge und zeichnet nur, wenn sich etwas geändert hat.
// Der Vertrag für die Module (ctx, init, update, Reihenfolge) steht in docs/ARCHITEKTUR.md. Besitzer: Integrator.
import * as THREE from 'three/webgpu';
import * as zustand from './zustand.js';
import { DIM, TER } from './masse.js';
import { clamp, meldung, meldungWeg } from './helfer.js';
import { quellen } from './lichtquellen.js';
import * as material from './material/index.js';
import * as renderer from './render/renderer.js';
import * as umgebung from './szene/umgebung.js';
import * as balkon from './szene/balkon.js';
import * as terrasse from './szene/terrasse.js';
import * as moebel from './szene/moebel.js';
import * as stellvertreter from './szene/stellvertreter.js';
import * as licht from './render/licht.js';
import * as spiegel from './render/spiegel.js';
import * as nach from './render/nach.js';
import * as strahlen from './render/strahlen/index.js';
import * as leiste from './ui/leiste.js';
import * as steuerung from './ui/steuerung.js';
import * as karte from './ui/karte.js';
import * as fps from './ui/fps.js';
import * as rundgang from './rundgang.js';
import * as test from './test.js';

// Jedes Modul darf init und update haben, unabhängig vom heutigen Stand. Reihenfolge und Gründe: docs/ARCHITEKTUR.md.
const AUFBAU = [renderer, material, umgebung, balkon, terrasse, moebel, stellvertreter, licht, spiegel, nach, strahlen, leiste, steuerung, karte, fps, rundgang, test];
const JE_BILD = [test, steuerung, rundgang, material, umgebung, balkon, terrasse, moebel, stellvertreter, licht, renderer, spiegel, strahlen, nach, leiste, karte, fps].filter(m => m.update);

const { S } = zustand, param = new URLSearchParams(location.search);
let offen = true, wartende = [];

const ctx = {
  canvas: document.getElementById('c'), param,
  still: param.has('still'),                     // Testmodus: Zeit steht, Bilder nur auf Abruf
  reduziert: matchMedia('(prefers-reduced-motion: reduce)').matches,
  zustand, S, DIM, TER, mat: material.mat, quellen,
  scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(75, 1, 0.08, 2500),
  glas: [],                                      // Glasscheiben: { mesh, ebene }
  bild: { calls: 0, triangles: 0 },              // Zahlen zum letzten Bild
  laedt: new Set(),                              // was gerade nachgeladen wird; SIM.set wartet darauf
  warteAuf(versprechen) {
    const v = Promise.resolve(versprechen).catch(e => console.error(e)).then(() => { ctx.laedt.delete(v); offen = true; });
    ctx.laedt.add(v);
    return v;
  },
  neuZeichnen() { offen = true; },
  naechstesBild() { offen = true; return new Promise(fertig => wartende.push(fertig)); }
};
ctx.camera.rotation.order = 'YXZ';

function groesse() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight), a = w / h;
  ctx.renderer.setSize(w, h, false);
  ctx.camera.aspect = a;
  ctx.camera.fov = clamp(2 * Math.atan(0.4877 / a) * 180 / Math.PI, 52, 84);          // Hochformat: weiter Blick wie ein Handy-Weitwinkel
  ctx.camera.updateProjectionMatrix();
  offen = true;
}

function zeichne() {
  ctx.camera.position.set(S.x, S.eye, S.z);
  ctx.camera.rotation.set(S.pitch, S.yaw, 0);
  ctx.nach.zeichne();
  const r = ctx.renderer.info.render;            // die Zähler beginnen mit jedem Bild neu, deshalb gleich ablesen
  ctx.bild = { calls: r.drawCalls, triangles: r.triangles };
}

const naechsterTakt = () => new Promise(r => requestAnimationFrame(r));
async function melde(liste) {                    // erst melden, wenn die Grafikkarte fertig und das Bild angezeigt ist
  const b = ctx.renderer.backend;
  if (b.isWebGPUBackend) await b.device.queue.onSubmittedWorkDone();
  await naechsterTakt(); await naechsterTakt();
  liste.forEach(fertig => fertig());
}

let zuletzt = 0, folge = 0;
function takt() {
  const jetzt = performance.now(), dt = ctx.still ? 0 : Math.min(0.05, (jetzt - zuletzt) / 1000);
  zuletzt = jetzt;
  if (ctx.still && !offen) return;
  JE_BILD.forEach(m => m.update(ctx, dt));
  if (!offen) { folge = 0; return; }
  if (++folge > 1 && !ctx.still) renderer.messe(ctx, dt);                 // nur aufeinanderfolgende Bilder sagen etwas über das Tempo; vor dem Zeichnen, weil eine neue Pixeldichte die Leinwand leert
  offen = false;
  zeichne();
  if (wartende.length) { melde(wartende); wartende = []; }
}

async function start() {
  zustand.lade();
  zustand.beiAenderung(ctx.neuZeichnen);
  for (const m of AUFBAU) if (m.init) await m.init(ctx);
  const p = stellvertreter.aufFlaeche(S.x, S.z);
  zustand.setze({ x: p[0], z: p[1] });
  groesse();
  window.addEventListener('resize', groesse);
  window.addEventListener('orientationchange', () => setTimeout(groesse, 250));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderer.vergissMessung(); offen = true; } });   // die Pause zählt nicht als Ruckeln
  const erstes = ctx.naechstesBild();
  await ctx.renderer.setAnimationLoop(takt);
  await erstes;
  meldungWeg();
  window.SIM.ready = true;
}
start().catch(e => {
  console.error(e);
  meldung('Das hat nicht geklappt', ctx.renderer ? 'Beim Aufbau der Szene ist ein Fehler aufgetreten. Lade die Seite neu.'
    : 'Dein Browser stellt hier weder WebGPU noch WebGL 2 bereit. Öffne die Seite in einem aktuellen Chrome oder Safari.');
});
