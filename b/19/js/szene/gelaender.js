// Geländer aus Lochblech: Tafeln von Pfosten zu Pfosten, alle knapp 15 cm eine senkrechte Kantung ohne Löcher.
//   gelaender(gruppe, { achse: 'x' | 'z', von, bis, fest, aussen: 1 | -1, y0, oben, pfosten: [Stellen], fuss, handlauf })
//   fest: Lage der Innenfläche auf der anderen Achse. aussen: Richtung, in der die Terrasse aufhört.
//   Die Pfosten stehen aussen hinter dem Blech (Fotos 02, 04 und 09); fuss: Fussplatten innen am Geländer; handlauf: seine Höhe.
//   An jedem Pfosten stossen zwei Tafeln mit schmalem Spalt; darin sieht man den hellen Pfosten (Fotos w05, w06, w08 und w11).
//   Das hohe Geländer der Begrünung (mit Handlauf) nimmt seine Pfosten und die Höhe des geschlossenen Felds aus TER.gelaender, sie sind gemessen.
//   Dort liegt unten ein zweites Blech dicht hinter dem gelochten: Die Löcher sieht man noch, Licht kommt keines durch.
import { mat } from '../material/index.js';
import { TER } from '../masse.js';
import { LOCHRASTER } from '../material/muster.js';
import { flaechen, quader, stab, zylinder } from './bausteine.js';

const KANTUNG = 0.148, NUT = 0.007, TIEFE = 0.012, SPALT = 0.007, FUSS = 0.03;       // FUSS: hinter dem Fusswinkel hat das Blech keine Löcher

export function gelaender(gr, { achse, von, bis, fest, aussen, y0, oben, pfosten, fuss = false, handlauf = 0 }) {
  if (handlauf) pfosten = achse === 'z' ? TER.gelaender.west : TER.gelaender.nord;
  const P = (s, y, d) => achse === 'x' ? [s, y, fest + aussen * d] : [fest + aussen * d, y, s];              // s: entlang, d: nach aussen
  const Q = (s0, s1, ya, yb, d0, d1, name, fase) => {
    const a = P(s0, ya, d0), b = P(s1, yb, d1);
    return quader(gr, Math.min(a[0], b[0]), Math.max(a[0], b[0]), ya, yb, Math.min(a[2], b[2]), Math.max(a[2], b[2]), mat(name), fase);
  };
  // Beide Seiten einzeln: Das Material zeigt nur Vorderseiten, und Löcher sollen von innen und aussen stimmen.
  const beidseitig = (f, s0, d0, s1, d1, ya, yb, du = 0) => {
    const a = P(s0, ya, d0), b = P(s1, ya, d1), c = P(s1, yb, d1), d = P(s0, yb, d0);
    f.viereck(a, b, c, d, du).viereck(b, a, d, c, du);
  };
  // Nur die Seite zur Terrasse: Von aussen sieht man das Geländer nie. Der kurze Versatz ohne Pfosten steht zwischen Balkon und Begrünung und braucht beide.
  const vorn = (achse === 'x' ? 1 : -1) === -aussen, innen = !pfosten.length ? beidseitig : (f, s0, d0, s1, d1, ya, yb) => {
    const a = P(s0, ya, d0), b = P(s1, ya, d1), c = P(s1, yb, d1), d = P(s0, yb, d0);
    if (vorn) f.viereck(a, b, c, d); else f.viereck(b, a, d, c);
  };
  const zu = flaechen(), blech = flaechen(), yz = y0 + FUSS;
  // Tafeln zwischen den Stössen. In jedes Feld kommen so viele ganze Löcher, wie Platz haben, mittig: Der Versatz der Texturkoordinaten rückt sie zurecht.
  const stoss = pfosten.filter(s => s > von + 0.05 && s < bis - 0.05).sort((a, b) => a - b), phase = achse === 'z' ? 1 / 3 : 2 / 3;
  const tafeln = [von, ...stoss].map((s, i) => [i ? s + SPALT / 2 : s, i < stoss.length ? stoss[i] - SPALT / 2 : bis]);
  tafeln.forEach(([a, b]) => {
    innen(zu, a, 0, b, 0, y0, yz);
    const n = Math.max(1, Math.round((b - a) / KANTUNG)), feld = (b - a) / n, m = Math.floor((feld - NUT + 1e-6) / LOCHRASTER), nut = feld - m * LOCHRASTER, k = 0.003;
    for (let i = 0; i < n; i++) {                // die Kantungen liegen zwischen den Feldern, an den Enden der Tafel je eine halbe, flach
      const s = a + i * feld + nut / 2, e = s + m * LOCHRASTER, rest = s / LOCHRASTER + phase;
      const du = -(rest - Math.floor(rest)) * LOCHRASTER;
      beidseitig(blech, s, 0, e, 0, yz, oben, du);
      if (!i) innen(zu, a, 0, s, 0, yz, oben);
      if (i === n - 1) { innen(zu, e, 0, b, 0, yz, oben); continue; }
      innen(zu, e, 0, e + k, TIEFE, yz, oben);
      innen(zu, e + k, TIEFE, e + nut - k, TIEFE, yz, oben);
      innen(zu, e + nut - k, TIEFE, e + nut, 0, yz, oben);
    }
    if (handlauf) innen(zu, a, TIEFE + 0.002, b, TIEFE + 0.002, y0, TER.gelaender.zu);
  });
  { // Sims unter den Kantungen, sonst sieht man dort hinaus
    const a = P(von, yz, 0), b = P(bis, yz, TIEFE); zu.oben(Math.min(a[0], b[0]), Math.max(a[0], b[0]), yz, Math.min(a[2], b[2]), Math.max(a[2], b[2]));
  }
  const naht = flaechen(), v = SPALT / 2 + 0.004;       // hinter jedem Spalt ein Streifen vom Pfosten: Er steht 3 cm weiter aussen, schräg sähe man sonst vorbei
  stoss.forEach(s => innen(naht, s - v, 0.004, s + v, 0.004, yz, oben));
  naht.netz(gr, mat(handlauf ? 'verzinkt' : 'stahl'));
  zu.netz(gr, mat(handlauf ? 'stahl-hoch' : 'stahl'));                       // das hohe Geländer ist mittelgrau (w06, w08, w22, w31)
  blech.netz(gr, mat(handlauf ? 'gelaender-hoch' : 'gelaender'));
  Q(von, bis, oben - 0.012, oben, -0.012, handlauf ? 0.09 : 0.050, 'verzinkt', 0.003);             // helle Abschlusskante
  Q(von, bis, y0, y0 + 0.035, -0.006, 0.010, handlauf ? 'stahl-hoch' : 'stahl', 0.003);                               // Winkel am Fuss des Blechs (Foto 02)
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
