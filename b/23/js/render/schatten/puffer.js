// Die Durchgänge für Schatten und Umgebungsverdeckung, alle in einem Bruchteil der Auflösung, ohne Zufall und ohne Verlauf:
//   vorpass(scene, camera)   Geometrie ohne Licht: rgb = Normale in der Welt, a = Abstand (−z) in m, 0 = nichts. Gleich wie der
//                            Vorpass der Strahlen: Solange beide Quellen rechnen, genügt so einer für beide (quelle() in eigenerDurchgang)
//   lampenfeld()             die eingeschalteten Lampen als Uniform-Feld
//   schattenpuffer(…)        je Bildpunkt das Verhältnis «mit Schatten / ohne Schatten» des direkten Lampenlichts und die Verdeckung
//   eigenerDurchgang(…)      rechnet den Puffer auf Zuruf statt beim Lesen; für den gemeinsamen Leser in render/strahlen/lesen.js
//   hochrechnen(…)           läuft im Material: vier Nachbarn, gewichtet nach Lage, Tiefe und Normale des wirklichen Bildpunkts
// Format des Puffers: RGBA8, rgb = Wurzel des Verhältnisses je Farbkanal, a = Anteil des Halbraums, der frei ist.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, dot, exp, float, floor, int, ivec2, max, min, normalViewGeometry, normalWorld, normalWorldGeometry, pass, positionView, positionViewDirection, positionWorld, pow, renderGroup, rtt, screenCoordinate, select, textureSize, uniform, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import { abfall } from '../lichterfeld.js';
import { Paar } from '../strahlen/lesen.js';
import * as sonne from '../sonne.js';

const VERSATZ = 0.01;                            // gerechnet wird 1 cm vor der Fläche, damit sie sich nicht selbst beschattet
const UNBEKANNT = 1 / 255;                       // kleinster Wert in acht Bit; alles darunter gilt als unbekannt
const WEIT = 40;                                 // m: weiter weg steht nichts, was Lampenlicht bekommt

// Vor jedem Bild zu setzen (vorBild in schatten/index.js): Grösse des Hauptbilds in Bildpunkten, halber Bildpunkt des kleinen Puffers in 1 m Abstand
export const uVoll = uniform(new THREE.Vector2(1, 1)), uPunkt = uniform(0.001);

export function vorpass(scene, camera) {
  const p = pass(scene, camera, { samples: 0 });
  p.transparent = false; p.name = 'vorpass';
  return p;
}
export function vorpassMaterial() {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'vorpass'; m.lights = false; m.fog = false;
  m.fragmentNode = vec4(normalWorld, positionView.z.negate());
  m.blending = THREE.NoBlending;                 // sonst mischt auch ein deckendes Material nach dem Alphakanal
  return m;
}

// Folgt dem Vorrat an Punktlichtern (render/licht.js): eine einzige Quelle für Lichtschleife und Schatten, samt Flackern.
export function lampenfeld(hoechstens) {
  const ort = Array.from({ length: hoechstens }, () => new THREE.Vector4()), farbe = Array.from({ length: hoechstens }, () => new THREE.Vector4());
  const n = uniform(0, 'int');
  return {
    ort: uniformArray(ort, 'vec4'), farbe: uniformArray(farbe, 'vec4'), n,       // ort.w: Radius, negativ = flache Leuchte nach unten; farbe.w: Platz in quellen() + Radius für den Halbschatten
    folge(vorrat) {
      let k = 0;
      for (const p of vorrat) {
        const u = p.userData;
        if (!p.visible || u.platz === undefined) continue;
        ort[k].set(p.position.x, p.position.y, p.position.z, u.richtung ? -u.radius : u.radius);
        farbe[k].set(p.color.r * p.intensity, p.color.g * p.intensity, p.color.b * p.intensity, u.platz + Math.min(0.99, u.kegel));
        k++;
      }
      n.value = k;
    }
  };
}

export function schattenpuffer(vor, camera, sicht, lampen) {
  const uInv = uniform(camera.projectionMatrixInverse), uWelt = uniform(camera.matrixWorld), tex = vor.getTextureNode();
  const knoten = Fn(() => {
    const g = tex.sample(uv()).toVar(), aus = vec4(1).toVar();
    If(g.a.greaterThan(0.01).and(g.a.lessThan(WEIT)).and(dot(g.xyz, g.xyz).greaterThan(0.25)), () => {
      const c = uInv.mul(vec4(uv().x.mul(2).sub(1), float(1).sub(uv().y).mul(2).sub(1), 0.5, 1)).xyz.toVar();
      const pv = c.div(c.z.negate()).mul(g.a);                            // Ort im Kameraraum, aus dem Abstand
      const n = g.xyz.normalize().toVar(), p = uWelt.mul(vec4(pv, 1)).xyz.add(n.mul(VERSATZ)).toVar();
      const zelle = sicht.ort(p).toVar(), w0 = g.a.mul(uPunkt).add(0.001).toVar();       // Halbschatten mindestens einen Bildpunkt breit, sonst flimmern ferne Kanten
      const ohne = vec3(0).toVar(), mit = vec3(0).toVar();
      Loop(lampen.n, ({ i }) => {
        const o = lampen.ort.element(i).toVar(), v = o.xyz.sub(p).toVar(), cos = dot(n, v).toVar();
        const d2 = dot(v, v).toVar(), d = d2.sqrt().toVar(), flach = select(o.w.lessThan(0), max(v.y.div(d), 0), 1);
        const w = cos.div(d).mul(abfall(d2, o.w)).mul(flach).toVar();     // muss dieselbe Formel sein wie in lichterfeld.js
        If(w.greaterThan(0), () => {
          const f = lampen.farbe.element(i).toVar(), e = f.xyz.mul(w).toVar();
          ohne.addAssign(e);
          mit.addAssign(e.mul(sicht.lampe(p, o.xyz, f.w.fract(), zelle, int(f.w), w0)));
        });
      });
      // Wurzel: acht Bit reichen so auch im tiefen Schatten. Genau 0 heisst «keine Lampe sieht diese Fläche an»: Das Verhältnis ist dort unbekannt.
      const bekannt = ohne.x.add(ohne.y).add(ohne.z).greaterThan(1e-6);
      aus.assign(vec4(select(bekannt, max(mit.div(max(ohne, 1e-7)).sqrt(), UNBEKANNT * 2), vec3(0)), sicht.umgebung(p, n, zelle)));
    });
    return aus;
  });
  return rtt(knoten(), null, null, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}

// Der Vorpass hängt am Knoten des Puffers und läuft dabei von selbst mit. fremd: Ziel des Vorpasses der Strahlen aus demselben Bild. Dann liest der
// Puffer dieses, nimmt seine Grösse an, und der eigene Vorpass ruht: Die ganze Form zweimal zu zeichnen, kostete rund 80 000 Dreiecke je Bild.
export function eigenerDurchgang(puffer, vor) {
  const m = new THREE.NodeMaterial(), quad = new THREE.QuadMesh(m), voll = new THREE.Vector2();
  let zustand;
  const tief = vor.getTextureNode(), male = vor.updateBefore.bind(vor);
  let ruht = false;
  vor.updateBefore = bild => (ruht ? undefined : male(bild));
  m.fragmentNode = puffer.node; m.name = quad.name = 'schattenpuffer';
  return (renderer, fremd = null) => {
    renderer.getDrawingBufferSize(voll);
    ruht = !!fremd; tief.value = (fremd || vor.renderTarget).texture;
    if (fremd) puffer.renderTarget.setSize(fremd.width, fremd.height); else puffer.setSize(voll.x, voll.y);
    zustand = THREE.RendererUtils.resetRendererState(renderer, zustand);
    renderer.setRenderTarget(puffer.renderTarget);
    quad.render(renderer);
    THREE.RendererUtils.restoreRendererState(renderer, zustand);
  };
}

// Zeichnet reflector() die Szene für das Fensterglas, gilt der Kontext des Durchgangs weiter, aber mit fremder Kamera: Der Puffer passt
// dann nicht. «haupt» ist nur für die Hauptkamera 1; im Spiegelbild bleibt das Licht darum ohne Schatten.
// sonnenbild: Knoten des Sonnenpuffers (render/sonne.js), gleich gross. Ergebnis: a = Verhältnis und Verdeckung, b.x = Sicht auf die Sonne
export function hochrechnen(puffer, vor, camera, sonnenbild, grob) {
  const tief = vor.getTextureNode(), haupt = uniform(1).setGroup(renderGroup).onRenderUpdate(f => f.camera === camera ? 1 : 0);
  return Fn(() => {
    const z = positionView.z.negate().toVar(), n = normalWorldGeometry, erg = vec4(1).toVar(), hell = float(1).toVar();
    // Schräg gesehene Flächen: Die Tiefe ändert sich von Punkt zu Punkt stark, ohne dass eine Kante da ist
    const eng = z.mul(0.01).add(0.004).div(max(abs(dot(normalViewGeometry, positionViewDirection)), 0.08)).toVar();
    If(haupt.greaterThan(0.5).and(z.lessThan(WEIT)), () => {
      const gr = vec2(textureSize(tief, 0)).toVar(), c = screenCoordinate.xy.mul(gr).div(uVoll).sub(0.5).toVar(), b = floor(c).toVar(), f = c.sub(b).toVar();
      const s = vec4(0).toVar(), g = float(0).toVar(), l = float(0).toVar(), gl = float(0).toVar();
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, y]) => {
        const i = ivec2(min(max(b.add(vec2(x, y)), vec2(0)), gr.sub(1))).toVar(), t = tief.load(i).toVar(), v = puffer.load(i).toVar();
        // Gefaste und runde Kanten finden oft keine passende Normale; dann zählt fast nur die Tiefe
        const wl = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02)
          .mul(exp(abs(t.a.sub(z)).div(eng).negate()).mul(pow(max(dot(t.xyz, n), 0), 8).add(0.02)).add(1e-5)).toVar(), w = wl.mul(select(v.x.greaterThan(UNBEKANNT), 1, 0.01)).toVar();
        s.addAssign(v.mul(w)); g.addAssign(w);
        If(sonne.u.scheint.greaterThan(0.5), () => { l.addAssign(sonnenbild.load(i).x.mul(wl)); gl.addAssign(wl); });       // ohne «bekannt»: Ob eine Lampe hierher leuchtet, geht die Sonne nichts an
      });
      erg.assign(s.div(g)); erg.xyz.mulAssign(erg.xyz);
      If(sonne.u.scheint.greaterThan(0.5), () => { hell.assign(l.div(gl)); });
    }).Else(() => { if (grob) hell.assign(grob(positionWorld)); });
    return Paar(erg, vec4(hell));
  })();
}
