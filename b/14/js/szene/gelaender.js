// Geländer aus Lochblech: gelocht bis an den Fusswinkel, alle 15 cm eine senkrechte Kantung ohne Löcher.
//   gelaender(gruppe, { achse: 'x' | 'z', von, bis, fest, aussen: 1 | -1, y0, oben, pfosten: [Stellen], fuss, handlauf, zu })
//   fest: Lage der Innenfläche auf der anderen Achse. aussen: Richtung, in der die Terrasse aufhört.
//   Die Pfosten stehen aussen hinter dem Blech (Fotos 02, 04 und 09); fuss: Fussplatten innen in der Rinne; handlauf: seine Höhe.
//   zu: so hoch ist das Blech unten geschlossen. Vorgabe: nur hinter dem Fusswinkel (Fotos 01, 02, 03, 09); im Westen der Begrünung 30 cm (06, 07).
import { mat } from '../material/index.js';
import { flaechen, quader, stab, zylinder } from './bausteine.js';

const KANTUNG = 0.15, NUT = 0.016, TIEFE = 0.012;

export function gelaender(gr, { achse, von, bis, fest, aussen, y0, oben, pfosten, fuss = false, handlauf = 0, zu: hoehe = 0.03 }) {
  const P = (s, y, d) => achse === 'x' ? [s, y, fest + aussen * d] : [fest + aussen * d, y, s];              // s: entlang, d: nach aussen
  const Q = (s0, s1, ya, yb, d0, d1, name, fase) => {
    const a = P(s0, ya, d0), b = P(s1, yb, d1);
    return quader(gr, Math.min(a[0], b[0]), Math.max(a[0], b[0]), ya, yb, Math.min(a[2], b[2]), Math.max(a[2], b[2]), mat(name), fase);
  };
  // Beide Seiten einzeln: Das Material zeigt nur Vorderseiten, und Löcher sollen von innen und aussen stimmen.
  const beidseitig = (f, s0, d0, s1, d1, ya, yb) => {
    const a = P(s0, ya, d0), b = P(s1, ya, d1), c = P(s1, yb, d1), d = P(s0, yb, d0);
    f.viereck(a, b, c, d).viereck(b, a, d, c);
  };
  const zu = flaechen(), blech = flaechen(), yz = y0 + hoehe;
  beidseitig(zu, von, 0, bis, 0, y0, yz);
  for (let s = von; s < bis - 1e-6; s += KANTUNG) {
    const e = Math.min(s + KANTUNG, bis), n = Math.max(s, e - NUT), k = 0.004;
    beidseitig(blech, s, 0, n, 0, yz, oben);
    if (e - n < NUT - 1e-6) continue;
    beidseitig(zu, n, 0, n + k, TIEFE, yz, oben);
    beidseitig(zu, n + k, TIEFE, e - k, TIEFE, yz, oben);
    beidseitig(zu, e - k, TIEFE, e, 0, yz, oben);
  }
  { // Sims unter den Kantungen, sonst sieht man dort hinaus
    const a = P(von, yz, 0), b = P(bis, yz, TIEFE); zu.oben(Math.min(a[0], b[0]), Math.max(a[0], b[0]), yz, Math.min(a[2], b[2]), Math.max(a[2], b[2]));
  }
  zu.netz(gr, mat('stahl'));
  blech.netz(gr, mat('gelaender'));
  Q(von, bis, oben - 0.012, oben, -0.012, handlauf ? 0.09 : 0.050, 'verzinkt', 0.003);             // helle Abschlusskante
  Q(von, bis, y0, y0 + 0.035, -0.006, 0.010, 'stahl', 0.003);                               // Winkel am Fuss des Blechs (Foto 02)
  pfosten.forEach(s => {
    const p = P(s, y0 + 0.62, -0.008), k = zylinder(gr, p[0], p[1], p[2], 0.010, 0.010, 0.012, mat('verzinkt'), 6);             // Verschraubung mit dem Pfosten
    if (achse === 'x') k.rotation.x = Math.PI / 2; else k.rotation.z = Math.PI / 2;
    Q(s - 0.005, s + 0.005, y0, handlauf || oben - 0.012, handlauf ? 0.03 : 0.016, handlauf ? 0.09 : 0.034, handlauf ? 'verzinkt' : 'stahl');
    if (!fuss) return;
    Q(s - 0.06, s + 0.06, y0, y0 + 0.01, -0.11, 0.01, 'stahl', 0.0025);
    [-0.03, 0.03].forEach(v => { const p = P(s + v, 0, -0.06); zylinder(gr, p[0], y0 + 0.016, p[2], 0.011, 0.011, 0.012, mat('verzinkt'), 6); zylinder(gr, p[0], y0 + 0.029, p[2], 0.005, 0.005, 0.014, mat('verzinkt'), 5); });       // Mutter und Gewinde
  });
  if (handlauf) {
    Q(von, bis, handlauf - 0.01, handlauf, 0.03, 0.09, 'verzinkt', 0.0025);
    stab(gr, P(von, (oben + handlauf) / 2, 0.06), P(bis, (oben + handlauf) / 2, 0.06), 0.002, mat('verzinkt'), 5);
  }
}
