// Gemeinsamer Baustein für die Flug-Effekte „Biene“ (FREITREPPE, scripts/biene.ts) und „Vogel“ (W&W, scripts/vogel.ts):
// Pfad-Hilfen (glatte Kurven, Schleifen), Messpfade (getPointAtLength), Flugrichtung und die Prüfung „Flug erlaubt“.
import { szeneErlaubt } from './effekte';

export type P = [number, number];
export const NS = 'http://www.w3.org/2000/svg';

/** Glatter Pfad (Catmull-Rom → kubische Bézier) durch die Punkte */
export const glatt = (pts: P[]) => {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
};

/** Volle Schleife um Mittelpunkt c (Radius r), beginnend im Winkel a0, Richtung dir */
export const schleife = (c: P, r: number, a0: number, dir: 1 | -1, n = 6): P[] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const a = a0 + dir * k * ((2 * Math.PI) / n);
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as P;
  });

export const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const winkelZu = (von: P, nach: P) => Math.atan2(nach[1] - von[1], nach[0] - von[0]);

export interface Messpfad { el: SVGPathElement; L: number }

/** Erzeugt einen Messpfad-Maker: unsichtbarer SVG-Pfad zum Messen (getPointAtLength) */
export function messpfade() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
  document.body.append(svg);
  return (pts: P[]): Messpfad => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', glatt(pts));
    svg.append(p);
    return { el: p, L: p.getTotalLength() };
  };
}

/** Flugrichtung (Winkel) an der Stelle s des Pfads */
export const richtungAn = (p: Messpfad, s: number) => {
  const a = p.el.getPointAtLength(Math.max(0, s - 1.5)), b = p.el.getPointAtLength(Math.min(p.L, s + 1.5));
  return Math.atan2(b.y - a.y, b.x - a.x);
};

/** Flug erlaubt: Bewegung ab 900 px, nicht mit ?<name>=aus und nicht im Positionier-Modus der Marker */
export const flugErlaubt = (name: string) =>
  szeneErlaubt() && !new RegExp(`[?&]${name}=aus`).test(location.search) && !/[?&]positionieren=1/.test(location.search);
