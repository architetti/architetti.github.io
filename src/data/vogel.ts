// ZENTRALER SCHALTER „Vogel“ (W&W: die vier Grundriss-Marker auf der Ansicht West im Hero: 3. OG → 1. OG → ZG (Galerie) → EG).
//   'an'  = ein kleiner Vogel fliegt herein, trägt alle vier Marker und legt sie nacheinander an ihrer Position ab
//           (nur mit Bewegung ab 900 px, einmal pro Seitenaufruf, ca. 4 s)
//   'aus' = alles genau wie vorher (die Komponente rendert nichts; der bisherige Marker-Einflug von links läuft wieder)
// Zum schnellen Vergleich in der Vorschau: ?vogel=aus schaltet den Flug ab.
// „Vogel zurück“ = git revert auf den Commit „Stand vor Vogel“. Gemeinsamer Baustein mit der Biene: scripts/flug.ts, styles/flug.css.
export const VOGEL: 'an' | 'aus' = 'an';
