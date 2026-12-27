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
import * as zellen from './szene/zellen.js';
import * as vorwaermen from './render/vorwaermen.js';
import * as leiste from './ui/leiste.js';
import * as steuerung from './ui/steuerung.js';
import * as karte from './ui/karte.js';
import * as fps from './ui/fps.js';
import * as rundgang from './rundgang.js';
import * as test from './test.js';

// Jedes Modul darf init und update haben, unabhängig vom heutigen Stand. Reihenfolge und Gründe: docs/ARCHITEKTUR.md.
const AUFBAU = [renderer, material, umgebung, balkon, terrasse, moebel, stellvertreter, licht, spiegel, nach, strahlen, zellen, leiste, steuerung, karte, fps, rundgang, test];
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
  bild: { calls: 0, triangles: 0, stufe: 0 },    // Zahlen zum letzten Bild
  laedt: new Set(),                              // was gerade nachgeladen wird; SIM.set wartet darauf
  warteAuf(versprechen) {
    const v = Promise.resolve(versprechen).catch(e => console.error(e)).then(() => { ctx.laedt.delete(v); offen = true; });
    ctx.laedt.add(v);
    return v;
  },
  neuZeichnen() { offen = true; },
  ohneMessung() { stoerung = true; },             // gleich geht etwas auf die Grafikkarte, oder der Hauptfaden rechnet: Die nächsten Bilder sagen nichts über das Tempo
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

function stelleUndZeichne() {
  ctx.camera.position.set(S.x, S.eye, S.z);
  ctx.camera.rotation.set(S.pitch, S.yaw, 0);
  ctx.nach.zeichne();
}
function zeichne() {
  stelleUndZeichne();
  const r = ctx.renderer.info.render;            // die Zähler beginnen mit jedem Bild neu, deshalb gleich ablesen
  ctx.bild = { calls: r.drawCalls, triangles: r.triangles, stufe: ctx.last.stufe };
}

const naechsterTakt = () => new Promise(r => requestAnimationFrame(r));
async function melde(liste) {                    // erst melden, wenn die Grafikkarte fertig und das Bild angezeigt ist
  const b = ctx.renderer.backend;
  if (b.isWebGPUBackend) await b.device.queue.onSubmittedWorkDone();
  await naechsterTakt(); await naechsterTakt();
  liste.forEach(fertig => fertig());
}

// Texturen hochladen und Shader übersetzen ruckelt, sagt aber nichts über das Tempo. Nicht gemessen wird darum nach jedem ctx.ohneMessung(),
// solange Spiegelbild und Strahlen vorbereitet werden und solange beim Start noch laufend etwas eintrifft. Kommt RUHIG lang nichts, ist es das Netz, auf
// das wir warten: Dann zählen die Bilder wieder, sonst hielte eine einzige hängende Datei die Laststufen an.
const RUHIG = 3000;                              // ms
const WAERMT = 25000;                            // ms: Übersetzt der Browser länger, zählen die Bilder trotzdem wieder
let stoerung = false, ladestart = true, waermt = false, gestoert = 0;
function gestoertesBild(jetzt) {
  if (stoerung) { stoerung = false; gestoert = jetzt; return true; }
  if (ladestart && (!ctx.laedt.size || jetzt - gestoert > RUHIG)) ladestart = false;
  return waermt || ladestart;
}

let zuletzt = 0, folge = 0, vorbereitung = null;     // vorbereitung: wartet beim Start auf den nächsten Takt; solange malt die Schleife nichts
function takt() {
  const jetzt = performance.now(), dt = ctx.still ? 0 : Math.min(0.05, (jetzt - zuletzt) / 1000);
  zuletzt = jetzt;
  if (vorbereitung === null && ctx.still && !offen) return;
  if (vorbereitung) { const weiter = vorbereitung; vorbereitung = []; weiter.forEach(fn => fn()); return; }
  JE_BILD.forEach(m => m.update(ctx, dt));
  if (!offen) { folge = 0; return; }
  if (gestoertesBild(jetzt)) renderer.vergissMessung();
  else if (++folge > 1 && !ctx.still) renderer.messe(ctx, dt);                 // nur aufeinanderfolgende Bilder sagen etwas über das Tempo; vor dem Zeichnen, weil eine neue Pixeldichte die Leinwand leert
  offen = false;
  zeichne();
  if (wartende.length) { melde(wartende); wartende = []; }
}

const NAME = 'Balkon und Terrasse';              // wie in index.html
const sag = text => { meldung(NAME, text); return new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };     // der Text steht auf dem Schirm, bevor es weitergeht

async function start() {
  zustand.lade();
  zustand.beiAenderung(ctx.neuZeichnen);
  const stand = renderer.holeStand();            // nach verlorenem Grafikspeicher oder einem Wechsel im Fach «Anzeige»: gleicher Ort, gleiches Licht
  if (stand) { zustand.setze(stand, { merken: false }); ctx.fach = stand.fach; }
  let himmel = [];                               // was die Umgebung beim Start lädt, gehört ins erste Bild; Texturen dürfen später kommen
  for (const m of AUFBAU) {
    if (m === balkon) await sag('Terrasse und Möbel werden aufgebaut.');
    if (m === licht) await sag('Lampen und Schatten werden vorbereitet.');
    const vorher = new Set(ctx.laedt);
    if (m.init) await m.init(ctx);
    if (m === umgebung) himmel = [...ctx.laedt].filter(v => !vorher.has(v));
  }
  const p = stellvertreter.aufFlaeche(S.x, S.z);
  zustand.setze({ x: p[0], z: p[1] }, { merken: false });
  groesse();
  window.addEventListener('resize', groesse);
  window.addEventListener('orientationchange', () => setTimeout(groesse, 250));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderer.vergissMessung(); offen = true; } });   // die Pause zählt nicht als Ruckeln

  vorbereitung = [];
  await ctx.renderer.setAnimationLoop(takt);
  let zuletztGesagt = '';
  // Während der Browser übersetzt, rechnen die Module, was sie vor dem ersten Bild brauchen (Himmelssicht). Zweimal: render/licht.js zeigt das
  // Feuer in seinen ersten zwei Takten auch ausgeschaltet, damit dessen Shader entstehen; das hat hier schon stattgefunden.
  const rechne = () => { for (let i = 0; i < 2; i++) JE_BILD.forEach(m => m.update(ctx, 0)); };
  await vorwaermen.szene(ctx, stelleUndZeichne, () => new Promise(r => vorbereitung.push(r)), rechne, anteil => {
    const text = 'Die Oberflächen werden vorbereitet: ' + Math.round(anteil * 10) * 10 + ' %';
    if (text !== zuletztGesagt) { zuletztGesagt = text; meldung(NAME, text); }
  });
  if (himmel.some(v => ctx.laedt.has(v))) meldung(NAME, 'Der Himmel wird geladen.');
  await Promise.race([Promise.all(himmel), new Promise(r => setTimeout(r, 5000))]);                          // auf langsamem Netz oder ohne die Datei lieber ein schlichter Himmel als kein Bild
  vorbereitung = null;
  gestoert = performance.now(); waermt = true;
  await ctx.naechstesBild();
  meldungWeg();
  // Was noch fehlt, kommt nebenher, eines nach dem anderen: Das Fensterglas spiegelt, sobald dessen Shader übersetzt sind, dann folgen die Strahlen.
  const waerme = arbeit => {
    const ende = () => { clearTimeout(uhr); waermt = false; ctx.ohneMessung(); }, uhr = setTimeout(ende, WAERMT);
    waermt = true;
    return arbeit.finally(ende);
  };
  const geholt = strahlen.hole(ctx);
  const strahle = () => waerme(strahlen.lade(ctx, vorwaermen.strahlen));
  ctx.warteAuf(waerme(vorwaermen.spiegel(ctx)).catch(e => console.error(e)).then(() => geholt).then(da => da ? strahle() : strahlen.spaeter(strahle)));      // zu spät: Der Start ist zu Ende, sie kommen von selbst dazu
  window.SIM.ready = true;
}
start().catch(e => {
  console.error(e);
  if (!ctx.renderer) zustand.setze({ renderer: '' });                     // lag es an der gespeicherten Wahl, beginnt das nächste Laden ohne sie
  renderer.meldungMitKnopf('Das hat nicht geklappt', ctx.renderer ? 'Beim Aufbau der Szene ist ein Fehler aufgetreten.'
    : 'Dein Browser stellt hier weder WebGPU noch WebGL 2 bereit. Öffne die Seite in einem aktuellen Chrome oder Safari.');
});
