// Bausteine der Materialien in TSL: Texturen in echter Grösse, Hex-Kacheln gegen Wiederholung, feines Korn für die Nähe,
// Wolken und Flecken über grosse Flächen, Lochblech. Alle Zahlen gehen als Uniform hinein: Materialien gleicher Bauart teilen so einen Shader.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, cameraPosition, dFdx, dFdy, float, floor, fract, luminance, mat3, max, mix, mod, normalMap, normalWorldGeometry, positionWorld, select, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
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

/* ---------- Abfrage der Texturen ----------
   Jede liefert { farbe: vec3 linear, n: Steigung in u und v, rau }. Die Normal Map wird zur Steigung (xy / z): So lassen sich mehrere addieren. */
const steigung = n => n.xy.mul(2).sub(1).div(n.z.mul(2).sub(1).max(0.35));

function einfach(s, k, quer) {
  const p = (quer ? uv().yx : uv()).div(k), nr = s.nrNode.sample(p).toVar(), n = steigung(nr);
  return { farbe: s.farbeNode.sample(p).rgb, n: quer ? n.yx : n, rau: nr.a };
}

// Hex-Kacheln (nach Mikkelsen, «Practical Real-Time Hex-Tiling»): Jeder Punkt liegt in einem Dreieck; an seinen Ecken sitzt je ein eigener,
// zufällig verschobener und gedrehter Ausschnitt. Überblendet wird schmal, damit die Körnung scharf bleibt. Ausschnitte ohne Gewicht
// werden nicht abgefragt: Im Mittel sind es weniger als zwei statt drei.
const HEX = 3.4641016, SCHMAL = 7;
function hexFarbe(s, k) {
  const st = uv().div(k).toVar(), dx = dFdx(st).toVar(), dy = dFdy(st).toVar();
  const g = st.mul(HEX), schief = vec2(g.x.sub(g.y.mul(0.57735027)), g.y.mul(1.15470054)).toVar();
  const basis = floor(schief).toVar(), f = fract(schief).toVar(), z = float(1).sub(f.x).sub(f.y).toVar();
  const o = step(0, z.negate()).toVar(), v = o.mul(2).sub(1).toVar(), u = float(1).sub(o);
  const w = vec3(z.negate().mul(v), o.sub(f.y.mul(v)), o.sub(f.x.mul(v))).max(0).pow(SCHMAL).toVar();
  w.divAssign(w.x.add(w.y).add(w.z));
  w.assign(w.sub(0.04).max(0));
  w.divAssign(w.x.add(w.y).add(w.z));
  const c = vec3(0).toVar(), n = vec2(0).toVar(), r = float(0).toVar();
  [[w.x, vec2(o, o)], [w.y, vec2(o, u)], [w.z, vec2(u, o)]].forEach(([gewicht, ecke]) => {
    If(gewicht.greaterThan(0), () => {
      const e = basis.add(ecke).toVar(), zz = zufall2(e).toVar(), winkel = zz.x.mul(6.2832), co = winkel.cos().toVar(), si = winkel.sin().toVar();
      const dreh = p => vec2(p.x.mul(co).sub(p.y.mul(si)), p.x.mul(si).add(p.y.mul(co)));
      const mitte = vec2(e.x.add(e.y.mul(0.5)), e.y.mul(0.8660254)).div(HEX).toVar();
      const p = dreh(st.sub(mitte)).add(zz).toVar(), px = dreh(dx).toVar(), py = dreh(dy).toVar();
      const nr = s.nrNode.sample(p).grad(px, py).toVar(), q = steigung(nr).toVar();
      c.addAssign(s.farbeNode.sample(p).grad(px, py).rgb.mul(gewicht));
      n.addAssign(vec2(q.x.mul(co).add(q.y.mul(si)), q.y.mul(co).sub(q.x.mul(si))).mul(gewicht));     // Steigung zurückdrehen
      r.addAssign(nr.a.mul(gewicht));
    });
  });
  return { farbe: c, n, rau: r };
}

// Sitzplatz: ein eigener Ton je gebautem Stein (szene/terrasse.js: 14 Reihen, 60 cm lang, halb versetzt), 0,85 bis 1,15, und dunkle Kanten:
// In den Fugen liegt Schmutz, und die gefasten Ränder sehen kaum Himmel. Den Ausschnitt des Bilds verschiebt schon die Geometrie.
function steinton() {
  const mass = vec2((DIM.aptX - TER.paveX) / 14, 0.60), p = positionWorld.xz.sub(vec2(TER.paveX, TER.paveN)).div(mass).toVar(), i = floor(p.x).toVar();
  const q = vec2(p.x, p.y.sub(mod(i, 2).mul(0.5))).toVar(), rand = float(0.5).sub(abs(fract(q).sub(0.5))).mul(mass).toVar();         // Abstand zur Fuge in m
  return zufall2(vec2(i, floor(q.y)).add(7)).x.mul(0.3).add(0.85).mul(smoothstep(0.002, 0.011, rand.x.min(rand.y)).mul(0.7).add(0.3));
}

/* ---------- Materialien ---------- */
// satz: Name in laden.js. farbe: Zielfarbe (sRGB), wird zum Mittel der Fläche. kontrast: wie stark das Bild davon abweicht (1 = wie das Bild).
// grau: 1 nimmt dem Bild seine eigenen Farben. rau: mittlere Rauheit, rauVar: Anteil der Schwankung aus dem Bild. normal: Stärke der Normal Map.
// art: 'kachel', 'hex' (nur grosse Flächen) oder 'steine' (je Platte des Sitzplatzes ein eigener Ton). quer: Maserung des Bilds liegt in u, die Latten laufen in v.
// korn: [Kachel in m, Stärke] feines Detail für die Nähe; nur damit wirkt unten: Abdunklung der Seiten, die nach unten schauen (Fugengrund). wolke, fleck: [Farbe, Rauheit], Anteil der Schwankung. mische(anteil, wolken): eigene Färbung.
export function flaeche({ satz: name, farbe: ziel, kontrast = 1, grau = 0, rau = 0.8, rauVar = 1, normal = 1, art = 'kachel', kachel, quer = false,
  korn, unten = 0, wolke, fleck = [0, 0], metall = 0, mische }) {
  const s = satz(name), m = new THREE.MeshStandardNodeMaterial({ metalness: metall }), k = zahl(kachel || s.kachel);
  const uZiel = farbe(ziel), uMittel = uniform(new THREE.Vector3(...s.farbe)), uBild = uniform(new THREE.Vector3(kontrast, grau, normal)), uRau = uniform(new THREE.Vector3(rau, rauVar, s.rau));
  const uWolke = wolke && uniform(new THREE.Vector4(wolke[0], wolke[1], fleck[0], fleck[1])), uKorn = korn && uniform(new THREE.Vector3(korn[0], korn[1], unten));
  const alles = Fn(() => {                       // Spalten: Farbe; Steigung und Rauheit
    const t = art === 'hex' ? hexFarbe(s, k) : einfach(s, k, quer);
    const anteil = t.farbe.div(uMittel).toVar();                          // 1 = Mittel des Bilds
    if (art === 'hex') {                         // Beläge liegen oben; seitlich und nach unten (Kies als Grund der Deckenfugen) bleibt es einfarbig
      const oben = step(0.5, normalWorldGeometry.y).toVar();
      anteil.assign(mix(vec3(1), anteil, oben)); t.n.mulAssign(oben);
    }
    anteil.assign(mix(anteil, vec3(luminance(anteil)), uBild.y));
    anteil.assign(mix(vec3(1), anteil, uBild.x).max(0.02));
    const n = t.n.mul(uBild.z).toVar(), r = uRau.x.add(t.rau.sub(uRau.z).mul(uRau.y)).toVar();
    const w = uWolke ? wolken() : null, c = (mische ? mische(anteil, w) : anteil.mul(uZiel)).toVar();
    if (art === 'steine') c.mulAssign(steinton());
    if (w) {
      c.mulAssign(w.m.mul(uWolke.x).add(1).sub(w.s.mul(uWolke.z)));
      r.addAssign(w.m.mul(uWolke.y).add(w.s.mul(uWolke.w)));
    }
    if (uKorn) {
      n.addAssign(rauschen.sample(uv().div(uKorn.x)).rg.sub(0.5).mul(uKorn.y));
      c.mulAssign(float(1).sub(uKorn.z.mul(step(0.5, normalWorldGeometry.y.negate()))));
    }
    return mat3(c.clamp(0, 0.95), vec3(n, r.clamp(0.08, 1)), vec3(0));
  })().toVar();
  return setze(m, alles);
}

// Ohne Bild, nur mit der Rauschtextur: Lack, Metall, Stein, Laub
export function lack({ farbe: ziel, rau, metall = 0, korn = [0.05, 0], wolke = [0, 0], fleck = [0, 0], mische }) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: metall }), uZiel = farbe(ziel);
  const uW = uniform(new THREE.Vector4(...wolke, ...fleck)), uK = uniform(new THREE.Vector3(...korn, rau));
  const alles = Fn(() => {
    const w = wolken(), c = (mische ? mische(w) : uZiel).mul(w.m.mul(uW.x).add(1).sub(w.s.mul(uW.z)));
    const n = rauschen.sample(uv().div(uK.x)).rg.sub(0.5).mul(uK.y);
    return mat3(c.clamp(0, 0.95), vec3(n, uK.z.add(w.m.mul(uW.y)).add(w.s.mul(uW.w)).clamp(0.08, 1)), vec3(0));
  })().toVar();
  return setze(m, alles);
}
function setze(m, alles) {
  m.colorNode = alles.element(0);
  m.roughnessNode = alles.element(1).z;
  m.normalNode = normalMap(vec3(alles.element(1).xy.mul(0.5).add(0.5), 1));
  return m;
}

/* ---------- Lochblech ----------
   Runde Löcher im geraden Raster, je Feld von 13,4 cm (szene/gelaender.js) neun nebeneinander. Raster und Radius geben 30 % offene Fläche,
   dieselbe Zahl wie durchlass in szene/stellvertreter.js. Das Blech ist 2 mm dick: Schräg gesehen deckt der hintere Lochrand einen Teil ab.
   Kein Mischen, kein Sortieren: Die Deckung geht als Maske in die vier Abtastungen der Kantenglättung (Alpha to Coverage). Werden die Löcher
   kleiner als rund zwei Bildpunkte, geht das Muster in seinen Mittelwert über; darum flimmert es in der Ferne nicht. */
const RASTER = 0.015, OFFEN = 0.3, DICKE = 0.002, LOCH = Math.sqrt(OFFEN / Math.PI);        // LOCH: Radius in Rastern, 4,6 mm
export function lochblech({ farbe: ziel, rau, metall = 0 }) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: metall, roughness: rau }), uZiel = farbe(ziel);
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
    const fern = smoothstep(0.15, 0.40, spur).toVar(), a = mix(max(vorn, hinten), mittel, fern).toVar();
    if (builder.renderer.currentSamples > 0) a.lessThan(0.02).discard();
    else a.lessThan(select(fern.greaterThan(0.5), 0, 0.5)).discard();     // ohne Kantenglättung: Löcher nur in der Nähe, in der Ferne geschlossen
    const lochrand = hinten.sub(vorn).max(0).mul(fern.oneMinus());        // im Loch sieht man die dunklere Schnittkante
    return vec4(uZiel.mul(lochrand.mul(-0.5).add(1)), a);
  })();
  return m;
}
