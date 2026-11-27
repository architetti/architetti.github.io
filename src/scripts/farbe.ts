// Liest eine CSS-Farbe (auch oklch(...)) aus einer Custom Property und gibt sie als [r, g, b] zurück.
// Nötig für Canvas-Zeichnungen (Kopfzeile, Cursor), die ihre Farbe aus dem zentralen Farbsystem (global.css) beziehen.
let stift: CanvasRenderingContext2D | null = null;

export function rgbAus(farbe: string, rueckfall: [number, number, number] = [58, 58, 58]): [number, number, number] {
  stift ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  if (!stift || !farbe) return rueckfall;
  stift.clearRect(0, 0, 1, 1);
  stift.fillStyle = '#000';
  stift.fillStyle = farbe;
  stift.fillRect(0, 0, 1, 1);
  const d = stift.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

export function eigenschaftAlsRgb(name: string): [number, number, number] {
  return rgbAus(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}
