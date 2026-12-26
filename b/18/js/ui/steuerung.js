// Gehen und Umschauen: Steuerkreis, Wischen im Bild, Tastatur (mit gehaltener Umschalttaste rennt man), Ziel aus der Karte, Augenhöhe,
// dazu der Hinweis am Anfang.
//   ctx.eingabe = { letzterBlick, hinweisWeg(teil), geheZu(x, z, rundgang), halt(), ziel }
//     letzterBlick: performance.now() der letzten Drehung von Hand; ziel: [x, z], solange man zu einem Ziel geht, sonst null
//     geheZu: beendet den Rundgang, ausser er schickt einen selbst los (rundgang = true)
import { S, setze } from '../zustand.js';
import { AUGE, TEMPO } from '../masse.js';
import { bodenY, schritt } from '../szene/stellvertreter.js';
import { suche } from './weg.js';
import * as zurueck from './zurueck.js';
import { $, angDiff, clamp } from '../helfer.js';

const JR = 36, TOT = 0.12;                       // Weg des Knopfs im Steuerkreis in px; Anteil davon um die Mitte, der noch nichts bewirkt
const RENNEN = 2.5;                              // so viel schneller geht man mit gehaltener Umschalttaste: 3,75 m/s
const TASTEN = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'tl', KeyE: 'tr' };
const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 }, keys = { up: 0, down: 0, left: 0, right: 0, tl: 0, tr: 0 };
let rennt = false;                               // Umschalttaste gehalten
const tempo = () => TEMPO * (rennt ? RENNEN : 1);

export function init(ctx) {
  ctx.eingabe = {
    letzterBlick: -1e9, hinweisWeg,
    get ziel() { return gang && gang.ziel; },
    geheZu(x, z, rundgang) {
      const punkte = suche(S.x, S.z, x, z);
      if (!rundgang) ctx.rundgang.setze(false);
      hinweisWeg();
      gang = punkte.length ? { punkte, ziel: punkte[punkte.length - 1], tempo: 0, steckt: 0 } : null;
    },
    halt() { gang = null; }
  };
  steuerkreis();
  blick(ctx);
  zurueck.init(ctx);
  // Langes Drücken öffnet kein Menü, ausser im Ergebnistext der Messung: Dort ist es der Weg zum Kopieren
  document.addEventListener('contextmenu', e => { if (!(e.target instanceof Element && e.target.closest('textarea'))) e.preventDefault(); });
  window.addEventListener('keydown', e => {
    rennt = e.shiftKey;
    if (e.key === 'Escape' && !document.body.classList.contains('karte-gross')) ctx.rundgang.setze(false);                // bei grosser Karte schliesst Esc die Karte (ui/karte.js)
    if (e.metaKey || e.ctrlKey || e.altKey) { tastenLos(); return; }      // Kürzel des Browsers; mit Cmd fehlt zudem das Loslassen der Buchstaben
    const k = TASTEN[e.code];
    if (!k || e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return;           // an einem Regler gehören nur die Pfeile dem Regler
    keys[k] = 1; gelernt(); hinweisWeg(); e.preventDefault();
  });
  window.addEventListener('keyup', e => { rennt = e.shiftKey; const k = TASTEN[e.code]; if (k) keys[k] = 0; });
  window.addEventListener('blur', tastenLos);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { joyEnde(); tastenLos(); } });   // nichts bleibt gedrückt
  hinweisZeigen();
}

export function update(ctx, dt) {
  const mx = clamp(joy.x + keys.right - keys.left, -1, 1), my = clamp(joy.y + keys.down - keys.up, -1, 1), mag = Math.hypot(mx, my);
  if (mag > TOT) {
    ctx.rundgang.setze(false); gang = null;                               // wer selbst geht, beendet den Rundgang und den Weg aus der Karte
    // vom Rand der toten Zone an stetig schneller, damit ein kleiner Ausschlag langsam geht
    const v = tempo() * Math.min(1, (mag - TOT) / (1 - TOT)) / mag * dt, s = Math.sin(S.yaw), c = Math.cos(S.yaw);
    const p = schritt(S.x, S.z, S.x + (s * my + c * mx) * v, S.z + (c * my - s * mx) * v);    // vorwärts = (−sin, −cos), rechts = (cos, −sin)
    setze({ x: p[0], z: p[1] });
  } else if (gang && dt) gehe(ctx, dt);
  if (keys.tl || keys.tr) { setze({ yaw: S.yaw + (keys.tl - keys.tr) * 1.5 * dt }); ctx.eingabe.letzterBlick = performance.now(); }
  augenhoehe(dt);
}

/* Weg aus der Karte: Punkt für Punkt durch schritt(). Kommt man eine halbe Sekunde kaum vorwärts, ist Schluss. */
let gang = null;                                 // { punkte, ziel, tempo, steckt }
function gehe(ctx, dt) {
  let dx = gang.punkte[0][0] - S.x, dz = gang.punkte[0][1] - S.z, d = Math.hypot(dx, dz);
  if (d < 0.06) {
    gang.punkte.shift();
    if (!gang.punkte.length) { gang = null; return; }
    dx = gang.punkte[0][0] - S.x; dz = gang.punkte[0][1] - S.z; d = Math.hypot(dx, dz) || 1e-6;
  }
  const letzter = gang.punkte.length === 1;
  gang.tempo = Math.min(tempo(), gang.tempo + 3 * dt * (rennt ? RENNEN : 1), letzter ? 0.25 + 1.8 * d : tempo());      // sanft los, sanft an
  const v = Math.min(d, gang.tempo * dt), p = schritt(S.x, S.z, S.x + dx / d * v, S.z + dz / d * v);
  gang.steckt = Math.hypot(p[0] - S.x, p[1] - S.z) < 0.2 * v ? gang.steckt + dt : 0;
  const neu = { x: p[0], z: p[1] };
  if (!ctx.reduziert && (!letzter || d > 0.6) && performance.now() - ctx.eingabe.letzterBlick > 3500) {      // Blick in Gehrichtung, solange niemand wischt
    const w = angDiff(Math.atan2(-dx, -dz), S.yaw);
    neu.yaw = S.yaw + clamp(w * Math.min(1, 2.5 * dt), -1.4 * dt, 1.4 * dt);
  }
  setze(neu);
  if (gang.steckt > 0.5) gang = null;
}

/* Augenhöhe weich über dem Boden, bei jeder Art zu gehen. Ruht, solange man steht: Eine von Hand gesetzte Höhe (SIM.set) bleibt. */
let ortX = NaN, ortZ = NaN, folgt = false;
function augenhoehe(dt) {
  if (S.x !== ortX || S.z !== ortZ) { ortX = S.x; ortZ = S.z; folgt = true; }
  if (!folgt || !dt) return;
  const soll = AUGE + bodenY(S.x, S.z), weg = soll - S.eye;
  if (Math.abs(weg) < 0.001) folgt = false;
  setze({ eye: folgt ? S.eye + weg * Math.min(1, 5 * dt) : soll });
}

function tastenLos() { for (const k in keys) keys[k] = 0; rennt = false; }

function joyEnde(e) {
  if (e && e.pointerId !== joy.id) return;       // ohne Ereignis: sicher loslassen (Seite verdeckt)
  joy.id = null; joy.x = joy.y = 0; $('knob').style.transform = '';
}
function steuerkreis() {
  const el = $('joy'), knob = $('knob');
  const mitte = () => { const r = el.getBoundingClientRect(); joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2; };
  window.addEventListener('resize', mitte);      // Handy gedreht, während der Finger liegt
  const bewege = e => {
    let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy;
    const d = Math.hypot(dx, dy);
    if (d > JR) { dx *= JR / d; dy *= JR / d; }
    joy.x = dx / JR; joy.y = dy / JR;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  };
  el.addEventListener('pointerdown', e => {
    joy.id = e.pointerId;                        // der neuste Finger übernimmt, so bleibt der Kreis nie tot
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* Zeiger schon weg */ }
    mitte(); bewege(e); hinweisWeg('hWalk'); e.preventDefault();
  });
  el.addEventListener('pointermove', e => { if (e.pointerId === joy.id) bewege(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, joyEnde));
}

function blick(ctx) {                            // jeder Finger im Bild führt den Blick; zwei Finger zählen zusammen wie einer
  const finger = {}, el = ctx.canvas;
  el.addEventListener('pointerdown', e => {
    finger[e.pointerId] = [e.clientX, e.clientY];
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* Zeiger schon weg */ }
  });
  el.addEventListener('pointermove', e => {
    const p = finger[e.pointerId];
    if (!p) return;
    const k = 0.0042 * ctx.camera.fov / 75 / Object.keys(finger).length;                   // wischen zieht die Szene mit, wie in Street View
    setze({ yaw: S.yaw + (e.clientX - p[0]) * k, pitch: clamp(S.pitch + (e.clientY - p[1]) * k, -1.25, 1.25) });
    p[0] = e.clientX; p[1] = e.clientY; ctx.eingabe.letzterBlick = performance.now();
    hinweisWeg('hLook');
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, e => { delete finger[e.pointerId]; }));
}

// Der Hinweis kommt nur, bis jemand zum ersten Mal gegangen ist oder sich umgeschaut hat; danach nie mehr, auch nicht beim nächsten Öffnen.
const GELERNT = 'balkon-hinweis';
let hinweisUhr = 0, hinweisNoetig = true;
try { hinweisNoetig = !localStorage.getItem(GELERNT); } catch (e) { /* gesperrter Speicher: Hinweis zeigen */ }
function gelernt() { try { localStorage.setItem(GELERNT, '1'); } catch (e) { /* gesperrter Speicher */ } }
function hinweisZeigen() {                       // erst wenn die Ladeanzeige weg ist, sonst liegen die beiden Texte übereinander
  const zeige = () => {
    if (!$('load').classList.contains('gone')) return false;
    if (hinweisNoetig) { $('hint').classList.remove('gone'); hinweisUhr = setTimeout(hinweisWeg, 9000); }
    return true;
  };
  if (zeige()) return;
  const beobachter = new MutationObserver(() => { if (zeige()) beobachter.disconnect(); });
  beobachter.observe($('load'), { attributes: true, attributeFilter: ['class'] });
}
function hinweisWeg(teil) {                      // mit Angabe verschwindet nur die Zeile, die man gerade ausprobiert hat
  if (teil) { gelernt(); $(teil).hidden = true; if (!$('hWalk').hidden || !$('hLook').hidden) return; }
  hinweisNoetig = false; clearTimeout(hinweisUhr); $('hint').classList.add('gone');
}
