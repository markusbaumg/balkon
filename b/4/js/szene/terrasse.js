// Offene Terrasse westlich und nördlich der Wohnung. STUMMEL: einfache Flächen und Wände wie in v1.
// Spur B ersetzt sie nach docs/TERRASSE.md (Masse in TER, masse.js).
import * as THREE from 'three/webgpu';
import { DIM, TER } from '../masse.js';
import { mat } from '../material/index.js';
import { quader, verschmelze } from './bausteine.js';

export function init(ctx) {
  const gr = new THREE.Group();
  gr.name = 'terrasse';
  ctx.scene.add(gr);
  const B = (x0, x1, y0, y1, z0, z1, name) => quader(gr, x0, x1, y0, y1, z0, z1, mat(name));
  const A = DIM.aptX, H = DIM.H, P = TER.paveX, N = TER.paveN;

  B(P, A, -0.1, 0, N, 0, 'platten');                                      // Sitzplatz
  B(-0.4, P, -0.15, -0.03, -10.5, 0, 'sedum');                            // Extensivbegrünung
  B(P, A, -0.15, -0.03, -10.5, N, 'sedum');
  B(0, P, -0.1, 0.1, -0.12, 0, 'beton');                                  // Randsteine
  B(P - 0.12, P, -0.1, 0.1, N - 0.12, -0.12, 'beton');
  B(P, A, -0.1, 0.1, N - 0.12, N, 'beton');
  B(-0.55, -0.4, -0.15, 0.25, -10.5, 0, 'beton');                         // Dachrand
  B(-0.55, A, -0.15, 0.25, -10.65, -10.5, 'beton');

  B(A, 8.67, 0, H, -9.2, -0.3, 'putz');                                   // Westfassade
  B(TER.reduit[0], A, 0, H, TER.reduit[2], TER.reduit[3], 'putz');        // Reduit

  const rahmen = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.24), mat('rahmen'));        // Schiebetür
  rahmen.rotation.y = -Math.PI / 2; rahmen.position.set(A - 0.005, 1.12, -4.9); gr.add(rahmen);
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 2.14), mat('glas'));
  glas.rotation.y = -Math.PI / 2; glas.position.set(A - 0.01, 1.1, -4.9); gr.add(glas);
  glas.userData.einzeln = true;                                           // bleibt ein eigenes Netz: render/spiegel.js greift darauf zu
  ctx.glas.push({ mesh: glas, ebene: 'west' });
  verschmelze(gr);                                                        // ein Zeichenaufruf je Material
}
