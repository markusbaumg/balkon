// Himmel aus dem Panorama (assets/hdri): sichtbarer Himmel und Umgebungslicht aus derselben Datei.
// Die untere Hälfte der Aufnahme (Strasse, Felder) und ihre Baumreihe am Horizont sind nie zu sehen: Beim Laden wird je Bildspalte
// der Himmel über der Aufnahme bis auf den Horizont heruntergezogen und darunter eine ruhige Bodenfarbe eingesetzt. Den Horizont
// zeichnet umgebung/gelaende.js. Beide Himmel laufen durch dieselben Knoten; ein Wechsel übersetzt keinen Shader.
import * as THREE from 'three/webgpu';
import { backgroundRotation, equirectUV, mix, normalWorldGeometry, pmremTexture, texture, uniform } from 'three/tsl';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { S } from '../../zustand.js';
import { clamp, lerp, smooth } from '../../helfer.js';
import * as render from '../../render/renderer.js';

const ABEND = { glut: true, url: new URL('../../../hdri/blaue-stunde.hdr', import.meta.url).href, drehung: 217 };
const TAG = { url: new URL('../../../hdri/tag.hdr', import.meta.url).href, drehung: 216 };
const TAG_CD = 4000;                             // mittlere Leuchtdichte des Tageshimmels in cd/m²
const ABEND_CD = [3.2, 1.2, 0.035];                 // mittlere Leuchtdichte bei «Draussen» 0, 0,5 und 1
export const BODEN = 0.15;                       // Reflexion des Geländes: so viel vom Himmelslicht kommt von unten zurück
const GRAU = 0.2;                              // so viel Farbe nimmt der Weissabgleich dem Blau: eine Kamera zeigt den Himmel nie so satt
const GLUT = [1.25, 0.66, 0.24];                  // Abendglut am Westhorizont nachgefärbt; in der Aufnahme liegt sie zum Teil unter der Baumreihe
const HELL = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// Licht auf senkrechte und waagrechte Flächen der Umgebung in cd/m² (Leuchtdichte einer weissen, matten Fläche).
export const licht = { oben: uniform(new THREE.Color()), west: uniform(new THREE.Color()), ost: uniform(new THREE.Color()), sued: uniform(new THREE.Color()), nord: uniform(new THREE.Color()), dunst: uniform(new THREE.Color()) };

const nachtfarbe = uniform(new THREE.Color()), nacht = uniform(0);         // zur Nacht hin verblassen Glut und Wolken zu gleichmässigem Dunkelblau
let abend = null, tag = null, aktiv = null, bildKnoten, lichtKnoten, laden = null;

// Mittlere Leuchtdichte des Himmels bei t = S.night in cd/m². Zwischen den Stützen gleichmässig in Blenden.
export function leuchtdichte(t) {
  const i = t < 0.5 ? 0 : 1, u = clamp(t * 2 - i, 0, 1);
  return Math.exp(lerp(Math.log(ABEND_CD[i]), Math.log(ABEND_CD[i + 1]), u));
}

export function init(ctx) {
  const leer = platzhalter();
  aktiv = abend = leer;
  bildKnoten = texture(leer.bild, equirectUV(backgroundRotation.mul(normalWorldGeometry)));
  lichtKnoten = pmremTexture(leer.bild);
  ctx.scene.backgroundNode = mix(bildKnoten.rgb, nachtfarbe, nacht);
  ctx.scene.environmentNode = lichtKnoten;
  einsetzen(ctx, leer);
  ctx.warteAuf(lade(ABEND).then(h => { abend = h; waehle(ctx); }));
}

// Nach jeder Änderung von S.scene: «tag» lädt beim ersten Mal seinen eigenen Himmel, alles andere nimmt den Abendhimmel.
export function waehle(ctx) {
  if (S.scene === 'tag' && !tag) {
    if (!laden) laden = ctx.warteAuf(lade(TAG).then(h => { tag = h; waehle(ctx); }, e => { laden = null; throw e; }));
  }
  const soll = S.scene === 'tag' && tag ? tag : abend;
  if (soll !== aktiv) einsetzen(ctx, soll);
  helligkeit(ctx);
  ctx.neuZeichnen();
}

function einsetzen(ctx, h) {
  aktiv = h;
  nachtfarbe.value.setRGB(...h.licht.oben);
  bildKnoten.value = h.bild; lichtKnoten.value = h.bild;
  const w = THREE.MathUtils.degToRad(h.drehung);
  ctx.scene.backgroundRotation.y = w; ctx.scene.environmentRotation.y = w;
}

// Anteil Tag (0 bis 1). Läuft mit der Belichtung mit, die render/renderer.js beim Szenenwechsel überblendet: Sonst stünde
// der Tageshimmel einen Moment lang in der Belichtung der Nacht und das Bild würde weiss.
function anteilTag(ctx) {
  const ziel = S.scene === 'tag' ? 1 : 0, b = render.BELICHTUNG || {}, jetzt = ctx.renderer.toneMappingExposure;
  if (ctx.still || !(b.tag > 0) || !(b.standard > 0) || b.tag === b.standard || !(jetzt > 0)) return ziel;
  return clamp(Math.log(jetzt / b.standard) / Math.log(b.tag / b.standard), 0, 1);
}

let zuletzt = -1;
// Setzt die Helligkeit; true, wenn sie sich geändert hat.
export function helligkeit(ctx) {
  const a = anteilTag(ctx), cd = Math.exp(lerp(Math.log(leuchtdichte(S.night)), Math.log(TAG_CD), a)), k = cd / aktiv.mittel;
  if (k === zuletzt) return false;
  zuletzt = k;
  nacht.value = 0.85 * smooth(0.55, 1, S.night) * (1 - a);
  ctx.scene.backgroundIntensity = ctx.scene.environmentIntensity = k;
  for (const n in licht) {                       // Farbe verblasst mit dem Himmel zu Dunkelblau, die Helligkeit bleibt
    const f = aktiv.licht[n], h = HELL(f) / HELL(aktiv.licht.oben);
    licht[n].value.setRGB(...f.map((v, i) => lerp(v, aktiv.licht.oben[i] * h, nacht.value))).multiplyScalar(k);
  }
  return true;
}

async function lade(quelle) {
  const bild = await new HDRLoader().loadAsync(quelle.url);
  return { bild, drehung: quelle.drehung, ...bearbeite(bild, quelle.drehung, quelle.glut) };
}

function platzhalter() {                         // bis die Datei da ist, und wenn sie fehlt: gleichmässiges Blau
  const w = 64, h = 32, d = new Uint16Array(w * h * 4), f = v => THREE.DataUtils.toHalfFloat(v);
  for (let i = 0; i < w * h; i++) d.set([f(0.5), f(0.85), f(1.7), f(1)], i * 4);
  const bild = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  bild.minFilter = bild.magFilter = THREE.LinearFilter; bild.flipY = true; bild.needsUpdate = true;
  return { bild, drehung: 217, ...bearbeite(bild, 217) };
}

// Verändert die Bilddaten an Ort und Stelle (Zeile 0 = Zenit) und misst dabei Mittelwert und Licht je Himmelsrichtung.
function bearbeite(bild, drehung, glut) {
  const { width: w, height: h, data: d } = bild.image, mitte = h / 2, lese = THREE.DataUtils.fromHalfFloat, halb = THREE.DataUtils.toHalfFloat;
  const roh = new Float32Array(w * mitte * 3), L = new Float32Array(w * mitte);
  for (let i = 0; i < w * mitte; i++) {
    for (let k = 0; k < 3; k++) roh[i * 3 + k] = lese(d[i * 4 + k]);
    L[i] = HELL([roh[i * 3], roh[i * 3 + 1], roh[i * 3 + 2]]);
    for (let k = 0; k < 3; k++) roh[i * 3 + k] = lerp(roh[i * 3 + k], L[i], GRAU);
  }
  // Je Spalte die oberste dunkle Zeile suchen: Dort enden Bäume und Hügel der Aufnahme.
  let dunkel = Infinity;
  for (let i = 0; i < w * Math.round(h / 6); i++) dunkel = Math.min(dunkel, L[i]);
  dunkel *= 0.6;
  const rand = new Float32Array(w), oben = Math.round(mitte * 0.8);
  for (let x = 0; x < w; x++) { rand[x] = mitte - 1; for (let y = oben; y < mitte; y++) if (L[y * w + x] < dunkel) { rand[x] = y; break; } }
  const um = Math.round(w / 40), hoch = rand.map((_, x) => { let m = mitte; for (let j = -um; j <= um; j++) m = Math.min(m, rand[(x + j + w) % w]); return m; });
  const start = hoch.map((_, x) => { let s = 0; for (let j = -um; j <= um; j++) s += hoch[(x + j + w) % w]; return s / (2 * um + 1) - h / 180 * 1.2; });

  const neu = new Float32Array(w * mitte * 3), mw = [0, 0, 0]; let gewicht = 0;
  for (let y = 0; y < mitte; y++) {
    const sin = Math.sin((y + 0.5) / h * Math.PI);
    const tief = Math.exp(-(90 - (y + 0.5) / h * 180) / 10);                                                 // klingt mit der Höhe ab
    for (let x = 0; x < w; x++) {
      const zumWest = Math.cos(((x + 0.5) / w - drehung / 360) * 2 * Math.PI), g = glut ? tief * Math.pow(Math.max(0, zumWest), 2.5) : 0;
      const q = y / (mitte - 1) * start[x], y0 = Math.floor(q), f = q - y0, a = (y0 * w + x) * 3, b = a + w * 3;
      for (let k = 0; k < 3; k++) { const v = (roh[a + k] * (1 - f) + roh[b + k] * f) * lerp(1, GLUT[k], g); neu[(y * w + x) * 3 + k] = v; mw[k] += v * sin; }
      gewicht += sin;
    }
  }
  // Die Sonne kappen: 4000 cd/m² im Mittel, das Bild rechnet mit halber Genauigkeit und endet bei 65504.
  const grenze = HELL(mw) / gewicht * 12;
  const seiten = { oben: [0, 1, 0], west: [-1, 0, 0], ost: [1, 0, 0], sued: [0, 0, 1], nord: [0, 0, -1] }, E = {}, dunst = [0, 0, 0];
  for (const n in seiten) E[n] = [0, 0, 0];
  const summe = [0, 0, 0], w0 = THREE.MathUtils.degToRad(drehung), dW = 2 * Math.PI / w * Math.PI / h; let g2 = 0;
  for (let y = 0; y < mitte; y++) {
    const phi = Math.PI / 2 - (y + 0.5) / h * Math.PI, c = Math.cos(phi), s = Math.sin(phi);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3, l = HELL([neu[i], neu[i + 1], neu[i + 2]]), kappe = l > grenze ? grenze / l : 1;
      const az = ((x + 0.5) / w - 0.5) * 2 * Math.PI - w0, r = [c * Math.cos(az), s, c * Math.sin(az)];
      for (let k = 0; k < 3; k++) {
        const v = neu[i + k] *= kappe;
        summe[k] += v * c;
        for (const n in seiten) { const m = seiten[n], cos = r[0] * m[0] + r[1] * m[1] + r[2] * m[2]; if (cos > 0) E[n][k] += v * cos * c * dW / Math.PI; }
        if (y >= mitte - 8) dunst[k] += v / (8 * w);
        d[(y * w + x) * 4 + k] = halb(v);
      }
      g2 += c;
    }
  }
  const boden = E.oben.map(v => v * BODEN);
  for (const n of ['west', 'ost', 'sued', 'nord']) E[n] = E[n].map((v, k) => v + boden[k] / 2);
  for (let i = w * mitte; i < w * h; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] = halb(boden[k]);
  bild.wrapS = THREE.RepeatWrapping;
  bild.mapping = THREE.EquirectangularReflectionMapping;
  bild.needsUpdate = true;
  // Dunst so hell wie der Horizont, aber halb in der Farbe des übrigen Himmels: Sonst färbt die Abendglut auch die Hügel im Norden rot
  const hell = HELL(dunst) / HELL(E.oben);
  return { mittel: HELL(summe) / g2, licht: { ...E, dunst: E.oben.map(v => v * hell) } };
}
