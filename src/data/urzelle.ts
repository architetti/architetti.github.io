// Bilder, Beschriftungen und Legenden von URZELLE (Auftrag docs/AUFTRAG-URZELLE.md).
// Bildunterschriften: die alte Website hat keine – deshalb die Beschriftung, die im Bild selbst steht.
// Legenden (Bild 06 und 08) aus dem Bild abgetippt und als echter Text auf der Seite.

const nachName = (dateien: Record<string, ImageMetadata>, muster: RegExp) =>
  // Dateien ohne Treffer (z. B. bilder/zeichnung.jpg – wird in der Seite einzeln geladen) werden übersprungen
  Object.fromEntries(Object.entries(dateien).flatMap(([pfad, bild]) => { const m = pfad.match(muster); return m ? [[m[1], bild] as [string, ImageMetadata]] : []; }));

/** Originalbilder, unverändert (Schlüssel = Bildnummer „02“, „10“ …) */
export const original: Record<string, ImageMetadata> = nachName(
  import.meta.glob<ImageMetadata>('../../inhalte/projekte/urzelle/bilder/*.jpg', { eager: true, import: 'default' }),
  /(\d\d)\.jpg$/,
);
/** Ausschnitte (scripts/urzelle.mjs → src/assets/urzelle): „06-iso“, „08-schwarzplan“, „pikto-05-1“ … */
const ausschnittAlt = nachName(
  import.meta.glob<ImageMetadata>('../assets/urzelle/*.{jpg,png}', { eager: true, import: 'default' }),
  /([\w-]+)\.\w+$/,
);
/** Originalpläne (scripts/originale-export.mjs → src/assets/urzelle/orig): gleicher Ausschnitt wie die alten Bilder, aber scharf.
 *  Haben Vorrang; die alten Ausschnitte bleiben als Rückfall liegen (Auftrag docs/AUFTRAG-ORIGINALE.md). */
const ausschnittOrig = nachName(
  import.meta.glob<ImageMetadata>('../assets/urzelle/orig/*.{jpg,png}', { eager: true, import: 'default' }),
  /([\w-]+)\.\w+$/,
);
export const ausschnitt: Record<string, ImageMetadata> = { ...ausschnittAlt, ...ausschnittOrig };

/** Beschriftung im Bild (Maßstab „M 1 I 10 000“ als „M 1:10.000“ geschrieben) */
export const titel: Record<string, string> = {
  '04': 'Erschließung Straßennetz',
  '06-iso': 'Erhaltenswerte Bebauungen',
  '06-schwarzplan': 'Schwarzplan Zandersareal M 1:10.000',
  '06-schnitt': 'Straßenschnitt M 1:2.000',
  '08-iso': 'Öffentliche Nutzungen',
  '08-schwarzplan': 'Schwarzplan Entwurf M 1:10.000',
  '09': 'Platzausschnitt M 1:1.000',
  '10': 'Lageplan Zandersareal M 1:1000', // Runde 7b: war „M 1:5.000“, der Plan ist M 1:1000 (Lageplan 1000.pdf)
  // Teil B: Bild 09 in drei Teile geteilt, Beschriftungen aus dem Bild (Ortsnamen der Platzabfolge aus dem Plan entfernt → hier als Text)
  '09-foto': 'Platz Visualisierung (gez. Viola Pritzkau)',
  '09-lage': 'Platzabfolge: Konrad-Adenauer-Platz · Dominikus-Platz · Park Schnabelsmühle · Park Ludwig',
  '09-platz': 'Platzausschnitt M 1:1.000',
  // Runde 2 (scripts/urzelle-runde2.mjs, Beschriftungen aus den Plänen, „M 1:500“ wie oben als „M 1:500“ geschrieben)
  '09-platz-s4': 'Lageplan M 1:500', // Platz aus SEK_…_S4.pdf (Feld „Lageplan M 1:500“), gleicher Ausschnitt wie 09-platz
  'banner-1000': 'Straßenschnitt M 1:1.000',
  'schnitt-500-dd': 'Schnitt D-D M 1:500',
  'schnitt-500-cc': 'Schnitt C-C M 1:500',
};

/** Legende Bild 06 (Bestand): erhaltenswerte Bebauungen, Nummern 1–15 */
export const legendeBestand = [
  'Neue Strohhalle', 'Pförtnerhaus', 'Verwaltungsgebäude', 'Maschinenhaus', 'Papiermaschine 1 & 2', 'Villa Zanders',
  'Kalandarsaal', 'Sortiersaalgebäude', 'Lagerhochhaus', 'Zentralwerkstatt', 'Ganzzeugholländersaal', 'Kraftwerk',
  'Schornsteine', 'Klärbecken', 'Gartensiedlung',
];
/** Legende Bild 08 (Entwurf): Nutzungsarten + öffentliche Nutzungen, Nummern 1–19 */
export const nutzungen = [
  { name: 'Soziales', art: 'sozial' },
  { name: 'Gastronomie', art: 'gastro' },
  { name: 'Gewerbe', art: 'gewerbe' },
] as const;
export const legendeEntwurf = [
  'Konzerthalle', 'Kino', 'Foodwagon', 'Veranstaltungssaal', 'Pförtnerhaus', 'Stadthaus', 'Bibliothek', 'Bürgerhaus',
  'Schaulager', 'Botanikum', 'Markthalle', 'Theater', 'Manufakturen', 'Mobility-Hub', 'TH-Campus',
  'Studierendenwohnheim', 'Experimentarium', 'Museum', 'Bahnhof',
];

export interface Bild { nr: string; bild: ImageMetadata; alt: string; titel?: string }
