// Materialtabelle: Name → Material. Geometrie ruft mat('putz') und kennt keine Eigenschaften.
// Jedes Material wird einmal angelegt und geteilt. Texturkoordinaten zählen in Metern (szene/bausteine.js); wie gross ein Bild in Wirklichkeit
// ist, steht in laden.js. Jedes Material dämpft das Umgebungslicht nach der Himmelssicht seines Orts (mat(), unten): Ein aoNode aus der
// Tabelle bleibt erhalten. Welches Material welchen Satz nutzt, wie gross und wie schwer: docs/berichte/phase-2-material.md.
import * as THREE from 'three/webgpu';
import { Fn, color, context, dFdx, dFdy, float, floor, fract, luminance, max, mix, mod, normalViewGeometry, output, positionView, positionViewDirection, positionWorld, select, smoothstep, step, uv, vec2, vec3, vec4 } from 'three/tsl';
import { himmelssicht } from '../szene/umgebung/himmelssicht.js';
import { flaeche, FlaechenMaterial, gebraucht, koerner, lack, lochblech } from './muster.js';
import { lerp, smooth } from '../helfer.js';
import { rauschen } from './rauschen.js';
import { starte } from './laden.js';
export { speicher } from './laden.js';

const standard = (farbe, roughness, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color: farbe, roughness, metalness });

// Halme und Laub stehen nicht im Vorpass (render/schatten): viele Dreiecke, im kleinen Bild nur Flimmern. Der Schattenpuffer kennt an ihrer
// Stelle nur, was dahinter liegt; daraus zu lesen gäbe eine Kante quer durch den Halm. Sie bringen darum ihre Werte selbst mit, das Material
// geht dem Kontext des Durchgangs vor, auch dem der Strahlen: Lampen ohne Schatten, Verdeckung nach dem Ort im Büschel, Abpraller geschätzt.
function ohneVorpass(m, ao) {
  m.contextNode = context({ lampenSicht: vec3(1), ao: float(ao), abprallAn: float(0) });
  m.userData.ohneVorpass = true;
  return m;
}

// Gräser: uv.y ist die Höhe über dem Boden in Metern (szene/moebel/begruenung.js). Unten grün, oben blutrot; wie hoch das Rot
// beginnt, schwankt von Büschel zu Büschel.
function halme() {
  const m = new FlaechenMaterial(0.25), z = rauschen.sample(positionWorld.xz.div(1.9)).toVar();
  const rot = smoothstep(0.14, 0.40, uv().y.add(z.b.sub(0.5).mul(0.22))), gruen = mix(color(0x263f10), color(0x465f1a), z.a);
  m.roughness = 0.9;
  m.colorNode = mix(gruen, mix(color(0x470811), color(0x611b0d), z.b), rot).mul(uv().y.mul(2.2).add(0.45).min(1));       // am Fuss im eigenen Schatten
  return ohneVorpass(m, mix(0.5, 1, smoothstep(0, 0.25, uv().y)));
}

// Wo das Sedum blüht: Flecken von 10 bis 30 cm aus dem feinen Rauschen, dichter und lockerer über Meter aus den Wolken. Das Material rechnet
// es je Bildpunkt, bluetenanteil() dasselbe für einen Ort (0 bis 1): Dort setzt szene/moebel/begruenung.js die Dolden hin.
const BLUEHT = { stufe: [0.46, 0.60], fein: 0.55, wolke: -0.20, dazu: 0.30 };
// Gelb der Blüten: frisch, verblühend orange, grünlich. Linear
const GELB = [[0.68, 0.355, 0], [0.68, 0.24, 0], [0.56, 0.38, 0]].map(f => vec3(...f));
export function bluetenanteil(x, z) {
  const { data, width: N } = rauschen.value.image, wert = (u, v, k) => {   // wie die Grafikkarte: zwischen vier Punkten gemittelt, kachelnd
    const a = u * N - 0.5, b = v * N - 0.5, i = Math.floor(a), j = Math.floor(b), an = (p, q) => data[(((q % N + N) % N) * N + (p % N + N) % N) * 4 + k] / 255;
    return lerp(lerp(an(i, j), an(i + 1, j), a - i), lerp(an(i, j + 1), an(i + 1, j + 1), a - i), b - j);
  };
  const wolke = wert(x / 6.7, z / 6.7, 2) + wert((x * 0.829 - z * 0.559) / 2.9, (x * 0.559 + z * 0.829) / 2.9, 3) - 1;        // wolken() in muster.js
  return smooth(...BLUEHT.stufe, wert(x / 0.37, z / 0.37, 3) * BLUEHT.fein + wolke * BLUEHT.wolke + BLUEHT.dazu);
}

// Sedum: Das Bild ist Moos. Seine Helligkeit gibt die Polster, die Farbe kommt aus dem Rauschen: rotbraune und grüne Pflänzchen dicht
// gemischt, wolkenweise mehr vom einen oder anderen, dazwischen hellere Horste; dunkel wie unter der Blüte auf den Fotos 06 und 07. Aus der
// Nähe kommen pralle Blättchen von 10 mm dazu, gerechnet statt als Bild. Die Blüten stehen als Dolden darüber (sedumbluete()); hier liegt nur
// ihr gelber Schimmer für die Ferne und für das Spiegelbild, wo die Dolden fehlen.
const sedum = () => flaeche({ glanz: 0.25, satz: 'sedum', farbe: 0x5c5a34, art: 'hex', normal: 0.9, rau: 0.8, rauVar: 0.4, wolke: [0.12, 0], mische: (anteil, w, n) => {
  const p = positionWorld.xz, hell = luminance(anteil).toVar(), fein = rauschen.sample(p.div(0.37)).toVar();
  const rot = smoothstep(-0.30, 0.30, w.m.mul(0.7).add(fein.b.sub(0.5).mul(1.3)).add(0.09));
  const horst = smoothstep(0.62, 0.85, fein.a).mul(smoothstep(0.1, -0.25, w.m));
  const grund = mix(mix(color(0x293716), color(0x3f2119), rot), color(0x475a1d), horst.mul(0.7));
  const blatt = koerner(p.add(fein.rg.sub(0.5).mul(0.05)), 0.010), prall = smoothstep(0.55, 0.10, blatt.d).toVar();
  n.addAssign(blatt.ab.mul(vec2(1, -1)).mul(blatt.nah).mul(prall).mul(1.5));
  const c = grund.mul(mix(vec3(hell), anteil, 0.3)).mul(hell.mul(0.4).add(0.6)).mul(mix(1, prall.mul(1.05).add(blatt.z.x.mul(0.5)).add(0.22), blatt.nah)).toVar();       // zwischen den Blättchen dunkler
  const blueht = smoothstep(...BLUEHT.stufe, fein.a.mul(BLUEHT.fein).add(w.m.mul(BLUEHT.wolke)).add(BLUEHT.dazu));
  return mix(c, GELB[0].mul(0.8), blueht.mul(0.45).mul(smoothstep(4, 10, positionView.z.negate())));
} });

// Blütenstände des Sedums (Fotos 06 und 07): flache Dolden von 2 bis 3 cm auf kurzen Stielen. Ein Kärtchen aus szene/moebel/begruenung.js
// trägt vier Reihen zu vier und drei Feldern mit je höchstens einer Dolde, ausgestanzt wie die Löcher im Lochblech. Texturkoordinaten in Feldern:
//   u = Feld 0 bis 4 + 8 · Zufallszahl des Kärtchens,  v = Feld 0 bis 4 + 8 · Dichte (0 bis 7) + 64, wenn es die untere Lage ist
// Die untere Lage liegt 12 mm tiefer, trägt dieselben Dolden und zeigt sie im Schatten der oberen: So sieht man von der Seite eine Dicke. Aus der Ferne
// geht das Muster in seinen Mittelwert über. Es steht nicht im Vorpass, liest den Schatten aber dort: Der gilt für das Sedum gleich dahinter.
const DOLDE = 0.47;                              // Radius der grössten in Feldern
function sedumbluete() {
  const m = new FlaechenMaterial(0.08);
  m.roughness = 0.85; m.alphaToCoverage = true; m.userData.ohneVorpass = true;
  m.colorNode = Fn((_, builder) => {
    const versetzt = mod(floor(uv().y), 2).mul(0.5).toVar(), p = vec2(uv().x.sub(versetzt), uv().y).toVar(), i = floor(p).toVar(), unten = step(64, p.y).toVar(), oben = vec2(i.x, i.y.sub(unten.mul(64))).toVar();
    const a = fract(oben.xyx.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();  // Zufall je Feld, in beiden Lagen gleich
    a.addAssign(a.dot(a.yzx.add(33.33)));
    const z = fract(a.xxy.add(a.yzz).mul(a.zyx)).toVar(), feld = mod(i, 8).toVar(), ort = feld.sub(1.5).add(vec2(versetzt, 0));     // jede zweite Reihe um ein halbes Feld versetzt, mit drei statt vier Dolden
    const dichte = floor(oben.y.div(8)).add(1).div(8).mul(smoothstep(2.5, 1.3, ort.length()).mul(0.6).add(0.4)).toVar();       // zum Rand des Kärtchens lockerer
    const q = fract(p).sub(0.5).sub(z.xy.sub(0.5).mul(0.24)).toVar(), r = q.length().toVar(), w = q.y.atan(q.x).toVar();
    const zacken = w.mul(8).add(z.x.mul(6.28)).cos().add(w.mul(13).add(z.y.mul(6.28)).cos().mul(0.6)).div(1.6).toVar();          // ungleich lange Blütenblätter
    const flach = smoothstep(0.55, 0.15, positionViewDirection.dot(normalViewGeometry).abs()).toVar();      // von der Seite stehen die Dolden hintereinander: dichter und heller, wenig Boden dazwischen
    const gross = z.y.mul(0.3).add(0.7).mul(DOLDE).mul(unten.mul(-0.15).add(1)).mul(flach.mul(0.1).add(1)).toVar();
    const dx = dFdx(uv()).length().toVar(), dy = dFdy(uv()).length().toVar(), spur = max(dx, dy), fern = smoothstep(0.35, 0.9, dx.mul(dy).sqrt()).toVar();
    const rand = gross.mul(zacken.mul(0.22).add(flach.mul(0.15).add(0.78))).sub(r).div(spur.max(1e-3)).add(0.5).clamp(0, 1), da = step(z.z, dichte).mul(step(feld.x.add(versetzt), 3.1));
    const deckt = mix(rand.mul(da), dichte.mul(0.85), fern).toVar();
    if (builder.renderer.currentSamples > 0) deckt.lessThan(0.02).discard();
    else deckt.lessThan(select(fern.greaterThan(0.5), 0.12, 0.5)).discard();
    const innen = r.div(gross).clamp(0, 1).toVar(), gelb = mix(mix(GELB[0], GELB[1], smoothstep(0.55, 1, z.x)), GELB[2], smoothstep(0.65, 1, z.y));
    const zelle = fract(vec2(q.x.mul(3.2).sub(q.y.mul(1.9)), q.x.mul(1.9).add(q.y.mul(3.2))).add(z.xy)).sub(0.5), tupfen = smoothstep(0.55, 0.12, zelle.length());      // einzelne Blüten der Dolde
    const relief = mix(zacken.mul(0.5).add(0.5).mul(innen).mul(0.45).add(tupfen.mul(0.55)).add(0.28), 1.05, fern).mul(z.x.mul(0.4).add(0.85)).mul(flach.mul(0.1).add(1));     // dazwischen dunkler
    return vec4(gelb.mul(relief).mul(mix(vec3(1), mix(vec3(0.50, 0.46, 0.5), vec3(0.85, 0.80, 0.85), max(fern, flach)), unten)), deckt);
  })();
  // AgX bleicht Gelb am Tag sonst zu Sand: Blau geht erst hier unter null (wie in render/nach.js), denn Three.js kappt das Licht des Materials bei null
  m.outputNode = vec4(output.rgb.sub(vec3(0, 0, output.r.mul(0.15))), output.a);
  return m;
}

const TABELLE = {
  /* Bau */
  'boden': () => flaeche({ satz: 'boden', farbe: 0x78797b, art: 'hex', kachel: 0.85, kontrast: 1.05, rau: 0.62, rauVar: 0.6, normal: 0.6, korn: [0.11, 0.2], wolke: [0.08, -0.10], fleck: [0.14, 0.10] }),
  'decke': () => flaeche({ satz: 'decke', farbe: 0xbab9b1, kontrast: 0.45, grau: 0.6, rau: 0.88, normal: 0.3, korn: [0.16, 0.08], wolke: [0.08, 0.05], fleck: [0.08, 0] }),
  'putz': () => flaeche({ satz: 'putz', farbe: 0x8a857f, kontrast: 1, rau: 0.93, normal: 1.7, korn: [0.09, 0.15], wolke: [0.06, 0.03], fleck: [0.05, 0], glanz: 0.5 }),
  'beton': () => flaeche({ satz: 'decke', farbe: 0x9c9e9f, kontrast: 0.6, grau: 1, rau: 0.86, normal: 0.5, korn: [0.10, 0.2], unten: 0.7, wolke: [0.10, 0.05], fleck: [0.14, 0.04] }),
  'platten': () => flaeche({ satz: 'granit', farbe: 0x7f7c77, art: 'steine', kachel: 1.7, kontrast: 0.85, grau: 0.7, rau: 0.88, normal: 0.6, wolke: [0.12, 0.05], fleck: [0.20, 0], glanz: 0.4 }),
  'granit': () => flaeche({ satz: 'granit', farbe: 0xa8a6a1, grau: 0.7, rau: 0.82, normal: 0.6, wolke: [0.10, 0.04], fleck: [0.16, 0], glanz: 0.5 }),
  'kies': () => flaeche({ satz: 'kies', farbe: 0x64635f, oben: true, kachel: 2.6, kontrast: 1.3, grau: 0.7, rau: 0.85, normal: 1.3, wolke: [0.12, 0], glanz: 0.3 }),
  'splitt-weiss': () => flaeche({ satz: 'kies', farbe: 0xb9b5ab, oben: true, kachel: 3, kontrast: 0.75, grau: 0.9, rau: 0.85, normal: 1.4, wolke: [0.10, 0], glanz: 0.4 }),
  'lava': () => flaeche({ satz: 'kies', farbe: 0x55514d, oben: true, kachel: 2.4, kontrast: 1.3, grau: 0.8, rau: 0.95, normal: 1.5, wolke: [0.12, 0], glanz: 0.3 }),
  'erde': () => flaeche({ satz: 'kies', farbe: 0x35281f, oben: true, kontrast: 0.7, grau: 1, rau: 1, normal: 1.2, wolke: [0.10, 0], glanz: 0.2 }),
  'rinne': () => flaeche({ satz: 'boden', farbe: 0x55534f, kachel: 0.85, kontrast: 0.8, rau: 0.5, rauVar: 0.6, normal: 0.6, korn: [0.11, 0.2], wolke: [0.22, -0.18], fleck: [0.25, 0.10] }),     // derselbe Belag, dunkel vom Wasser (Foto 02)
  'sedum': sedum,
  'gelaender': () => lochblech({ farbe: 0x2f333a, rau: 0.45 }),            // anthrazit, pulverbeschichtet
  'stahl': () => lack({ farbe: 0x393d45, rau: 0.5, korn: [0.035, 0.12], wolke: [0.06, 0.05], fleck: [-0.10, 0.12] }),       // Stützen, geschlossene Teile des Geländers: dazu etwas Staub
  'rahmen': () => standard(0x36383e, 0.48),
  'verzinkt': () => lack({ farbe: 0x9c9e9f, rau: 0.5, metall: 0.6, korn: [0.06, 0.06], wolke: [0.10, 0.10], fleck: [0.12, 0.10] }),                          // matt verzinkter Stahl: Handlauf, Halter der Markise
  'tuer-grau': () => standard(0x9c9ea0, 0.5),                             // hellgrau lackierte Metalltür
  'glas': () => new THREE.MeshPhysicalNodeMaterial({ color: 0x05080d, roughness: 0.06, metalness: 0, ior: 1.5 }),   // ohne Spiegelbild (Stufe «niedrig»); sonst ersetzt es render/spiegel.js
  /* Möbel */
  'holz-weiss': () => lack({ farbe: 0xe9e6de, rau: 0.55, korn: [0.08, 0.10], wolke: [0.03, 0.05] }),
  'holz-grau': () => flaeche({ satz: 'holz-grau', farbe: 0x857d72, kontrast: 1.5, grau: 0.4, rau: 0.72, normal: 2, quer: true, wolke: [0.10, 0.05] }),       // Taupe: grauer Tisch und Bank
  'holz-natur': () => flaeche({ satz: 'holz-natur', farbe: 0x8f5f38, kontrast: 1.3, grau: 0.25, rau: 0.68, normal: 2.5, quer: true, wolke: [0.16, 0.08] }),
  'holz-alt': () => flaeche({ satz: 'holz-natur', farbe: 0x94602f, kontrast: 1.4, grau: 0.25, rau: 0.72, normal: 2.5, quer: true, wolke: [0.16, 0.08], zusatz: gebraucht(0, 0.38) }),    // Ecktisch: heller Abrieb (Foto 04), zurückhaltend: stärker wirkt er wie Farbkleckse
  'holz-rot': () => flaeche({ satz: 'holz-natur', farbe: 0x9a5127, kontrast: 1.4, grau: 0.2, rau: 0.72, normal: 2.5, quer: true, wolke: [0.16, 0.06] }),     // Hochbeete
  'rinde': () => flaeche({ satz: 'rinde', farbe: 0x6b5b4c, rau: 0.95, normal: 1.5, quer: true, wolke: [0.10, 0], glanz: 0.4 }),         // Holzscheite in der Feuerschale
  'polster': () => flaeche({ satz: 'polster', farbe: 0x57372c, rau: 0.95, normal: 1.2, wolke: [0.06, 0], glanz: 0.3 }),
  'polster-hell': () => flaeche({ satz: 'polster', farbe: 0xbdb6a8, rau: 0.95, normal: 1.2, wolke: [0.05, 0], glanz: 0.4 }),            // Stoff der Lounge, hell graubeige
  'stoff-taupe': () => flaeche({ satz: 'polster', farbe: 0x6e6459, rau: 0.8, normal: 1, wolke: [0.05, 0], glanz: 0.5 }),                // gespanntes Kunststoffgewebe der Sessel
  'kokos': () => flaeche({ satz: 'kokos', farbe: 0x8a5f32, rau: 1, normal: 1, wolke: [0.10, 0], zusatz: gebraucht(0.72, 0), glanz: 0.2 }),        // Fussmatte mit dunklen Punkten (Foto 01)
  'corten': () => flaeche({ satz: 'corten', farbe: 0x4b2115, kontrast: 1.1, rau: 0.85, normal: 1, wolke: [0.14, 0.05], glanz: 0.4 }),
  'edelstahl': () => lack({ farbe: 0xa6a7a8, rau: 0.3, metall: 1, korn: [0.05, 0.05], wolke: [0.04, 0.10] }),
  'schwarz-matt': () => standard(0x151517, 0.42),
  'terrakotta': () => lack({ farbe: 0xac6040, rau: 0.88, korn: [0.10, 0.25], wolke: [0.12, 0.03], fleck: [-0.12, 0] }),      // helle Kalkflecken
  'stein-weiss': () => lack({ farbe: 0xd4d1c9, rau: 0.62, korn: [0.07, 0.15], wolke: [0.08, 0.08], fleck: [0.10, 0.05] }),   // Marmor matt: Skulptur, Trittplatten
  'graeser': () => halme(),
  'sedumbluete': () => sedumbluete(),
  'laub': () => ohneVorpass(lack({ farbe: 0x56604c, rau: 0.8, wolke: [0.25, 0], glanz: 0.4 }), 0.8),    // Olive, Lavendel
  'glas-klar': () => new THREE.MeshStandardNodeMaterial({ color: 0x0a0c0d, roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false }),   // Scheiben der Laternen: fast schwarz, sonst leuchtet das Glas neben dem Lichtdraht milchig
  'gasflasche-gruen': () => standard(0x2f4a33, 0.4),
  'bluete': () => standard(0xc65468, 0.75),                               // Blüten im Topf auf dem grauen Tisch, rosarot
  'schlauch-orange': () => standard(0xd0661e, 0.6)
};
export const NAMEN = Object.keys(TABELLE);

const fertig = new Map();
export function mat(name) {
  let m = fertig.get(name);
  if (!m) {
    if (!TABELLE[name]) throw new Error('Unbekanntes Material: ' + name + '. Erlaubt: ' + NAMEN.join(', '));
    m = TABELLE[name]();
    m.name = name;
    m.aoNode = m.aoNode ? m.aoNode.mul(himmelssicht) : himmelssicht;      // unter dem Dach kommt weniger Himmelslicht an; Lampen bleiben unberührt
    fertig.set(name, m);
  }
  return m;
}

// Die Texturen folgen nach dem ersten Bild (laden.js). Läuft vor der Geometrie.
export function init(ctx) { starte(ctx); }
