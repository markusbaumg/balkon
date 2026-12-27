// Himmel aus dem Panorama (assets/hdri): sichtbarer Himmel und Umgebungslicht aus derselben Datei.
// Die untere Hälfte der Aufnahme (Strasse, Felder) und ihre Baumreihe am Horizont sind nie zu sehen: Beim Laden wird je Bildspalte
// der Himmel über der Aufnahme bis auf den Horizont heruntergezogen und darunter eine ruhige Bodenfarbe eingesetzt. Den Horizont
// zeichnet umgebung/gelaende.js. Alle drei Himmel laufen durch dieselben Knoten; ein Wechsel übersetzt keinen Shader.
import * as THREE from 'three/webgpu';
import { backgroundRotation, equirectUV, float, mix, normalWorldGeometry, pmremTexture, texture, uniform, vec3 } from 'three/tsl';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { S } from '../../zustand.js';
import { SONNE } from '../../lichtquellen.js';
import { clamp, holeDatei, lerp, smooth } from '../../helfer.js';
import * as render from '../../render/renderer.js';

// Jeder Himmel wird beim Laden in zwei Bilder zerlegt, beide mit mittlerer Leuchtdichte 1:
//   bild    was man sieht.  satt: Sättigung (AgX und Kamera bleichen sonst aus), warm: dieselbe für warme Töne, sonst werden Wolken um die Sonne rosa, gruen: Anteil Grün im Blau, kurve: unter 1 staucht sie den Bereich um die Sonne
//   umlicht was beleuchtet. grau: so viel Farbe nimmt der Weissabgleich, sonne: tiefe Sonne als weicher Fleck (Farbe, Stärke), kappe: heller als so viele Mittelwerte wird nichts
//   scheibe Sonne und ihr Schein dort ins Bild gezeichnet, wo das Licht herkommt: In der Aufnahme steht sie hinter Dunst, und nichts zeigte, was die langen Schatten wirft
//   rein    Aufnahme ohne Landschaft: Nichts wird heruntergezogen, sonst sänke die Sonne um gut ein Grad
const ABEND = { name: 'Abendhimmel', glut: true, url: new URL('../../../hdri/blaue-stunde.hdr', import.meta.url).href, drehung: 217, satt: 1.15, kurve: 0.9, grau: 0.32 };
const TAG = { name: 'Tageshimmel', url: new URL('../../../hdri/tag.hdr', import.meta.url).href, drehung: 216, satt: 3, warm: 0.15, gruen: 0.92, kurve: 0.5, grau: 0.85, sonne: [10, 9, 7.2] };
// Szene «abendsonne»: Hier ist die Sonne ein eigenes Licht (render/sonne.js). Der Himmel bekommt darum keinen Fleck, und ihre Scheibe ist gekappt, sonst zählte sie
// doppelt. In der Aufnahme steht sie bei 216,0°; gedreht liegt sie dort, wo das Licht herkommt.
const ABENDSONNE = { name: 'Himmel der Abendsonne', rein: true, url: new URL('../../../hdri/abendsonne.hdr', import.meta.url).href, drehung: 216 + SONNE.azimut, satt: 2.8, warm: 1.4, gruen: 0.76, kurve: 0.6, grau: 0.1, kappe: 6, scheibe: true };
const EIGENE = { tag: TAG, abendsonne: ABENDSONNE };   // Szenen mit eigenem Himmel; alle anderen nehmen den Abendhimmel
const quelleVon = szene => EIGENE[szene] || ABEND;
export const mitSonne = szene => szene in EIGENE;    // Sterne, Stadt und Fenster sind dann aus
// Mittlere Leuchtdichte in cd/m², Bild und Licht getrennt: Ein Foto zeigt den Himmel dunkler, als er die Flächen beleuchtet, sonst wäre er weiss.
const TAG_CD = { bild: 560, licht: 2300 }, SONNE_CD = { bild: 800, licht: 900 };
const ABEND_CD = { bild: [1.9, 0.32, 0.028], licht: [2.8, 0.62, 0.35] };       // bei «Draussen» 0, 0,5 und 1; dazwischen gleichmässig in Blenden
export const BODEN = 0.15;                       // Reflexion des Geländes: so viel vom Himmelslicht kommt von unten zurück
const GLUT = [1.35, 0.62, 0.2];                  // Abendglut am Westhorizont nachgefärbt; in der Aufnahme liegt sie zum Teil unter der Baumreihe
const SCHEIN = [[25, 0.6], [5, 1.6], [1.4, 6]];  // Sonnenscheibe, Hof und weiter Schein: Helligkeit (Mittel des Himmels = 1) und Grösse in Grad. Ein Bildpunkt misst 0,35 Grad: Heller oder steiler gezeichnet wird die Scheibe viereckig
const STADT = [1.5, 1.25, 1.1];                  // Nachthimmel am Horizont, mal Farbe im Zenit: Schein der Stadt, heller und weniger blau
const HELL = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// Licht auf senkrechte und waagrechte Flächen der Umgebung in cd/m² (Leuchtdichte einer weissen, matten Fläche).
export const licht = { oben: uniform(new THREE.Color()), west: uniform(new THREE.Color()), ost: uniform(new THREE.Color()), sued: uniform(new THREE.Color()), nord: uniform(new THREE.Color()), dunst: uniform(new THREE.Color()) };
export const innenlicht = uniform(new THREE.Color());       // Himmelslicht von Süden ohne Sonne: der Rest Licht im Zimmer hinter dem Fensterglas (render/spiegel.js)
// Beleuchtungsstärke der Sonne in lx, quer zum Strahl; 0 ausser in «abendsonne» und während ihrer Blenden. render/sonne.js liest sie in jedem Bild
export const sonnenlicht = { lux: 0 };
const NORMALEN = { oben: [0, 1, 0], west: [-1, 0, 0], ost: [1, 0, 0], sued: [0, 0, 1], nord: [0, 0, -1] };

// Auf dem Balkonstreifen: Licht im Mittel der vier Seiten, geteilt durch das der eigenen Seite (West, Ost, Süd, Nord). Wirkung in himmelssicht.js
export const ausgleich = uniform(new THREE.Vector4(1, 1, 1, 1)), suedfarbe = uniform(new THREE.Vector3(1, 1, 1));       // dazu die Farbe des Südhimmels bei Helligkeit 1

const NISCHE = [1.15, 1.25, 1.4, 1.25];          // was die hellen Flächen im Streifen einander noch zuwerfen; an den Fotos w02, w16 und w17 abgeglichen (Fassade zu Boden, Trennwand zu Fassade)

// Kamera am Tag: Schatten sind aufgehellt. Hochzahl auf die Himmelssicht, 1 = unverändert; Wirkung in himmelssicht.js
export const schatten = uniform(1);
const SCHATTEN_TAG = 0.4, SCHATTEN_ABEND = 0.7, SCHATTEN_SONNE = 0.6;
const nachtfarbe = uniform(new THREE.Color()), nacht = uniform(0);         // zur Nacht hin verblassen Glut und Wolken zu gleichmässigem Dunkelblau
let leer = null, aktiv = null, bildKnoten, lichtKnoten;

// Mittlere Leuchtdichte bei t = S.night in cd/m², gleichmässig in Blenden zwischen den Stützen.
function stufe(stuetzen, t) {
  const i = t < 0.5 ? 0 : 1, u = clamp(t * 2 - i, 0, 1);
  return Math.exp(lerp(Math.log(stuetzen[i]), Math.log(stuetzen[i + 1]), u));
}

export function init(ctx) {
  aktiv = leer = platzhalter();
  bildKnoten = texture(leer.bild, equirectUV(backgroundRotation.mul(normalWorldGeometry)));
  lichtKnoten = pmremTexture(leer.umlicht);
  ctx.scene.backgroundNode = mix(bildKnoten.rgb, mix(nachtfarbe.mul(vec3(...STADT)), nachtfarbe, float(normalWorldGeometry.y).clamp(0, 1).pow(0.45)), nacht);
  ctx.scene.environmentNode = lichtKnoten;
  einsetzen(ctx, leer);
  // Verspricht true, sobald der Himmel dieser Szene («tag» oder «abendsonne») geladen und aufbereitet ist, oder false, wenn alle Versuche gescheitert sind. Lädt ihn wenn nötig.
  ctx.himmelTag = (szene = 'tag') => { const q = quelleVon(szene); q.verlangt = true; return besorge(ctx, q); };
  // Beginnt die Seite mit einer solchen Szene (gemerkt), laden beide Himmel nebeneinander, und das erste Bild wartet auf beide.
  if (mitSonne(S.scene)) besorge(ctx, quelleVon(S.scene));
  besorge(ctx, ABEND);
  window.addEventListener('online', () => { for (const n in EIGENE) if (S.scene === n || EIGENE[n].runde) besorge(ctx, EIGENE[n]); besorge(ctx, ABEND); });
}

// Sorgt dafür, dass ein Himmel da ist. Scheitert das Laden, bleibt der bisherige stehen, und es folgen weitere Versuche: nach den PAUSEN, sobald
// das Netz zurück ist oder wenn jemand den Himmel nochmals verlangt. Angemeldet (warteAuf) ist nur das Laden, nicht die Pause dazwischen:
// SIM.set und die Messung sollen nicht auf ein Netz warten, das vielleicht nie kommt.
const PAUSEN = [3000, 10000, 30000];             // ms
const GRIFF = 300;                               // ms: Was so kurz nach dem Scheitern nochmals fragt, gehört zum selben Griff
function besorge(ctx, quelle) {
  if (quelle.himmel) return Promise.resolve(true);
  if (quelle.wecke && performance.now() - quelle.seit > GRIFF) quelle.wecke();   // ein neuer Anlass kürzt die Pause ab; derselbe Griff (Rundgang und Szenenwechsel zugleich) verbraucht keinen Versuch
  if (!quelle.runde) quelle.runde = versuche(ctx, quelle).finally(() => { quelle.runde = null; quelle.verlangt = false; });
  return quelle.runde;
}
async function versuche(ctx, quelle) {
  for (let n = 0; ; n++) {
    await ctx.warteAuf(lade(ctx, quelle).then(h => { quelle.himmel = h; zeige(ctx); }).catch(e => console.warn(quelle.name + ' fehlt, der bisherige Himmel bleibt.', e)));
    if (quelle.himmel) return true;
    if (n === PAUSEN.length) return false;
    await new Promise(weiter => { quelle.wecke = weiter; quelle.seit = performance.now(); setTimeout(weiter, PAUSEN[n]); });
    quelle.wecke = null;
    if (quelle !== ABEND && quelleVon(S.scene) !== quelle && !quelle.verlangt) return false;                               // niemand will ihn mehr
  }
}

// Nach jeder Änderung von S.scene: «tag» und «abendsonne» laden beim ersten Mal ihren eigenen Himmel, alles andere nimmt den Abendhimmel.
export function waehle(ctx) {
  besorge(ctx, quelleVon(S.scene));                          // auch der Abendhimmel kann noch fehlen: Der Wechsel ist ein weiterer Anlass, ihn zu holen
  zeige(ctx);
}
function zeige(ctx) {
  const soll = quelleVon(S.scene).himmel || ABEND.himmel || leer;
  if (soll !== aktiv) { einsetzen(ctx, soll); ctx.ohneMessung(); }
  merkeWechsel(ctx);
  helligkeit(ctx);
  ctx.neuZeichnen();
}

function einsetzen(ctx, h) {
  aktiv = h;
  nachtfarbe.value.setRGB(...h.zenit);
  bildKnoten.value = h.bild; lichtKnoten.value = h.umlicht;
  const w = THREE.MathUtils.degToRad(h.drehung);
  ctx.scene.backgroundRotation.y = w; ctx.scene.environmentRotation.y = w;
}

// Anteile von Tag und Abendsonne (je 0 bis 1, der Rest ist Abend). Sie laufen mit der Belichtung mit, die render/renderer.js beim Szenenwechsel überblendet: Sonst stünde
// der Tageshimmel einen Moment lang in der Belichtung der Nacht und das Bild würde weiss, oder umgekehrt schwarz.
// Jeder Wechsel beginnt beim Anteil und bei der Belichtung, die gerade gelten: Auch wer mitten in der Überblendung weiterschaltet, sieht keinen Sprung.
let anteil = { tag: 0, sonne: 0 }, start = { anteil, belichtung: 1 };
function merkeWechsel(ctx) { start = { anteil, belichtung: ctx.renderer.toneMappingExposure }; }
function anteile(ctx) {
  const ziel = { tag: S.scene === 'tag' ? 1 : 0, sonne: S.scene === 'abendsonne' ? 1 : 0 }, jetzt = ctx.renderer.toneMappingExposure, soll = render.zielBelichtung();
  if (ctx.still || (anteil.tag === ziel.tag && anteil.sonne === ziel.sonne) || jetzt === soll) return anteil = ziel;
  const t = clamp(Math.log(jetzt / start.belichtung) / Math.log(soll / start.belichtung), 0, 1);
  return anteil = { tag: lerp(start.anteil.tag, ziel.tag, t), sonne: lerp(start.anteil.sonne, ziel.sonne, t) };
}

let zuletzt = '';
// Setzt die Helligkeit; true, wenn sie sich geändert hat.
export function helligkeit(ctx) {
  const { tag: a, sonne: s } = anteile(ctx), cd = n => { const abend = Math.log(stufe(ABEND_CD[n], S.night)); return Math.exp(lerp(abend, Math.log(TAG_CD[n]), a) + (Math.log(SONNE_CD[n]) - abend) * s); };
  const bild = cd('bild'), k = cd('licht'), jetzt = [bild, k, s, aktiv.drehung, aktiv.bild.id].join();
  if (jetzt === zuletzt) return false;
  zuletzt = jetzt;
  nacht.value = 0.85 * smooth(0.5, 1, S.night) * (1 - a - s);
  schatten.value = lerp(SCHATTEN_ABEND, SCHATTEN_TAG, a) + (SCHATTEN_SONNE - SCHATTEN_ABEND) * s;
  sonnenlicht.lux = SONNE.lux * s * k / SONNE_CD.licht;                      // blendet mit dem Himmelslicht, darum weder Blitz noch Loch
  const seiten = ['west', 'ost', 'sued', 'nord'].map(n => HELL(aktiv.licht[n]));
  ausgleich.value.set(...seiten.map((h, i) => NISCHE[i] * (seiten[0] + seiten[1] + seiten[2] + seiten[3]) / 4 / h));
  ctx.scene.backgroundIntensity = bild; ctx.scene.environmentIntensity = k;
  for (const n in licht) {                       // Farbe verblasst mit dem Himmel zu Dunkelblau, die Helligkeit bleibt
    const f = aktiv.licht[n], h = HELL(f) / HELL(aktiv.licht.oben);
    licht[n].value.setRGB(...f.map((v, i) => lerp(v, aktiv.licht.oben[i] * h, nacht.value))).multiplyScalar(n === 'dunst' ? bild : k);
  }
  const { r, g, b } = licht.sued.value, hs = HELL([r, g, b]);
  suedfarbe.value.set(r / hs, g / hs, b / hs);
  innenlicht.value.copy(licht.sued.value);
  // Gelände und Nachbarhäuser haben kein Lampenlicht: Die Sonne kommt je Himmelsrichtung dazu, ohne Schatten
  if (sonnenlicht.lux) for (const n in NORMALEN) {
    const cos = Math.max(0, NORMALEN[n].reduce((x, v, i) => x + v * SONNE.richtung[i], 0)) * sonnenlicht.lux / Math.PI, c = licht[n].value;
    c.setRGB(...[c.r, c.g, c.b].map((v, i) => v + SONNE.farbe[i] * cos));
  }
  return true;
}

async function lade(ctx, quelle) {
  const inhalt = await (await holeDatei(quelle.url)).arrayBuffer();
  ctx.ohneMessung();
  const bild = new HDRLoader().createDataTexture(inhalt);
  await pause();
  return { bild, drehung: quelle.drehung, ...await inStuecken(ctx, bearbeite(bild, quelle)) };
}

// Das Aufbereiten rechnet auf einem Handy lange genug, dass man es als Ruck sähe. Darum gibt es den Hauptfaden zwischendurch frei.
const STUECK = 8;                                // ms
const pause = () => document.hidden ? null : new Promise(r => setTimeout(r, 0));                             // verdeckt drosselt der Browser setTimeout auf 1 s, und es ruckelt nichts
async function inStuecken(ctx, schritte) {
  let s = schritte.next(), beginn = performance.now();
  while (!s.done) {
    if (performance.now() - beginn > STUECK) { ctx.ohneMessung(); await pause(); beginn = performance.now(); }
    s = schritte.next();
  }
  return s.value;
}
function amStueck(schritte) {
  let s = schritte.next();
  while (!s.done) s = schritte.next();
  return s.value;
}

function platzhalter() {                         // bis die Datei da ist, und wenn sie fehlt: gleichmässiges Blau
  const w = 64, h = 32, d = new Uint16Array(w * h * 4), f = v => THREE.DataUtils.toHalfFloat(v);
  for (let i = 0; i < w * h; i++) d.set([f(0.5), f(0.85), f(1.7), f(1)], i * 4);
  const bild = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  bild.minFilter = bild.magFilter = THREE.LinearFilter; bild.flipY = true; bild.needsUpdate = true;
  return { bild, drehung: 217, ...amStueck(bearbeite(bild, { drehung: 217, satt: 1, kurve: 1, grau: 0.35 })) };
}

// Verändert die Bilddaten an Ort und Stelle (Zeile 0 = Zenit) und gibt das Umgebungslicht als zweites, kleineres Bild zurück.
// Jedes yield, nach einer Bildzeile, ist eine Stelle für eine Pause: inStuecken() macht sie, amStueck() rechnet durch.
function* bearbeite(bild, { drehung, glut, satt, warm = satt, gruen, kurve, grau, sonne, kappe: hoechstens = 12, rein, scheibe }) {
  const { width: w, height: h, data: d } = bild.image, mitte = h / 2, lese = THREE.DataUtils.fromHalfFloat, halb = THREE.DataUtils.toHalfFloat;
  const roh = new Float32Array(w * mitte * 3), L = new Float32Array(w * mitte);
  for (let i = 0; i < w * mitte; i++) {
    if (i % w === 0) yield;
    for (let k = 0; k < 3; k++) roh[i * 3 + k] = lese(d[i * 4 + k]);
    L[i] = HELL([roh[i * 3], roh[i * 3 + 1], roh[i * 3 + 2]]);
  }
  // Je Spalte die oberste dunkle Zeile suchen: Dort enden Bäume und Hügel der Aufnahme.
  let dunkel = Infinity;
  for (let i = 0; i < w * Math.round(h / 6); i++) dunkel = Math.min(dunkel, L[i]);
  dunkel *= 0.6;
  const rand = new Float32Array(w), oben = Math.round(mitte * 0.8);
  yield;
  for (let x = 0; x < w; x++) { rand[x] = mitte - 1; for (let y = oben; y < mitte; y++) if (L[y * w + x] < dunkel) { rand[x] = y; break; } }
  const um = Math.round(w / 40), hoch = rand.map((_, x) => { let m = mitte; for (let j = -um; j <= um; j++) m = Math.min(m, rand[(x + j + w) % w]); return m; });
  const start = hoch.map((_, x) => { let s = 0; for (let j = -um; j <= um; j++) s += hoch[(x + j + w) % w]; return s / (2 * um + 1) - h / 180 * 1.2; });

  // Reiner Himmel: jede Zeile bleibt, wo sie ist. Knapp unter der letzten, denn gelesen wird auch die Zeile darunter, und unter der letzten steht nichts (NaN)
  if (rein) start.fill(mitte - 1.001);

  const neu = new Float32Array(w * mitte * 3), mw = [0, 0, 0]; let gewicht = 0;
  for (let y = 0; y < mitte; y++) {
    yield;
    const sin = Math.sin((y + 0.5) / h * Math.PI);
    const tief = Math.exp(-(90 - (y + 0.5) / h * 180) / 10);                                                 // klingt mit der Höhe ab
    for (let x = 0; x < w; x++) {
      const zumWest = Math.cos(((x + 0.5) / w - drehung / 360) * 2 * Math.PI), g = glut ? tief * Math.pow(Math.max(0, zumWest), 2.5) : 0;
      const q = y / (mitte - 1) * start[x], y0 = Math.floor(q), f = q - y0, a = (y0 * w + x) * 3, b = a + w * 3;
      for (let k = 0; k < 3; k++) { const v = (roh[a + k] * (1 - f) + roh[b + k] * f) * lerp(1, GLUT[k], g); neu[(y * w + x) * 3 + k] = v; mw[k] += v * sin; }
      gewicht += sin;
    }
  }
  // Die Sonne kappen: Das Bild rechnet mit halber Genauigkeit und endet bei 65504.
  const mittel = HELL(mw) / gewicht, w0 = THREE.MathUtils.degToRad(drehung), strahl = (x, y, b, h2) => {
    const phi = Math.PI / 2 - (y + 0.5) / h2 * Math.PI, az = ((x + 0.5) / b - 0.5) * 2 * Math.PI - w0;
    return [Math.cos(phi) * Math.cos(az), Math.sin(phi), Math.cos(phi) * Math.sin(az)];
  };
  // Sichtbares Bild: stauchen und sättigen, dann auf Mittelwert 1
  const sicht = new Float32Array(w * mitte * 3), streif = [0, 0, 0], zenit = [0, 0, 0]; let hs = 0;
  for (let y = 0; y < mitte; y++) for (let x = 0; x < w; x++) {
    if (x === 0) yield;
    const i = (y * w + x) * 3, l = Math.max(1e-6, HELL([neu[i], neu[i + 1], neu[i + 2]])), m = Math.pow(Math.min(l / mittel, 12), kurve) / l;
    const farbig = (neu[i + 2] - neu[i]) / l, blau = smooth(0.05, 0.4, farbig), tief = smooth(0.3, 0.75, farbig), s = lerp(warm, satt, blau);
    // kein Rosa in den Wolken (warme und blasse Töne nie unter dem Mittel aus Rot und Blau), nur im satten Blau weniger Türkis
    // Im reinen Himmel stehen keine Wolken vor der Sonne, dort bleibt das Gold, und nur das Bild verliert Grün, nicht das Licht
    const g = neu[i + 1] * (rein ? lerp(1, gruen, tief) : 1);
    if (gruen && !rein) neu[i + 1] = lerp(Math.max(neu[i + 1], (neu[i] + neu[i + 2]) / 2), neu[i + 1], tief) * lerp(1, gruen, tief);
    for (let k = 0; k < 3; k++) sicht[i + k] = Math.max(0, lerp(l, rein && k === 1 ? g : neu[i + k], s)) * m;
    hs += HELL([sicht[i], sicht[i + 1], sicht[i + 2]]) * Math.sin((y + 0.5) / h * Math.PI);
  }
  for (let i = 0; i < w * mitte; i++) { if (i % w === 0) yield; for (let k = 0; k < 3; k++) d[i * 4 + k] = halb(sicht[i * 3 + k] *= gewicht / hs); }
  for (let y = mitte - 8; y < mitte; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) streif[k] += sicht[(y * w + x) * 3 + k] / (8 * w);

  for (let i = 0; i < w * Math.min(24, mitte); i++) for (let k = 0; k < 3; k++) zenit[k] += sicht[i * 3 + k];
  const zh = HELL(zenit);
  // Nur im sichtbaren Bild; Umgebungslicht und Dunst bleiben ohne sie, sonst zählte die Sonne doppelt
  if (scheibe) for (let y = Math.round(mitte * 0.6); y < mitte; y++) {
    yield;
    for (let x = 0; x < w; x++) {
      const r = strahl(x, y, w, h), grad = THREE.MathUtils.radToDeg(Math.acos(Math.min(1, r[0] * SONNE.richtung[0] + r[1] * SONNE.richtung[1] + r[2] * SONNE.richtung[2])));
      if (grad > 35) continue;
      const [[a, ga], [b, gb], [c, gc]] = SCHEIN, kern = a * Math.exp(-((grad / ga) ** 2)), hof = b * Math.exp(-grad / gb) + c * Math.exp(-grad / gc), i = (y * w + x) * 4;
      const zu = 1 - smooth(25, 35, grad);
      for (let k = 0; k < 3; k++) d[i + k] = halb(lese(d[i + k]) + (kern * [1, 0.86, 0.6][k] + hof * [1.25, 0.95, 0.42][k]) * zu);
    }
  }

  // Umgebungslicht: halb so grosse Kopie, Weissabgleich, dazu die Sonne; misst dabei das Licht je Himmelsrichtung
  const b = w / 2, h2 = h / 2, u = new Uint16Array(b * h2 * 4), hoehe = THREE.MathUtils.degToRad(24), zurSonne = [-Math.cos(hoehe), Math.sin(hoehe), 0];
  const seiten = { oben: [0, 1, 0], west: [-1, 0, 0], ost: [1, 0, 0], sued: [0, 0, 1], nord: [0, 0, -1] }, E = {}, dW = 2 * Math.PI / b * Math.PI / h2;
  for (const n in seiten) E[n] = [0, 0, 0];
  for (let y = 0; y < h2 / 2; y++) for (let x = 0; x < b; x++) {
    if (x === 0) yield;
    const r = strahl(x, y, b, h2), c = Math.hypot(r[0], r[2]), v = [0, 0, 0];
    for (let j = 0; j < 4; j++) { const i = ((y * 2 + (j >> 1)) * w + x * 2 + (j & 1)) * 3; for (let k = 0; k < 3; k++) v[k] += neu[i + k] / 4 / mittel; }
    const l = HELL(v), kappe = Math.min(1, hoechstens / l), s = sonne ? Math.exp(20 * (r[0] * zurSonne[0] + r[1] * zurSonne[1] + r[2] * zurSonne[2] - 1)) : 0;
    for (let k = 0; k < 3; k++) {
      v[k] = lerp(v[k], l, grau) * kappe + (sonne ? sonne[k] * s : 0);
      for (const n in seiten) { const m = seiten[n], cos = r[0] * m[0] + r[1] * m[1] + r[2] * m[2]; if (cos > 0) E[n][k] += v[k] * cos * c * dW / Math.PI; }
      u[(y * b + x) * 4 + k] = halb(v[k]);
    }
  }
  const boden = E.oben.map(v => v * BODEN);
  for (const n of ['west', 'ost', 'sued', 'nord']) E[n] = E[n].map((v, k) => v + boden[k] / 2);
  yield;
  for (let i = b * h2 / 2; i < b * h2; i++) for (let k = 0; k < 3; k++) u[i * 4 + k] = halb(boden[k]);
  for (let i = 0; i < b * h2; i++) u[i * 4 + 3] = halb(1);
  const unten = boden.map(halb);
  for (let i = w * mitte; i < w * h; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] = unten[k];
  const umlicht = new THREE.DataTexture(u, b, h2, THREE.RGBAFormat, THREE.HalfFloatType);
  umlicht.minFilter = umlicht.magFilter = THREE.LinearFilter; umlicht.flipY = bild.flipY; umlicht.colorSpace = bild.colorSpace;
  for (const t of [bild, umlicht]) { t.wrapS = THREE.RepeatWrapping; t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; }
  // Dunst so hell wie der Horizont im Bild, aber in der Farbe des übrigen Himmels: Sonst färbt die Abendglut auch die Hügel im Norden rot
  const hell = HELL(streif) / HELL(E.oben);
  return { umlicht, zenit: zenit.map(v => lerp(v / zh, 1, 0.2)), licht: { ...E, dunst: E.oben.map(v => v * hell) } };
}
