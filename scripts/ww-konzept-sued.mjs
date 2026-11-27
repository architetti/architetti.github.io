// W&W Konzept-Szene: Ansicht Süd (orig/03.jpg, 4732 × 2269) deckungsgleich auf die Schnitte 09–12 (3200 × 1600) legen.
// Ergebnis: src/assets/wohnen-wachsen/konzept-sued.jpg (3200 × 1600, weißer Grund) – Anfang und Ende der Konzept-Sequenz.
//
// Passpunkte (Dynamik-Redesign Schritt 1b, ausgemessen mit Raster-Ausschnitten):
//   Schnitte (Ziel-Pixel): Außenkante Turm links x = 732 (12; 10: 738), rechts x = 2405 (12: 2404, 10/11: 2406),
//     Oberkante Geländelinie y = 1236 (09: 1230, 10: 1237, 11: 1234, 12: 1238). 09 hat zusätzlich eine
//     Umrisslinie (727–2428), die etwas außerhalb liegt – sie ist Zeichnungsinhalt.
//   Ansicht (03-Pixel): Außenkante Attika links x = 870, rechts x = 3856, Oberkante Geländelinie y = 1985.
// Ein einheitlicher Maßstab (kein Verzerren) passt zugleich Breite, Regelgeschosshöhe (≈ 120 px) und Gesamthöhe
// bis zur Attika-Linie der Schnitte (y ≈ 515–519). Die Ansicht hat unten andere Geschosshöhen als der Schnitt –
// das ist Zeichnungsinhalt und bleibt.
import sharp from 'sharp';

const QUELLE = 'src/assets/wohnen-wachsen/orig/03.jpg';
const ZIEL = 'src/assets/wohnen-wachsen/konzept-sued.jpg';
const W = 3200, H = 1600;

// Passpunkte: Ansicht (03-Pixel) → Schnitt (Ziel-Pixel)
const A = { l: 870, r: 3856, boden: 1985 };
const S = { l: 732, r: 2405, boden: 1236 };
const m = (S.r - S.l) / (A.r - A.l); // Maßstab 03 → Ziel
const dx = S.l - A.l * m;
const dy = S.boden - A.boden * m;

const meta = await sharp(QUELLE).metadata();
const bw = Math.round(meta.width * m), bh = Math.round(meta.height * m);
const bild = await sharp(QUELLE).resize(bw, bh, { kernel: 'lanczos3' }).toBuffer();
// Teil, der im Zielformat liegt
const links = Math.round(dx), oben = Math.round(dy);
const ex = { left: Math.max(0, -links), top: Math.max(0, -oben) };
ex.width = Math.min(bw - ex.left, W - Math.max(0, links));
ex.height = Math.min(bh - ex.top, H - Math.max(0, oben));
const teil = await sharp(bild).extract(ex).toBuffer();
await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } })
  .composite([{ input: teil, left: Math.max(0, links), top: Math.max(0, oben) }])
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile(ZIEL);
console.log({ massstab: +m.toFixed(5), links, oben, breite: bw, hoehe: bh });
