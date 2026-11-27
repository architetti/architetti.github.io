// ZENTRALER SCHALTER „Radfahrer Schnitte“ (URZELLE, Abschnitt mit den Straßenschnitten D und C, M 1:500).
//   'an'  = Maria (oberer Schnitt) und José (unterer Schnitt) radeln in Seitenansicht auf der Bodenlinie ihres Schnitts aus dem Bild,
//           sobald die Schnitte ausfahren (scrollgebunden, rückwärts beim Zurückscrollen), mit einer Sprechblase (nur ab 900 px mit Bewegung)
//   'aus' = alles genau wie vorher (die Komponente rendert nichts)
// Zum schnellen Vergleich in der Vorschau: ?radschnitt=aus schaltet die Szene ab.
// „Radfahrer Schnitte zurück“ = git revert auf den Commit „Stand vor Radfahrern Schnitte“.
export const RAD_SCHNITT: 'an' | 'aus' = 'an';

/** GRÖSSE der Radfahrer im Schnitt: Faktor auf den Maßstab der Radfahrer auf 09-platz (PIXEL in src/scripts/retro.ts, aktuell 2 px je
 *  Figuren-Pixel). 1 = gleiche Pixelgröße wie dort (Figur 24 × 24 Pixel = 48 × 48 px); 2 = doppelt so groß. Ganze Zahlen bleiben scharf. */
export const RAD_SCHNITT_GROESSE = 1;
