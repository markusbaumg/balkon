// Eine kleine Rauschtextur für alle Materialien, beim Start gerechnet (256 × 256, nahtlos kachelbar, 0,35 MB):
//   R, G  Steigung eines feinen Korns in u und v (Detail für die Nähe), 0,5 = eben
//   B     Wolken: vier Oktaven ab 4 Feldern je Kante
//   A     Wolken, anderer Zufall, ab 3 Feldern je Kante
import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';
import { rng } from '../helfer.js';

const N = 256;

// Weiches Rauschen mit f Feldern je Kante, nahtlos; addiert mit Gewicht g auf ziel
function oktave(ziel, f, g, zufall) {
  const w = Float32Array.from({ length: f * f }, zufall), s = f / N;
  const weich = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < N; y++) {
    const v = y * s, j = v | 0, b = weich(v - j), j0 = j * f, j1 = (j + 1) % f * f;
    for (let x = 0; x < N; x++) {
      const u = x * s, i = u | 0, a = weich(u - i), i1 = (i + 1) % f;
      const oben = w[j0 + i] + (w[j0 + i1] - w[j0 + i]) * a, unten = w[j1 + i] + (w[j1 + i1] - w[j1 + i]) * a;
      ziel[y * N + x] += (oben + (unten - oben) * b - 0.5) * g;
    }
  }
}
function feld(stufen, samen) {                   // auf Mittel 0,5 und volle Breite gebracht
  const z = new Float32Array(N * N), r = rng(samen);
  stufen.forEach(([f, g]) => oktave(z, f, g, r));
  let q = 0; for (const v of z) q += v * v;
  const k = 0.21 / Math.sqrt(q / z.length);
  return z.map(v => Math.min(1, Math.max(0, 0.5 + v * k)));
}

function baue() {
  const korn = feld([[32, 0.5], [64, 1], [128, 0.8]], 41), b = feld([[4, 1], [8, 0.6], [16, 0.35], [32, 0.2]], 42), a = feld([[3, 1], [7, 0.55], [15, 0.35], [31, 0.25]], 43);
  const d = new Uint8Array(N * N * 4), an = (x, y) => korn[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    d[i * 4] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (an(x - 1, y) - an(x + 1, y)) * 1.6));
    d[i * 4 + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (an(x, y - 1) - an(x, y + 1)) * 1.6));
    d[i * 4 + 2] = b[i] * 255; d[i * 4 + 3] = a[i] * 255;
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}

export const rauschen = texture(baue());
