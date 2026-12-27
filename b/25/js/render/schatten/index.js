// Schatten aller Lampen und Umgebungsverdeckung aus den Stellvertretern: die Voreinstellung am Handy (Entscheid 15, docs/r188/ersatzweg.md).
//   init(ctx)      baut Tabelle und Durchgänge und hängt sie an den Szenendurchgang (render/nach.js ruft es)
//   vorBild(ctx)   vor jedem Bild: Lampen, Auflösung
//   rechne(ctx)    danach und nach den Strahlen: der Puffer, wenn die Materialien ihn in diesem Bild lesen
//   ctx.schatten = { vor, sicht, feld, puffer, setze(kontext), teile(leser) }
// Eingang der Materialien sind zwei Einträge im Kontext des Szenendurchgangs:
//   lampenSicht  vec3, Verhältnis «mit Schatten / ohne Schatten» je Farbkanal; render/lichterfeld.js multipliziert jede Lampe damit
//   ao           float, three legt es selbst auf Umgebungs- und indirektes Licht
// Wer das Verhältnis anders rechnet, ruft ctx.schatten.setze({ lampenSicht, ao }) mit eigenen Knoten; setze() ohne Angabe kehrt hierher
// zurück. Dieser Wechsel übersetzt die Materialien neu, er ist nur für Prüfungen (SIM.schatten).
// Die Strahlen gehen anders: teile(leser) setzt vor dem ersten Bild den gemeinsamen Leser aus render/strahlen/lesen.js ein. Er liest den Puffer
// hier oder den der Strahlen, je nach Uniform, und der Wechsel im Betrieb kostet keinen Shader. Lesen die Materialien die Strahlen, ruht der Puffer.
import * as THREE from 'three/webgpu';
import { context, texture } from 'three/tsl';
import { S } from '../../zustand.js';
import { quellen, wirftSchatten } from '../../lichtquellen.js';
import { MAX_LICHTER } from '../renderer.js';
import { baueVerdeckung } from './verdeckung.js';
import * as sonne from '../sonne.js';
import { eigenerDurchgang, hochrechnen, lampenfeld, schattenpuffer, uPunkt, uVoll, vorpass, vorpassMaterial } from './puffer.js';

// Anteil der Auflösung je Seite. Ein Wechsel ändert nur die Grösse der Puffer, keinen Shader.
const SKALA = { niedrig: 0.25, auto: 0.334, hoch: 0.5, foto: 0.5 };

export function init(ctx) {
  const vor = vorpass(form(ctx), ctx.camera), sicht = baueVerdeckung(ctx.stellvertreter, [...quellen(S).filter(wirftSchatten), ...(ctx.sonne.weg === 'formel' ? [ctx.sonne.quelle] : [])]), feld = lampenfeld(MAX_LICHTER);
  const puffer = schattenpuffer(vor, ctx.camera, sicht, feld), szene = ctx.nach.szene, e = hochrechnen(puffer, vor, ctx.camera, texture(ctx.sonne.bild.texture), ctx.sonne.grob).toVar('svPuffer');
  let eigen = { lampenSicht: e.get('a').xyz, ao: e.get('a').w, ...(ctx.sonne.weg !== 'aus' && { sonnenSicht: e.get('b').x }) };
  ctx.sonne.rechne = sonne.baue(ctx, vor.getTextureNode(), sicht, uPunkt);
  ctx.schatten = {
    vor, sicht, feld, puffer, leser: null, male: null,
    setze(k) {
      puffer.autoUpdate = !k;                    // mit fremder Quelle ruht der eigene Puffer
      szene.contextNode = context(k || eigen); szene.needsUpdate = true; ctx.neuZeichnen();
    },
    teile(leser) { this.leser = leser; this.male = eigenerDurchgang(puffer, vor); eigen = leser.kontext(ctx.sonne); ctx.sonne.rechne = sonne.baue(ctx, leser.T.vor, sicht, uPunkt); this.setze(); }
  };
  ctx.schatten.setze();
  ctx.last.beiWechsel(() => ctx.neuZeichnen(), ['schatten']);              // Laststufen (render/last.js): in Bewegung gröbere Schatten, wenn es ruckelt
}

export function vorBild(ctx) {
  const { vor, puffer, feld } = ctx.schatten, skala = (SKALA[S.quality] || SKALA.auto) * ctx.last.werte.schatten;
  feld.folge(ctx.licht.vorrat);
  vor.setResolutionScale(skala); puffer.setResolutionScale(skala);
  ctx.renderer.getDrawingBufferSize(uVoll.value);                         // jedes Bild: Die Pixeldichte wechselt im Betrieb
  uPunkt.value = Math.tan(ctx.camera.fov * Math.PI / 360) / Math.max(1, uVoll.value.y * skala);
}
export function rechne(ctx) {
  const { puffer, leser, male } = ctx.schatten, fremd = ctx.strahlen ? ctx.strahlen.vorpass : null;
  if (!leser || leser.u.quelle.value) {          // der Schattenpuffer ruht oder rechnet sich beim Lesen selbst; die Sonne nimmt den Vorpass, der gerade gilt
    if (leser) ctx.sonne.rechne(ctx.renderer, fremd.width, fremd.height);
    else ctx.sonne.rechne(ctx.renderer, ...kleines(ctx));
    return;
  }
  if (fremd) uPunkt.value = Math.tan(ctx.camera.fov * Math.PI / 360) / Math.max(1, fremd.height);
  male(ctx.renderer, fremd); leser.eigene(fremd);
  leser.u.voll.value.copy(uVoll.value); leser.u.gross.value.set(puffer.renderTarget.width, puffer.renderTarget.height);
  ctx.sonne.rechne(ctx.renderer, puffer.renderTarget.width, puffer.renderTarget.height);
}
// Grösse des eigenen Vorpasses in diesem Bild, wie PassNode sie rechnet
const kleines = ctx => { const skala = ctx.schatten.vor.getResolutionScale(); return [Math.floor(uVoll.value.x * skala), Math.floor(uVoll.value.y * skala)]; };

// Eigene Szene für den Vorpass: alle festen, deckenden Netze zu einer Form vereint, nach Lage in wenige Stücke geteilt. So kostet er
// je Stück im Bild einen Zeichenaufruf statt einem je Material. Gelände, Himmel und Leuchtkörper fehlen, sie bekommen kein Lampenlicht.
// Halme und Laub fehlen auch: Sie bringen Schatten und Verdeckung selbst mit (ohneVorpass() in material/index.js).
const STUECKE = [4, 8.4, 13, 17.4];              // Grenzen in x auf dem Balkonstreifen; die Terrasse nördlich davon hat zwei Stücke
function form(ctx) {
  const netze = [];
  ctx.scene.updateMatrixWorld(true);
  ctx.scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry.attributes.normal) return;
    const glas = ctx.glas.some(g => g.mesh === o), m = o.material;
    if (glas || (o.visible && m.lights !== false && !m.transparent && !m.userData.ohneVorpass)) netze.push(o);
  });
  // Die Hauben der vier Deckenlampen sind ein InstancedMesh und werden einzeln ausgeschrieben. Ohne sie läse die Haube den Schatten der Decke dahinter.
  const hauben = ctx.licht.kuppeln, lage = new THREE.Matrix4();
  for (let i = 0; i < hauben.count; i++) {
    const o = new THREE.Mesh(hauben.geometry);
    hauben.getMatrixAt(i, lage); o.matrixWorld.multiplyMatrices(hauben.matrixWorld, lage);
    netze.push(o);
  }
  const n = netze.reduce((s, o) => s + o.geometry.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const listen = Array.from({ length: STUECKE.length + 3 }, () => []), v = new THREE.Vector3(), N = new THREE.Matrix3();
  let ab = 0;
  for (const o of netze) {
    const { position: P, normal: Q } = o.geometry.attributes, ix = o.geometry.index, zahl = ix ? ix.count : P.count;
    N.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(pos, (ab + i) * 3);
      v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().toArray(nor, (ab + i) * 3);
    }
    for (let i = 0; i < zahl; i += 3) {
      const d = [0, 1, 2].map(k => ab + (ix ? ix.getX(i + k) : i + k)), x = (pos[d[0] * 3] + pos[d[1] * 3] + pos[d[2] * 3]) / 3, z = (pos[d[0] * 3 + 2] + pos[d[1] * 3 + 2] + pos[d[2] * 3 + 2]) / 3;
      const k = z < -0.5 ? STUECKE.length + (x < 4 ? 1 : 2) : STUECKE.filter(g => x > g).length;
      listen[k].push(...d);
    }
    ab += P.count;
  }
  const szene = new THREE.Scene(), material = vorpassMaterial(), aP = new THREE.BufferAttribute(pos, 3), aN = new THREE.BufferAttribute(nor, 3), kasten = new THREE.Box3();
  szene.name = 'vorpass';
  listen.forEach(l => {
    if (!l.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1));
    kasten.makeEmpty(); l.forEach(i => kasten.expandByPoint(v.fromArray(pos, i * 3)));
    g.boundingBox = kasten.clone(); g.boundingSphere = kasten.getBoundingSphere(new THREE.Sphere());
    const netz = new THREE.Mesh(g, material);
    netz.matrixAutoUpdate = false;
    szene.add(netz);
  });
  return szene;
}
