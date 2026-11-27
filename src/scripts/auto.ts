// Auto (URZELLE, Hero): direkt nach der Hero-Animation ploppt am linken Rand „Mööp, mööp!“ auf (wackelt, ca. 1 s). Dann rast ein
// Pixel-Auto (Draufsicht, Schwarz-Weiß) auf der unteren roten Linie des Heros von links zur Bildmitte und bremst ruckartig.
// Von dort biegt es nach oben ab und fährt über die Straßen rechts aus dem Bild (Weg und Haltepunkt: src/data/urzelle-auto-weg.json).
// Der Titel rechts unten (z-index 3) liegt über der Ebene des Autos und bleibt frei. Im Stand
// ploppen Sprechblasen über ihm auf (beim Fluchen wackelt das Auto vor Wut), dann fährt es mit einer letzten, mitfahrenden Blase
// nach rechts aus dem Bild. Hinter dem Auto kleine graue Rauchwölkchen, beim Anfahren eine größere.
// Retro-Stil wie die Radfahrer: Bewegung in kleinen Schritten, leichtes Wippen; Maßstab = PIXEL aus scripts/retro.ts.
// Fahrweg = Mittellinie aus den Straßendaten (src/data/urzelle-auto-weg.json, Einheiten der Straßen-viewBox; das SVG ist „slice“
// eingepasst, genauso wird der Weg umgerechnet). Nur mit Bewegung ab 900 px, einmal pro Seitenaufruf; ?auto=aus / AUTO = 'aus' → nichts.
import gsap from 'gsap';
import { messpfade, richtungAn, flugErlaubt, type P } from './flug';
import { PIXEL, pixelSvg, ploppen, wackeln } from './retro';
// Runde 7b: neuer Hero (Erschließung.pdf) → Weg auf dessen Pixel umgerechnet (scripts/urz-lage.mjs; alter Weg: urzelle-auto-weg.json)
import daten from '../data/urzelle-auto-weg-7b.json';

// ===== GRÖSSE: Faktor auf den Maßstab der Radfahrer (PIXEL in scripts/retro.ts). Die Zeichnung ist 32 Pixel lang, das Fahrrad 16:
//       bei 1 ist das Auto also doppelt so lang wie ein Fahrrad (bei PIXEL = 2: 64 × 28 px). =====
const AUTO_GROESSE = 1;
const SCHRITTE = 12;    // Bewegungsschritte pro Sekunde (leicht ruckelig)
const WIPPEN = 6;       // Wipp-Wechsel pro Sekunde
const WINKEL = 10;      // Drehung in Stufen von … Grad
const T_MOEP = 1.0;     // s „Mööp, mööp!“
const MOEP_RAND = 40;   // px Abstand der Blase „Mööp, mööp!“ vom linken Bildrand (Runde 7b, vorher 14)
const T_RASEN = 1.1;    // s vom linken Rand bis kurz vor die Mitte (volle Fahrt), dann ruckartig bremsen
const T_BREMS = 0.16;   // s Bremsweg
const T_BLASE = 1.5;    // s je Sprechblase im Stand
const T_PAUSE = 0.15;   // s zwischen den Blasen
const T_WEITER = 3.2;   // s von der Mitte (Abbiegen nach oben) bis rechts aus dem Bild
const SAETZE = ['Was?! 2,19 € der Liter?!', '#@$%&!', 'Früher war alles besser!'];
const LETZTER = 'Wär ich doch lieber mal mit dem Rad gefahren …';

// ===== AUTO: 32 × 14, Draufsicht, Fahrtrichtung nach rechts. k = schwarz, w = weiß, . = frei =====
const AUTO_BILD = [
  '...kkkk.................kkkk....',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
  '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.',
  '.kwwwwkkkkkkkkkkkkkkkkkkwwwwwwk.',
  '.kwwwwkkwwwwwwwwwwwwwkkkwwwwwwk.',
  '.kwwwwkkwwwwwwwwwwwwwkkkwwwwwwkk',
  '.kwwwwkkwwwwwwwwwwwwwkkkwwwwwwk.',
  '.kwwwwkkwwwwwwwwwwwwwkkkwwwwwwk.',
  '.kwwwwkkwwwwwwwwwwwwwkkkwwwwwwkk',
  'kkwwwwkkwwwwwwwwwwwwwkkkwwwwwwk.',
  '.kwwwwkkkkkkkkkkkkkkkkkkwwwwwwk.',
  '.kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
  '...kkkk.................kkkk....',
];

const ebene = document.querySelector<HTMLElement>('[data-auto-ebene]');

if (ebene && flugErlaubt('auto')) {
  const figur = ebene.querySelector<HTMLElement>('.auto-figur')!;
  const moep = ebene.querySelector<HTMLElement>('[data-blase="moep"]')!;
  const blase = ebene.querySelector<HTMLElement>('[data-blase="auto"]')!;
  figur.innerHTML = pixelSvg(AUTO_BILD, '', AUTO_GROESSE);
  const G = PIXEL * AUTO_GROESSE;
  const LA = 32 * G, BR = 14 * G; // Länge, Breite in px

  const starten = () => {
    ebene.hidden = false;
    const W = ebene.clientWidth, H = ebene.clientHeight;
    const [VW, VH] = daten.viewBox;
    // Straßen-SVG: preserveAspectRatio „xMidYMid slice“ → gleiche Umrechnung
    const s = Math.max(W / VW, H / VH), ox = (W - VW * s) / 2, oy = (H - VH * s) / 2;
    const pts: P[] = daten.weg.map(([x, y]) => [ox + x * s, oy + y * s]);
    // vorn und hinten außerhalb des Bilds verlängern (in Fahrtrichtung)
    const verl = (a: P, b: P, d: number): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + ((a[0] - b[0]) / l) * d, a[1] + ((a[1] - b[1]) / l) * d]; };
    pts.unshift(verl(pts[0], pts[1], LA + 40));
    pts.push(verl(pts[pts.length - 1], pts[pts.length - 2], LA + 60));
    const pfad = messpfade()(pts);
    // Lage auf dem Weg: Einfahrt (linker Rand), Halt (Bildmitte)
    const sBei = (x: number) => { for (let l = 0; l <= pfad.L; l += 3) if (pfad.el.getPointAtLength(l).x >= x) return l; return pfad.L; };
    // Halt = Punkt des Wegs, der dem Haltepunkt (daten.halt: Bildmitte, Abzweig nach oben) am nächsten liegt
    const hx = ox + daten.halt[0] * s, hy = oy + daten.halt[1] * s;
    let sHalt = 0, dMin = Infinity;
    for (let l = 0; l <= pfad.L; l += 2) { const q = pfad.el.getPointAtLength(l), d = Math.hypot(q.x - hx, q.y - hy); if (d < dMin) { dMin = d; sHalt = l; } }
    const sRand = sBei(0);
    const zust = { s: 0, faehrt: false, wut: false, mit: false, weg: false };

    // Zeichnen in kleinen Schritten (SCHRITTE pro Sekunde), Lage auf dem Pixelraster, Drehung in WINKEL-Stufen, Wippen
    let schrittAlt = -1, rauchAlt = -1;
    const lage = () => {
      const q = pfad.el.getPointAtLength(zust.s), w = richtungAn(pfad, zust.s);
      return { x: Math.round(q.x / G) * G, y: Math.round(q.y / G) * G, w };
    };
    const rauch = (gross: boolean) => {
      const { x, y, w } = lage();
      const d = document.createElement('i');
      const r = (gross ? 7 : 3) * G;
      d.className = 'auto-rauch';
      d.style.width = d.style.height = `${r}px`;
      const hx = x - Math.cos(w) * (LA / 2 + r / 2), hy = y - Math.sin(w) * (LA / 2 + r / 2) + (Math.random() - 0.5) * 2 * G;
      d.style.transform = `translate(${(hx - r / 2).toFixed(0)}px,${(hy - r / 2).toFixed(0)}px)`;
      ebene.prepend(d);
      gsap.fromTo(d, { scale: 1, opacity: 0.85 }, { scale: gross ? 2 : 2.4, opacity: 0, duration: 1, ease: 'steps(6)', onComplete: () => d.remove() });
    };
    const zeichne = (zeit: number) => {
      const schritt = Math.floor(zeit * SCHRITTE);
      if (schritt === schrittAlt) return;
      schrittAlt = schritt;
      let { x, y, w } = lage();
      let grad = Math.round(((w * 180) / Math.PI) / WINKEL) * WINKEL;
      const wipp = Math.floor(zeit * WIPPEN) % 2 ? -G : 0;
      if (zust.wut) { grad += schritt % 2 ? 6 : -6; x += schritt % 2 ? G : -G; }
      figur.style.transform = `translate(${x - LA / 2}px,${y - BR / 2 + wipp}px) rotate(${grad}deg)`;
      if (zust.faehrt && Math.floor(zeit * 10) !== rauchAlt) { rauchAlt = Math.floor(zeit * 10); rauch(false); }
      if (zust.mit) {
        blase.style.left = `${x}px`; blase.style.top = `${y - BR}px`;
        if (!zust.weg && x > W + LA / 2) { zust.weg = true; gsap.to(blase, { autoAlpha: 0, duration: 0.15 }); }
      }
    };

    const tl = gsap.timeline({ onUpdate: () => zeichne(tl.time()), onComplete: () => ebene.remove() });
    zeichne(0);
    // 0. Auftakt am linken Rand, am Startpunkt des Autos
    const p0 = pfad.el.getPointAtLength(sRand);
    moep.textContent = 'Mööp, mööp!';
    // Runde 7b: Blase weiter nach innen (vorher 14 px vom Rand) – sie wackelt um ihre linke untere Ecke und wurde am Rand
    // abgeschnitten; so bleibt sie bei 1366, 1920 und 2560 px Breite ganz sichtbar
    moep.style.left = `${MOEP_RAND}px`;
    moep.style.top = `${p0.y - BR}px`;
    gsap.set(moep, { yPercent: -100, y: -12 });
    ploppen(tl, moep);
    tl.add(wackeln(moep, 6));
    tl.add(wackeln(moep, 6), '+=0.1');
    tl.to(moep, { autoAlpha: 0, duration: 0.12 }, T_MOEP);
    // 1. Rasen bis kurz vor die Mitte, dann ruckartig bremsen
    tl.to(zust, { s: sHalt - 0.06 * (sHalt - sRand), duration: T_RASEN, ease: 'none', onStart: () => { zust.faehrt = true; } });
    tl.to(zust, { s: sHalt, duration: T_BREMS, ease: 'power3.out', onComplete: () => { zust.faehrt = false; } });
    // 2. Im Stand: Sprechblasen über dem Auto (beim Fluchen wackelt es)
    gsap.set(blase, { xPercent: -50, yPercent: -100, y: -12 });
    SAETZE.forEach((text, i) => {
      tl.call(() => {
        const { x, y } = lage();
        blase.textContent = text;
        blase.style.left = `${x}px`; blase.style.top = `${y - BR}px`;
        zust.wut = i === 1;
      }, undefined, '+=' + T_PAUSE);
      ploppen(tl, blase);
      tl.to(blase, { autoAlpha: 0, duration: 0.12, onComplete: () => { zust.wut = false; } }, '+=' + (T_BLASE - 0.15));
    });
    // 3. Weiterfahrt: größere Wolke beim Anfahren, letzte Blase fährt mit und verschwindet mit dem Auto
    tl.call(() => {
      rauch(true);
      blase.textContent = LETZTER;
      zust.mit = true; zust.faehrt = true;
    }, undefined, '+=0.2');
    ploppen(tl, blase);
    tl.to(zust, { s: pfad.L, duration: T_WEITER, ease: 'power2.in' }, '<');
    tl.call(() => { pfad.el.remove(); }, undefined, '+=1');
  };

  // Auslöser: Hero fertig (Ereignis „urz-hero-fertig“ aus urzelle.astro; der Titel ist dann längst eingefahren)
  if (document.documentElement.dataset.urzHero === 'fertig') starten();
  else window.addEventListener('urz-hero-fertig', () => starten(), { once: true });
}
