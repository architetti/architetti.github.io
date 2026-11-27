// Projektauswahl in der Kopfzeile: je Projekt das Bild 01 als Maske (Strich deckend, Weiß durchsichtig).
// Die Maske wird beim Bauen aus dem Originalbild erzeugt – so lässt sich das Zeichen per CSS einheitlich einfärben
// (grau im Ruhezustand, Projektfarbe beim Hovern), auch bei JPG mit weißem Hintergrund.
import path from 'node:path';
import sharp from 'sharp';

export interface Projektfeld { name: string; href: string; farbe: string; maske: string }

// Reihenfolge wie auf der Startseite (Runde 5): WOHNEN & WACHSEN · URZELLE · FREITREPPE EBERTPLATZ 0?
const liste = [
  { name: 'Wohnen & Wachsen', slug: 'wohnen-wachsen', datei: '01.png', farbe: 'var(--gruen)' },
  { name: 'Urzelle', slug: 'urzelle', datei: '01.jpg', farbe: 'var(--rot)' },
  { name: 'Freitreppe Ebertplatz', slug: 'freitreppe-ebertplatz', datei: '01.png', farbe: 'var(--orange)' },
];

// Hut-Symbol für „Über mich“ (Kopfzeile, Abschlussblock, Startseite): Linienzeichnung im Stil der Projekt-Icons (ein SVG für alle),
// als Maske – Strich deckend, Rest durchsichtig. Farbe/Hover per CSS (Hover gelb #F2C230).
// N18: Glühbirne ersetzt den Hut (Name hutMaske bleibt aus Kompatibilitätsgründen, Alias gluehbirneMaske)
const hutSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M17.5 32 C17.5 27 11.5 24.5 11.5 17.5 C11.5 10.8 17 6 24 6 C31 6 36.5 10.8 36.5 17.5 C36.5 24.5 30.5 27 30.5 32 Z"/>'
  + '<path d="M17.8 37 H30.2"/>'
  + '<path d="M20.2 42 H27.8"/>'
  + '<path d="M20.5 26.5 L24 21 L27.5 26.5"/>'
  + '<path d="M24 21 V32"/>'
  + '</svg>';
export const hutMaske = `data:image/svg+xml;base64,${Buffer.from(hutSvg).toString('base64')}`;

export const gluehbirneMaske = hutMaske;

const GROESSE = 96; // Pixel – reicht für 1 Rastermodul auch auf hochauflösenden Bildschirmen

async function maske(slug: string, datei: string) {
  const quelle = path.join(process.cwd(), 'inhalte', 'projekte', slug, 'bilder', datei);
  // weißen Rand abschneiden, damit alle drei Zeichen ihr Feld gleich gut füllen
  const { data, info } = await sharp(quelle)
    .flatten({ background: '#ffffff' })
    .trim({ background: '#ffffff', threshold: 40 })
    .resize(GROESSE, GROESSE, { fit: 'contain', background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const aus = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    // Deckkraft = Abstand zu Weiß (dunkelster Farbkanal); leicht verstärkt, damit dünne Striche klein nicht verblassen
    const dunkel = 255 - Math.min(data[i * info.channels], data[i * info.channels + 1], data[i * info.channels + 2]);
    aus[i * 4 + 3] = Math.max(0, Math.min(255, Math.round((dunkel - 14) * 1.7)));
  }
  const png = await sharp(aus, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

let fertig: Promise<Projektfeld[]> | undefined;
export const projektfelder = () =>
  (fertig ??= Promise.all(
    liste.map(async (p) => ({ name: p.name, href: `/projekte/${p.slug}`, farbe: p.farbe, maske: await maske(p.slug, p.datei) })),
  ));
