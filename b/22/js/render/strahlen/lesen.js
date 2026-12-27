// Ein Leser für beide Quellen: gerechnete Schatten (render/schatten) und Strahlen. Er steht vom ersten Bild an in den Shadern der Materialien.
// Welche Quelle gilt, sagen nur Uniforms und die Texturen in den Knoten T; der Wechsel im Betrieb übersetzt nichts. Zwei Leser nebeneinander
// gingen auch, verlängerten aber den Aufbau jedes Materials und damit das Warten auf das erste Bild.
//                 gerechnet (an 0, quelle 0)                Strahlen (quelle 1)
//   T.vor         Normale in der Welt, Abstand              dasselbe, eigener Vorpass
//   T.a           Wurzel des Verhältnisses, 0 = unbekannt   Verhältnis, −1 = unbekannt     (a: Umgebungsverdeckung, in beiden gleich gerechnet)
//   T.b           leer                                      Licht des Abprallers
//   T.sonne       Sicht auf die Sonne (render/sonne.js), in beiden dasselbe Bild, gerechnet aus dem Vorpass, der gerade gilt
// Solange die Strahlen ungesehen mitrechnen, liest auch die linke Spalte deren Vorpass: eigene(ziel).
// an blendet nur den Abpraller (render/lichterfeld.js: einfaches indirektes Licht gegen das der Strahlen).
import * as THREE from 'three/webgpu';
import { Fn, If, abs, clamp, dot, exp, float, floor, ivec2, max, mix, normalViewGeometry, normalWorldGeometry, positionView, positionViewDirection, positionWorld, pow, renderGroup, screenCoordinate, select, struct, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';

export const WEIT = 40;                          // m, wie in render/schatten/puffer.js
export const Paar = struct({ a: 'vec4', b: 'vec4' }, 'StPaar');
const UNBEKANNT = 1 / 255;                       // wie dort

// tiefe: mit Tiefenpuffer
export function ziel(name, anzahl, tiefe = false) {
  const t = new THREE.RenderTarget(1, 1, { depthBuffer: tiefe, type: THREE.HalfFloatType, count: anzahl, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  t.textures.forEach((x, i) => { x.name = name + ' ' + i; });
  return t;
}

// vor, puffer: Vorpass und Schattenpuffer der gerechneten Schatten
export function baueLeser(renderer, camera, vor, puffer, sonnenbild) {
  const leer = ziel('strahlen-leer', 1);
  renderer.initRenderTarget(leer);
  const eigene = [vor.renderTarget.texture, puffer.renderTarget.texture, leer.texture];
  // Die drei Texturen müssen schon hier verschieden sein: Knoten mit derselben Textur fasst Three.js zu einem zusammen
  const T = { vor: texture(eigene[0]), a: texture(eigene[1]), b: texture(eigene[2]), sonne: texture(sonnenbild) };
  const u = {
    an: uniform(0), quelle: uniform(0),
    gross: uniform(new THREE.Vector2(1, 1)), voll: uniform(new THREE.Vector2(1, 1)), mass: uniform(new THREE.Vector3(1, 1, 1)),
    haupt: uniform(1).setGroup(renderGroup).onRenderUpdate(f => f.camera === camera ? 1 : 0)              // 0 im Spiegelbild: Die Puffer gehören zur Hauptkamera
  };
  return {
    u, T,
    // texturen: [vor, a, b] der Strahlen; ohne Angabe gelten die gerechneten Schatten
    nimm(texturen) {
      [T.vor.value, T.a.value, T.b.value] = texturen || eigene;
      u.quelle.value = texturen ? 1 : 0;
      if (!texturen) u.an.value = 0;
    },
    // Welcher Vorpass zum gerechneten Schatten gehört: der eigene oder, ohne Umweg über nimm(), der eben gezeichnete der Strahlen
    eigene(ziel) { T.vor.value = ziel ? ziel.texture : eigene[0]; },
    // Vier Nachbarn, gewichtet nach Lage, Tiefe und Normale des wirklichen Bildpunkts (wie hochrechnen in render/schatten/puffer.js, das ohne
    // Strahlen gilt). Ergebnis: Einträge für den Kontext des Szenendurchgangs.
    // sonne: ctx.sonne, für den Schalter und die grobe Antwort im Spiegelbild
    kontext(sonne) {
      const e = Fn(() => {
        const z = positionView.z.negate().toVar(), n = normalWorldGeometry.toVar(), A = vec4(1).toVar(), B = vec4(0, 0, 0, 1).toVar(), scheint = sonne.u.scheint.greaterThan(0.5);
        // Schräg gesehene Flächen: Die Tiefe ändert sich von Punkt zu Punkt stark, ohne dass eine Kante da ist
        const eng = z.mul(0.01).add(0.004).div(max(abs(dot(normalViewGeometry, positionViewDirection)), 0.08)).toVar();
        const grenze = mix(UNBEKANNT, -0.5, u.quelle).toVar();
        If(u.haupt.greaterThan(0.5).and(z.lessThan(WEIT)), () => {
          const c = screenCoordinate.xy.mul(u.gross).div(u.voll).sub(0.5).toVar(), b = floor(c).toVar(), f = c.sub(b).toVar();
          const s = vec4(0).toVar(), sB = vec3(0).toVar(), l = float(0).toVar(), gA = float(0).toVar(), gB = float(0).toVar();
          for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const i = ivec2(clamp(b.add(vec2(x, y)), vec2(0), u.gross.sub(1))).toVar(), t = T.vor.load(i).toVar(), a = T.a.load(i).toVar();
            // Gefaste und runde Kanten finden oft keine passende Normale; dann zählt fast nur die Tiefe
            const w = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02)
              .mul(exp(abs(t.a.sub(z)).div(eng).negate()).mul(pow(max(dot(t.xyz, n), 0), 8).add(0.02)).add(1e-5)).toVar(), wA = select(a.x.greaterThan(grenze), w, 0).toVar();
            s.addAssign(vec4(a.xyz.mul(wA), a.a.mul(w))); gA.addAssign(wA); sB.addAssign(T.b.load(i).xyz.mul(w)); gB.addAssign(w);
            If(scheint, () => { l.addAssign(T.sonne.load(i).x.mul(w)); });
          }
          const v = select(gA.greaterThan(1e-9), s.xyz.div(max(gA, 1e-9)), vec3(1)).toVar();
          A.assign(vec4(mix(v.mul(v), v, u.quelle), s.a.div(gB)));
          B.assign(vec4(sB.div(gB).mul(u.mass), select(scheint, l.div(gB), 1)));
        }).Else(() => { if (sonne.grob) B.w.assign(sonne.grob(positionWorld)); });
        return Paar(A, B);
      })().toVar('stPuffer');
      return { lampenSicht: e.get('a').xyz, ao: e.get('a').w, abprall: e.get('b').xyz, abprallAn: u.haupt.mul(u.an), ...(sonne.weg !== 'aus' && { sonnenSicht: e.get('b').w }) };
    }
  };
}
