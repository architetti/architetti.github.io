// Bilder und Beschriftungen von WOHNEN & WACHSEN für die Testseiten.
// Beschriftungen: siehe inhalte/projekte/wohnen-wachsen/bildunterschriften.md (vom alten Portfolio übernommen).
import pfeilDaten from './pfeile.json';
import lageplanVollDaten from './ww-lageplan-voll.json';
// Runde 6e: Lageplan neu aus „Lageplan 1000_62.pdf“ (scripts/ww-plaene-pdf.mjs, 6000 px statt 4800 px; gleiches ganzes Blatt →
// Passung aus ww-lageplan-voll.json gilt unverändert, geprüft: Maßstab 1,000, Versatz 0 px)
import lageplanVoll from '../assets/wohnen-wachsen/plaene/lageplan-1000.jpg';
// W3: Ansicht Süd (03) deckungsgleich zum Konzept-Piktogramm 09 (scripts/ww-konzept-sued.mjs) – Anfang und Ende der Konzept-Sequenz
import konzeptSued from '../assets/wohnen-wachsen/konzept-sued.jpg';
export { konzeptSued };
import p15 from '../assets/pikto/pikto-15.png';
import p16 from '../assets/pikto/pikto-16.png';
import p17 from '../assets/pikto/pikto-17.png';
import p18 from '../assets/pikto/pikto-18.png';
import p19 from '../assets/pikto/pikto-19.png';

const nachNummer = (dateien: Record<string, ImageMetadata>) =>
  Object.fromEntries(Object.entries(dateien).map(([pfad, bild]) => [pfad.match(/(\d\d)\.\w+$/)![1], bild]));

/** Originalbilder, unverändert (Schlüssel = Bildnummer „03“, „04“ …) */
const originalAlt: Record<string, ImageMetadata> = nachNummer(
  import.meta.glob<ImageMetadata>('../../inhalte/projekte/wohnen-wachsen/bilder/*.{jpg,png}', { eager: true, import: 'default' }),
);
/** Scharfe Originalpläne (scripts/originale-export.mjs → src/assets/wohnen-wachsen/orig): gleicher Ausschnitt wie das alte Bild,
 *  deshalb bleiben Marker, Pfeile, Passungen und Overlays gültig. Haben Vorrang; die alten Bilder liegen als Rückfall in bilder/. */
const originalNeu: Record<string, ImageMetadata> = nachNummer(
  import.meta.glob<ImageMetadata>('../assets/wohnen-wachsen/orig/*.{jpg,png}', { eager: true, import: 'default' }),
);
export const original: Record<string, ImageMetadata> = { ...originalAlt, ...originalNeu };
/** Von Jo nachgelieferte Fassungen ohne Pfeile (bilder/ohne-pfeile/NN.png) – haben Vorrang, sobald sie existieren */
export const ohnePfeile: Record<string, ImageMetadata> = nachNummer(
  import.meta.glob<ImageMetadata>('../../inhalte/projekte/wohnen-wachsen/bilder/ohne-pfeile/*.png', { eager: true, import: 'default' }),
);
export const basis = (nr: string) => ohnePfeile[nr] ?? original[nr];
// Runde 6i: Konzept-Schnitte 09–12 kommen aus data/ww-schnitte.ts (neu aus den PDFs); ohne-pfeile/ und PfeileHinten entfallen
/** Weiß transparent gemacht (scripts/freistellen.mjs → bilder/freigestellt/NN.png), z. B. Ansicht-Piktogramme 13 / 14 */
export const freigestellt: Record<string, ImageMetadata> = nachNummer(
  import.meta.glob<ImageMetadata>('../../inhalte/projekte/wohnen-wachsen/bilder/freigestellt/*.png', { eager: true, import: 'default' }),
);
export const frei = (nr: string) => freigestellt[nr] ?? original[nr];
/** Schwarzplan-Szene: Blattfarbe fest eingerechnet (scripts/freistellen.mjs → grund-NN.jpg), kein Überblenden im Browser */
export const getoent: Record<string, ImageMetadata> = nachNummer(
  import.meta.glob<ImageMetadata>('../assets/schwarzplan/grund-*.jpg', { eager: true, import: 'default' }),
);

export const titel: Record<string, string> = {
  '02': 'Lageplan',
  '03': 'Ansicht Süd (Seitenstraße)',
  '04': 'Ansicht West (Platz)',
  '05': 'Grundriss 2. Wohngeschoss',
  '09': 'Entlüftung der Markthalle (Kaminprinzip)',
  '10': 'Durchlüftung des Blockes',
  '11': 'Begrünte Fassade',
  '12': 'Terrassen für optimale Belichtung',
  '15': 'Erdgeschoss',
  '16': 'Zwischengeschoss',
  '17': '1. Obergeschoss',
  '18': '2. Obergeschoss',
  '19': '3. Obergeschoss',
  '20': 'Orientierung der Nutzung / Bespielung des Platzes',
  '21': 'Erschließung',
  '22': 'Schwelle zwischen Straßenraum und Quartiersplatz',
  '24': 'Ansicht Ost',
  '25': 'Schnitt BB',
  '26': 'Schnitt AA',
  '27': 'Ansicht Nord',
};

/** Passungen für die Zoom-Sequenzen (einmal per Passpunkten bestimmt, Gebäudeecken; Anteile der Bühnenbreite).
 *  s = Maßstab des Zielplans im Ausgangsplan, grad = Drehung, tx/ty = Lage der linken oberen Ecke,
 *  cx/cy = Gebäudemitte im Ausgangsplan, f/ox/oy = Endlage des Zielplans in der Bühne. */
/** W&W Runde 7, Punkt 5: true = Lageplan als größerer Ausschnitt aus „Lageplan 1000_62.pdf“ (W2: ganzes Blatt = ANTEIL 1, vorher 78 %, davor 51 %,
 *  scripts/ww-lageplan-voll.mjs → assets/wohnen-wachsen/lageplan-voll.jpg + data/ww-lageplan-voll.json, Passung per Formsuche
 *  umgerechnet). false = alter Ausschnitt 02. */
export const LAGEPLAN_VOLL = true;
export const lageplanBild: ImageMetadata = LAGEPLAN_VOLL ? lageplanVoll : original['02'];

export const passung = {
  // Grundriss 05 (1280²) im Lageplan 02 (1040²): Ecken der vier Treppentürme (beim neuen Ausschnitt umgerechnet)
  lageplan: LAGEPLAN_VOLL ? lageplanVollDaten.passung : { s: 0.3951, grad: 10.5, tx: 0.4715, ty: 0.1657, cx: 0.6297, cy: 0.3959 },
  // Lagediagramm 20 (2048²) im Schwarzplan 07 (2048 × 1536): Ecken des Stützenkranzes; Ziel füllt die Bühnenhöhe
  schwarzplan: { s: 0.372, grad: 11.5, tx: 0.4756, ty: 0.171, cx: 0.6208, cy: 0.3904, f: 0.75, ox: 0.125, oy: 0 },
};

export interface PfeilGruppe { farbe: string; art: string; winkel: number; d: string }
/** Ein Strichel eines gestrichelten Pfeils: Linie + Weg (dx/dy/dr) zum nächsten Strichel in Pfeilrichtung */
export interface PfeilStrich { farbe: string; b: number; x1: number; y1: number; x2: number; y2: number; dx: number; dy: number; dr: number; ende: boolean; blatt: boolean }
export const pfeile = pfeilDaten as unknown as Record<string, { w: number; h: number; gruppen: PfeilGruppe[]; striche?: PfeilStrich[] }>;

/** Geschoss-Piktogramme für die Explosions-Axonometrie (freigestellt mit scripts/pikto.mjs) */
export const geschosse = [
  { nr: '15', bild: p15 },
  { nr: '16', bild: p16 },
  { nr: '17', bild: p17 },
  { nr: '18', bild: p18 },
  { nr: '19', bild: p19 },
].map((g) => ({ ...g, label: titel[g.nr] }));
