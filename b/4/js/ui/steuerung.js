// Gehen und Umschauen: Steuerkreis, Wischen im Bild, Tastatur, dazu der Hinweis am Anfang.
//   ctx.eingabe = { letzterBlick, hinweisWeg(teil) }   letzterBlick: performance.now() der letzten Drehung von Hand
import { S, setze } from '../zustand.js';
import { TEMPO } from '../masse.js';
import { schritt } from '../szene/stellvertreter.js';
import { $, clamp } from '../helfer.js';

const JR = 36;                                   // Weg des Knopfs im Steuerkreis, px
const TASTEN = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'tl', KeyE: 'tr' };
const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 }, keys = { up: 0, down: 0, left: 0, right: 0, tl: 0, tr: 0 };

export function init(ctx) {
  ctx.eingabe = { letzterBlick: -1e9, hinweisWeg };
  steuerkreis();
  blick(ctx);
  document.addEventListener('contextmenu', e => e.preventDefault());      // langes Drücken öffnet nirgends ein Menü
  window.addEventListener('keydown', e => { const k = TASTEN[e.code]; if (k && e.target.tagName !== 'INPUT') { keys[k] = 1; hinweisWeg(); e.preventDefault(); } });
  window.addEventListener('keyup', e => { const k = TASTEN[e.code]; if (k) keys[k] = 0; });
  window.addEventListener('blur', tastenLos);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { joyEnde(); tastenLos(); } });   // nichts bleibt gedrückt
  hinweisUhr = setTimeout(hinweisWeg, 9000);
}

export function update(ctx, dt) {
  const mx = clamp(joy.x + keys.right - keys.left, -1, 1), my = clamp(joy.y + keys.down - keys.up, -1, 1), mag = Math.hypot(mx, my);
  if (mag > 0.12) {
    if (ctx.rundgang) ctx.rundgang.setze(false);                          // wer selbst geht, beendet den Rundgang
    const v = TEMPO * Math.min(1, mag) / mag * dt, s = Math.sin(S.yaw), c = Math.cos(S.yaw);
    const p = schritt(S.x, S.z, S.x + (s * my + c * mx) * v, S.z + (c * my - s * mx) * v);    // vorwärts = (−sin, −cos), rechts = (cos, −sin)
    setze({ x: p[0], z: p[1] });
  }
  if (keys.tl || keys.tr) { setze({ yaw: S.yaw + (keys.tl - keys.tr) * 1.5 * dt }); ctx.eingabe.letzterBlick = performance.now(); }
}

function tastenLos() { for (const k in keys) keys[k] = 0; }

function joyEnde(e) {
  if (e && e.pointerId !== joy.id) return;       // ohne Ereignis: sicher loslassen (Seite verdeckt)
  joy.id = null; joy.x = joy.y = 0; $('knob').style.transform = '';
}
function steuerkreis() {
  const el = $('joy'), knob = $('knob');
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
    const r = el.getBoundingClientRect(); joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2;
    bewege(e); hinweisWeg('hWalk'); e.preventDefault();
  });
  el.addEventListener('pointermove', e => { if (e.pointerId === joy.id) bewege(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, joyEnde));
}

function blick(ctx) {                            // jeder Finger im Bild darf den Blick führen
  const finger = {}, el = ctx.canvas;
  el.addEventListener('pointerdown', e => {
    finger[e.pointerId] = [e.clientX, e.clientY];
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* Zeiger schon weg */ }
  });
  el.addEventListener('pointermove', e => {
    const p = finger[e.pointerId];
    if (!p) return;
    const k = 0.0042 * ctx.camera.fov / 75;      // wischen zieht die Szene mit, wie in Street View
    setze({ yaw: S.yaw + (e.clientX - p[0]) * k, pitch: clamp(S.pitch + (e.clientY - p[1]) * k, -1.25, 1.25) });
    p[0] = e.clientX; p[1] = e.clientY; ctx.eingabe.letzterBlick = performance.now();
    hinweisWeg('hLook');
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, e => { delete finger[e.pointerId]; }));
}

let hinweisUhr = 0;
function hinweisWeg(teil) {                      // mit Angabe verschwindet nur die Zeile, die man gerade ausprobiert hat
  if (teil) { $(teil).hidden = true; if (!$('hWalk').hidden || !$('hLook').hidden) return; }
  clearTimeout(hinweisUhr); $('hint').classList.add('gone');
}
