// Grundriss oben links: Flächen, Haus, Möbel, Lichter, Standort und Blick. Klein ist er nur Anzeige; ein Tipp vergrössert ihn,
// ein Tipp in den grossen Plan führt dorthin (ctx.eingabe.geheZu). Gezeichnet wird beim Start aus DIM, TER, BEGEHBAR, den
// Stellvertretern, den übrigen Hindernissen und quellen(): Ändert Spur B die Geometrie, folgt der Plan von selbst.
import { S, setze, beiAenderung } from '../zustand.js';
import { DIM, TER } from '../masse.js';
import { quellen } from '../lichtquellen.js';
import { BEGEHBAR, HINDERNISSE, STELLVERTRETER } from '../szene/stellvertreter.js';
import { $ } from '../helfer.js';

const RAND = 0.35;                               // Luft um den Plan, m
const NORD = TER.nZ ?? -10.25, WEST = Math.min(TER.wX ?? 0, 0);
const X0 = WEST - RAND - 0.4, X1 = DIM.len + RAND, Z0 = NORD - RAND, Z1 = DIM.slabZ + RAND;
const DOPPELT = 400;                             // ms: Im Querformat liegt der grosse Plan über dem kleinen, der zweite Tipp eines Doppeltipps ist kein Ziel
const SVG = 'http://www.w3.org/2000/svg';

let svg, lichter, mass = 1, ziel = null;         // mass: px je Meter

const neu = (name, werte, eltern) => {
  const e = document.createElementNS(SVG, name);
  for (const k in werte) e.setAttribute(k, werte[k]);
  (eltern || svg).append(e);
  return e;
};
const flaeche = (x0, x1, z0, z1, klasse) => neu('rect', { x: x0, y: z0, width: x1 - x0, height: z1 - z0, class: klasse });

function zeichne() {
  svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', [X0, Z0, X1 - X0, Z1 - Z0].join(' '));
  svg.setAttribute('aria-hidden', 'true');
  const paveX = TER.paveX ?? 4.07, paveN = TER.paveN ?? -8.09;
  flaeche(WEST, DIM.aptX, NORD, 0, 'gruen');
  flaeche(paveX, DIM.aptX, paveN, 0, 'platten');
  flaeche(WEST, DIM.len, 0, DIM.railZ, 'platten');
  BEGEHBAR.forEach(a => flaeche(...a, 'weg'));
  STELLVERTRETER.forEach(o => {
    const rund = o.form === 'zylinder', [y0, y1] = rund ? o.y : [o.min[1], o.max[1]];
    const [x0, x1, z0, z1] = rund ? [o.mitte[0] - o.radius, o.mitte[0] + o.radius, o.mitte[1] - o.radius, o.mitte[1] + o.radius] : [o.min[0], o.max[0], o.min[2], o.max[2]];
    if (y1 < 0.25 || y0 > 1.9) return;                                    // Böden, Decke, Sturz, Markise
    if (y1 < 1.9 && !o.hindernis) return;                                 // Lehnen und zusammengefasste Sitze: Die Möbel selbst stehen unter den Hindernissen
    if (x1 < X0 || x0 > X1 || z1 < Z0 || z0 > Z1) return;                 // Nachbarhäuser
    if (Math.min(x1 - x0, z1 - z0) < 0.06) return;                        // Geländer, Scheiben
    if (rund) neu('circle', { cx: o.mitte[0], cy: o.mitte[1], r: Math.max(0.12, o.radius), class: 'ding' });
    else flaeche(x0, x1, z0, z1, y1 > 1.9 ? 'haus' : 'ding');
  });
  // Was beim Gehen aufhält, aber keinen Stellvertreter hat: Metallstühle, Bank Nord, Regal, Beistelltisch, Schale, kleine Olivenbäume, Laternen
  HINDERNISSE.filter(h => !STELLVERTRETER.some(o => o.name === h.name)).forEach(h => (h.r ? neu('circle', { cx: h.x, cy: h.z, r: h.r, class: 'ding' }) : flaeche(h.x0, h.x1, h.z0, h.z1, 'ding')));
  neu('path', { d: `M${DIM.roofX} ${DIM.slabZ}V${paveN}`, class: 'dach' });
  [['Balkon', 4.95, 1.35], ['Sitzplatz', 5.4, -5.3], ['Begrünung', 1.75, -3.9], ['Wohnung', 15, -4.2]]
    .forEach(([t, x, y]) => { neu('text', { x, y, class: 'wort' }).textContent = t; });
  lichter = quellen(S).map(q => neu('circle', { cx: q.pos[0], cy: q.pos[2], r: q.art === 'solar' ? 0.12 : q.art === 'kugel' ? 0.2 : 0.28 }));
  $('plan').prepend(svg);
}

export const hell = v => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2));       // lineare Lichtfarbe als sRGB
function lichterZeigen() {
  quellen(S).forEach((q, i) => {
    const c = lichter[i], klasse = q.an ? '' : 'aus';
    c.setAttribute('class', klasse);
    c.setAttribute('fill', q.an ? `rgb(${q.farbe.map(hell)})` : '#77809a');
  });
}

const stelle = (x, z) => `translate(${((x - X0) * mass).toFixed(1)}px,${((z - Z0) * mass).toFixed(1)}px)`;
function standort() { $('dot').style.transform = stelle(S.x, S.z) + ` rotate(${(-S.yaw).toFixed(3)}rad)`; }
function zielZeigen() {
  $('ziel').hidden = !ziel;
  if (ziel) $('ziel').style.transform = stelle(ziel[0], ziel[1]);
}
function messen() { mass = $('plan').clientWidth / (X1 - X0); standort(); zielZeigen(); }

export function init(ctx) {
  zeichne();
  lichterZeigen();
  messen();
  new ResizeObserver(messen).observe($('plan'));
  beiAenderung(standort, ['x', 'z', 'yaw']);
  beiAenderung(lichterZeigen, ['chainOn', 'bright', 'lampBright', 'mode', 'tone', 'hue', 'shift', 'lamps', 'lampTone', 'fire', 'lanterns', 'solar']);

  const klasse = document.body.classList, offen = () => klasse.contains('karte-gross');
  let seit = 0;                                  // Zeit des Tipps, der den Plan öffnete; die Zeit der Ereignisse gilt auch, wenn die Seite ruckelt
  const gross = an => {
    if (an === offen()) return;
    if (an) setze({ open: false }, { merken: false });                    // Platz für Plan, Steuerkreis und Rundgang-Knopf
    klasse.toggle('karte-gross', an); messen(); $(an ? 'mapZu' : 'mapAuf').focus({ preventScroll: true });
  };
  ctx.karteZu = () => { const war = offen(); gross(false); return war; };
  $('mapAuf').addEventListener('click', e => { seit = e.timeStamp; gross(true); });
  $('mapZu').addEventListener('click', () => gross(false));
  svg.addEventListener('click', e => {
    if (!offen() || e.timeStamp - seit < DOPPELT) return;
    const r = svg.getBoundingClientRect();
    ctx.eingabe.geheZu(X0 + (e.clientX - r.left) / r.width * (X1 - X0), Z0 + (e.clientY - r.top) / r.height * (Z1 - Z0));
    gross(false);                                // der Weg soll zu sehen sein; das Ziel steht auch im kleinen Plan
  });
  document.addEventListener('pointerdown', e => { if (offen() && !$('map').contains(e.target)) gross(false); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') gross(false); });
}

export function update(ctx) {
  if (ctx.eingabe.ziel !== ziel) { ziel = ctx.eingabe.ziel; zielZeigen(); }
}
