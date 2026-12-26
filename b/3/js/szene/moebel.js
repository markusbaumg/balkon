// Möbel. Lage und Drehung unter dem Dach aus den Fotos (docs/MASSE.md). Was beim Gehen im Weg steht,
// gehört zusätzlich in szene/stellvertreter.js.
import * as THREE from 'three/webgpu';
import { mat } from '../material/index.js';
import { quader, zylinder } from './bausteine.js';

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'moebel';
  ctx.scene.add(gr);
  tisch(gr, 17.84, 0.92, 0.72, 0.72, 0.72, 'holz-weiss', 0.035);
  stuhl(gr, 18.47, 0.47, 0.93);                                           // vor dem Wandstück bei 18 m, Blick zum Start und zum Geländer
  stuhl(gr, 16.78, 0.45, 1.17);                                           // vor dem Zimmerfenster, Blick zum Tisch
  vase(gr, 17.84, 0.72, 0.92);
  tisch(gr, 13.6, 0.78, 1.6, 0.8, 0.74, 'holz-grau', 0.05);               // grauer Tisch mit Bank an der Fassade
  quader(gr, 12.9, 14.3, 0.40, 0.45, 0.06, 0.38, mat('holz-grau'));
  [12.96, 14.24].forEach(x => quader(gr, x - 0.03, x + 0.03, 0, 0.40, 0.08, 0.36, mat('holz-grau')));
  kugelgrill(gr, 7.7, 0.7);
  quader(gr, 18.68, 19.38, 0, 0.012, 0.01, 0.39, mat('kokos'));           // Fussmatte vor der Schlafzimmertür (Foto)
}

function tisch(gr, cx, cz, w, d, h, name, bein) {
  quader(gr, cx - w / 2, cx + w / 2, h - 0.03, h, cz - d / 2, cz + d / 2, mat(name));
  [-1, 1].forEach(i => [-1, 1].forEach(j => {
    const x = cx + i * (w / 2 - 0.06), z = cz + j * (d / 2 - 0.06);
    quader(gr, x - bein / 2, x + bein / 2, 0, h - 0.03, z - bein / 2, z + bein / 2, mat(name));
  }));
}
function stuhl(eltern, cx, cz, dreh) {           // Gartenstuhl, Blick in +z bei dreh = 0
  const g = new THREE.Group(), W = mat('holz-weiss');
  quader(g, -0.26, 0.26, 0.40, 0.44, -0.25, 0.25, W);                     // Sitz
  quader(g, -0.26, 0.26, 0.44, 0.95, -0.27, -0.23, W);                    // Lehne
  [-0.235, 0.235].forEach(x => {
    quader(g, x - 0.022, x + 0.022, 0, 0.40, 0.2, 0.245, W);              // Beine vorn
    quader(g, x - 0.022, x + 0.022, 0, 0.95, -0.27, -0.225, W);           // Beine hinten
    quader(g, x - 0.03, x + 0.03, 0.62, 0.65, -0.25, 0.27, W);            // Armlehne
    quader(g, x - 0.022, x + 0.022, 0.44, 0.62, 0.2, 0.245, W);
  });
  quader(g, -0.22, 0.22, 0.44, 0.51, -0.2, 0.22, mat('polster'));
  g.position.set(cx, 0, cz); g.rotation.y = dreh;
  eltern.add(g);
}
function vase(gr, x, y, z) {
  zylinder(gr, x, y + 0.085, z, 0.055, 0.05, 0.17, mat('holz-weiss'));
  [[0.25, 0.3], [-0.3, 0.1], [0.05, -0.32]].forEach(t => {
    const s = zylinder(gr, x + t[0] * 0.12, y + 0.30, z + t[1] * 0.12, 0.006, 0.008, 0.36, mat('holz-natur'), 5);
    s.rotation.set(t[1], 0, -t[0]);
  });
}
function kugelgrill(eltern, x, z) {
  const g = new THREE.Group();
  const kugel = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), mat('schwarz-matt'));
  kugel.scale.y = 0.85; kugel.position.y = 0.8; g.add(kugel);
  [0, 2.094, 4.189].forEach(a => {
    const bein = zylinder(g, Math.cos(a) * 0.2, 0.33, Math.sin(a) * 0.2, 0.012, 0.012, 0.66, mat('stahl'), 6);
    bein.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
  });
  quader(g, -0.05, 0.05, 1.03, 1.06, -0.015, 0.015, mat('stahl'));
  g.position.set(x, 0, z);
  eltern.add(g);
}
