// Strahl gegen die Stellvertreter, analytisch im Shader. Körper und Vorauswahl kommen von render/schatten/verdeckung.js:
//   uA[k] = Ecke unten, Dichte (1 − durchlass)     uB[k] = Ecke oben, ab 1 ein Zylinder, dazu der Saum in m
//   durchlicht(o, d, zelle, platz)   Anteil Licht (0 bis 1), der von o bis o + d durchkommt; geprüft werden die höchstens vier Körper,
//                                    die zwischen dieser Raumzelle und dieser Lampe stehen können
//   treffer(o, d, xi)                nächster Körper in Richtung d (Länge 1): x = Abstand in m, y = Nummer, −1 = nichts, −2 = Mauerwerk
//   seite(k, H)                      Normale des Körpers k am Punkt H auf seiner Oberfläche
//   albedo                           Uniform-Feld: Rückwurf je Körper
// Gezählt wird nur der EINTRITT in einen Körper: Liegt der Startpunkt darin, zählt dieser nicht, sonst läge jedes Möbel im Schatten seines
// eigenen Stellvertreters. Ausnahme wie bei den geschlossenen Schatten: Führt der Weg durch mehr als einen guten Meter Mauerwerk, kommt nichts durch.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, Break, abs, dot, float, fract, int, length, max, min, select, sign, smoothstep, sqrt, uniform, uniformArray, vec2, vec3 } from 'three/tsl';

// Rückwurf (Farbe in sRGB) je Stellvertreter, nach den Materialien in material/index.js. Der erste passende Eintrag gilt.
const FARBEN = [
  [/^platte-balkon/, 0xa2a3a1], [/^platte-sitzplatz/, 0x746d62], [/^begruenung/, 0x5c5a34],
  [/^dach/, 0xb5b3a8], [/^(haus|reduit|trennwand|turm)/, 0x77787c],
  [/^fenster/, 0x474542],                        // meist dunkles Glas (4 %), dazwischen Rahmen und zwei Wandstücke
  [/^gelaender/, 0x2f333a], [/^(stuetze|schraenke)/, 0x393d45], [/^(tisch-weiss|stuhl-(ost|west))/, 0xe9e6de], [/^(tisch-grau|bank)/, 0xb9b5aa],
  [/^tisch-schwarz/, 0x222428], [/^stuehle-schwarz/, 0x9c9b9d], [/^sofa/, 0xbc7086], [/^ofen-1/, 0xa6a7a8], [/^grill/, 0x202022], [/^ofen-2/, 0x4a4a4c],
  [/^couchtisch/, 0x8f5f38], [/^gartenbank/, 0x7a6a5c], [/^lounge/, 0xbdb6a8], [/^hochbeet/, 0x9a5127], [/^kraeuterwagen/, 0x484d56],
  [/^feuerschale/, 0x6e3820], [/^hase/, 0xa8a191], [/^olive/, 0x5c6446]
];

export function baueSchnitt(liste, sicht, { alle = false } = {}) {
  const { uA, uB, kandidaten, abstand } = sicht, MAUER = 1.2;
  const farbe = new THREE.Color();
  const albedo = uniformArray(Array.from({ length: 40 }, (_, i) => {
    const o = liste[i], f = o && FARBEN.find(([muster]) => muster.test(o.name));
    if (f) farbe.set(f[1]); else farbe.setRGB(...(o ? o.albedo : [0, 0, 0]));           // set() rechnet nach linear um
    return new THREE.Vector4(farbe.r, farbe.g, farbe.b, o && o.wirft ? 1 : 0);
  }), 'vec4');
  const zahl = uniform(liste.length, 'int');

  // Eintritt und Austritt des Strahls o + t · d
  const spanne = (o, d, inv, a, b) => {
    const s = vec2(1, -1).toVar();
    If(b.w.greaterThan(0.95), () => {
      const R = b.x.sub(a.x).mul(0.5).toVar(), oc = o.xz.sub(a.xz.add(b.xz).mul(0.5)).toVar(), q = max(dot(d.xz, d.xz), 1e-8).toVar(), h = dot(oc, d.xz).toVar();
      const w = h.mul(h).sub(q.mul(dot(oc, oc).sub(R.mul(R)))).toVar();
      If(w.greaterThan(0), () => {
        const e = sqrt(w).toVar(), y0 = a.y.sub(o.y).mul(inv.y).toVar(), y1 = b.y.sub(o.y).mul(inv.y).toVar();
        s.assign(vec2(max(h.negate().sub(e).div(q), min(y0, y1)), min(h.negate().add(e).div(q), max(y0, y1))));
      });
    }).Else(() => {
      const t0 = a.xyz.sub(o).mul(inv).toVar(), t1 = b.xyz.sub(o).mul(inv).toVar(), n = min(t0, t1).toVar(), f = max(t0, t1).toVar();
      s.assign(vec2(max(n.x, max(n.y, n.z)), min(f.x, min(f.y, f.z))));
    });
    return s;
  };
  const kehrwert = d => vec3(1).div(select(abs(d).lessThan(1e-6), vec3(1e-6), d)).toVar();

  const durchlicht = Fn(([o, d, zelle, platz]) => {
    const v = float(1).toVar(), inv = kehrwert(d), l = length(d).toVar();
    const pruefe = k => {
      const a = uA.element(k).toVar(), b = uB.element(k).toVar(), s = spanne(o, d, inv, a, b), c = float(0).toVar();
      If(s.x.lessThan(s.y).and(s.y.greaterThan(0)).and(s.x.lessThan(0.999)), () => {
        If(s.x.greaterThan(0), () => {
          c.assign(a.w);
          If(b.w.fract().greaterThan(0), () => { c.mulAssign(smoothstep(0, b.w.fract(), abstand(o, a, b))); });      // Saum: Teile, die aus dem groben Umriss ragen
        }).Else(() => { c.assign(smoothstep(MAUER, 1.7, min(s.y, 1).mul(l))); });
      });
      v.mulAssign(float(1).sub(c));              // Lochblech: multipliziert statt ausgewürfelt, gleicher Mittelwert ohne zusätzliches Rauschen
    };
    if (alle) Loop(zahl, ({ i }) => { If(albedo.element(i).w.greaterThan(0.5), () => { pruefe(i); }); });
    else {
      const ids = kandidaten(zelle, platz).toVar();
      Loop(4, ({ i }) => {
        const id = ids.element(i).toVar();
        If(id.lessThan(0.5).or(v.lessThan(0.004)), () => { Break(); });
        pruefe(int(id).sub(1).toVar());
      });
    }
    return v;
  }).setLayout({ name: 'stDurchlicht', type: 'float', inputs: [{ name: 'o', type: 'vec3' }, { name: 'd', type: 'vec3' }, { name: 'zelle', type: 'ivec2' }, { name: 'platz', type: 'int' }] });

  // Halb durchlässige Körper werden hier ausgewürfelt (xi): Für den nächsten Treffer gibt es kein Produkt.
  // Die Scheibe vor der Fassade zählt nur von aussen: Rahmen und Storen liegen hinter ihr und sähen sonst überall ihre unbeleuchtete Rückseite.
  const scheibe = liste.findIndex(o => /^fenster/.test(o.name));
  const treffer = Fn(([o, d, xi]) => {
    const best = float(1e3).toVar(), nr = float(-1).toVar(), inv = kehrwert(d);
    Loop(zahl, ({ i }) => {
      const a = uA.element(i).toVar(), b = uB.element(i).toVar(), s = spanne(o, d, inv, a, b);
      If(s.x.lessThan(s.y).and(s.y.greaterThan(0)).and(s.x.lessThan(best)).and(i.notEqual(scheibe).or(d.z.lessThan(0))), () => {
        If(s.x.greaterThan(0), () => {
          If(fract(xi.add(float(i).mul(0.6180339887))).lessThan(a.w), () => { best.assign(s.x); nr.assign(float(i)); });
        }).ElseIf(s.y.greaterThan(MAUER), () => { best.assign(0); nr.assign(-2); });
      });
    });
    return vec2(best, nr);
  }).setLayout({ name: 'stTreffer', type: 'vec2', inputs: [{ name: 'o', type: 'vec3' }, { name: 'd', type: 'vec3' }, { name: 'xi', type: 'float' }] });

  const seite = Fn(([k, H]) => {
    const a = uA.element(k).toVar(), b = uB.element(k).toVar(), q = H.sub(a.xyz.add(b.xyz).mul(0.5)).div(b.xyz.sub(a.xyz).mul(0.5)).toVar(), n = vec3(0).toVar();
    const r = abs(q).toVar(), mantel = b.w.greaterThan(0.95).toVar();
    If(mantel, () => { r.assign(vec3(length(q.xz), r.y, 0)); });
    If(r.y.greaterThan(max(r.x, r.z)), () => { n.assign(vec3(0, sign(q.y), 0)); })
      .ElseIf(mantel, () => { n.assign(vec3(q.x, 0, q.z).normalize()); })
      .ElseIf(r.x.greaterThan(r.z), () => { n.assign(vec3(sign(q.x), 0, 0)); })
      .Else(() => { n.assign(vec3(0, 0, sign(q.z))); });
    return n;
  }).setLayout({ name: 'stSeite', type: 'vec3', inputs: [{ name: 'k', type: 'int' }, { name: 'H', type: 'vec3' }] });

  return { durchlicht, treffer, seite, albedo };
}
