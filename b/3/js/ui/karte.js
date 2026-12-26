// Leiste oben: wo man auf dem Balkon steht. Stand v1; Spur D ersetzt sie durch einen kleinen Grundriss.
import { S, beiAenderung } from '../zustand.js';
import { DIM } from '../masse.js';
import { $ } from '../helfer.js';

export function init() {
  zeige();
  beiAenderung(zeige, ['x']);
}
function zeige() { $('dot').style.left = (S.x / DIM.len * 100).toFixed(1) + '%'; }
