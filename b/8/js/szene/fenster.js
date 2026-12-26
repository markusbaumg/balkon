// Fensterfront mit tiefem Profil: Blendrahmen, Flügelrahmen einen Tritt zurück, Dichtungen, Pfosten aus zwei Flügelholmen, Griff,
// Schwellenblech mit Laufschienen und Tropfnase, Führungsschienen und gerafftes Paket der Store. Die Scheibe selbst setzt der Aufrufer.
//   K(s0, s1, y0, y1, t0, t1, material, fase): Quader; s entlang der Front, t vor der Glasebene nach aussen
//   s, y: Öffnung in der Wand · glas: [s0, s1, y0, y1] · pfosten: Mitten · griff: Nummer des Pfostens · tief: Abstand Glas bis Fassade · blech: Material der Schwelle

export function fensterfront(K, { s: [s0, s1], y: [y0, y1], glas: [g0, g1, u, o], pfosten, griff, tief, blech = 'edelstahl' }) {
  const R = 'rahmen', D = 'schwarz-matt', E = 'edelstahl', f = 0.004, w = 0.046, vorn = 0.045, fluegel = 0.030;
  // Blendrahmen
  const a = g0 - w, b = g1 + w, oben = o + 0.038, unten = u - 0.030;
  K(s0, a - 0.003, y0, y1, -0.03, vorn, R, f); K(b + 0.003, s1, y0, y1, -0.03, vorn, R, f);
  K(a - 0.003, b + 0.003, oben + 0.003, y1, -0.03, vorn, R, f); K(a - 0.003, b + 0.003, y0, unten - 0.003, -0.03, vorn, R, f);
  // Fuge zwischen Blend- und Flügelrahmen: dunkle Dichtung im Grund
  K(a - 0.004, a, unten, oben, -0.02, 0.020, D); K(b, b + 0.004, unten, oben, -0.02, 0.020, D);
  K(a, b, oben, oben + 0.004, -0.02, 0.020, D); K(a, b, unten - 0.004, unten, -0.02, 0.020, D);
  // Flügelrahmen
  K(a, g0, unten, oben, -0.03, fluegel, R, f); K(g1, b, unten, oben, -0.03, fluegel, R, f);
  K(g0, g1, o, oben, -0.03, fluegel, R, f); K(g0, g1, unten, u, -0.03, fluegel, R, f);
  pfosten.forEach((p, i) => {                    // zwei Holme, der eine steht 12 mm vor
    K(p - 0.030, p - 0.002, u, o, -0.02, fluegel - 0.004, R, f); K(p + 0.002, p + 0.030, u, o, -0.02, fluegel + 0.008, R, f);
    K(p - 0.003, p + 0.003, u, o, -0.02, 0.016, D);
    if (i !== griff) return;
    const g = fluegel + 0.008, m = p + 0.016;    // Bügelgriff auf dem vorderen Holm
    K(m - 0.010, m + 0.010, 0.96, 1.18, g, g + 0.005, E, 0.002);
    [0.985, 1.140].forEach(y => K(m - 0.006, m + 0.006, y, y + 0.014, g + 0.004, g + 0.036, E, 0.002));
    K(m - 0.007, m + 0.007, 0.965, 1.175, g + 0.034, g + 0.046, E, 0.003);
  });
  // Glasdichtung rund um jedes Feld
  const d = 0.007, t = 0.008, rand = [g0, ...pfosten.flatMap(p => [p - 0.030, p + 0.030]), g1];
  for (let i = 0; i < rand.length; i += 2) {
    const [l, r] = [rand[i], rand[i + 1]];
    K(l, l + d, u, o, 0, t, D); K(r - d, r, u, o, 0, t, D); K(l + d, r - d, u, u + d, 0, t, D); K(l + d, r - d, o - d, o, 0, t, D);
  }
  // Schwelle: Blech bis vor die Fassade mit Tropfnase, darauf zwei Laufschienen
  K(s0, s1, y0 - 0.012, y0, vorn - 0.005, tief + 0.014, blech, 0.003);
  K(s0, s1, y0 - 0.026, y0 - 0.002, tief + 0.012, tief + 0.017, E, 0.002);
  [0.066, 0.100].forEach(q => K(s0 + 0.03, s1 - 0.03, y0, y0 + 0.008, q, q + 0.007, E, 0.002));
  // Store: Führungsschienen und oben das geraffte Paket mit heller Abschlussleiste
  const paket = y1 - 0.110, q0 = 0.115, q1 = 0.165;
  [[s0, s0 + 0.026, s0], [s1 - 0.026, s1, s1 - 0.008]].forEach(([l, r, steg]) => {
    K(l, r, y0, paket, q0, q0 + 0.010, R, 0.002); K(l, r, y0, paket, q1 - 0.010, q1, R, 0.002); K(steg, steg + 0.008, y0, paket - 0.002, q0 + 0.003, q1 - 0.003, D);
  });
  K(s0, s1, paket + 0.004, y1, 0.09, 0.155, D);
  for (let k = 0; k < 4; k++) K(s0 + 0.01, s1 - 0.01, y1 - 0.024 * (k + 1), y1 - 0.024 * k - 0.004, 0.082, k ? 0.172 : 0.178, R, 0.004);
  K(s0 + 0.03, s1 - 0.03, paket, paket + 0.014, 0.10, 0.168, 'verzinkt', 0.003);
}
