// Runde 7b: URZELLE – Lage der neuen Pläne zueinander und zu den alten Bildern (Formsuche, normierte Kreuzkorrelation, OpenCV).
//   A  Lageplan 500 in Lageplan 1000 (beide neu, scripts/urz-plaene-pdf.mjs) → Rechteck des 500ers im 1000er (Zoom)
//   B  altes 09-platz-s4 (3200 × 2814) im neuen 500er → Umrechnung der Radfahrer-Wegpunkte
//   C  altes 04-rein (3200 × 2405) im neuen Hero → Umrechnung des Autowegs (Straßenmittellinie)
// Ergebnis: src/data/urzelle-lage-7b.json · Aufruf: node scripts/urz-lage.mjs
import cvMod from '@techstark/opencv-js';
import sharp from 'sharp';
import fs from 'node:fs';
const cv = await cvMod;
sharp.cache(false);

const R = 'src/assets/urzelle/r7b/';
const ALT = 'src/assets/urzelle/orig/';
const render = JSON.parse(fs.readFileSync(R + 'render.json', 'utf8'));

/** Graubild (oder Rotanteil) als cv.Mat, auf Breite b */
async function lade(datei, b, art = 'grau') {
  let s = sharp(datei).resize(b, null, { kernel: 'lanczos3' }).removeAlpha();
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
  const g = new Uint8Array(info.width * info.height);
  for (let i = 0, j = 0; i < g.length; i++, j += info.channels) {
    const [r, gr, bl] = [data[j], data[j + 1], data[j + 2]];
    g[i] = art === 'rot' ? Math.max(0, Math.min(255, (r - gr) * 2)) : Math.round(0.299 * r + 0.587 * gr + 0.114 * bl);
  }
  const m = new cv.Mat(info.height, info.width, cv.CV_8UC1); m.data.set(g);
  return m;
}
/** beste Lage der Vorlage t im Bild g: { x, y, q } mit Unterpixel (Parabel) */
function suche(g, t) {
  const r = new cv.Mat();
  cv.matchTemplate(g, t, r, cv.TM_CCOEFF_NORMED);
  const mm = cv.minMaxLoc(r);
  const { x, y } = mm.maxLoc, W = r.cols, H = r.rows, v = (xx, yy) => r.floatAt(yy, xx);
  const fein = (a, b, c) => (a - 2 * b + c === 0 ? 0 : (0.5 * (a - c)) / (a - 2 * b + c));
  const dx = x > 0 && x < W - 1 ? fein(v(x - 1, y), v(x, y), v(x + 1, y)) : 0;
  const dy = y > 0 && y < H - 1 ? fein(v(x, y - 1), v(x, y), v(x, y + 1)) : 0;
  r.delete();
  return { x: x + dx, y: y + dy, q: mm.maxVal };
}
/** Maßstabssuche: altes Bild (Breite bAlt) als Vorlage, skaliert mit f, im neuen Bild (Breite bNeu) */
async function massstab(neu, bNeu, alt, bAlt, fs_, art) {
  const g = await lade(neu, bNeu, art);
  let best = null;
  for (const f of fs_) {
    const t = await lade(alt, Math.round(bAlt * f), art);
    if (t.cols >= g.cols || t.rows >= g.rows) { t.delete(); continue; }
    const e = suche(g, t);
    if (!best || e.q > best.q) best = { ...e, f };
    t.delete();
  }
  g.delete();
  return best;
}
const reihe = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

const aus = { stand: '2026-11-27', hinweis: 'Lage in Pixeln der neuen Bilder (src/assets/urzelle/r7b, Breite siehe render.json). q = Kreuzkorrelation (1 = perfekt).' };

// ---- A: 500 im 1000 ----
// Die PDFs sind im selben pt-Maßstab gezeichnet: 1 pt des 500ers entspricht 1 pt des 1000ers (nicht ½ pt, wie die
// Maßstäbe erwarten ließen; über das alte Bild 10 und die alte Lage des Platzes darin bestimmt). Gesucht wird um diesen Wert.
{
  const s1 = render['lageplan-1000'].s, s5 = render['lageplan-500'].s;
  const B1 = 1800; // 1000er auf halbe Breite für die Suche
  const k1 = B1 / render['lageplan-1000'].b;
  const f0 = (s1 * k1) / s5; // Pixel 500er → Pixel 1000er (halbe Breite), pt-Verhältnis 1 : 1
  const grob = await massstab(R + 'lageplan-1000.jpg', B1, R + 'lageplan-500.jpg', render['lageplan-500'].b, reihe(f0 * 0.9, f0 * 1.1, 21), 'grau');
  const fein = await massstab(R + 'lageplan-1000.jpg', B1, R + 'lageplan-500.jpg', render['lageplan-500'].b, reihe(grob.f * 0.99, grob.f * 1.01, 11), 'grau');
  // in Pixeln des 1000er-Bilds (volle Breite 3600)
  const x = fein.x / k1, y = fein.y / k1, f = fein.f / k1;
  aus.p500in1000 = { rechteck: { x: +x.toFixed(2), y: +y.toFixed(2), b: +(render['lageplan-500'].b * f).toFixed(2), h: +(render['lageplan-500'].h * f).toFixed(2) },
    ptVerhaeltnis: +(s5 * f / s1).toFixed(4), q: +fein.q.toFixed(3), grob: { q: +grob.q.toFixed(3) } };
  console.log('A 500 in 1000', aus.p500in1000);
}
// ---- B: altes 09-platz-s4 im neuen 500er ----
{
  const B5 = 1000, bAlt = 3200;
  const grob = await massstab(R + 'lageplan-500.jpg', B5, ALT + '09-platz-s4.jpg', bAlt, reihe(0.2, 0.34, 15), 'grau');
  const fein = await massstab(R + 'lageplan-500.jpg', B5, ALT + '09-platz-s4.jpg', bAlt, reihe(grob.f - 0.006, grob.f + 0.006, 13), 'grau');
  const k = render['lageplan-500'].b / B5;
  aus.alt500 = { hinweis: 'neu = x0 + f · alt (Pixel 09-platz-s4 → Pixel lageplan-500)', f: +(fein.f * k).toFixed(5), x0: +(fein.x * k).toFixed(2), y0: +(fein.y * k).toFixed(2), q: +fein.q.toFixed(3), grob: { f: +(grob.f * k).toFixed(4), q: +grob.q.toFixed(3) } };
  console.log('B alt 500 → neu', aus.alt500);
}
// ---- C: altes 04-rein im neuen Hero (Rotanteil = Straßen) ----
{
  // Das alte 04 reicht bis an die Blattoberkante, der neue Hero ist oben um 2 % beschnitten → Vorlage ohne die obersten OBEN px
  const BH = 1280, bAlt = 3200, OBEN = 200;
  const vorlage = await sharp(ALT + '04-rein.jpg').extract({ left: 0, top: OBEN, width: 3200, height: 2405 - OBEN }).toBuffer();
  const grob = await massstab(R + 'hero-voll.jpg', BH, vorlage, bAlt, reihe(0.24, 0.4, 17), 'rot');
  const fein = await massstab(R + 'hero-voll.jpg', BH, vorlage, bAlt, reihe(grob.f - 0.008, grob.f + 0.008, 17), 'rot');
  const k = render.hero.b / BH, f = fein.f * k;
  aus.altHero = { hinweis: 'neu = x0 + f · alt (Pixel/Einheiten 04-rein → Pixel hero)', f: +f.toFixed(5), x0: +(fein.x * k).toFixed(2), y0: +(fein.y * k - f * OBEN).toFixed(2), q: +fein.q.toFixed(3), grob: { f: +(grob.f * k).toFixed(4), q: +grob.q.toFixed(3) } };
  console.log('C alt Hero → neu', aus.altHero);

  // Autoweg (src/data/urzelle-auto-weg.json, Einheiten der alten Straßen-viewBox 3200 × 2405) → Pixel des neuen Heros.
  // Der neue Hero zeigt links und rechts mehr Blatt: Anfang und Ende werden in Fahrtrichtung bis an den Bildrand verlängert
  // (die Straße läuft dort gerade weiter), damit das Auto wie bisher vom linken Rand kommt und rechts hinausfährt.
  const alt = JSON.parse(fs.readFileSync('src/data/urzelle-auto-weg.json', 'utf8'));
  const um = ([x, y]) => [+(aus.altHero.x0 + f * x).toFixed(1), +(aus.altHero.y0 + f * y).toFixed(1)];
  const weg = alt.weg.map(um);
  const bisRand = (a, b, xRand) => { const t = (xRand - a[0]) / (a[0] - b[0]); return [xRand, +(a[1] + (a[1] - b[1]) * t).toFixed(1)]; };
  weg.unshift(bisRand(weg[0], weg[3], 0));
  weg.push(bisRand(weg.at(-1), weg.at(-4), render.hero.b));
  fs.writeFileSync('src/data/urzelle-auto-weg-7b.json', JSON.stringify({
    quelle: 'Runde 7b: urzelle-auto-weg.json auf den neuen Hero umgerechnet (scripts/urz-lage.mjs), Anfang/Ende bis an den Bildrand verlängert',
    viewBox: [render.hero.b, render.hero.h], halt: um(alt.halt), weg,
  }) + '\n');
}
fs.writeFileSync('src/data/urzelle-lage-7b.json', JSON.stringify(aus, null, 1) + '\n');
