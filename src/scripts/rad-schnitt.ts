// Radfahrer Schnitte (URZELLE, Abschnitt #schnitt): Maria (oberer Schnitt D) und José (unterer Schnitt C) radeln in Seitenansicht auf der
// Bodenlinie ihres Schnitts aus dem Bild, wenn die Schnitte ausfahren (oberer nach links, unterer nach rechts): Maria nach rechts, José nach
// links. Scrollgebunden mit demselben Bereich wie das Ausfahren (Unterkante der Sektion am unteren Fensterrand → am oberen); beim
// Zurückscrollen fahren beide rückwärts wieder herein. Beim Losradeln ploppt über jeder Figur eine Sprechblase auf, fährt mit und blendet
// vor dem Bildrand aus (rückwärts umgekehrt). Bis zum Losradeln sind die Figuren unsichtbar (stören Lupe und Bild nicht).
// Eigene Ebene (.rs-ebene), nichts an den Schnitt-Containern wird verändert. Retro-Stil wie 09-platz: Bewegung in kleinen Schritten,
// zwei Tritt-Bilder, Wippen. Nur mit Bewegung ab 900 px; ?radschnitt=aus / RAD_SCHNITT = 'aus' → nichts. Größe: src/data/rad-schnitt.ts.
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import gsap from 'gsap';
import { flugErlaubt } from './flug';
import { PIXEL, pixelSvg } from './retro';
import { SCRUB } from './szene';
import { RAD_SCHNITT_GROESSE } from '../data/rad-schnitt';

const START_RAND = 150;   // px: so weit vom Bildrand entfernt stehen die Figuren beim Losradeln (Platz für die Sprechblase)
const POP_AB = 0.03;      // Fortschritt des Ausfahrens, ab dem losgeradelt wird und die Blase aufploppt
const TRITT_WEG = 16;     // px Fahrstrecke je Tritt-Bild
// Bodenlinie als Anteil der Bildhöhe (aus den Schnitt-PNGs: Mitte der dicken Linie unten): D = 468/484, C = 465,5/488
const BODEN = { maria: 468 / 484, jose: 465.5 / 488 };

// ===== FIGUR in Seitenansicht, 24 × 24 Pixel, Blick nach rechts (José wird gespiegelt), Rad unten auf der letzten Zeile =====
const B = 24, H = 24;
type Gitter = string[][];
const neu = (): Gitter => Array.from({ length: H }, () => Array<string>(B).fill('.'));
const pix = (g: Gitter, x: number, y: number, c: string) => { const a = Math.round(x), b = Math.round(y); if (g[b]?.[a] !== undefined) g[b][a] = c; };
const linie = (g: Gitter, x0: number, y0: number, x1: number, y1: number, c = 'k') => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
  for (let i = 0; i <= n; i++) pix(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
};
const ring = (g: Gitter, cx: number, cy: number, r: number) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) if (Math.abs(Math.hypot(x - cx, y - cy) - r) < 0.55) g[y][x] = 'k';
};
// Zwei-Knochen-Bein: Hüfte → Knie (nach vorn gebeugt) → Fuß
const bein = (g: Gitter, hx: number, hy: number, fx: number, fy: number) => {
  const d = Math.hypot(fx - hx, fy - hy), a = 7, h = Math.sqrt(Math.max(0, a * a - (d / 2) ** 2));
  const mx = (hx + fx) / 2, my = (hy + fy) / 2, nx = (fy - hy) / d, ny = -(fx - hx) / d;
  const s = nx >= 0 ? 1 : -1;
  const kx = mx + s * nx * h, ky = my + s * ny * h;
  linie(g, hx, hy, kx, ky); linie(g, kx, ky, fx, fy); pix(g, fx + 1, fy, 'k');
};
const figur = (wer: 'maria' | 'jose', tritt: 0 | 1) => {
  const g = neu();
  const BBx = 12, BBy = 19;
  ring(g, 6, 19, 4); ring(g, 18, 19, 4);                        // Räder
  linie(g, BBx, BBy, 10, 12); linie(g, 10, 12, 17, 12);           // Sattelrohr, Oberrohr
  linie(g, BBx, BBy, 17, 12); linie(g, 6, 19, BBx, BBy);          // Unterrohr, Kettenstrebe
  linie(g, 6, 19, 10, 12); linie(g, 17, 12, 18, 19);              // Sitzstrebe, Gabel
  linie(g, 9, 11, 11, 11); linie(g, 17, 11, 19, 11); linie(g, 17, 12, 17, 11); // Sattel, Lenker
  const th = (tritt ? 150 : 60) * Math.PI / 180;                  // Kurbelstellung der beiden Füße (zwei Tritt-Bilder)
  const f1: [number, number] = [BBx + 3 * Math.cos(th), BBy + 3 * Math.sin(th)], f2: [number, number] = [BBx - 3 * Math.cos(th), BBy - 3 * Math.sin(th)];
  bein(g, 10, 10, f2[0], f2[1]); bein(g, 10, 10, f1[0], f1[1]);
  linie(g, 10, 10, 14, 5); linie(g, 11, 10, 15, 5);               // Oberkörper
  linie(g, 14, 6, 18, 11);                                        // Arm zum Lenker
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) if (Math.hypot(x - 15.5, y - 2.5) <= 1.9) g[y][x] = 'w'; // Kopf
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { const d = Math.hypot(x - 15.5, y - 2.5); if (d > 1.9 && d <= 2.9) g[y][x] = 'k'; }
  if (wer === 'maria') { linie(g, 13, 2, 11, 4); linie(g, 12, 2, 10, 3); }       // Zopf nach hinten
  else { linie(g, 13, 0, 17, 0); pix(g, 18, 1, 'k'); pix(g, 19, 1, 'k'); }       // Mütze mit Schirm
  return g.map((z) => z.join(''));
};

const ebene = document.querySelector<HTMLElement>('[data-rs-ebene]');
const sek = document.querySelector<HTMLElement>('#schnitt');
const schnitte = Array.from(document.querySelectorAll<HTMLElement>('#schnitt .urz-schnitt500-bild'));

if (ebene && sek && schnitte.length === 2 && flugErlaubt('radschnitt')) {
  gsap.registerPlugin(ScrollTrigger);
  const G = PIXEL * RAD_SCHNITT_GROESSE;
  const WER = ['maria', 'jose'] as const;
  const fig = WER.map((w) => {
    const el = ebene.querySelector<HTMLElement>(`[data-rs="${w}"]`)!;
    el.innerHTML = pixelSvg(figur(w, 0), ' class="t0"', RAD_SCHNITT_GROESSE) + pixelSvg(figur(w, 1), ' class="t1" style="display:none"', RAD_SCHNITT_GROESSE);
    return el;
  });
  const blase = WER.map((w) => ebene.querySelector<HTMLElement>(`[data-rs-blase="${w}"]`)!);
  const richtung = [1, -1];        // Maria nach rechts, José nach links
  const pop = [{ v: 0 }, { v: 0 }];
  const poppt = [false, false];
  const stand = [{ x: 0 }, { x: 0 }]; // aktuelle Lage der Figuren (Bildschirm-x): Figur UND Blase lesen immer diesen einen Wert

  // Lage (Layout, unabhängig vom Ausfahren der Container): Bodenlinie und Startpunkt je Schnitt, relativ zur Sektion
  let geo: { x0: number; weite: number; boden: number }[] = [];
  const offset = (el: HTMLElement) => { let x = 0, y = 0, e: HTMLElement | null = el; while (e && e !== sek) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; } return [x, y]; };
  const messen = () => {
    const W = sek.clientWidth;
    geo = schnitte.map((s, i) => {
      const [x, y] = offset(s);
      const links = i === 0; // Maria startet links im Bild, José rechts
      const x0 = links ? x + START_RAND : x + s.offsetWidth - START_RAND;
      const boden = y + s.offsetHeight * (i === 0 ? BODEN.maria : BODEN.jose);
      return { x0, weite: links ? W - x0 + 80 : x0 + 80, boden };
    });
  };

  const klemm = (v: number) => Math.max(0, Math.min(1, v));
  let letzterSchritt = [-1, -1];
  const zeichne = (p: number) => {
    const an = p > 0.0001;
    ebene.classList.toggle('an', an);
    WER.forEach((_, i) => {
      const g = geo[i];
      if (!g) return;
      const sichtbar = p >= POP_AB && p < 1;
      fig[i].style.display = sichtbar ? 'block' : 'none';
      const weg = klemm((p - POP_AB) / (1 - POP_AB)) * g.weite;
      const x = Math.round((g.x0 + richtung[i] * weg) / G) * G;    // in kleinen Schritten auf dem Pixelraster
      stand[i].x = x;
      const schritt = Math.floor(weg / TRITT_WEG);
      const t = schritt % 2;
      const wipp = t ? -G : 0;
      if (letzterSchritt[i] !== schritt) {
        letzterSchritt[i] = schritt;
        (fig[i].children[0] as HTMLElement).style.display = t ? 'none' : '';
        (fig[i].children[1] as HTMLElement).style.display = t ? '' : 'none';
      }
      const breit = B * G, hoch = H * G;
      fig[i].style.transform = `translate(${x - breit / 2}px,${g.boden - hoch + wipp}px) scaleX(${richtung[i]})`;
      // Sprechblase: ploppt beim Losradeln auf (rückwärts: zu), fährt mit, blendet vor dem Bildrand aus
      const soll = sichtbar;
      if (soll !== poppt[i]) { poppt[i] = soll; gsap.to(pop[i], { v: soll ? 1 : 0, duration: 0.15, ease: soll ? 'back.out(2)' : 'none', overwrite: true, onUpdate: () => zeichneBlase(i) }); }
      zeichneBlase(i);
    });
  };
  const zeichneBlase = (i: number) => {
    const W = sek.clientWidth, b = blase[i], g = geo[i], x = stand[i].x; // Lage immer aus dem aktuellen Stand, nie aus einem alten Aufruf
    const randAbstand = i === 0 ? W - x : x;                       // Abstand zum Bildrand, an dem die Figur hinausfährt
    const rand = klemm((randAbstand - 90) / 170);                  // kurz davor ausblenden
    const v = pop[i].v, a = klemm(v) * rand;
    b.style.display = a > 0.001 ? 'block' : 'none';
    b.style.opacity = a.toFixed(3);
    b.style.visibility = a > 0.001 ? 'visible' : 'hidden';
    b.style.transform = `translate(${x}px,${g.boden - H * G - 12}px) translate(-50%,-100%) scale(${(0.9 + 0.1 * klemm(v)).toFixed(3)})`;
  };

  // gleicher Bereich wie das Ausfahren der Schnitte (urzelle.astro, „12 Schnitte D und C“)
  ScrollTrigger.create({
    trigger: sek, start: 'bottom bottom', end: 'bottom top', scrub: SCRUB,
    onUpdate: (s) => zeichne(s.progress),
    onRefresh: (s) => { messen(); letzterSchritt = [-1, -1]; zeichne(s.progress); },
  });
  messen();
  zeichne(0);
}
