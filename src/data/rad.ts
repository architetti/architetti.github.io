// ZENTRALER SCHALTER „Radfahrer“ (URZELLE, Szene Lageplan: Detailplan 09-platz, Lageplan M 1:500).
//   'an'  = Auftakt „Rrring! Rrring!“, dann radeln Maria (von oben links) und José (von unten rechts) als Pixel-Figuren zum runden
//           Platz, reden in Sprechblasen und fahren nebeneinander nach rechts aus dem Bild (Bewegung ab 900 px, einmal pro Aufruf, ca. 13 s)
//   'aus' = alles genau wie vorher (die Komponente rendert nichts)
// Zum schnellen Vergleich in der Vorschau: ?rad=aus schaltet die Szene ab.
// Wegpunkte (Bildpixel von 09-platz-s4, 3200 × 2814): src/scripts/radfahrer.ts, Liste WEGE · Figurengröße: dort PIXEL.
// „Radfahrer zurück“ = git revert auf den Commit „Stand vor Radfahrern“. Gemeinsamer Baustein mit Biene/Vogel: scripts/flug.ts.
export const RAD: 'an' | 'aus' = 'an';
