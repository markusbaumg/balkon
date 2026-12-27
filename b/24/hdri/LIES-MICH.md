# Himmel (HDRI)

Drei Panoramen von [Poly Haven](https://polyhaven.com), Lizenz [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (gemeinfrei, keine Namensnennung nötig). Unverändert übernommen, nur umbenannt.

| | `blaue-stunde.hdr` | `tag.hdr` | `abendsonne.hdr` |
|---|---|---|---|
| Beschreibung | Nach Sonnenuntergang: tiefblauer Himmel, warme Glut am Horizont, Felder, Bäume und flache Hügel, keine Sonne | Weiches Nachmittagslicht, teils bewölkt, tiefe Sonne hinter dünnen Wolken, bewaldete Hügel | Reiner Himmel ohne Landschaft: tiefe Sonne, goldener Dunst am Horizont, wenige kleine Wolken im Blau |
| Verwendung | Hauptszene; der Regler «Draussen» dunkelt sie bis zur Nacht ab | nur Szene «Tag», im Rundgang oder von Hand gewählt | nur Szene «Abendsonne» (Entscheid 48), im Rundgang oder von Hand gewählt |
| Asset-ID | `rural_evening_road` | `autumn_hill_view` | `wasteland_clouds_puresky` |
| Quelle | https://polyhaven.com/a/rural_evening_road | https://polyhaven.com/a/autumn_hill_view | https://polyhaven.com/a/wasteland_clouds_puresky |
| Datei | https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/rural_evening_road_1k.hdr | https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/autumn_hill_view_1k.hdr | https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/wasteland_clouds_puresky_1k.hdr |
| Urheber | Alexander Scholten | Grzegorz Wronkowski | Sergej Majboroda (Aufnahme), Jarod Guest (Himmel) |
| Lizenz | CC0 1.0 | CC0 1.0 | CC0 1.0 |
| Auflösung | 1024 × 512, Radiance RGBE (RLE) | 1024 × 512, Radiance RGBE (RLE) | 1024 × 512, Radiance RGBE (RLE) |
| Grösse | 1 346 615 Bytes | 1 635 241 Bytes | 1 219 444 Bytes |
| MD5 | `39e84758daa80fd05d59bf7d89c94901` | `addcd5136bec69480764f175b3e1fe33` | `1d845d676974dc1b9f20ed1258ed2576` |
| Azimut der Glut / Sonne | rund 217° (Mitte der breiten Glut, ±5°) | 216,0° (Sonne, 14° über dem Horizont) | 216,0° (Sonne, 7,6° über dem Horizont) |
| Drehung nach Westen | `rotation.y` = 217° (= −143°) | `rotation.y` = 216° (= −144°) | `rotation.y` = 216°; für die Szene **242,3°**, siehe unten |
| Hellster Wert (Leuchtdichte, relativ) | 5,3 | 34 800 (Sonne) | 1146 (Sonne) |

## Azimut und Drehung

Azimut = Bildspalte ab dem linken Rand, 0° bis 360° nach rechts (`u · 360°`).

three.js 0.188 liest das Panorama mit `u = atan2(z, x) / 2π + 0,5` (`EquirectUV.js`). Ohne Drehung liegt der Azimut A also in Richtung `atan2(z, x) = A − 180°`: Bildmitte = Osten (+x), 270° = Süden (+z), linker und rechter Rand = Westen (−x).

Eine Drehung θ um y macht aus dem Winkel φ den Winkel φ − θ. Für Westen muss φ − θ = −180° sein, mit φ = A − 180° folgt **θ = A**:

```js
const w = THREE.MathUtils.degToRad(217); // tag.hdr: 216
scene.backgroundRotation.y = w;
scene.environmentRotation.y = w;
```

Beide Drehungen brauchen dasselbe Vorzeichen.

Bei der Abendsonne steht die Sonne nicht genau im Westen. Die Schatten auf den Fotos 09 und 10 ergeben 26,3° gegen Süden (±1°) und 8,6° über dem Horizont (±0,7°). Soll die Sonne um α von Westen gegen Süden stehen, gilt θ = A + α, hier 216,0° + 26,3° = **242,3°**. Im Bild der Testseite geprüft: Die hellste Stelle liegt seitlich 0,3° neben der verlangten Richtung und 1,5° tiefer. Im Panorama selbst steht die Sonne 1° tiefer als auf den Fotos.

## Was die App daraus macht

`assets/js/szene/umgebung/himmel.js` verändert die Bilder beim Laden im Speicher, die Dateien bleiben unberührt:

- Die untere Hälfte (Strasse, Felder) wird durch eine ruhige Bodenfarbe ersetzt: 15 % des Himmelslichts.
- Je Bildspalte wird der Himmel über der Baumreihe der Aufnahme bis auf den Horizont heruntergezogen. Hügel und Häuser sind gebaut.
- Aus jeder Aufnahme entstehen zwei Bilder mit mittlerer Leuchtdichte 1: eines zum Ansehen, ein halb so grosses für das Umgebungslicht. Wie hell beide sind, sagen `ABEND_CD`, `TAG_CD` und `SONNE_CD`.
- Zum Ansehen: Der Bereich um die Sonne ist gestaucht (`kurve`) und das Blau kräftiger (`satt`). In `tag.hdr` verlieren warme Töne ihre Farbe (`warm`), sonst sähen die Wolken im Westen nach Abendrot aus; `gruen` nimmt dem Blau das Türkis.
- Als Licht: Werte über dem Zwölffachen des Mittels sind gekappt. Der Weissabgleich (`grau`) nimmt dem Himmelslicht am Abend rund ein Drittel, am Tag 85 % seiner Farbe. Am Tag ersetzt ein weicher Fleck im Westen die gekappte Sonne (`sonne`).
- Die Glut am Westhorizont der blauen Stunde ist wärmer gefärbt als in der Aufnahme.
- In der Abendsonne ist die Sonne ein eigenes Licht (`assets/js/render/sonne.js`). Ihre Scheibe im Umgebungslicht ist darum gekappt (`kappe`) und bekommt keinen Fleck, sonst zählte sie doppelt. Die Aufnahme hat keine Landschaft, es wird nichts heruntergezogen (`rein`). In der Aufnahme steht die Sonne hinter Dunst. Das sichtbare Bild bekommt darum eine Scheibe mit Schein (`SCHEIN` in `himmel.js`), genau in der Richtung des Lichts; das Umgebungslicht bleibt ohne sie.
