// Bausteine der Materialien in TSL: Texturen in echter Grösse, Hex-Kacheln gegen Wiederholung, feines Korn für die Nähe,
// Wolken und Flecken über grosse Flächen, Lochblech. Alle Zahlen gehen als Uniform hinein: Materialien gleicher Bauart teilen so einen Shader.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, cameraPosition, screenCoordinate, dFdx, dFdy, float, floor, fract, luminance, mat3, max, metalness, diffuseColor, mix, mod, normalMap, normalWorldGeometry, positionWorld, select, smoothstep, specularColor, specularColorBlended, specularF90, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { DIM, TER } from '../masse.js';
import { satz } from './laden.js';
import { rauschen } from './rauschen.js';

const zahl = v => uniform(v), farbe = hex => uniform(new THREE.Color(hex));

const zufall2 = p => {                           // zwei Zufallszahlen je ganzzahligem Punkt, ohne Sinus: auf jedem Handy gleich
  const a = fract(p.xyx.mul(vec3(0.1031, 0.1030, 0.0973))).toVar();
  a.addAssign(a.dot(a.yzx.add(33.33)));
  return fract(a.xx.add(a.yz).mul(a.zy));
};

// Ort auf der Fläche in Metern, unabhängig von den Texturkoordinaten: waagrecht (x, z), senkrecht (x + z, y). Alle Wände stehen achsparallel.
const liegt = step(0.5, abs(normalWorldGeometry.y));
const ortFlaeche = mix(vec2(positionWorld.x.add(positionWorld.z), positionWorld.y), positionWorld.xz, liegt);

// Wolken (−1 bis 1) und Flecken (0 bis 1). Zwei Abfragen in verschiedenen, gegeneinander gedrehten Massstäben: Das gemeinsame Muster
// wiederholt sich auf der ganzen Terrasse nicht. An Wänden ist die zweite Abfrage in die Höhe gezogen und gibt Wasserläufe.
function wolken() {
  const p = ortFlaeche.toVar();
  const b = rauschen.sample(p.div(6.7)).b;
  const gedreht = vec2(p.x.mul(0.829).sub(p.y.mul(0.559)), p.x.mul(0.559).add(p.y.mul(0.829))).div(2.9);
  const a = rauschen.sample(mix(vec2(p.x.div(1.7), p.y.div(9.1)), gedreht, liegt)).a;
  const m = a.add(b).sub(1).toVar();
  return { m, s: smoothstep(0.60, 0.74, a).mul(smoothstep(0.52, 0.66, b)).toVar() };
}

// Wie MeshStandardNodeMaterial, dazu «glanz»: Anteil des üblichen Glanzes nichtmetallischer Flächen. Splitt, Pflanzen und Stoff verschlucken ihn
// zwischen Körnern und Fasern; ohne das liegt draussen am Tag ein weisslicher Schleier auf allem Dunklen.
export class FlaechenMaterial extends THREE.MeshStandardNodeMaterial {
  static get type() { return 'FlaechenMaterial'; }
  constructor(glanz) { super(); this.glanz = zahl(glanz); }
  setupSpecular() {
    const f0 = this.glanz.mul(0.04);
    specularColor.assign(vec3(f0)); specularColorBlended.assign(mix(vec3(f0), diffuseColor.rgb, metalness)); specularF90.assign(this.glanz.max(metalness));
  }
}

/* ---------- Abfrage der Texturen ----------
   Jede liefert { farbe: vec3 linear, n: Steigung in u und v, rau }. Die Normal Map wird zur Steigung (xy / z): So lassen sich mehrere addieren. */
const steigung = n => n.xy.mul(2).sub(1).div(n.z.mul(2).sub(1).max(0.35));

// quer (Uniform, 0 oder 1): Die Maserung des Bilds liegt in u, die Latten laufen in v. Als Zahl statt als zweiter Shader.
function einfach(s, k, quer) {
  const p = mix(uv(), uv().yx, quer).div(k).toVar(), nr = s.nrNode.sample(p).toVar(), n = steigung(nr).toVar();
  return { farbe: s.farbeNode.sample(p).rgb, n: mix(n, n.yx, quer), rau: nr.a };
}

// Hex-Kacheln (nach Mikkelsen, «Practical Real-Time Hex-Tiling»): Jeder Punkt liegt in einem Dreieck; an seinen Ecken sitzt je ein eigener,
// zufällig verschobener und gedrehter Ausschnitt. Überblendet wird schmal, damit die Körnung scharf bleibt. Ausschnitte ohne Gewicht
// werden nicht abgefragt: Im Mittel sind es 1,15 statt drei. Normal Map, Rauheit und Korn entfallen, sobald ein Bildpunkt FERN Punkte des Bilds
// überdeckt: Dann mittelt sich das Relief ohnehin weg.
const HEX = 3.4641016, SCHMAL = 14, REST = 0.08, FERN = [3, 6];
function hexFarbe(s, k) {
  const st = uv().div(k).toVar(), dx = dFdx(st).toVar(), dy = dFdy(st).toVar();
  const g = st.mul(HEX), schief = vec2(g.x.sub(g.y.mul(0.57735027)), g.y.mul(1.15470054)).toVar();
  const basis = floor(schief).toVar(), f = fract(schief).toVar(), z = float(1).sub(f.x).sub(f.y).toVar();
  const o = step(0, z.negate()).toVar(), v = o.mul(2).sub(1).toVar(), u = float(1).sub(o);
  const w = vec3(z.negate().mul(v), o.sub(f.y.mul(v)), o.sub(f.x.mul(v))).max(0).pow(SCHMAL).toVar();
  w.divAssign(w.x.add(w.y).add(w.z));
  w.assign(w.sub(REST).max(0));
  w.divAssign(w.x.add(w.y).add(w.z));
  const c = vec3(0).toVar(), n = vec2(0).toVar(), r = float(0).toVar();
  const nah = float(1).sub(smoothstep(...FERN, dx.length().min(dy.length()).mul(s.px))).toVar();
  [[w.x, vec2(o, o)], [w.y, vec2(o, u)], [w.z, vec2(u, o)]].forEach(([gewicht, ecke]) => {
    If(gewicht.greaterThan(0), () => {
      const e = basis.add(ecke).toVar(), zz = zufall2(e).toVar(), winkel = zz.x.mul(6.2832), co = winkel.cos().toVar(), si = winkel.sin().toVar();
      const dreh = p => vec2(p.x.mul(co).sub(p.y.mul(si)), p.x.mul(si).add(p.y.mul(co)));
      const mitte = vec2(e.x.add(e.y.mul(0.5)), e.y.mul(0.8660254)).div(HEX).toVar();
      const p = dreh(st.sub(mitte)).add(zz).toVar(), px = dreh(dx).toVar(), py = dreh(dy).toVar();
      c.addAssign(s.farbeNode.sample(p).grad(px, py).rgb.mul(gewicht));
      If(nah.greaterThan(0), () => {
        const nr = s.nrNode.sample(p).grad(px, py).toVar(), q = steigung(nr).toVar();
        n.addAssign(vec2(q.x.mul(co).add(q.y.mul(si)), q.y.mul(co).sub(q.x.mul(si))).mul(gewicht));   // Steigung zurückdrehen
        r.addAssign(nr.a.mul(gewicht));
      });
    });
  });
  return { farbe: c, n: n.mul(nah), rau: mix(s.rau, r, nah), nah };
}

// Sitzplatz: ein eigener Ton je gebauter Platte (szene/terrasse.js: TER.stein, halb versetzt), 0,88 bis 1,12, und dunkle Kanten: In den
// Fugen liegt Schmutz, und die gefasten Ränder sehen kaum Himmel. Unter dem Dach sind die Platten sauberer und heller, dort regnet es nicht hin.
// Den Ausschnitt des Bilds verschiebt schon die Geometrie.
function steinton() {
  const mass = vec2(...TER.stein), p = positionWorld.xz.sub(vec2(TER.paveX, TER.paveN)).div(mass).toVar(), i = floor(p.x).toVar();
  const q = vec2(p.x, p.y.sub(mod(i, 2).mul(0.5))).toVar(), rand = float(0.5).sub(abs(fract(q).sub(0.5))).mul(mass).toVar();         // Abstand zur Fuge in m
  const zz = zufall2(vec2(i, floor(q.y)).add(7)).toVar(), dach = smoothstep(DIM.roofX - 0.35, DIM.roofX + 0.45, positionWorld.x.add(zz.y.mul(0.3))).mul(0.16);
  return zz.x.mul(0.24).add(0.88).add(dach).mul(smoothstep(0.001, 0.007, rand.x.min(rand.y)).mul(0.55).add(0.45));
}

// Runde Körper im Zufallsraster, ohne Textur: Blättchen des Sedums, Blüten. p in m, g: Rasterweite, streu: wie weit die Mitte vom Raster abweicht. Ergebnis: { d: Abstand zur Mitte in
// Rastern, ab: Richtung dorthin, z: zwei Zufallszahlen je Feld, spur: Felder je Bildpunkt, nah: 1 in der Nähe, 0, sobald ein Feld kleiner als zwei Bildpunkte wird }
// Das Raster ist gedreht, jede zweite Reihe versetzt und jede Reihe zufällig verschoben: Sonst liest das Auge aus Stehhöhe ein Gewebe.
export function koerner(p, g, streu = 0.4) {
  const q = vec2(p.x.mul(0.83).sub(p.y.mul(0.56)), p.x.mul(0.56).add(p.y.mul(0.83))).div(g).toVar(), reihe = floor(q.y).toVar();
  const x = q.x.add(zufall2(vec2(reihe, 3.7)).x.mul(0.5)).add(mod(reihe, 2).mul(0.5)).toVar(), i = vec2(floor(x), reihe).toVar(), z = zufall2(i).toVar();
  const ab = vec2(fract(x), fract(q.y)).sub(0.5).sub(z.sub(0.5).mul(streu)).toVar(), spur = max(dFdx(q).length(), dFdy(q).length());
  return { d: ab.length().toVar(), ab, z, spur: spur.toVar(), nah: float(1).sub(smoothstep(0.35, 0.8, spur)).toVar() };
}
// Dunkle Punkte der Fussmatte (Foto 01): versetzte Reihen, je 32 mm. Und weisser Abrieb auf altem Holz (Foto 04): wo das Bild hell ist und das
// Rauschen es will. Beides in einem Shader, die Uniform wählt.
export function gebraucht(punkte, abrieb) {
  const u = uniform(new THREE.Vector2(punkte, abrieb));
  return (c, anteil, w) => {
    const q = uv().div(vec2(0.032, 0.028)).toVar(), reihe = floor(q.y);
    const d = vec2(fract(q.x.add(mod(reihe, 2).mul(0.5))).sub(0.5), fract(q.y).sub(0.5)).length(), rand = max(dFdx(q).length(), dFdy(q).length()).add(0.08);
    const punkt = float(1).sub(smoothstep(float(0.27).sub(rand), rand.add(0.27), d)), fein = rauschen.sample(uv().yx.div(vec2(1.5, 0.07))).toVar();         // schmale Streifen in Faserrichtung
    const weg = smoothstep(0.58, 0.80, fein.b.mul(0.65).add(fein.a.mul(0.35)).add(w.m.mul(0.12)).add(luminance(anteil).sub(1).mul(0.25)));
    return mix(c.mul(punkt.mul(u.x).oneMinus()), vec3(0.50, 0.46, 0.40), weg.mul(u.y));
  };
}

/* ---------- Materialien ---------- */
// satz: Name in laden.js. farbe: Zielfarbe (sRGB), wird zum Mittel der Fläche. kontrast: wie stark das Bild davon abweicht (1 = wie das Bild).
// grau: 1 nimmt dem Bild seine eigenen Farben. rau: mittlere Rauheit, rauVar: Anteil der Schwankung aus dem Bild. normal: Stärke der Normal Map.
// art: 'kachel', 'hex' (nur grosse Flächen: Boden, Begrünung) oder 'steine' (je Platte des Sitzplatzes ein eigener Ton). quer: Maserung des Bilds liegt in u, die Latten laufen in v.
// oben: true zeigt das Bild nur auf Flächen, die nach oben schauen (Beläge); seitlich und nach unten bleibt es einfarbig.
// glanz: siehe FlaechenMaterial. zusatz(farbe): verändert die fertige Farbe, kostet einen eigenen Shader.
// korn: [Kachel in m, Stärke] feines Detail für die Nähe. unten: Abdunklung der Seiten, die nach unten schauen (Fugengrund). wolke, fleck: [Farbe, Rauheit], Anteil der Schwankung. mische(anteil, wolken): eigene Färbung.
export function flaeche({ satz: name, farbe: ziel, kontrast = 1, grau = 0, rau = 0.8, rauVar = 1, normal = 1, art = 'kachel', kachel, quer = false, oben = false,
  korn = [0.1, 0], unten = 0, wolke = [0, 0], fleck = [0, 0], glanz = 1, mische, zusatz }) {
  const s = satz(name), m = new FlaechenMaterial(glanz), k = zahl(kachel || s.kachel);
  const uZiel = farbe(ziel), uMittel = uniform(new THREE.Vector3(...s.farbe)), uBild = uniform(new THREE.Vector3(kontrast, grau, normal)), uRau = uniform(new THREE.Vector3(rau, rauVar, s.rau));
  // Alle Zahlen sind Uniforms, auch die abgeschalteten: Sämtliche Materialien der Art «kachel» teilen so einen einzigen Shader.
  const uWolke = uniform(new THREE.Vector4(wolke[0], wolke[1], fleck[0], fleck[1])), uKorn = uniform(new THREE.Vector3(korn[0], korn[1], unten)), uArt = uniform(new THREE.Vector2(quer ? 1 : 0, oben ? 1 : 0));
  const alles = Fn(() => {                       // Spalten: Farbe; Steigung und Rauheit
    const hex = art === 'hex', t = hex ? hexFarbe(s, k) : einfach(s, k, uArt.x);
    const anteil = t.farbe.div(uMittel).toVar(), zeigt = max(step(0.5, normalWorldGeometry.y), hex ? 0 : uArt.y.oneMinus()).toVar();       // anteil: 1 = Mittel des Bilds
    anteil.assign(mix(vec3(1), anteil, zeigt));
    anteil.assign(mix(anteil, vec3(luminance(anteil)), uBild.y));
    anteil.assign(mix(vec3(1), anteil, uBild.x).max(0.02));
    const n = t.n.mul(uBild.z).mul(zeigt).toVar(), r = uRau.x.add(t.rau.sub(uRau.z).mul(uRau.y)).toVar();
    const w = wolken(), c = (mische ? mische(anteil, w, n) : anteil.mul(uZiel)).toVar();
    if (art === 'steine') c.mulAssign(steinton());
    c.mulAssign(w.m.mul(uWolke.x).add(1).sub(w.s.mul(uWolke.z)));
    r.addAssign(w.m.mul(uWolke.y).add(w.s.mul(uWolke.w)));
    const fein = uv().div(uKorn.x).toVar(), fx = dFdx(fein).toVar(), fy = dFdy(fein).toVar();
    If(hex ? t.nah.greaterThan(0) : uKorn.y.greaterThan(0), () => { n.addAssign(rauschen.sample(fein).grad(fx, fy).rg.sub(0.5).mul(uKorn.y).mul(hex ? t.nah : 1)); });      // ohne Korn keine Abfrage
    c.mulAssign(float(1).sub(uKorn.z.mul(step(0.5, normalWorldGeometry.y.negate()))));
    if (zusatz) c.assign(zusatz(c, anteil, w));
    return mat3(c.clamp(0, 0.95), vec3(n, r.clamp(0.08, 1)), vec3(0));
  })().toVar();
  return setze(m, alles);
}

// Ohne Bild, nur mit der Rauschtextur: Lack, Metall, Stein, Laub
export function lack({ farbe: ziel, rau, metall = 0, korn = [0.05, 0], wolke = [0, 0], fleck = [0, 0], glanz = 1 }) {
  const m = new FlaechenMaterial(glanz), uZiel = farbe(ziel);
  const uW = uniform(new THREE.Vector4(...wolke, ...fleck)), uK = uniform(new THREE.Vector3(...korn, rau));
  const alles = Fn(() => {
    const w = wolken(), c = uZiel.mul(w.m.mul(uW.x).add(1).sub(w.s.mul(uW.z)));
    const n = rauschen.sample(uv().div(uK.x)).rg.sub(0.5).mul(uK.y);
    return mat3(c.clamp(0, 0.95), vec3(n, uK.z.add(w.m.mul(uW.y)).add(w.s.mul(uW.w)).clamp(0.08, 1)), vec3(0));
  })().toVar();
  m.metalnessNode = zahl(metall);
  return setze(m, alles);
}
export function setze(m, alles) {
  m.colorNode = alles.element(0);
  m.roughnessNode = alles.element(1).z;
  m.normalNode = normalMap(vec3(alles.element(1).xy.mul(0.5).add(0.5), 1));
  return m;
}

// Deckung im Fernbereich: Die Maske der Kantenglättung kennt nur wenige Stufen (bei vier Abtastungen 0, ¼, ½, ¾, 1). Eine Fläche, deren Mittelwert
// langsam steigt, springt darum an einer geraden Linie von durchscheinend auf dicht. Ein festes Punktmuster (interleaved gradient noise) streut
// den Wert um höchstens eine halbe Stufe: Aus der Linie wird ein Verlauf. Ohne Zeit darin, also ohne Flimmern im Stand.
const gestreut = (a, fern, abtastungen) => {
  const p = floor(screenCoordinate.xy), z = fract(fract(p.x.mul(0.06711056).add(p.y.mul(0.00583715))).mul(52.9829189));
  return a.add(z.sub(0.5).div(abtastungen).mul(fern));
};

/* ---------- Lochblech ----------
   Runde Löcher im geraden Raster, je Feld von 13,5 cm (szene/gelaender.js) neun nebeneinander. Raster und Radius geben 30 % offene Fläche,
   dieselbe Zahl wie durchlass in szene/stellvertreter.js. Das Blech ist 2 mm dick: Schräg gesehen deckt der hintere Lochrand einen Teil ab.
   Kein Mischen, kein Sortieren: Die Deckung geht als Maske in die vier Abtastungen der Kantenglättung (Alpha to Coverage). Werden die Löcher
   kleiner als rund zwei Bildpunkte, geht das Muster in seinen Mittelwert über; darum flimmert es in der Ferne nicht. */
const RASTER = 0.015, OFFEN = 0.3, DICKE = 0.002, LOCH = Math.sqrt(OFFEN / Math.PI);        // LOCH: Radius in Rastern, 4,6 mm
export const LOCHRASTER = RASTER;                // szene/gelaender.js legt die Löcher mittig in die Felder
export function lochblech({ farbe: ziel, rau, metall = 0 }) {
  const m = new FlaechenMaterial(0.5), uZiel = farbe(ziel);
  m.metalness = metall; m.roughness = rau;
  m.alphaToCoverage = true;
  m.colorNode = Fn((_, builder) => {
    const quer = abs(normalWorldGeometry.x).greaterThan(0.5);             // Geländer West: Das Raster beginnt an einem anderen Bruchteil
    const p = uv().div(RASTER).add(vec2(select(quer, 1 / 3, 2 / 3), 1 / 3)).toVar();
    const dx = dFdx(p).toVar(), dy = dFdy(p).toVar(), spur = max(dx.length(), dy.length());
    const zelle = fract(p).sub(0.5).toVar();
    // Der hintere Rand liegt, vom Auge aus gesehen, um «schub» Raster verschoben
    const v = cameraPosition.sub(positionWorld).toVar(), tief = abs(select(quer, v.x, v.z)).max(1e-3);
    const schub = vec2(select(quer, v.z, v.x), v.y).div(tief).mul(DICKE / RASTER).toVar();
    const deckung = q => {
      const l = q.length().max(1e-3).toVar(), r = q.div(l).toVar(), breite = vec2(r.dot(dx), r.dot(dy)).length().max(1e-3);
      return l.sub(LOCH).div(breite).add(0.5).clamp(0, 1);
    };
    const vorn = deckung(zelle).toVar(), hinten = deckung(zelle.sub(schub)).toVar(), q = schub.length().div(2 * LOCH).min(1).toVar();
    const mittel = float(1).sub(float(1).sub(q.mul(float(1.25).sub(q.mul(0.25)))).max(0).mul(OFFEN));
    const fern = smoothstep(0.15, 0.40, spur).toVar(), a = mix(max(vorn, hinten), mittel, fern).toVar(), stufen = builder.renderer.currentSamples;
    if (stufen > 0) { a.assign(gestreut(a, fern, stufen)); a.lessThan(0.02).discard(); }
    else a.lessThan(select(fern.greaterThan(0.5), 0, 0.5)).discard();     // ohne Kantenglättung: Löcher nur in der Nähe, in der Ferne geschlossen
    const lochrand = hinten.sub(vorn).max(0).mul(fern.oneMinus());        // im Loch sieht man die dunklere Schnittkante
    return vec4(uZiel.mul(lochrand.mul(-0.5).add(1)), a);
  })();
  return m;
}

/* ---------- Geflecht ----------
   Streckmetall der Tischplatte und Gewebe der Stuhllehnen in einem Shader; u ab 100 heisst Gewebe. Rauten mit den Diagonalen «raute»,
   offen ist der mittlere Teil von 2 · halb je Richtung. Wie beim Lochblech: Deckung als Maske in die Abtastungen der Kantenglättung, das
   Blech hat eine Dicke, und in der Ferne steht der gerechnete Mittelwert. Flach gesehen schliessen sich die Maschen, die Platte wird
   zur ruhigen dunklen Fläche. Texturkoordinaten des Streckmetalls: u = x, v = z in Metern, ohne Drehung. */
export function geflecht({ netz, stoff, rau }) {
  const m = new FlaechenMaterial(0.6), uNetz = farbe(netz), uStoff = farbe(stoff);
  m.roughness = rau; m.alphaToCoverage = true;
  m.colorNode = Fn((_, builder) => {
    const gewebe = uv().x.greaterThan(50).toVar(), raute = select(gewebe, vec2(0.0024, 0.0024), vec2(0.013, 0.020)).toVar(), halb = select(gewebe, 0.17, 0.335).toVar();
    const schraeg = q => vec2(q.x.add(q.y), q.x.sub(q.y)), p = schraeg(uv().div(raute)).toVar();
    const breite = max(abs(dFdx(p)).add(abs(dFdy(p))), vec2(1e-4)).toVar();
    const v = cameraPosition.sub(positionWorld).toVar();
    const schub = select(gewebe, vec2(0), schraeg(v.xz.div(abs(v.y).max(1e-3)).mul(0.001).div(raute))).toVar();
    const steg = q => { const a = abs(fract(q).sub(0.5)).sub(halb).div(breite).add(0.5).clamp(0, 1).toVar(); return max(a.x, a.y); };
    const vorn = steg(p).toVar(), tiefer = max(steg(p.sub(schub.mul(0.5))), steg(p.sub(schub))).toVar();
    const offen = halb.mul(2).sub(abs(schub)).max(0).toVar(), mittel = float(1).sub(offen.x.mul(offen.y));
    const fern = smoothstep(0.4, 0.8, max(breite.x, breite.y)).toVar(), a = mix(max(vorn, tiefer), mittel, fern).toVar(), stufen = builder.renderer.currentSamples;
    if (stufen > 0) { a.assign(gestreut(a, fern, stufen)); a.lessThan(0.02).discard(); }
    else a.lessThan(select(fern.greaterThan(0.5), 0, 0.5)).discard();
    const kante = tiefer.sub(vorn).max(0).mul(fern.oneMinus());
    return vec4(select(gewebe, uStoff, uNetz).mul(kante.mul(-0.35).add(1)), a);
  })();
  return m;
}
