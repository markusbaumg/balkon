// Flammen und Glut der Feuerschale. Schale und Scheite baut szene/moebel. Beides hängt am Ort der Quelle in lichtquellen.js (TER.feuer, um FEUER_HOCH höher).
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, float, mix, mx_noise_float, positionGeometry, smoothstep, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { FEUER_HOCH } from '../lichtquellen.js';
import { leuchtet, neu } from './leuchten.js';

const HOEHE = 0.38, TIEFE = 0.2 + FEUER_HOCH;                // Höhe der grössten Flamme, Fuss unter dem Ort des Lichts
export const zeit = uniform(0);                  // Sekunden, steht ohne Animation

// Zungen: x, z ab Mitte, Breite, Höhe, Versatz im Rauschen
const ZUNGEN = [[0, 0, 0.2, 1, 0], [-0.08, 0.03, 0.15, 0.72, 3.1], [0.08, -0.02, 0.16, 0.8, 7.7], [0.02, 0.09, 0.14, 0.6, 12.3], [-0.03, -0.09, 0.14, 0.66, 17.9]];

export function flammen(ort) {
  const pos = [], fuss = [], art = [], uvs = [], idx = [], N = 6;         // N Abschnitte in der Höhe
  ZUNGEN.forEach(([x, z, b, h, v], k) => {
    for (let j = 0; j <= N; j++) for (const s of [-1, 1]) {
      pos.push(s * b / 2, j / N * h * HOEHE, 0); fuss.push(x, 0, z); art.push(v); uvs.push(s, j / N);
    }
    for (let j = 0; j < N; j++) { const n = k * (N + 1) * 2 + j * 2; idx.push(n, n + 1, n + 3, n, n + 3, n + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('fuss', new THREE.Float32BufferAttribute(fuss, 3)); g.setAttribute('versatz', new THREE.Float32BufferAttribute(art, 1));
  g.setIndex(idx);

  const m = neu({ color: 0x000000, roughness: 1, side: THREE.DoubleSide, depthWrite: false });
  m.lights = false;
  const mitte = vec3(...ort).sub(vec3(0, TIEFE, 0)), blick = cameraPosition.sub(mitte);              // jede Zunge dreht sich um die Hochachse zur Kamera
  const rechts = cross(vec3(0, 1, 0), vec3(blick.x, 0, blick.z).add(vec3(1e-4, 0, 0)).normalize());
  m.positionNode = attribute('fuss', 'vec3').add(rechts.mul(positionGeometry.x)).add(vec3(0, positionGeometry.y, 0));
  const v = uv().y, w = varying(attribute('versatz', 'float'));
  const wirbel = mx_noise_float(vec2(uv().x.mul(0.7).add(w), v.mul(2.2).sub(zeit.mul(2.1)).add(w)));
  const fein = mx_noise_float(vec2(uv().x.mul(2.2).add(w), v.mul(5).sub(zeit.mul(3.4)).add(w)));
  const quer = uv().x.add(wirbel.mul(v).mul(0.9)).add(fein.mul(v).mul(0.35)).abs();
  const breite = v.add(0.03).sqrt().mul(float(1).sub(v).max(0).pow(0.75)).mul(1.15);                 // schmaler Fuss, Bauch, Spitze
  const innen = float(1).sub(quer.div(breite.max(1e-3)));
  const dichte = smoothstep(0, 0.45, innen).mul(smoothstep(0, 0.1, v)).mul(0.85);
  const kern = smoothstep(0.25, 0.95, innen).mul(float(1).sub(v.mul(0.8)));
  const glut = mix(vec3(1, 0.1, 0.001), vec3(1, 0.36, 0.02), kern).mul(mix(0.45, 1.25, kern));
  leuchtet(m, glut.mul(dichte), dichte.max(0.002), 0.5);
  const netz = new THREE.Mesh(g, m);
  netz.position.set(ort[0], ort[1] - TIEFE, ort[2]); netz.name = 'flammen'; netz.frustumCulled = false;
  netz.renderOrder = 2;
  return netz;
}

export function glutbett(ort) {
  const g = new THREE.SphereGeometry(1, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), m = neu({ color: 0x000000, roughness: 1 });
  m.lights = false;                              // liegt mitten im Licht des Feuers; nur das eigene Glühen zählt
  const p = positionGeometry.xz, r = p.length();
  const brocken = mx_noise_float(p.mul(5)), puls = mx_noise_float(vec3(p.mul(2), zeit.mul(0.5)));
  const heiss = smoothstep(-0.25, 0.5, brocken.add(puls.mul(0.5)).sub(r.mul(r).mul(0.5)));
  leuchtet(m, mix(vec3(0.9, 0.05, 0.003), vec3(1, 0.3, 0.03), heiss).mul(heiss.mul(0.95).add(0.03)).mul(1.1), null, 0.6);
  const netz = new THREE.Mesh(g, m);
  netz.scale.set(0.17, 0.035, 0.17); netz.position.set(ort[0], ort[1] - TIEFE - 0.01, ort[2]); netz.name = 'glut'; netz.frustumCulled = false;
  return netz;
}

// Flackern: Faktor um 1, höchstens ±15 Prozent
export const flackern = t => 1 + 0.15 * (0.45 * Math.sin(t * 5.3) + 0.33 * Math.sin(t * 11.7 + 1.3) + 0.22 * Math.sin(t * 19.1 + 4.1));
