// Gemeinsame srcset-Stufen (Auftrag ANIMATIONEN NEU, Nachtrag Punkt 4):
// Der Bildschirm bekommt höchstens 2400 px (reicht für 1440 px × 1,6 Pixeldichte bei voller Breite).
// Die großen Originale (bis 4800 px) lädt nur Lupe/Zoom über data-gross nach.
import type { ImageMetadata } from 'astro';

export const MAX_BREITE = 2400;
const STUFEN = [360, 480, 640, 800, 960, 1200, 1600, 2000, 2400];

/** srcset-Breiten für ein Bild: feste Stufen bis zur Bildbreite, gedeckelt bei `max`. */
export function breiten(bild: ImageMetadata | number, max = MAX_BREITE, min = 0): number[] {
  const b = Math.min(typeof bild === 'number' ? bild : bild.width, max);
  return [...new Set(STUFEN.filter((w) => w >= min && w < b).concat(b))];
}
