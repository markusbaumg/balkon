// Fensterfront mit tiefem Profil: Blendrahmen, Flügelrahmen einen Tritt zurück, Dichtungen, Pfosten aus schmalen Holmen, Türflügel mit
// eigenem Rahmen und Griff, Schwelle, Führungsschienen der Store. Die Scheibe selbst setzt der Aufrufer.
//   K(s0, s1, y0, y1, t0, t1, material, fase): Quader; s entlang der Front, t vor der Glasebene nach aussen
//   s, y: Öffnung in der Wand · glas: [s0, s1, y0, y1] · pfosten: [von, bis] je Pfosten · tuer: Nummern der Felder, die Türflügel sind
//   blech: so weit reicht die Schwelle vor die Glasebene · fuss: hier beginnen Schienen und Stange · stange: Mitte der hellen Stange
// Türflügel schlagen nach innen auf. Der erste ist der Durchgang: Sein Band sitzt bei der kleineren Koordinate, der Griff an der Kante gegenüber.

export function fensterfront(K, { s: [s0, s1], y: [y0, y1], glas: [g0, g1, u, o], pfosten, tuer, blech, fuss = y0, stange = null }) {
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
  pfosten.forEach(([l, r]) => {                  // Holme von 4 bis 7 cm, jeder zweite steht 12 mm vor; dazwischen dunkle Fugen
    const n = Math.max(2, Math.round((r - l) / 0.065)), q = (r - l) / n;
    for (let i = 0; i < n; i++) {
      K(l + i * q + (i ? 0.002 : 0), l + (i + 1) * q - (i < n - 1 ? 0.002 : 0), u, o, -0.02, fluegel + (i % 2 ? 0.008 : -0.004), R, f);
      if (i) K(l + i * q - 0.003, l + i * q + 0.003, u, o, -0.02, 0.016, D);
    }
  });
  // Felder: Türflügel mit eigenem Rahmen, 1 cm hinter den Pfosten; dann rund um jedes Glas die Dichtung
  const d = 0.007, t = 0.008, h = 0.040, z = 0.018, rand = [g0, ...pfosten.flat(), g1];
  for (let i = 0; i < rand.length / 2; i++) {
    let [l, r, p, q] = [rand[2 * i], rand[2 * i + 1], u, o];
    if (tuer.includes(i)) {
      K(l, l + 0.004, p, q, -0.02, 0.010, D); K(r - 0.004, r, p, q, -0.02, 0.010, D); K(l, r, p, p + 0.004, -0.02, 0.010, D); K(l, r, q - 0.004, q, -0.02, 0.010, D);
      l += 0.004; r -= 0.004; p += 0.004; q -= 0.004;
      K(l, l + h, p, q, -0.02, z, R, f); K(r - h, r, p, q, -0.02, z, R, f); K(l + h, r - h, p, p + h, -0.02, z, R, f); K(l + h, r - h, q - h, q, -0.02, z, R, f);
      if (i === tuer[0]) {                       // kleiner heller Schalengriff (Fotos 01, 04, w19, w32); einen Bügel zeigt kein Foto
        const m = r - h / 2, y = y0 + 1.05;
        K(m - 0.011, m + 0.011, y - 0.045, y + 0.045, z, z + 0.004, E, 0.001); K(m - 0.011, m - 0.005, y - 0.045, y + 0.045, z + 0.003, z + 0.018, E, 0.001);
      }
      l += h; r -= h; p += h; q -= h;
    }
    K(l, l + d, p, q, 0, t, D); K(r - d, r, p, q, 0, t, D); K(l + d, r - d, p, p + d, 0, t, D); K(l + d, r - d, q - d, q, 0, t, D);
  }
  // Schwelle: helles Blech mit Tropfnase, darauf Laufschienen, soweit sie Platz haben
  K(s0, s1, y0 - 0.012, y0, vorn - 0.005, blech, E, 0.003);
  K(s0, s1, y0 - 0.026, y0 - 0.002, blech - 0.002, blech + 0.003, E, 0.002);
  [0.066, 0.100].filter(v => v + 0.02 < blech).forEach(v => K(s0 + 0.03, s1 - 0.03, y0, y0 + 0.008, v, v + 0.007, E, 0.002));
  // Store: ganz hochgezogen steckt sie im Sturz. Zu sehen sind nur die schmalen Führungsschienen in der Leibung, vorn mit heller Kante (Fotos 01, w01, w17, w19)
  const q0 = 0.115, q1 = 0.165;
  [[s0, s0 + 0.026, s0], [s1 - 0.026, s1, s1 - 0.008]].forEach(([l, r, steg]) => {
    K(l, r, fuss, y1, q0, q0 + 0.010, R, 0.002); K(l, r, fuss, y1, q1 - 0.010, q1, 'verzinkt', 0.002); K(steg, steg + 0.008, fuss, y1 - 0.002, q0 + 0.003, q1 - 0.003, D);
  });
  // Helle senkrechte Stange neben dem Durchgang, vom Boden bis zum Sturz (w01, w02, w15, w16; an der Tür zur Terrasse w19 und w32)
  if (stange !== null) K(stange - 0.018, stange + 0.018, fuss, y1, 0.110, 0.142, 'verzinkt', 0.004);
}
