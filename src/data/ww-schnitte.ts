// Runde 6i: Konzept-Schnitte 09–12 und Ansichten Nord/Ost/Süd neu aus den Original-PDFs (scripts/ww-schnitte-ansichten.mjs).
// 09 ← Schnitt Luftzug_50 · 10 ← Schnitt Durchlüftung_49 · 11 ← Schnitt Belichtung_52 · 12 ← Schnitt Belichtung_51
// 10 (gestrichelt): Bild ohne Pfeile + Pfeile als Vektoren darunter (scripts/ww-pfeile-plan.mjs schnitt-10).
// 12 (Lichtkegel): Bild = Original, darüber ein Lichtschimmer (scripts/ww-schimmer.mjs).
// Runde 6k – 09/11 (durchgezogen): Pfeile, Wirbel, Schallbögen retuschiert und als SVG darunter, sie zeichnen sich selbst
// (scripts/ww-zeichnen.mjs, components/ZeichenSvg.astro).
import s09 from '../assets/wohnen-wachsen/schnitte/schnitt-09.jpg';
import s09ohne from '../assets/wohnen-wachsen/schnitte/schnitt-09-ohne-pfeile.jpg';
import s11ohne from '../assets/wohnen-wachsen/schnitte/schnitt-11-ohne-pfeile.jpg';
import zeichnen09 from './ww-zeichnen-schnitt-09.json';
import zeichnen11 from './ww-zeichnen-schnitt-11.json';
import s10 from '../assets/wohnen-wachsen/schnitte/schnitt-10.jpg';
import s10ohne from '../assets/wohnen-wachsen/schnitte/schnitt-10-ohne-pfeile.jpg';
import s11 from '../assets/wohnen-wachsen/schnitte/schnitt-11.jpg';
import s12 from '../assets/wohnen-wachsen/schnitte/schnitt-12.jpg';
import s12ohne from '../assets/wohnen-wachsen/schnitte/schnitt-12-ohne-sichtlinien.jpg';
import pfeile12 from './ww-pfeile-schnitt-12.json';
import pfeile10 from './ww-pfeile-schnitt-10.json';
import schimmer12 from './ww-schimmer-schnitt-12.json';
import ansichtNord from '../assets/wohnen-wachsen/ansichten/ansicht-nord.jpg';
import ansichtOst from '../assets/wohnen-wachsen/ansichten/ansicht-ost.jpg';
import ansichtSued from '../assets/wohnen-wachsen/ansichten/ansicht-sued.jpg';
import heroWest from '../assets/wohnen-wachsen/hero-west.jpg';

export interface Schnitt { bild: ImageMetadata; original: ImageMetadata; pfeile?: any; schimmer?: any; zeichnen?: any }
export const schnitte: Record<string, Schnitt> = {
  '09': { bild: s09ohne, original: s09, zeichnen: zeichnen09 },
  '10': { bild: s10ohne, original: s10, pfeile: pfeile10 },
  '11': { bild: s11ohne, original: s11, zeichnen: zeichnen11 },
  // Runde 6j: Sichtlinien zur Figur (gestrichelt) retuschiert und als wandernde Vektoren, Lichtkegel weiter mit Schimmer
  '12': { bild: s12ohne, original: s12, pfeile: pfeile12, schimmer: schimmer12 },
};
/** Ziele der Ansicht-Marker im Grundriss (Nummern wie in titel): scharf aus den PDFs, West = Hero aus Runde 6d */
export const ansichten: Record<string, ImageMetadata> = { '27': ansichtNord, '24': ansichtOst, '03': ansichtSued, '04': heroWest };
export { ansichtSued };
