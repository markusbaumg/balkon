# Texturen

PBR-Texturen für die Materialien der Szene, Stand 26.12.2026. Alle Bilder stammen von Poly Haven oder ambientCG und stehen unter **CC0 1.0** ([Poly Haven](https://polyhaven.com/license), [ambientCG](https://docs.ambientcg.com/license/)). Nichts davon ist aus eigenen Fotos abgeleitet; die Fotos dienten nur zum Vergleich.

Je Material ein Ordner mit zwei Dateien, zusammen 11 MB:

| Datei | Inhalt | Farbraum in three.js |
|---|---|---|
| `farbe.webp` | Albedo | `SRGBColorSpace` |
| `nr.webp` | Normal Map in RGB, OpenGL-Konvention (+Y nach oben); Rauheit im Alphakanal | `NoColorSpace` |

Zwei statt drei Bilder sparen eine Abfrage und ein Drittel des Grafikspeichers. Die Rauheit liegt im Alphakanal, weil WebP ihn getrennt speichert; im Blaukanal hätte die Farbkompression sie mit der Normal Map vermischt. Beim Laden nicht mit Alpha vormultiplizieren (`assets/js/material/laden.js`).

**Verwendet** werden `boden`, `decke`, `putz`, `granit`, `kies`, `sedum`, `holz-natur`, `holz-grau`, `polster`, `corten`, `kokos`. Bereit, aber von keinem Gegenstand verlangt: `rinde`. Ohne Verwendung: `platten`, `terrakotta`, `holz-laerche`, `gras-trocken`. Welche Farbe und Kachel jetzt gilt, steht in `assets/js/material/index.js` und im Bericht `docs/berichte/phase-2-material.md`; die Tabelle «Grösse, Tönung und Treue» unten ist der ursprüngliche Vorschlag.

Umgebungsverdeckung ist nicht dabei. Alle Bilder sind kachelbar, also `RepeatWrapping`.

## Herkunft

| Material | Quelle, Asset | Urheber | Lizenz | Pixel vor dem Packen | farbe / normal / rau in kB, vor dem Packen |
|---|---|---|---|---|---|
| `boden` | [Asphalt031](https://ambientcg.com/a/Asphalt031) | ambientCG | CC0 | 1024 | 362 / 489 / 457 |
| `decke` | [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008) | Dario Barresi (Bearbeitung), Charlotte Baglioni (Fotografie) | CC0 | 2048 | 435 / 457 / 90 |
| `putz` | [white_stucco](https://polyhaven.com/a/white_stucco) | Amal Kumar | CC0 | 1024 | 51 / 400 / 34 |
| `platten` | [concrete_tiles_02](https://polyhaven.com/a/concrete_tiles_02) | Charlotte Baglioni | CC0 | 2048 | 443 / 746 / 13 |
| `granit` | [gravel_embedded_concrete](https://polyhaven.com/a/gravel_embedded_concrete) | Charlotte Baglioni | CC0 | 1024 | 363 / 701 / 146 |
| `kies` | [Gravel040](https://ambientcg.com/a/Gravel040) | ambientCG | CC0 | 1024 | 305 / 589 / 354 |
| `sedum` | [Moss001](https://ambientcg.com/a/Moss001) | ambientCG | CC0 | 1024 | 433 / 696 / 424 |
| `gras-trocken` | [withered_grass](https://polyhaven.com/a/withered_grass) | Charlotte Baglioni | CC0 | 512 | 83 / 151 / 77 |
| `holz-natur` | [rosewood_veneer_02](https://polyhaven.com/a/rosewood_veneer_02) | Jenelle van Heerden | CC0 | 1024 | 101 / 36 / 118 |
| `holz-grau` | [washed_grey_oak_veneer](https://polyhaven.com/a/washed_grey_oak_veneer) | Jenelle van Heerden | CC0 | 1024 | 76 / 16 / 308 |
| `holz-laerche` | [hinoki_planks](https://polyhaven.com/a/hinoki_planks) | Charlotte Baglioni | CC0 | 1024 | 65 / 49 / 8 |
| `polster` | [rough_linen](https://polyhaven.com/a/rough_linen) | Rico Cilliers (Bearbeitung), colormass (Fotografie) | CC0 | 512 | 18 / 56 / 104 |
| `corten` | [Rust007](https://ambientcg.com/a/Rust007) | ambientCG | CC0 | 1024 | 101 / 222 / 185 |
| `terrakotta` | [clay_plaster](https://polyhaven.com/a/clay_plaster) | Amal Kumar | CC0 | 1024 | 8 / 250 / 31 |
| `kokos` | [Carpet013](https://ambientcg.com/a/Carpet013) | ambientCG | CC0 | 512 | 121 / 159 / 59 |
| `rinde` | [japanese_zelkova_bark](https://polyhaven.com/a/japanese_zelkova_bark) | Charlotte Baglioni | CC0 | 512 | 62 / 101 / 12 |

ambientCG nennt bei den einzelnen Assets keinen Urheber.

## Grösse, Tönung und Treue

«Tönung» sind lineare Faktoren für R, G, B, also `material.color.setRGB(r, g, b)` ohne Farbraum-Umrechnung. Werte über 1 sind Absicht: Sie hellen ein zu dunkles Bild auf. Die Zielfarben sind von Auge aus den Fotos geschätzt, nicht gemessen; nach den versprochenen Nahaufnahmen nachstellen.

| Material | Kachel in m | Tönung | `normalScale` | Treue | Bemerkung |
|---|---|---|---|---|---|
| `boden` | 1,1 (angenommen) | 1.12, 1.14, 1.20 | 1 | gut | Fein gesprenkeltes Grau wie der Belag. Vorhandene dunklere Flecken wiederholen sich; auf der grossen Fläche Hex-Tiling. Auch für den beschichteten Bordstein. Die helle Dehnfuge ist nicht drin, sie gehört in die Geometrie. |
| `decke` | 2,71 | 0.88, 1.03, 1.24 | 1 | gut | Sichtbeton mit feinen Schalungsfugen in beiden Richtungen. Hat Ankerlöcher, die an der Decke nicht zu sehen sind. Die breite Querfuge über der Lampe gehört in die Geometrie. Abgetönt auch für Rinne und Sockel. |
| `putz` | 2,00 | 0.40, 0.385, 0.36 | 3 | gut | Gleichmässig körniger Putz. Das Korn ist im Original schwach, erst mit `normalScale` 3 wirkt es wie auf dem Foto. Farbe fast einfarbig hell, lässt sich genau abtönen. |
| `platten` | 1,825 | 1.65, 1.70, 1.69 | 1 | mittel | Betonplatten im Läuferverband, rund 31 × 61 cm, Fugen dunkel. Der Verband passt; das echte Format ist nicht gemessen und wirkt auf den Fotos breiter. Die echte Oberfläche ist körniger. In den UVs drehen, bis die durchgehenden Fugen wie auf dem Foto laufen. |
| `granit` | 2,00 | 1.13, 1.18, 1.20 | 1 | gut | Helles, körniges Gestein. Auf den Fotos sehen die Bänder eher nach gewaschenem Beton als nach poliertem Granit aus, deshalb kein Granitbild. Stossfugen der Bänder in die Geometrie. |
| `kies` | 1,5 (angenommen) | 1.11, 1.07, 1.21 | 1 | gut | Dunkler, kantiger Splitt mit einzelnen hellen Steinen. Enthält ein paar gelbliche Steine und einen kleinen Zweig. Auch für das offene Substrat der Begrünung, dort dunkler. |
| `sedum` | 0,9 (Original 0,45) | 0.95, 0.62, 0.50 | 1 | mittel | Moos, kein Sedum: Ein CC0-Bild von Sedum fand sich nicht. Doppelt so gross gelegt wie im Original, weil Sedumblätter grösser sind. Mit Rauschen zwischen Grün (0.75, 0.75, 0.60) und Rotbraun (1.0, 0.55, 0.45) mischen. Kachelung ist aus der Distanz deutlich sichtbar, Hex-Tiling nötig. |
| `gras-trocken` | 2,00 | 1, 1, 1 | 1 | mittel | Trockenes Gras von oben, nur als Boden unter den Büscheln und für das Dach der Nachbarn. Die roten Gräser selbst brauchen Halme als Geometrie. |
| `holz-natur` | 1,00 | 0.78, 0.78, 0.78 | 1 | gut | Orangebraunes Holz ohne Brettfugen, Maserung waagrecht (entlang U). Für Ecktisch; für Lounge und Couchtisch dunkler, etwa 0.45, 0.50, 0.65. Risse und Abrieb des alten Tischs fehlen. |
| `holz-grau` | 1,00 | 0.52, 0.59, 0.69 | 1 | gut | Feine Maserung ohne Brettfugen (entlang U), für Latten von Tisch und Bank unter dem Dach. |
| `holz-laerche` | 1,89 | 1.35, 0.77, 0.48 | 1 | mittel | Zusätzlich: Bretter der Hochbeete, mit Fugen und Ästen. Bretter rund 15 cm breit, auf dem Foto eher breiter. Verwitterung fehlt. |
| `polster` | 0,27 | hell 1.77, 1.71, 1.59; braun 0.18, 0.10, 0.095 | 1 | gut | Gewebe. Original hellblau, hier in Grau umgewandelt, damit es sich frei abtönen lässt. Hell für die Lounge, braun für die Kissen der weissen Stühle. |
| `corten` | 1,0 (angenommen) | 0.81, 0.80, 1.10 | 1 | gut | Geschlossene, gleichmässige Rostschicht ohne blanke Stellen. `metalness` 0. |
| `terrakotta` | 2,00 | 2.75, 1.14, 1.11 | 0.5 | mittel | Lehmputz, erst durch die Tönung terrakottafarben. Für Töpfe eher etwas zu wellig, darum schwächere Normal Map. |
| `kokos` | 0,6 (angenommen) | 1.28, 0.51, 0.16 | 1 | mittel | Zusätzlich: Fussmatte. Kurze Borsten, Original rot-weiss, hier in Grau umgewandelt. Die dunklen Punkte der Matte fehlen. |
| `rinde` | 1,80 | 0.70, 0.70, 0.70 | 1 | gut | Zusätzlich: Holzscheite in der Feuerschale und neben der Tür. Graue Rinde mit helleren Flecken. Für die Schnittflächen `holz-natur` aufgehellt. |

«Angenommen» heisst: Die Quelle nennt keine Grösse, der Wert ist nach der Korngrösse im Bild geschätzt. Alle anderen Masse stammen aus den Angaben der Quelle.

## Ohne Textur

- `gelaender`, `rahmen`, `schwarz-matt` (pulverbeschichtetes Metall): einfarbig, Rauheit etwa 0.5 bis 0.6. Die Löcher des Geländers sind ein Muster, keine Oberfläche.
- `stahl`, `edelstahl`: Farbe, `metalness` 1 und Rauheit genügen. Die Anlauffarben am Kamin des Pizzaofens wären ein Farbverlauf.
- `glas`: keine Textur.
- `holz-weiss`: deckend gestrichen, einfarbig. Bei Bedarf Normal Map von `holz-grau`, schwach.

## Verarbeitung

- Poly Haven: Farbe als JPG, Normal Map (`nor_gl`) und Rauheit als PNG, in 1K oder 2K. ambientCG: die einzelnen Vorschaubilder in 2048 px (`…_SQ_Color`, `…_SQ_NormalGL`, `…_SQ_Roughness`), damit kein Archiv mit fremden Dateien nötig ist.
- Mit ffmpeg verkleinert, mit cwebp gewandelt: Farbe `-q 82`, Rauheit `-q 90`, Normal Map `-q 90 -sharp_yuv`.
- Zwischenschritte als PPM, nicht als PNG: Einzelne PNG von Poly Haven tragen ein lineares Gamma, das cwebp sonst in die Werte einrechnet und so die Normal Map verfälscht.
- WebP mit Verlust glättet sehr feine Normal Maps leicht (`granit`, `sedum`, `kokos`, `gras-trocken`). Blöcke oder Farbstiche waren im Vergleich von `granit` nicht zu sehen. Verlustfrei wäre allein `granit` 2,6 MB statt 0,7 MB.
- Am 26.12.2026 Normal Map und Rauheit zu `nr.webp` zusammengelegt (`-q 90 -sharp_yuv -exact -alpha_q 70`), `decke` und `platten` von 2048 auf 1024 px, `terrakotta` auf 512 px verkleinert. Die getrennten Dateien stehen im Verlauf von Git (Stand `739cbda`).
- `decke`: Ankerlöcher in Farbe und Normal Map mit Beton von daneben überdeckt, weil die echte Decke keine zeigt.
