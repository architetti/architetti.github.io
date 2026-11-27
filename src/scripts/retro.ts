// Gemeinsamer Baustein für die Retro-Szenen der URZELLE (Radfahrer „Maria und José“ = scripts/radfahrer.ts, Auto = scripts/auto.ts):
// Größe der Pixel-Figuren, Pixel-Zeichnung als SVG, Sprechblase aufploppen, Wackeln. Stil der Blasen: styles/retro.css (.retro-blase).
import gsap from 'gsap';

// ===== GRÖSSE: Bildschirm-px je Figuren-Pixel (Radfahrer 16 × 16 Pixel → bei 2 also 32 × 32 px; das Auto nutzt denselben Maßstab).
//       Ganze Zahlen bleiben scharf. =====
export const PIXEL = 2;

/** Pixel-Zeichnung aus Textzeilen (k = schwarz, w = weiß, g = grau, . = frei) als SVG mit scharfen Pixeln; f = Faktor auf PIXEL */
export const pixelSvg = (zeilen: string[], attribute = '', f = 1) => {
  const b = zeilen[0].length, h = zeilen.length;
  let r = '';
  zeilen.forEach((z, y) => [...z].forEach((c, x) => {
    if (c !== '.') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c === 'k' ? '#000' : c === 'g' ? '#8a8a8a' : '#fff'}"/>`;
  }));
  return `<svg${attribute} width="${b * PIXEL * f}" height="${h * PIXEL * f}" viewBox="0 0 ${b} ${h}">${r}</svg>`;
};

/** Sprechblase ploppt auf: 90 % → 100 %, kurz */
export const ploppen = (tl: gsap.core.Timeline, el: HTMLElement, wo?: gsap.Position) =>
  tl.fromTo(el, { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.15, ease: 'back.out(2)' }, wo);

/** Kurzer Wackelstoß (wie ein klingelndes Telefon im Comic) */
export const wackeln = (el: HTMLElement, w = 7) => {
  const t = gsap.timeline();
  [-w, w, -w, w, -w * 0.57, 0].forEach((g) => t.to(el, { rotation: g, duration: 0.06, ease: 'none' }));
  return t;
};
