// ZENTRALER SCHALTER „Auto“ (URZELLE, Hero mit den roten Straßenlinien).
//   'an'  = die Hero-Animation (Linien, Prozentanzeige) läuft schneller (HERO_DAUER), danach „Mööp, mööp!“ am linken Rand,
//           ein Pixel-Auto rast auf der unteren roten Linie zur Bildmitte, bremst, schimpft in Sprechblasen und fährt nach rechts
//           aus dem Bild (nur mit Bewegung ab 900 px, einmal pro Seitenaufruf)
//   'aus' = alles genau wie vorher, auch das Tempo des Heros (die Komponente rendert nichts)
// Zum schnellen Vergleich in der Vorschau: ?auto=aus schaltet die Szene ab (und das Hero-Tempo zurück).
// Fahrweg: src/data/urzelle-auto-weg.json (aus den Straßendaten, scripts/urzelle-auto-weg.mjs) · Auto, Größe, Zeiten: src/scripts/auto.ts.
// „Auto zurück“ = git revert auf den Commit „Stand vor Auto“. Gemeinsame Bausteine: scripts/flug.ts, scripts/retro.ts, styles/retro.css.
export const AUTO: 'an' | 'aus' = 'an';

/** Dauer der Hero-Animation (Linien + Prozentanzeige) bei AUTO = 'an': 0.7 = etwa 30 % kürzer, 1 = wie vorher */
export const HERO_DAUER = 0.7;
