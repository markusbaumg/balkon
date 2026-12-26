// Farbtafel: ein Bild von 512 × 512 Punkten für alles Kleine und Bunte auf dem Balkon. Ein Material statt eines je Farbe, also ein
// Zeichenaufruf und ein Shader für Wimpel, Lampions, Gasflaschen, Schläuche, Geranien, Brennholz, Schale, Fussmatte und Insektenhotel.
// Alles ist hier von Hand gerechnet, nichts stammt aus einem Foto. RGB ist die Farbe, der Alphakanal die Rauheit.
//   farbort(name)        Texturkoordinate eines einfarbigen Felds; alle Ecken eines Teils bekommen dieselbe (färbe() in moebel/werkzeug.js)
//   bildort(name, s, t)  Texturkoordinate in einem Bild; s nach rechts, t nach oben, je 0 bis 1
import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';
import { rng, clamp } from '../helfer.js';
import { FlaechenMaterial } from './muster.js';

const N = 512, FELD = 8;                         // Kante eines Farbfelds in Punkten
const FARBEN = {                                 // Farbe (sRGB), Rauheit
  'flasche-gruen': [0x1c6e55, 0.42], 'huelle-weiss': [0xdcdccf, 0.5], 'huelle-blatt': [0xb2b67c, 0.6], 'schlauch': [0xd0561e, 0.6],
  'scheit-1': [0xd2a468, 0.85], 'scheit-2': [0xbd8a50, 0.85], 'ofenstein': [0xb3a894, 0.9], 'bein-gruen': [0x1f4a3a, 0.45],
  'mint': [0x9fc9ae, 0.22], 'bronze': [0x5d4c33, 0.45],
  'wimpel-1': [0x687a8c, 0.95], 'wimpel-2': [0xc99a3a, 0.95], 'wimpel-3': [0xa8374f, 0.95], 'wimpel-4': [0xc47f8c, 0.95], 'wimpel-5': [0x4f8a68, 0.95],
  'schnur': [0x8d8574, 0.95], 'kabel': [0x1c1d1f, 0.6],
  'geranie-1': [0xc01f24, 0.75], 'geranie-2': [0x9c1420, 0.75], 'geranie-3': [0xd8403a, 0.75], 'stiel': [0x5a7a38, 0.7], 'knopf': [0x77777a, 0.9], 'erde': [0x2d231b, 1],
  'kiefer': [0xc08a4c, 0.8], 'filz': [0x646569, 1], 'polster-knopf': [0xa3a2a5, 0.95]
};
const BILDER = { 'matte': [8, 24, 480, 280], 'insektenhotel': [8, 316, 200, 188], 'lampion': [224, 316, 32, 128], 'klar': [228, 456, 32, 32], 'terrakotta': [272, 316, 224, 128], 'blatt-1': [272, 456, 48, 48], 'blatt-2': [332, 456, 48, 48], 'blatt-3': [392, 456, 48, 48] };      // x, y, Breite, Höhe in Punkten

const NAMEN = Object.keys(FARBEN);
export function farbort(name) {
  const i = NAMEN.indexOf(name);
  if (i < 0) throw new Error('Unbekanntes Feld der Farbtafel: ' + name);
  return [(i + 0.5) * FELD / N, 0.5 * FELD / N];
}
export function bildort(name, s, t) {
  const [x, y, b, h] = BILDER[name];
  return [(x + s * b) / N, (y + t * h) / N];
}

const rgb = hex => [hex >> 16, hex >> 8 & 255, hex & 255];
function male() {
  const d = new Uint8Array(N * N * 4).fill(255);
  // Füllt den Kasten [x0, y0, x1, y1]; abstand(x, y): negativ innerhalb der Form, in Punkten
  const form = ([x0, y0, x1, y1], hex, rau, abstand) => {
    const f = [...rgb(hex), Math.round(rau * 255)];
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(N, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(N, x1); x++) {
      const a = abstand ? clamp(0.5 - abstand(x + 0.5, y + 0.5), 0, 1) : 1, i = (y * N + x) * 4;
      if (a) for (let k = 0; k < 4; k++) d[i + k] = Math.round(d[i + k] + (f[k] - d[i + k]) * a);
    }
  };
  // innerhalb eines Bilds: mitte und Grössen in Punkten ab dessen linker unterer Ecke, am Rand des Fensters abgeschnitten
  const maler = ([X, Y], [u0, v0, u1, v1]) => {
    const kasten = (x, y, r) => [Math.max(X + u0, X + x - r), Math.max(Y + v0, Y + y - r), Math.min(X + u1, X + x + r + 1), Math.min(Y + v1, Y + y + r + 1)];
    return {
      kreis: (x, y, r, hex, rau = 0.9) => form(kasten(x, y, r + 1), hex, rau, (p, q) => Math.hypot(p - X - x, q - Y - y) - r),
      oval: (x, y, a, b, w, hex, rau = 0.9) => form(kasten(x, y, Math.max(a, b) + 1), hex, rau, (p, q) => {
        const dx = p - X - x, dy = q - Y - y, s = dx * Math.cos(w) + dy * Math.sin(w), t = dy * Math.cos(w) - dx * Math.sin(w);
        return (Math.hypot(s / a, t / b) - 1) * Math.min(a, b);
      }),
      blatt: (x, y, l, b, w, hex, rau = 0.9) => {   // zwei Kreisbögen, an beiden Enden spitz
        const R = (l * l + b * b) / (2 * b), m = R - b;
        form(kasten(x, y, l + 1), hex, rau, (p, q) => { const dx = p - X - x, dy = q - Y - y, s = dx * Math.cos(w) + dy * Math.sin(w), t = Math.abs(dy * Math.cos(w) - dx * Math.sin(w)); return Math.hypot(s, t + m) - R; });
      },
      feld: (x0, y0, x1, y1, hex, rau = 0.9) => form([X + x0, Y + y0, X + x1, Y + y1], hex, rau)
    };
  };
  NAMEN.forEach((n, i) => form([i * FELD, 0, (i + 1) * FELD, FELD], ...FARBEN[n]));

  { // Fussmatte: Orangen mit Blättern auf Blassrosa, schwarzer Rand von 2 cm
    const [X, Y, B, H] = BILDER.matte, rand = 16, z = rng(41);
    form([X - 8, Y - 8, X + B + 8, Y + H + 8], 0x1b1b1d, 0.95);
    const m = maler([X, Y], [rand, rand, B - rand, H - rand]);
    m.feld(rand, rand, B - rand, H - rand, 0xe2c8c0, 0.95);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
      const x = 34 + k * 84 + (r % 2) * 42 + (z() - 0.5) * 16, y = 42 + r * 66 + (z() - 0.5) * 12, w = z() * 6.28;
      for (const v of [0.45, -0.55]) m.blatt(x + Math.cos(w + v) * 42, y + Math.sin(w + v) * 42, 23, 9, w + v, v > 0 ? 0x3d4a36 : 0x55603f);
      if ((r + k) % 5 === 4) continue;           // hie und da nur Blätter
      m.oval(x, y, 27, 24, w, 0xd9834c);
      m.oval(x + 5, y + 6, 15, 12, w, 0xe3a272);
      m.kreis(x + Math.cos(w) * 22, y + Math.sin(w) * 22, 3, 0x3d4a36);
    }
  }
  { // Insektenhotel: fünf Fächer, oben drei, unten zwei, gefüllt mit Röhrchen und gebohrten Holzscheiben
    const [X, Y, B, H] = BILDER.insektenhotel, z = rng(17), rahmen = 0xbd8648, l = 9;
    form([X - 6, Y - 6, X + B + 6, Y + H + 6], rahmen, 0.85);
    const M = H * 0.47;
    [[l, l, B * 0.42, M], [B * 0.42 + l, l, B - l, M], [l, M + l, B * 0.30, H], [B * 0.30 + l, M + l, B * 0.66, H], [B * 0.66 + l, M + l, B - l, H]].forEach((f, i) => {
      const m = maler([X, Y], f), da = [], gross = [3, 4, 0, 3, 1][i];
      m.feld(...f, 0x2a1c12, 1);
      for (let k = 0; k < 1500; k++) {
        const r = k < 40 && da.length < gross ? 13 + z() * 4 : 3.2 + z() * 2.6, x = f[0] + r + z() * (f[2] - f[0] - 2 * r), y = f[1] + r + z() * (f[3] - f[1] - 2 * r);
        if (da.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + r - 0.5)) continue;
        da.push([x, y, r]);
        if (r > 8) {
          m.kreis(x, y, r, 0x9c5f33); m.kreis(x, y, r - 2, 0xc18150);
          for (let q = 0; q < 6; q++) m.kreis(x + Math.cos(q * 1.047) * r * 0.55, y + Math.sin(q * 1.047) * r * 0.55, 1.6, 0x3a2415);
        } else { m.kreis(x, y, r, z() < 0.5 ? 0xc9a56c : 0xb08a55); m.kreis(x, y, r * 0.55, 0x2f2014); }
      }
    });
  }
  { // Lampion: weisses Papier mit Rippen, t läuft von unten nach oben
    const [X, Y, B, H] = BILDER.lampion;
    for (let y = -4; y < H + 4; y++) { const w = 0.5 + 0.5 * Math.cos(y / H * 2 * Math.PI * 12), g = Math.round(226 - 34 * w ** 4); form([X - 4, Y + y, X + B + 4, Y + y + 1], g << 16 | g - 2 << 8 | g - 9, 0.95); }
  }
  { // klare Kugel der kleinen Ketten: dunkles Glas, oben ein heller Fleck vom Himmel, unten ein schwacher Rand. s läuft rundum, t von unten nach oben
    const [X, Y, B, H] = BILDER.klar, m = maler([X, Y], [-4, -4, B + 4, H + 4]);
    m.feld(-4, -4, B + 4, H + 4, 0x4d5557, 0.15); m.feld(-4, -4, B + 4, 7, 0x7f8788, 0.15);
    for (const x of [4, 14, 24]) { m.oval(x, 21, 4, 5, 0, 0x9aa3a5, 0.12); m.oval(x, 22, 2, 3, 0, 0xf2f5f5, 0.1); }
  }
  { // Terrakotta, verwittert: oben warm, zum Fuss hin weisslich ausgeblüht, wolkig. s läuft rundum und schliesst sich
    const [X, Y, B, H] = BILDER.terrakotta, z = rng(29), W = Array.from({ length: 14 }, () => [1 + Math.floor(z() * 5), 1 + z() * 7, z() * 6.28, z() * 6.28]);
    for (let y = -4; y < H + 4; y++) for (let x = -4; x < B + 4; x++) {
      const s = x / B * 6.2832, t = y / H, w = W.reduce((q, [a, b, c, e]) => q + Math.sin(a * s + c) * Math.sin(b * t * 3 + e), 0) / 5, k = clamp(0.62 - 0.75 * t + 0.28 * w, 0, 1) * 0.6, i = ((Y + y) * N + X + x) * 4;
      [[176, 200], [112, 178], [82, 160]].forEach(([a, b], j) => { d[i + j] = Math.round(a + (b - a) * k + 5 * w); }); d[i + 3] = 235;
    }
  }
  [[0x46692c, 0x2f4a20, 0x5d8238], [0x567a34, 0x3a5826, 0x6f9444], [0x3a5a27, 0x27401c, 0x4d7030]].forEach(([grund, dunkel, hell], i) => {      // Geranienblatt: dunkler Ring, helle Adern
    const [X, Y, B, H] = BILDER['blatt-' + (i + 1)], m = maler([X, Y], [-4, -4, B + 4, H + 4]), M = B / 2;
    m.feld(-4, -4, B + 4, H + 4, grund, 0.7);
    m.kreis(M, M, 15, dunkel, 0.7); m.kreis(M, M, 9, grund, 0.7);
    for (let k = 0; k < 7; k++) { const w = k * 0.8976; m.oval(M + Math.cos(w) * 11, M + Math.sin(w) * 11, 11, 0.9, w, hell, 0.7); }
  });
  return d;
}

export function farbtafel() {
  const t = new THREE.DataTexture(male(), N, N), m = new FlaechenMaterial(0.6);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  const bild = texture(t);
  m.colorNode = bild.rgb; m.roughnessNode = bild.a;
  return m;
}
