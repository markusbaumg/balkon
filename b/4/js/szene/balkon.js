// Der überdachte Balkon: Boden, Decke, Fassade, Fenster, Stützen, Geländer, Markise, Fassungen und Kabel der Kette.
// Die Kugeln selbst und die Kuppeln der Deckenlampen gehören zum Licht (render/licht.js).
import * as THREE from 'three/webgpu';
import { DIM } from '../masse.js';
import { mat } from '../material/index.js';
import { quader, zylinder } from './bausteine.js';

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'balkon';
  ctx.scene.add(gr);
  const B = (x0, x1, y0, y1, z0, z1, name) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name));
  const { len: L, H, floorZ, railZ: RZ } = DIM;

  /* Boden und Decke */
  B(0, L, -0.1, 0, 0, floorZ, 'boden');
  B(0, L, -0.1, 0, floorZ, floorZ + 0.06, 'edelstahl');                   // heller Randstreifen vor dem Bordstein
  B(0, L, -0.1, 0.10, floorZ + 0.06, RZ - 0.01, 'beton');                 // Bordstein, die Stützen stehen frei davor
  B(DIM.roofX, 22.3, H, H + 0.3, -9.2, DIM.slabZ, 'decke');               // Dach und Balkondecke

  /* Markise: Rohr an der Deckenkante, Führungsseile bis zum Bordstein */
  const MK = DIM.markise;
  const rohr = zylinder(gr, (L + DIM.roofX) / 2, MK.y, MK.z, MK.r, MK.r, L - DIM.roofX, mat('edelstahl'), 12);
  rohr.rotation.z = Math.PI / 2;
  for (let x = 8.3; x < L; x += 2.2) seil(gr, [x, MK.y - MK.r, MK.z - 0.03], [x, 0.10, RZ - 0.09]);       // im Foto bei etwa 10,6 / 12,75 / 14,9 m

  /* Fassade und Fenster */
  DIM.wall.forEach(w => B(w[0], w[1], 0, H, -0.3, 0, 'putz'));
  const GZ = DIM.glasZ, top = DIM.winH;                                   // Fenster sitzen 20 cm tief in der Leibung (Plan)
  DIM.win.forEach(([a, b, pfosten]) => {
    B(a, b, top, H, -0.3, 0, 'putz');                                     // Sturz
    B(a, b, 0, 0.03, -0.3, 0, 'rahmen');                                  // Schwelle
    B(a, b, top - 0.07, top, GZ - 0.03, GZ + 0.03, 'rahmen');             // Rahmen oben
    [a + 0.03, ...pfosten, b - 0.03].forEach(x => B(x - 0.03, x + 0.03, 0.03, top - 0.07, GZ - 0.03, GZ + 0.03, 'rahmen'));
    const g = new THREE.Mesh(new THREE.PlaneGeometry(b - a, top - 0.03), mat('glas'));
    g.position.set((a + b) / 2, (top + 0.03) / 2, GZ);
    gr.add(g);
    ctx.glas.push({ mesh: g, ebene: 'sued' });
  });
  B(L, 22.1, 0, H, -0.3, RZ + 0.01, 'putz');                              // Abschlusswand im Osten, bis ans Geländer

  /* Dunkler Innenraum hinter dem Glas; heute verdeckt, sobald das Glas durchsichtig wird, zu sehen */
  B(8.67, 22.1, -0.1, 0, -9.2, -0.3, 'schwarz-matt');
  B(8.67, 22.1, 0, H, -9.2, -3.2, 'schwarz-matt');
  B(22.1, 22.3, 0, H, -9.2, -0.3, 'schwarz-matt');
  B(8.67, 22.1, H - 0.02, H, -3.2, -0.3, 'schwarz-matt');
  B(8.67, 8.69, 0, H - 0.02, -3.2, -0.3, 'schwarz-matt');

  /* Geländer und Stützen */
  B(0, L, 0.02, 1.01, RZ - 0.01, RZ + 0.01, 'gelaender');                 // Lochblech, hängt aussen vor dem Bordstein
  B(0, L, 1.00, 1.03, RZ - 0.03, RZ + 0.03, 'stahl');                     // Handlauf; Oberkante 1,03 m laut Foto
  for (let x = 0.4; x < L; x += 1.5) B(x - 0.02, x + 0.02, 0.10, 1.01, RZ - 0.05, RZ - 0.01, 'stahl');
  B(-0.02, 0, 0.14, 1.12, 0, 2.40, 'gelaender');                          // Westende, bis ans Südgeländer
  B(-0.04, 0.02, 1.10, 1.14, 0, 2.42, 'stahl');
  DIM.colX.forEach(x => zylinder(gr, x, H / 2, DIM.colZ, DIM.colR, DIM.colR, H, mat('stahl'), 20));

  zuleitung(gr, B);
  kette(gr, B);
}

function seil(eltern, von, bis) {
  const a = new THREE.Vector3(...von), b = new THREE.Vector3(...bis), d = b.clone().sub(a);
  const m = zylinder(eltern, 0, 0, 0, 0.0025, 0.0025, d.length(), mat('stahl'), 5);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

function zuleitung(gr, B) {                      // Steckdosen, Netzteil, Kabel bis zur ersten Kugel
  const CH = DIM.chain, SX = DIM.socket.x, H = DIM.H;
  B(SX - 0.04, SX + 0.04, 0.21, 0.29, 0, 0.012, 'holz-weiss');
  B(SX + 0.14, SX + 0.22, 1.06, 1.14, 0, 0.012, 'holz-weiss');            // zweite Steckdose auf 1,1 m (Lage längs der Wand angenommen)
  B(SX - 0.03, SX + 0.03, 0.20, 0.30, 0.012, 0.06, 'schwarz-matt');       // Netzteil
  B(SX - 0.006, SX + 0.006, 0.30, H - 0.004, 0.002, 0.014, 'schwarz-matt');
  const dx = CH.x0 - SX, dz = CH.z - 0.01, len = Math.hypot(dx, dz), dreh = Math.atan2(dx, dz);
  const kabel = B(-0.006, 0.006, -0.006, 0.006, -len / 2, len / 2, 'schwarz-matt');
  kabel.position.set(SX + dx / 2, H - 0.008, 0.01 + dz / 2); kabel.rotation.y = dreh;
  const geraet = B(-0.05, 0.05, -0.03, 0, -0.025, 0.025, 'schwarz-matt');  // Steuergerät
  geraet.position.set(SX + dx * 0.45, H - 0.015, 0.01 + dz * 0.45); geraet.rotation.y = dreh + Math.PI / 2;
}

function kette(gr, B) {                          // Kabel, Haken und Fassungen
  const CH = DIM.chain, H = DIM.H;
  B(CH.x0 - 0.006, CH.x0 + 0.006, CH.y + 0.085, H, CH.z - 0.006, CH.z + 0.006, 'schwarz-matt');
  B(CH.x0, CH.x0 + (CH.n - 1) * CH.pitch + 0.2, CH.y + 0.081, CH.y + 0.089, CH.z - 0.004, CH.z + 0.004, 'schwarz-matt');
  for (let i = 1; i < CH.n; i += 2) {
    const x = Math.min(CH.x0 + i * CH.pitch + 0.35, DIM.len - 0.02);
    B(x - 0.004, x + 0.004, CH.y + 0.09, H, CH.z - 0.004, CH.z + 0.004, 'stahl');
  }
  const f = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.017, 0.021, 0.055, 10), mat('schwarz-matt'), CH.n), m = new THREE.Matrix4();
  for (let i = 0; i < CH.n; i++) f.setMatrixAt(i, m.makeTranslation(CH.x0 + i * CH.pitch, CH.y + 0.052, CH.z));
  f.name = 'fassungen';
  gr.add(f);
}
