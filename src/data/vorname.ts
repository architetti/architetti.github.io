// ZENTRALER SCHALTER „Vorname Jo“ (Probe).
//   'neu' = Vorname immer „Jo“ (großes J, kleines o), auch in Versal-Überschriften: „Jo CHIRCHIETTI“
//   'alt' = alles wie vorher (Vorname folgt der Großschreibung der Umgebung: „JO CHIRCHIETTI“)
// „Vorname zurück“ = hier auf 'alt' stellen. Zum schnellen Vergleich in der Vorschau: ?vorname=alt bzw. ?vorname=neu.
// Umsetzung: Überall, wo der Vorname sichtbar steht, sitzt er in <Vorname /> (components/Vorname.astro) = <span class="vorname">Jo</span>;
// global.css: .vorname { text-transform: none }, html.vorname-alt .vorname { text-transform: inherit } – die Klasse setzt layouts/Blatt.astro.
// Seitentitel, Meta-Tags, Alt-Texte und aria-labels enthalten „Jo“ ohnehin schon in Normalschreibung; die E-Mail-Adresse bleibt unverändert.
export const VORNAME: 'neu' | 'alt' = 'neu';
