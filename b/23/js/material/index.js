// Materialtabelle: Name → Material. Geometrie ruft mat('putz') und kennt keine Eigenschaften.
// Jedes Material wird einmal angelegt und geteilt. Texturkoordinaten zählen in Metern (szene/bausteine.js); wie gross ein Bild in Wirklichkeit
// ist, steht in laden.js. Jedes Material dämpft das Umgebungslicht nach der Himmelssicht seines Orts (mat(), unten): Ein aoNode aus der
// Tabelle bleibt erhalten. Welches Material welchen Satz nutzt, wie gross und wie schwer: docs/berichte/phase-2-material.md.
import * as THREE from 'three/webgpu';
import { Fn, abs, color, context, dFdx, dFdy, float, floor, fract, luminance, mat3, max, mix, mod, normalViewGeometry, normalWorldGeometry, output, positionView, positionViewDirection, positionWorld, select, smoothstep, step, uv, vec2, vec3, vec4 } from 'three/tsl';
import { himmelssicht } from '../szene/umgebung/himmelssicht.js';
import { flaeche, FlaechenMaterial, gebraucht, geflecht, koerner, lack, lochblech, setze } from './muster.js';
import { farbtafel } from './farbtafel.js';
import { lerp, smooth } from '../helfer.js';
import { rauschen } from './rauschen.js';
import { starte } from './laden.js';
export { speicher } from './laden.js';

const standard = (farbe, roughness, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color: farbe, roughness, metalness });

// Halme und Laub stehen nicht im Vorpass (render/schatten): viele Dreiecke, im kleinen Bild nur Flimmern. Der Schattenpuffer kennt an ihrer
// Stelle nur, was dahinter liegt; daraus zu lesen gäbe eine Kante quer durch den Halm. Sie bringen darum ihre Werte selbst mit, das Material
// geht dem Kontext des Durchgangs vor, auch dem der Strahlen: Lampen ohne Schatten, Verdeckung nach dem Ort im Büschel, Abpraller geschätzt.
// Den Schatten der Sonne hängt render/sonne.js an jedes Material dieser Liste, gefragt am eigenen Ort.
export const ohneVorpassListe = [];
// Das hohe Geländer bleibt auf Foto 09 auch dort dunkel blaugrau, wo die Abendsonne flach darauf fällt; mit vollem Licht leuchtete es rosa. Warum das
// wirkliche Blech so wenig zurückwirft, ist nicht geklärt. Der Anteil ist nach dem Foto eingestellt und betrifft nur die Sonne, kein anderes Licht.
const SONNE_BLECH = 0.05;
const kaumSonne = m => { m.userData.sonnenTeil = SONNE_BLECH; return m; };         // liest render/lichterfeld.js
function ohneVorpass(m, ao) {
  m.contextNode = context({ lampenSicht: vec3(1), ao: float(ao), abprallAn: float(0) });
  m.userData.ohneVorpass = true;
  ohneVorpassListe.push(m);
  return m;
}

// Japanisches Blutgras und kleine Blätter. Halme: uv.y ist die Höhe über dem Boden in Metern (szene/moebel/begruenung.js), unten frisch grün, in der
// oberen Hälfte und an den Spitzen blutrot; wie hoch das Rot beginnt, schwankt von Büschel zu Büschel.
// Blätter und Blüten stehen im selben Netz: Ab uv.x = 100 sagt der Hunderter die Farbe (PFLANZE), uv.y nur noch, wie hell das Blatt liegt.
// Ein Dreieck gilt für beide Seiten, die Normale dreht sich dabei nicht um: Von hinten scheint die Sonne durch den Halm.
export const PFLANZE = { gruen: 100, graugruen: 200, rot: 300, violett: 400 };
function halme() {
  const m = new FlaechenMaterial(0.25), z = rauschen.sample(positionWorld.xz.div(1.9)).toVar(), art = floor(uv().x.div(100)).toVar();
  const rot = smoothstep(0.14, 0.40, uv().y.add(z.b.sub(0.5).mul(0.22))), gruen = mix(color(0x263f10), color(0x465f1a), z.a);
  const blatt = select(art.greaterThan(3.5), color(0x6f4fa8), select(art.greaterThan(2.5), color(0x4a141c), select(art.greaterThan(1.5), color(0x6c7a58), color(0x4d7526))));
  m.side = THREE.DoubleSide; m.normalNode = normalViewGeometry;
  m.roughness = 0.9;
  m.colorNode = select(art.greaterThan(0.5), blatt, mix(gruen, mix(color(0x470811), color(0x611b0d), z.b), rot)).mul(uv().y.mul(2.2).add(0.45).min(1));       // am Fuss im eigenen Schatten
  return ohneVorpass(m, mix(0.5, 1, smoothstep(0, 0.25, uv().y)));
}

// Der niedrige Teppich (Entscheid 66, Fotos w23 bis w28): Polster aus Rosetten der Hauswurz, graugrün mit dunkelroten Spitzen, an roten Trieben;
// dazwischen Inseln eines feinen, hellgrünen Polsters, von denen nur ein Teil gelb blüht, und wenig dunkler Grund. Wo was wächst, rechnet das
// Material je Bildpunkt und teppich() dasselbe für einen Ort: Danach setzt szene/moebel/begruenung.js die Kärtchen.
// insel und gelb: Schwellen im Rauschen; das Gelb folgt den Wolken über Meter, so stehen die Blüten in losen Gruppen. offen: dunkler Grund
const TEPPICH = { mass: 1.35, insel: [0.60, 0.67], gelb: [-0.02, 0.10], offen: [0.27, 0.19] };
// Gelb der Blüten: frisch, verblühend orange, grünlich. Linear
const GELB = [[0.68, 0.40, 0], [0.68, 0.29, 0], [0.56, 0.40, 0]].map(f => vec3(...f));
export function teppich(x, z) {
  const { data, width: N } = rauschen.value.image, wert = (u, v, k) => {   // wie die Grafikkarte: zwischen vier Punkten gemittelt, kachelnd
    const a = u * N - 0.5, b = v * N - 0.5, i = Math.floor(a), j = Math.floor(b), an = (p, q) => data[(((q % N + N) % N) * N + (p % N + N) % N) * 4 + k] / 255;
    return lerp(lerp(an(i, j), an(i + 1, j), a - i), lerp(an(i, j + 1), an(i + 1, j + 1), a - i), b - j);
  };
  const T = TEPPICH, wolke = wert(x / 6.7, z / 6.7, 2) + wert((x * 0.829 - z * 0.559) / 2.9, (x * 0.559 + z * 0.829) / 2.9, 3) - 1;        // wolken() in muster.js
  const insel = smooth(...T.insel, wert(x / T.mass, z / T.mass, 3)), polster = wert(x / T.mass, z / T.mass, 2);
  return { insel, gelb: insel * smooth(...T.gelb, wolke), offen: (1 - insel) * (1 - smooth(T.offen[1], T.offen[0], polster)), polster };
}

// Eine Rosette der Hauswurz von oben. q: Ort, Mitte 0, Rand 1; z: zwei Zufallszahlen. Drei Kränze zu acht spitzen Blättern, jeder um ein halbes
// Blatt gedreht, die inneren liegen über den äusseren. Ergebnis: rand (Abstand zum gezackten Umriss, darin positiv), hell (Relief), spitze (Anteil Rot)
function rosette(q, z) {
  const r = q.length().toVar(), t = r.mul(3).toVar(), i = floor(t).min(2).toVar(), f = t.sub(i).toVar();
  const a = abs(fract(q.y.atan(q.x).mul(8 / 6.2832).add(i.mul(0.5)).add(z.x)).sub(0.5)).mul(2).toVar();       // 0: Mitte des Blatts, 1: zwischen zweien
  const breit = f.oneMinus().mul(1.1), blatt = smoothstep(-0.15, 0.10, breit.sub(a)).toVar();               // dahinter liegt der nächste Kranz im Schatten
  return { rand: float(1).sub(a.div(1.1)).max(0).add(2).div(3).sub(r), hell: mix(0.38, f.mul(0.45).add(0.82).sub(a.mul(0.45)), blatt), spitze: smoothstep(0.35, 0.85, f).mul(blatt).mul(i.mul(0.15).add(0.7)) };
}
// Farbe dazu: graugrün, einzelne rötlich überlaufen. fern: 1, wo die Blätter kleiner als Bildpunkte sind; dort gilt das Mittel
const MITTEL = { hell: 0.84, spitze: 0.20 };
function wurzfarbe(ros, z, fern) {
  const grund = mix(mix(color(0x557a48), color(0x7d9c66), z.x), color(0x7a4a3c), smoothstep(0.62, 1, z.y).mul(0.7));
  return mix(grund, color(0x842028), mix(ros.spitze, MITTEL.spitze, fern)).mul(mix(ros.hell, MITTEL.hell, fern));
}

// Der Teppich als Boden. Das Bild ist Moos: Seine Helligkeit gibt das Relief der Inseln und des Grunds. Rosetten von 3,5 cm sind gerechnet statt als Bild,
// ebenso die roten Triebe dazwischen. Darüber stehen Kärtchen (sedumbluete()); hier liegt nur ihr gelber Schimmer für die Ferne und für das
// Spiegelbild, wo sie fehlen.
const sedum = () => flaeche({ glanz: 0.25, satz: 'sedum', farbe: 0x5c5a34, art: 'hex', normal: 0.9, rau: 0.8, rauVar: 0.4, wolke: [0.12, 0], mische: (anteil, w, n) => {
  const p = positionWorld.xz, hell = luminance(anteil).toVar(), gross = rauschen.sample(p.div(TEPPICH.mass)).toVar();
  const offen = smoothstep(TEPPICH.offen[1], TEPPICH.offen[0], gross.b).oneMinus().toVar();
  const k = koerner(p.add(gross.rg.sub(0.5).mul(0.02)), 0.035, 0.22), insel = smoothstep(...TEPPICH.insel, gross.a.add(k.z.y.sub(0.5).mul(0.10)).add(hell.sub(1).mul(0.03))).toVar(), gelb = insel.mul(smoothstep(...TEPPICH.gelb, w.m));      // am Rand der Inseln entscheidet jede Rosette für sich
  const fern = smoothstep(0.07, 0.24, k.spur).toVar(), ros = rosette(k.ab.div(k.z.x.mul(0.10).add(0.47)), k.z);
  const da = smoothstep(0, 0.06, ros.rand).mul(step(offen.mul(0.75), k.z.y)).toVar();      // auf dem offenen Grund stehen nur einzelne
  const trieb = smoothstep(0.045, 0.015, abs(fract(gross.a.mul(7).add(gross.r.mul(0.6))).sub(0.5))).mul(0.8);                // rote Triebe: Höhenlinien des Rauschens
  const grund = mix(color(0x2b241d), color(0x7c2a2c), trieb).mul(hell.mul(0.7).add(0.3));
  const wurz = mix(grund, wurzfarbe(ros, k.z, 0).mul(hell.mul(0.15).add(0.85)), da), weit = mix(wurzfarbe(ros, vec2(0.5, 0.78), 1).mul(0.86), color(0x2b241d), offen.mul(0.7)).mul(hell.mul(0.4).add(0.6));
  n.assign(mix(mix(n, n.mul(0.25), da.mul(fern.oneMinus())).add(k.ab.mul(vec2(1, -1)).mul(da).mul(fern.oneMinus()).mul(1.2)), n, insel));
  const gruen = mix(color(0x55742a), color(0x7f9238), fract(gross.a.mul(9))).mul(hell.mul(0.75).add(0.25));
  const c = mix(mix(wurz, weit, fern), gruen, insel);
  return mix(c, GELB[0].mul(0.8), gelb.mul(0.45).mul(smoothstep(4, 10, positionView.z.negate())));
} });

// Kärtchen des Teppichs: Blütenstände des Sedums (flache Dolden von 2 bis 3 cm auf kurzen Stielen) oder Rosetten der Hauswurz. Ein Kärtchen aus
// szene/moebel/begruenung.js trägt vier Reihen zu vier und drei Feldern mit je höchstens einer davon, ausgestanzt wie die Löcher im Lochblech.
// Texturkoordinaten in Feldern:
//   u = Feld 0 bis 4 + 8 · Zufallszahl des Kärtchens,  v = Feld 0 bis 4 + 8 · Dichte (0 bis 7) + 64, wenn es die untere Lage ist, + 128 für Rosetten
// Die untere Lage liegt 12 mm tiefer, trägt dasselbe und zeigt es im Schatten der oberen: So sieht man von der Seite eine Dicke. Aus der Ferne
// geht das Muster in seinen Mittelwert über. Es steht nicht im Vorpass, liest den Schatten aber dort: Der gilt für den Boden gleich dahinter.
const DOLDE = 0.47;                              // Radius der grössten in Feldern
function sedumbluete() {
  const m = new FlaechenMaterial(0.08), wurz = step(128, uv().y);
  m.roughness = 0.85; m.alphaToCoverage = true; m.userData.ohneVorpass = true;
  m.colorNode = Fn((_, builder) => {
    const art = wurz.toVar(), versetzt = mod(floor(uv().y), 2).mul(0.5).toVar(), p = vec2(uv().x.sub(versetzt), uv().y.sub(art.mul(128))).toVar(), i = floor(p).toVar(), unten = step(64, p.y).toVar(), oben = vec2(i.x, i.y.sub(unten.mul(64))).toVar();
    const a = fract(oben.xyx.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();  // Zufall je Feld, in beiden Lagen gleich
    a.addAssign(a.dot(a.yzx.add(33.33)));
    const z = fract(a.xxy.add(a.yzz).mul(a.zyx)).toVar(), feld = mod(i, 8).toVar(), ort = feld.sub(1.5).add(vec2(versetzt, 0));     // jede zweite Reihe um ein halbes Feld versetzt, mit drei statt vier Dolden
    const dichte = floor(oben.y.div(8)).add(1).div(8).mul(smoothstep(2.5, 1.3, ort.length()).mul(0.6).add(0.4)).toVar();       // zum Rand des Kärtchens lockerer
    const q = fract(p).sub(0.5).sub(z.xy.sub(0.5).mul(0.24)).toVar(), r = q.length().toVar(), w = q.y.atan(q.x).toVar();
    const zacken = w.mul(8).add(z.x.mul(6.28)).cos().add(w.mul(13).add(z.y.mul(6.28)).cos().mul(0.6)).div(1.6).toVar();          // ungleich lange Blütenblätter
    const flach = smoothstep(0.55, 0.15, positionViewDirection.dot(normalViewGeometry).abs()).toVar();      // von der Seite stehen die Dolden hintereinander: dichter und heller, wenig Boden dazwischen
    const gross = z.y.mul(0.3).add(0.7).mul(DOLDE).mul(unten.mul(-0.15).add(1)).mul(flach.mul(0.1).add(1)).mul(art.mul(0.12).add(1)).toVar();
    const dx = dFdx(uv()).length().toVar(), dy = dFdy(uv()).length().toVar(), spur = max(dx, dy), fern = smoothstep(0.35, 0.9, dx.mul(dy).sqrt()).toVar();
    const ros = rosette(q.div(gross), z.zx), umriss = mix(gross.mul(zacken.mul(0.22).add(flach.mul(0.15).add(0.78))).sub(r), ros.rand.mul(gross), art);
    const rand = umriss.div(spur.max(1e-3)).add(0.5).clamp(0, 1), da = step(z.z, dichte).mul(step(feld.x.add(versetzt), 3.1));
    const deckt = mix(rand.mul(da), dichte.mul(0.85), fern).toVar();
    if (builder.renderer.currentSamples > 0) deckt.lessThan(0.02).discard();
    else deckt.lessThan(select(fern.greaterThan(0.5), 0.12, 0.5)).discard();
    const innen = r.div(gross).clamp(0, 1).toVar(), gelb = mix(mix(GELB[0], GELB[1], smoothstep(0.65, 1, z.x)), GELB[2], smoothstep(0.65, 1, z.y));
    const zelle = fract(vec2(q.x.mul(3.2).sub(q.y.mul(1.9)), q.x.mul(1.9).add(q.y.mul(3.2))).add(z.xy)).sub(0.5), tupfen = smoothstep(0.55, 0.12, zelle.length());      // einzelne Blüten der Dolde
    const relief = mix(zacken.mul(0.5).add(0.5).mul(innen).mul(0.45).add(tupfen.mul(0.55)).add(0.28), 1.05, fern).mul(z.x.mul(0.4).add(0.85)).mul(flach.mul(0.1).add(1));     // dazwischen dunkler
    const farbe = mix(gelb.mul(relief), wurzfarbe(ros, mix(z.xy, vec2(0.5, 0.78), fern), smoothstep(0.10, 0.35, spur)), art);
    return vec4(farbe.mul(mix(vec3(1), mix(vec3(0.50, 0.46, 0.5), vec3(0.85, 0.80, 0.85), max(fern, flach)), unten)), deckt);
  })();
  // AgX bleicht Gelb am Tag sonst zu Sand: Blau geht erst hier unter null (wie in render/nach.js), denn Three.js kappt das Licht des Materials bei null
  m.outputNode = vec4(output.rgb.sub(vec3(0, 0, output.r.mul(wurz.oneMinus().mul(0.15)))), output.a);
  return m;
}

// Granulat (Fotos w18 und w34): Körner von 1,5 bis 2 mm, rund ein Viertel davon dunkel auf Hellgrau. Das Bild gibt nur die leise Unruhe auf Abstand, die
// Körner sind gerechnet und gehen in ihren Mittelwert über, sobald sie kleiner als ein Bildpunkt werden. So bleibt die Fläche ruhig und matt.
// korn: Raster in m, tief: Ton der dunklen Körner. Auch an senkrechten Flächen
const granulat = (hex, korn = 0.0017, tief = 0.38) => flaeche({ satz: 'boden', farbe: hex, art: 'hex', kachel: 0.5, grau: 1, kontrast: 0.6, rau: 0.8, rauVar: 0.3, normal: 0.15, korn: [0.05, 0.05], wolke: [0.03, -0.03], fleck: [0.03, 0.02], mische: anteil => {
  const p = select(abs(normalWorldGeometry.y).greaterThan(0.5), positionWorld.xz, vec2(positionWorld.x.add(positionWorld.z), positionWorld.y)), k = koerner(p, korn);
  const dunkel = smoothstep(0.52, 0.30, k.z.x).mul(smoothstep(0.75, 0.30, k.d)), hell = k.z.y.mul(0.36).add(1);
  return color(hex).mul(anteil).mul(mix(0.93, mix(hell, tief, dunkel), k.nah));
} });

// Polster mit vier Knöpfen (Foto w16): In den Mulden und den Falten, die von ihnen ausgehen, ist der Stoff dunkler. Die Form allein zeigt das nicht,
// denn unter dem Dach kommt das Himmelslicht von allen Seiten fast gleich. Texturkoordinaten in m, das Polster misst darin 0,43 × 0,49
const geknoepft = c => {
  const q = abs(uv().sub(vec2(0.215, 0.245))).sub(vec2(0.0717, 0.0817)).toVar(), r2 = q.dot(q).toVar();
  const falte = q.y.atan(q.x.add(1e-5)).mul(7).add(0.8).cos().mul(0.5).add(0.5);
  return c.mul(float(1).sub(r2.div(-0.00036).exp().mul(0.42)).sub(r2.div(-0.0026).exp().mul(falte).mul(0.20)));
};

// Die vier gehauenen Figuren, matt und leicht rau. uv.x + 10 · Art (5 dazu, damit die Zahl nie kippt): 0 Vogel, cremeweisser Marmor mit feinen Adern
// quer darüber; 1 Frosch, reinweisser, feinkörniger Marmor; 2 Schnecke, feiner grauer Granit; 3 Hase, verwittert grauweiss mit dunklen Flechten;
// 4 Kerbe unter dem Schnabel des Vogels: sein Marmor, mit uv.y (0 bis 0,11) immer tiefer im eigenen Schatten
function figurenstein() {
  const m = new FlaechenMaterial(0.35);
  const alles = Fn(() => {
    const roh = floor(uv().x.div(10)).toVar(), hohl = step(3.5, roh).toVar(), art = roh.mul(hohl.oneMinus()).toVar(), ist = k => step(k - 0.5, art).mul(step(art, k + 0.5)), p = positionWorld, s = p.x.add(p.z).toVar();
    const wolke = rauschen.sample(vec2(s.mul(0.8), p.y.mul(1.4)).add(art.mul(0.37))).toVar(), fein = rauschen.sample(vec2(s, p.y).mul(3.1).add(p.zx.mul(1.3)).add(art.mul(0.21))).toVar(), korn = rauschen.sample(uv().div(vec2(0.11))).toVar();
    const c = mix(mix(color(0xd9d1c4), color(0xe4e2dd), ist(1)), mix(color(0x8f8d86), color(0xa8a191), ist(3)), step(1.5, art)).toVar();
    const ader = smoothstep(0.16, 0.0, abs(fract(p.y.mul(9).add(s.mul(3)).add(wolke.b.mul(1.1))).sub(0.5))).mul(smoothstep(0.40, 0.85, fein.a));
    c.assign(mix(c, color(0x8f7d72), ader.mul(0.40).mul(ist(0))));
    c.mulAssign(korn.r.sub(0.5).mul(mix(0.22, 0.9, ist(2))).add(1));      // Granit: feine dunkle und helle Körner; bei den anderen nur ein Hauch
    const flechte = smoothstep(0.66, 0.70, rauschen.sample(vec2(s, p.y).mul(6).add(p.zx.mul(2))).b).mul(ist(3));
    c.assign(mix(c, color(0x39362f), flechte.mul(0.75)));
    c.mulAssign(wolke.a.sub(0.5).mul(mix(0.10, 0.5, ist(3))).add(1));
    c.mulAssign(uv().y.div(0.11).clamp(0, 1).mul(hohl).mul(-0.68).add(1));
    return mat3(c.clamp(0, 0.95), vec3(korn.rg.sub(0.5).mul(mix(1.0, 0.8, step(1.5, art))), 0.85), vec3(0));
  })().toVar();
  return setze(m, alles);
}

// Weisse Papierkugeln der Girlande an der Westfront, waagrecht gerippt. uv.y läuft von Pol zu Pol. Leuchten lässt sie render/solar.js
function papierkugel() {
  const m = standard(0xeceae4, 0.9), r = uv().y.mul(9);
  m.colorNode = color(0xeceae4).mul(abs(fract(r).sub(0.5)).mul(2).pow(4).mul(smoothstep(0.5, 0.15, max(abs(dFdx(r)), abs(dFdy(r))))).mul(-0.35).add(1));
  return m;
}

const TABELLE = {
  /* Bau */
  'boden': () => granulat(0xa8a9a7),                                     // Belag des Balkons
  'decke': () => flaeche({ satz: 'decke', farbe: 0xb5b3a8, kontrast: 0.3, grau: 0.5, rau: 0.88, normal: 0.3, korn: [0.16, 0.08], wolke: [0.08, 0.05], fleck: [0.08, 0] }),
  'putz': () => flaeche({ satz: 'putz', farbe: 0x77787c, kontrast: 1, grau: 1, rau: 0.93, normal: 2.0, korn: [0.05, 2.0], wolke: [0.06, 0.03], fleck: [0.05, 0], glanz: 0.5 }),
  'beton': () => flaeche({ satz: 'boden', farbe: 0xa1a2a1, kachel: 0.42, kontrast: 0.8, grau: 1, rau: 0.86, rauVar: 0.4, normal: 0.5, korn: [0.10, 0.2], unten: 0.7, wolke: [0.08, 0.05], fleck: [0.08, 0.04] }),     // Bordstein, Sockel, Aufsatz am Geländer: feinkörniger Überzug, etwas heller als der Boden (Fotos w13 und w17)
  'granit': () => flaeche({ satz: 'granit', farbe: 0xdcdee0, kachel: 0.7, kontrast: 1.6, grau: 1, rau: 0.80, normal: 0.3, wolke: [0.06, 0.04], glanz: 0.5 }),      // die vier Scheiben im Steingarten
  'kies': () => flaeche({ satz: 'kies', farbe: 0x776f66, oben: true, kachel: 1.7, kontrast: 1.6, grau: 0.4, rau: 0.85, normal: 1.3, wolke: [0.12, 0], glanz: 0.3 }),
  'erde': () => flaeche({ satz: 'kies', farbe: 0x35281f, oben: true, kontrast: 0.7, grau: 1, rau: 1, normal: 1.2, wolke: [0.10, 0], glanz: 0.2 }),
  'rinne': () => flaeche({ satz: 'decke', farbe: 0xc9c9c4, kontrast: 0.5, grau: 1, rau: 0.8, normal: 0.3, korn: [0.10, 0.1], wolke: [0.06, 0.03], fleck: [0.08, 0] }),     // weisslich gestrichen (Fotos w13 und w17), ohne Laub und Moos
  'sedum': sedum,
  'gelaender': () => lochblech({ farbe: 0x2f333a, rau: 0.45 }),            // anthrazit, pulverbeschichtet
  'stahl': () => lack({ farbe: 0x393d45, rau: 0.5, korn: [0.035, 0.12], wolke: [0.06, 0.05], fleck: [-0.10, 0.12] }),       // Stützen, geschlossene Teile des Geländers: dazu etwas Staub
  // Geländer der Begrünung und des Steingartens: dasselbe Blech, auf allen Fotos deutlich heller als das am Balkon (w06, w08, w22, w31)
  'gelaender-hoch': () => kaumSonne(lochblech({ farbe: 0x989ca5, rau: 0.55 })),
  'stahl-hoch': () => kaumSonne(lack({ farbe: 0x6b6f78, rau: 0.55, korn: [0.035, 0.12], wolke: [0.06, 0.05], fleck: [-0.10, 0.12] })),
  'rahmen': () => lack({ farbe: 0x36383e, rau: 0.48, glanz: 0.35 }),
  'verzinkt': () => lack({ farbe: 0x9c9e9f, rau: 0.5, metall: 0.6, korn: [0.06, 0.06], wolke: [0.10, 0.10], fleck: [0.12, 0.10] }),                          // matt verzinkter Stahl: Handlauf, Halter der Markise
  'tuer-grau': () => standard(0x9c9ea0, 0.5),                             // hellgrau lackierte Metalltür
  'tuer-putz': () => lack({ farbe: 0x808285, rau: 0.55 }),                // Tür des Reduits, im Ton der Wand daneben (w32, w33)
  'glas': () => new THREE.MeshPhysicalNodeMaterial({ color: 0x05080d, roughness: 0.06, metalness: 0, ior: 1.5 }),   // ohne Spiegelbild (Stufe «niedrig»); sonst ersetzt es render/spiegel.js
  /* Möbel */
  'holz-weiss': () => lack({ farbe: 0xe9e6de, rau: 0.55, korn: [0.08, 0.10], wolke: [0.03, 0.05] }),
  'holz-natur': () => flaeche({ satz: 'holz-natur', farbe: 0x8f5f38, kontrast: 1.3, grau: 0.25, rau: 0.68, normal: 2.5, quer: true, wolke: [0.16, 0.08] }),
  'holz-rot': () => flaeche({ satz: 'holz-natur', farbe: 0xba7a3c, kontrast: 1.2, grau: 0.3, rau: 0.72, normal: 2.5, quer: true, wolke: [0.12, 0.06] }),     // Hochbeet an der Hausecke, hell orangebraun lasiert (w14, w21)
  'rinde': () => flaeche({ satz: 'rinde', farbe: 0x6b5b4c, rau: 0.95, normal: 1.5, quer: true, wolke: [0.10, 0], glanz: 0.4 }),         // Holzscheite in der Feuerschale
  'polster': () => flaeche({ satz: 'polster', farbe: 0x626368, rau: 0.95, normal: 1.2, wolke: [0.06, 0], glanz: 0.3 }),                 // Sitzkissen der weissen Stühle, dunkelgrau (Angabe des Bauherrn)
  'polster-hell': () => flaeche({ satz: 'polster', farbe: 0xbdb6a8, rau: 0.95, normal: 1.2, wolke: [0.05, 0], glanz: 0.4 }),            // Stoff der Lounge, hell graubeige
  'kokos': () => flaeche({ satz: 'kokos', farbe: 0x8a5f32, rau: 1, normal: 1, wolke: [0.10, 0], zusatz: gebraucht(0.72, 0), glanz: 0.2 }),        // Fussmatte mit dunklen Punkten (Foto 01)
  'corten': () => flaeche({ satz: 'corten', farbe: 0x6e3820, kontrast: 1.1, rau: 0.85, normal: 1, wolke: [0.14, 0.05], glanz: 0.4 }),
  'edelstahl': () => lack({ farbe: 0xa6a7a8, rau: 0.3, metall: 1, korn: [0.05, 0.05], wolke: [0.04, 0.10] }),
  'ofenblech': () => lack({ farbe: 0x9c928a, rau: 0.36, metall: 1, korn: [0.05, 0.05], wolke: [0.10, 0.10] }),        // Gehäuse des ersten Pizzaofens: Stahl, von der Hitze bräunlich angelaufen (Fotos w02 und w15)
  'schwarz-matt': () => standard(0x151517, 0.42),
  'schwarz-rau': () => lack({ farbe: 0x1a1a1c, rau: 0.85, korn: [0.05, 0.10], glanz: 0.3 }),            // schwarzer Kunststoff im Freien und Grund der Fugen: spiegelt den Himmel kaum
  'terrakotta': () => lack({ farbe: 0xac6040, rau: 0.88, korn: [0.10, 0.25], wolke: [0.12, 0.03] }),
  'stein-weiss': () => lack({ farbe: 0xd4d1c9, rau: 0.62, korn: [0.07, 0.15], wolke: [0.08, 0.08], fleck: [0.10, 0.05] }),   // matter weisser Stein: Knöpfe der Loungepolster
  'graeser': () => halme(),
  'sedumbluete': () => sedumbluete(),
  'figurenstein': () => figurenstein(),
  'holz-bank': () => flaeche({ satz: 'holz-natur', farbe: 0x8a7866, kontrast: 1.4, grau: 0.6, rau: 0.82, normal: 2.5, quer: true, wolke: [0.16, 0.05], zusatz: gebraucht(0, 0.85), glanz: 0.5 }),      // Gartenbank: hell graubraun verwittert, in den Fasern Reste grauweisser Farbe (w05, w07)
  'solar-kugeln': () => standard(0xeceae4, 0.55),                         // Kugeln der Bogenlichter
  'solar-linsen': () => standard(0xeceae4, 0.55),                         // weisse Unterseiten der Wegleuchten
  'girlande-kugeln': () => papierkugel(),
  'waschbeton': () => flaeche({ satz: 'waschbeton', farbe: 0xb5b2a4, kontrast: 1.2, grau: 0.3, rau: 0.88, normal: 1, wolke: [0.12, 0.04], fleck: [0.12, 0], glanz: 0.4 }),          // Betonband, Trittplatten
  'pflaster': () => flaeche({ satz: 'waschbeton', farbe: 0xa3a3a1, art: 'steine', kachel: 0.30, kontrast: 1.1, grau: 0.6, rau: 0.90, normal: 0.8, wolke: [0.14, 0.04], fleck: [0.16, 0], glanz: 0.4 }),     // Platten des Sitzplatzes
  'flusskiesel': () => flaeche({ satz: 'flusskiesel', farbe: 0x9e9c94, kachel: 1.1, rau: 0.68, normal: 1, wolke: [0.08, 0], glanz: 0.6 }),
  'bordstein': () => granulat(0xc4c5c3),
  'beton-alt': () => flaeche({ satz: 'waschbeton', farbe: 0x6a6256, kontrast: 1.2, grau: 0.3, rau: 0.92, normal: 1, wolke: [0.16, 0.04], fleck: [0.16, 0], glanz: 0.3 }),         // verwitterte Platten der Abstellecke (w31)
  'beton-dunkel': () => flaeche({ satz: 'decke', farbe: 0x4b4849, kontrast: 0.7, grau: 1, rau: 0.9, normal: 0.6, korn: [0.10, 0.25], wolke: [0.14, 0], fleck: [0.12, 0], glanz: 0.4 }),       // Platten beim Turm
  'kokos-natur': () => flaeche({ satz: 'kokos', farbe: 0x9a7440, rau: 1, normal: 1, wolke: [0.08, 0], glanz: 0.2 }),              // Fussmatte am Anfang der Trittplatten
  'laub': () => ohneVorpass(lack({ farbe: 0x56604c, rau: 0.8, wolke: [0.25, 0], glanz: 0.4 }), 0.8),    // Olive, Lavendel
  'glas-klar': () => new THREE.MeshStandardNodeMaterial({ color: 0x0a0c0d, roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false }),   // Scheiben der Laternen: fast schwarz, sonst leuchtet das Glas neben dem Lichtdraht milchig
  /* Balkon nach den Winterfotos (docs/aufnahme/winter-2026.md) */
  'farbtafel': () => farbtafel(),                                         // alles Kleine und Bunte: eine Farbe oder ein Bild je Texturkoordinate (farbtafel.js)
  'geflecht': () => ohneVorpass(geflecht({ netz: 0x222428, stoff: 0x3e4045, rau: 0.62 }), 0.85),            // Streckmetall und Gewebe. Nicht im Vorpass: Durch die Maschen sieht man den Boden, und der braucht seinen eigenen Schatten
  'holz-sand': () => flaeche({ satz: 'holz-grau', farbe: 0xb9b5aa, kontrast: 0.9, grau: 0.7, rau: 0.72, normal: 1.6, quer: true, wolke: [0.10, 0.05] }),            // Bretter des grauen Tischs und seiner Bänke, hell sandgrau
  'holz-verwittert': () => flaeche({ satz: 'holz-natur', farbe: 0x6f5b49, kontrast: 1.2, grau: 0.7, rau: 0.8, normal: 2.2, quer: true, wolke: [0.16, 0.06] }),       // Klapptisch und Palettensofa
  'polster-grau': () => flaeche({ satz: 'polster', farbe: 0xb8b7b9, rau: 0.95, normal: 1.2, wolke: [0.05, 0], glanz: 0.4, zusatz: geknoepft }),            // Stuhlpolster am schwarzen Tisch, 0,43 × 0,49
  'polster-rosa': () => flaeche({ satz: 'polster', farbe: 0xbc7086, rau: 0.95, normal: 0.9, wolke: [0.06, 0], glanz: 0.4 })             // Palettensofa, altrosa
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
