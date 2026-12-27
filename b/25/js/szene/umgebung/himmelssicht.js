// Himmelssicht: Wie viel vom Umgebungslicht kommt an einem Ort an? Unter dem Dach wenig, auf der offenen Terrasse alles.
// Beim Start wird sie gegen die Stellvertreter-Szene auf einem groben Raster gerechnet (0,5 m) und als kleine 3D-Textur abgelegt.
// Die Materialien lesen sie am Ort des Bildpunkts und geben sie an ihren Eingang für die Umgebungsverdeckung (aoNode): Der dämpft
// nur das Umgebungslicht, nie die Lampen. Das ist reine Geometrie; kein Lampenlicht ist gebacken.
// Je Zelle vier Zahlen: a und ein Vektor b. Eine Fläche mit der Normalen n empfängt a + b · n, bezogen auf einen Himmel der Stärke 1.
import * as THREE from 'three/webgpu';
import { float, luminance, mix, normalWorldGeometry, positionWorld, renderGroup, select, smoothstep, texture3D, uniform, vec3 } from 'three/tsl';
import { DIM } from '../../masse.js';
import { BODEN, ausgleich, schatten, suedfarbe } from './himmel.js';

const SCHRITT = 0.5, VON = [-1, 0.2, -10.75], N = [47, 5, 28];             // Raster: x −1 bis 22, y 0,2 bis 2,2, z −10,75 bis 2,75
const ZELLEN = N[0] * N[1] * N[2], RICHTUNGEN = 64;                       // gleichmässig über die Kugel, 32 davon nach oben
const ABSTAND = 0.25;                            // gelesen wird 25 cm vor der Fläche, nicht in der Wand
const TERRASSE = { x0: -0.4, x1: 22, z0: -10.5, z1: 2.4, y: 0, albedo: 0.2 };                                // Boden, wo kein Stellvertreter liegt

const daten = new Uint16Array(ZELLEN * 4).fill(THREE.DataUtils.toHalfFloat(0.5));
const raster = new THREE.Data3DTexture(daten, N[0], N[1], N[2]);
raster.format = THREE.RGBAFormat; raster.type = THREE.HalfFloatType;
raster.minFilter = raster.magFilter = THREE.LinearFilter;
raster.wrapS = raster.wrapT = raster.wrapR = THREE.ClampToEdgeWrapping;
raster.unpackAlignment = 1; raster.needsUpdate = true;

// Rückseiten vor der Fassade (Schränke, Sofa, Kräuterwagen): Sie schauen auf Glas und Raum, im Raster steht dort das dichte Haus, und aus der Wohnung
// gesehen waren sie schwarz. Nahe der Fassade zählt darum der Teil der Normalen, der zum Haus zeigt, nicht: Es gilt das Licht, das am Ort im Mittel
// ankommt. Das endet am Glas (GLAS): Was dahinter liegt, gehört zum Raum. Ein Türflügel, der aufgeht, bliebe sonst nur auf den ersten Graden hell und
// würde dann schwarz, und die Innenseite der Hauswand leuchtete mit den Lampen draussen. Von aussen sieht man diese Seiten nicht, denn man steht weiter weg; nur steile Flächen zählen (steil), sonst
// änderten sich die Rundungen von Öfen und Polstern. Im Spiegelbild der Scheiben bleibt alles, wie es war (hauptbild).
// zumHaus, 0 bis 1: Dort gilt in render/lichterfeld.js auch mit Strahlen das einfache indirekte Licht, denn die Strahlen enden im Mauerwerk.
const hauptbild = uniform(1).setGroup(renderGroup).onRenderUpdate(({ camera }) => camera.userData.ausschnitt ? 0 : 1);
export const STEIL = [0.5, 0.9];                 // auch für render/schatten/verdeckung.js
const steil = c => c.mul(smoothstep(...STEIL, c));
export const GLAS = [-0.24, -0.19];              // ebenso; m vor der Fassade, die Scheiben liegen bei -0.2, die Rückwand des Schranks bei -0.18
const vorGlas = weg => smoothstep(...GLAS, weg).mul(smoothstep(0.3, 0.4, weg).oneMinus());               // weg: m vor der Fassade, negativ: dahinter
const unterDach = smoothstep(2.35, DIM.H, positionWorld.y).oneMinus().mul(hauptbild);
const nachOst = steil(normalWorldGeometry.x).mul(vorGlas(positionWorld.x.sub(DIM.aptX).negate())).mul(smoothstep(-0.6, -0.42, positionWorld.z).oneMinus()).mul(unterDach);
const nachNord = steil(normalWorldGeometry.z.negate()).mul(vorGlas(positionWorld.z)).mul(smoothstep(DIM.aptX + 0.42, DIM.aptX + 0.6, positionWorld.x)).mul(unterDach);
export const zumHaus = nachOst.add(nachNord);
const richtung = normalWorldGeometry.add(vec3(nachOst.negate(), 0, nachNord));

const punkt = positionWorld.add(richtung.mul(ABSTAND));
const stelle = punkt.sub(vec3(...VON)).div(SCHRITT).add(0.5).div(vec3(...N));
const wert = texture3D(raster, stelle).level(0);
const voll = normalWorldGeometry.y.mul((1 - BODEN) / 2).add((1 + BODEN) / 2);
// Anteil des Umgebungslichts, 0 bis 1. Für jedes beleuchtete Material: material.aoNode = himmelssicht
// Das Raster endet unter der Decke (y 2,40). Darüber, an Dachrand und Turm, ist der Himmel frei; sonst gälte dort die Dunkelheit unter dem Dach.
const ueberDach = punkt.y.smoothstep(2.45, 2.75);
// Was nach unten schaut (Decke), hellt die Kamera stärker auf: Es bekommt nur Licht vom Boden und stünde sonst fast schwarz über dem Bild.
const hochzahl = schatten.mul(mix(1, schatten.sqrt(), normalWorldGeometry.y.negate().max(0)));
export const offenheit = float(mix(wert.a.add(wert.rgb.dot(richtung)).div(voll).clamp(0.001, 1).pow(hochzahl), 1, ueberDach));

// Das Umgebungslicht kommt aus der Himmelsrichtung der Fläche, als stünde sie im Freien. Unter dem Dach des Balkonstreifens stimmt das nicht: Die
// tiefe Sonne im Westen reicht nur rund fünf Meter weit hinein, trotzdem bekam die Trennwand im Osten viermal so viel Licht wie die Südfassade, und
// was nach Osten schaut, war schwarz. Dort gilt für senkrechte Flächen darum das Mittel der vier Seiten; wie offen der Ort nach seiner
// eigenen Richtung ist, sagt schon die Himmelssicht. Sitzplatz, Westfront und alles Waagrechte bleiben unberührt.
const n2 = normalWorldGeometry.mul(normalWorldGeometry);
const seite = n2.x.mul(select(normalWorldGeometry.x.lessThan(0), ausgleich.x, ausgleich.y)).add(n2.z.mul(select(normalWorldGeometry.z.greaterThan(0), ausgleich.z, ausgleich.w))).add(n2.y);
// Hinter der Südfassade der Wohnung läuft der Streifen weich bis 1,1 m in den Raum aus: Ein geöffneter Türflügel bekäme sonst nahe am Band einen
// senkrechten Helligkeitssprung (Entscheid 81). Westlich der Hauskante bleibt die scharfe Grenze, damit der Sitzplatz aussieht wie zuvor.
const streifen = smoothstep(DIM.roofX + 0.3, DIM.aptX + 0.4, positionWorld.x).mul(mix(smoothstep(-0.32, -0.28, positionWorld.z), smoothstep(-1.1, -0.28, positionWorld.z), smoothstep(DIM.aptX + 0.05, DIM.aptX + 0.35, positionWorld.x))).mul(smoothstep(DIM.slabZ, DIM.slabZ - 0.2, positionWorld.z)).mul(ueberDach.oneMinus());
export const himmelssicht = offenheit.mul(mix(1, seite, streifen));
// Auch die Farbe der tiefen Sonne kommt dort nicht an: Der graue Putz im Osten sähe sonst gelblich aus. knoten: Umgebungslicht (scene.environmentNode)
export const entfaerbt = knoten => mix(knoten.rgb, luminance(knoten.rgb).mul(suedfarbe), streifen.mul(ENTFAERBT));
const ENTFAERBT = 0.9;

export function berechne(liste) {
  const strahl = [], g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < RICHTUNGEN; i++) { const y = 1 - (i + 0.5) / RICHTUNGEN * 2, r = Math.sqrt(1 - y * y); strahl.push([Math.cos(i * g) * r, y, Math.sin(i * g) * r]); }
  const hell = a => 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  const koerper = liste.map(o => ({ zyl: o.form === 'zylinder', o, a: hell(o.albedo), d: o.durchlass || 0 }));
  const ort = c => [VON[0] + (c % N[0]) * SCHRITT, VON[1] + (((c / N[0]) | 0) % N[1]) * SCHRITT, VON[2] + ((c / (N[0] * N[1])) | 0) * SCHRITT];
  const drin = (k, p) => k.zyl ? Math.hypot(p[0] - k.o.mitte[0], p[2] - k.o.mitte[1]) < k.o.radius && p[1] > k.o.y[0] && p[1] < k.o.y[1]
    : p.every((v, i) => v > k.o.min[i] && v < k.o.max[i]);

  const dicht = koerper.filter(k => k.d === 0), gueltig = new Uint8Array(ZELLEN), feld = new Float32Array(ZELLEN * 4);
  const offen = new Float32Array(ZELLEN * RICHTUNGEN), ziel = new Int32Array(ZELLEN * RICHTUNGEN).fill(-1), albedo = new Float32Array(ZELLEN * RICHTUNGEN), seite = new Int8Array(ZELLEN * RICHTUNGEN);
  const zelle = (x, y, z) => {
    const i = Math.round((x - VON[0]) / SCHRITT), j = Math.round((y - VON[1]) / SCHRITT), k = Math.round((z - VON[2]) / SCHRITT);
    const c = (v, n) => Math.min(n - 1, Math.max(0, v));
    return c(i, N[0]) + N[0] * (c(j, N[1]) + N[1] * c(k, N[2]));
  };
  for (let c = 0; c < ZELLEN; c++) {
    const p = ort(c);
    if (dicht.some(k => drin(k, p))) continue;
    gueltig[c] = 1;
    for (let s = 0; s < RICHTUNGEN; s++) {
      const r = strahl[s]; let t = Infinity, k = null, n = 0, frei = 1;   // n: getroffene Achse mit Vorzeichen, 1 bis 3
      for (const q of koerper) {
        const e = q.zyl ? zylinder(p, r, q.o) : quader(p, r, q.o);
        if (e === null) continue;
        if (q.d > 0) { frei *= q.d; continue; }
        if (e < t) { t = e; k = q; n = achse; }
      }
      if (r[1] < 0) {
        const e = (TERRASSE.y - p[1]) / r[1], x = p[0] + r[0] * e, z = p[2] + r[2] * e;
        if (e > 0 && e < t && x > TERRASSE.x0 && x < TERRASSE.x1 && z > TERRASSE.z0 && z < TERRASSE.z1) { t = e; k = { a: TERRASSE.albedo }; n = 2; }
      }
      const i = c * RICHTUNGEN + s;
      if (!k) { offen[i] = frei * (r[1] > 0 ? 1 : BODEN); continue; }
      const v = Math.sign(n), m = Math.abs(n) - 1, h = [0, 1, 2].map(a => p[a] + r[a] * t + (a === m ? v * ABSTAND : 0));
      ziel[i] = zelle(h[0], h[1], h[2]); albedo[i] = k.a; seite[i] = n;
    }
  }
  // Erst der Himmel allein, dann zweimal das Licht, das von den getroffenen Flächen zurückkommt
  for (let lauf = 0; lauf < 3; lauf++) {
    const alt = feld.slice();
    for (let c = 0; c < ZELLEN; c++) {
      if (!gueltig[c]) continue;
      let a = 0, x = 0, y = 0, z = 0;
      for (let s = 0; s < RICHTUNGEN; s++) {
        const i = c * RICHTUNGEN + s, r = strahl[s]; let L = offen[i];
        if (ziel[i] >= 0 && lauf > 0) { const j = ziel[i] * 4, m = Math.abs(seite[i]) - 1; L = albedo[i] * Math.max(0, alt[j + 3] + Math.sign(seite[i]) * alt[j + m]); }
        a += L; x += L * r[0]; y += L * r[1]; z += L * r[2];
      }
      feld.set([x * 2 / RICHTUNGEN, y * 2 / RICHTUNGEN, z * 2 / RICHTUNGEN, a / RICHTUNGEN], c * 4);
    }
    fuelle(feld, gueltig);
  }
  for (let i = 0; i < feld.length; i++) daten[i] = THREE.DataUtils.toHalfFloat(feld[i]);
  raster.needsUpdate = true;
}

// Zellen in Wänden bekommen den Mittelwert ihrer Nachbarn, damit die Überblendung an der Wand nicht nach Schwarz zieht.
function fuelle(feld, gueltig) {
  let da = gueltig.slice();
  const nachbarn = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let runde = 0; runde < 3; runde++) {
    const neu = da.slice();
    for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) {
      const c = i + N[0] * (j + N[1] * k); if (da[c]) continue;
      const s = [0, 0, 0, 0]; let n = 0;
      for (const [a, b, d] of nachbarn) {
        const x = i + a, y = j + b, z = k + d; if (x < 0 || y < 0 || z < 0 || x >= N[0] || y >= N[1] || z >= N[2]) continue;
        const q = x + N[0] * (y + N[1] * z); if (!da[q]) continue;
        for (let e = 0; e < 4; e++) s[e] += feld[q * 4 + e]; n++;
      }
      if (n) { feld.set(s.map(v => v / n), c * 4); neu[c] = 1; }
    }
    da = neu;
  }
}

let achse = 0;                                   // zuletzt getroffene Seite: ±1 = x, ±2 = y, ±3 = z
function quader(p, r, o) {
  let nah = 0, fern = Infinity, n = 0;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(r[a]) < 1e-9) { if (p[a] < o.min[a] || p[a] > o.max[a]) return null; continue; }
    let t0 = (o.min[a] - p[a]) / r[a], t1 = (o.max[a] - p[a]) / r[a], v = -1;
    if (t0 > t1) { const t = t0; t0 = t1; t1 = t; v = 1; }
    if (t0 > nah) { nah = t0; n = v * (a + 1); }
    if (t1 < fern) fern = t1;
    if (nah > fern) return null;
  }
  if (n === 0) return null;
  achse = n; return nah;
}
function zylinder(p, r, o) {                     // stehend; der Mantel zählt für die Rückstrahlung wie seine nächste Achse
  const x = p[0] - o.mitte[0], z = p[2] - o.mitte[1], a = r[0] * r[0] + r[2] * r[2], b = x * r[0] + z * r[2], c = x * x + z * z - o.radius * o.radius;
  let best = null;
  const w = b * b - a * c;
  if (a > 1e-9 && w > 0) { const t = (-b - Math.sqrt(w)) / a, y = p[1] + r[1] * t; if (t > 0 && y > o.y[0] && y < o.y[1]) { best = t; achse = Math.abs(r[0]) > Math.abs(r[2]) ? -Math.sign(r[0]) : -3 * Math.sign(r[2]); } }
  if (Math.abs(r[1]) > 1e-9) { const t = ((r[1] > 0 ? o.y[0] : o.y[1]) - p[1]) / r[1]; if (t > 0 && (best === null || t < best) && Math.hypot(x + r[0] * t, z + r[2] * t) < o.radius) { best = t; achse = r[1] > 0 ? -2 : 2; } }
  return best;
}
