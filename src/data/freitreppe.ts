// Bilder und Beschriftungen von FREITREPPE EBERTPLATZ 0? (Auftrag docs/AUFTRAG-FREITREPPE-EBERTPLATZ.md).
// Bildunterschriften: nur die Titel der alten Website (inhalte/projekte/freitreppe-ebertplatz/text.md).

const nachName = (dateien: Record<string, ImageMetadata>, muster: RegExp) =>
  Object.fromEntries(Object.entries(dateien).map(([pfad, bild]) => [pfad.match(muster)![1], bild]));

/** Originalbilder, unverändert (Schlüssel = Bildnummer „02“, „17“ …) */
const originalAlt: Record<string, ImageMetadata> = nachName(
  import.meta.glob<ImageMetadata>('../../inhalte/projekte/freitreppe-ebertplatz/bilder/*.{jpg,png}', { eager: true, import: 'default' }),
  /(\d\d)\.\w+$/,
);
/** Scharfe Originalpläne (scripts/originale-export.mjs → src/assets/freitreppe/orig): gleicher Ausschnitt wie das alte Bild → Marker,
 *  Overlays und Layout bleiben gültig. Haben Vorrang; die alten Bilder liegen als Rückfall in bilder/. */
const originalNeu: Record<string, ImageMetadata> = nachName(
  import.meta.glob<ImageMetadata>('../assets/freitreppe/orig/*.{jpg,png}', { eager: true, import: 'default' }),
  /(\d\d)\.\w+$/,
);
/** Lauf 2, F3: Graustich der Renderings/Isometrien (15, 18, 19, 20, 21 + Bäume) per Tonwert auf #EEEDE8
 *  (scripts/freitreppe-lauf2.mjs tonwert → src/assets/freitreppe/tonwert/). false = Bilder wie vorher. */
export const TONWERT = true;
const tonwert: Record<string, ImageMetadata> = TONWERT ? nachName(
  import.meta.glob<ImageMetadata>('../assets/freitreppe/tonwert/*.{jpg,png}', { eager: true, import: 'default' }),
  /([\w-]+)\.\w+$/,
) : {};
const nurNummern = (o: Record<string, ImageMetadata>, nummern: boolean) => Object.fromEntries(Object.entries(o).filter(([k]) => /^\d\d$/.test(k) === nummern));
/** Runde 8a: Bild 18 neu aus dem Original-PDF (scripts/freitreppe-r8a-bild18.mjs → src/assets/freitreppe/r8a/18.jpg).
 *  Hat Vorrang vor orig/ und tonwert/ (die alten Dateien bleiben liegen, werden für 18 nicht mehr verwendet). */
const runde8a: Record<string, ImageMetadata> = nachName(
  import.meta.glob<ImageMetadata>('../assets/freitreppe/r8a/*.jpg', { eager: true, import: 'default' }),
  /(\d\d)\.\w+$/,
);
/** Runde 8b: eingerechnetes Blattgrau auf Weiß (scripts/freitreppe-r8b-weiss.mjs → src/assets/freitreppe/r8b/: 15-*, 19, 20, 21-*).
 *  Hat Vorrang vor tonwert/ (gleiche Maße, Marker/Pfeile/Bäume bleiben deckungsgleich). */
const runde8b: Record<string, ImageMetadata> = nachName(
  import.meta.glob<ImageMetadata>('../assets/freitreppe/r8b/*.{jpg,png}', { eager: true, import: 'default' }),
  /([\w-]+)\.\w+$/,
);
/** Runde 8c: Bild 18 über die volle Fensterbreite → aus dem PDF mit 5120 px neu erzeugt (BREITE=5120 ZIEL=src/assets/freitreppe/r8c/
 *  node scripts/freitreppe-r8a-bild18.mjs). Hat Vorrang vor r8a/ (r8a/18.jpg bleibt liegen, wird nicht mehr verwendet). */
const runde8c: Record<string, ImageMetadata> = nachName(
  import.meta.glob<ImageMetadata>('../assets/freitreppe/r8c/*.jpg', { eager: true, import: 'default' }),
  /(\d\d)\.\w+$/,
);
export const original: Record<string, ImageMetadata> = { ...originalAlt, ...originalNeu, ...nurNummern(tonwert, true), ...nurNummern(runde8b, true), ...runde8a, ...runde8c };
/** Erzeugte Ebenen (scripts/freitreppe.mjs → src/assets/freitreppe): „21-grau“, „21-baeume“, „13-farbe“, „02-oben“ … */
export const ebene: Record<string, ImageMetadata> = {
  ...nachName(import.meta.glob<ImageMetadata>('../assets/freitreppe/*.{jpg,png}', { eager: true, import: 'default' }), /([\w-]+)\.\w+$/),
  ...nurNummern(tonwert, false),
  ...nurNummern(runde8b, false),
};

/** Titel der alten Website. Alle anderen Bilder stehen ohne Unterschrift. */
export const titel: Record<string, string> = {
  '03': 'Achse durch Erschließung und Schichtbeziehung zwischen Eigelstein und Agnesviertel schaffen',
  '13': 'Herleitung der Formsprache',
  '14': 'Erschließung des Ebertplatzes',
  '15': 'Einsehbarkeit der Problemzonen', // Tippfehler der alten Seite („Einsebarkeit“) korrigiert
  '16': 'Auf- und Rückbau',
  // Runde 8b: 19 und 20 stehen bei den Piktogrammen, Titel von Jo vorgegeben
  '19': 'Lichthof',
  '20': 'Sitzgelegenheiten',
  '21': 'Vorentwurf',
  // Zuordnung von Jo korrigiert (Runde 1): 54 = Bauantrag, 53 und 55 = Ausführungsplanung (die alte Website war hier falsch)
  '53': 'Ausführungsplan',
  '54': 'Bauantragspläne',
  '55': 'Ausführungsplan',
};

export interface Bild { nr: string; bild: ImageMetadata; alt: string; titel?: string }

/** Bildnummern von–bis als Liste; Lücken im Ordner (z. B. 32, 78, 84) und ausgeschlossene Nummern fallen weg. */
export function folge(von: number, bis: number, beschreibung: string, ohne: number[] = []): Bild[] {
  const nummern = Array.from({ length: bis - von + 1 }, (_, i) => von + i)
    .filter((n) => !ohne.includes(n))
    .map((n) => String(n).padStart(2, '0'))
    .filter((nr) => original[nr]);
  return nummern.map((nr, i) => ({
    nr,
    bild: original[nr],
    titel: titel[nr],
    alt: `${titel[nr] ?? beschreibung} – ${nummern.length > 1 ? `Bild ${i + 1} von ${nummern.length}, ` : ''}Freitreppe Ebertplatz 0?`, // Runde 8a: Projektname wie der Titel
  }));
}
