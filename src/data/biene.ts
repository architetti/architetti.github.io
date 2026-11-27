// ZENTRALER SCHALTER „Biene“ (FREITREPPE: die beiden Marker „Ausführungsplan“ auf Bild 18 → 53 und Bild 54 → 55).
//   'an'  = eine kleine Biene fliegt herein und trägt Marker + Etikett an ihren Platz (nur mit Bewegung ab 900 px, einmal pro Seitenaufruf)
//   'aus' = alles genau wie vorher (die Marker stehen einfach da, die Biene-Komponente rendert nichts)
// Zum schnellen Vergleich in der Vorschau: ?biene=aus schaltet den Flug ab.
// „Biene zurück“ = git revert auf den Commit „Stand vor Biene“ (alles Biene-Spezifische liegt in Biene.astro, scripts/biene.ts, dieser Datei).
export const BIENE: 'an' | 'aus' = 'an';
