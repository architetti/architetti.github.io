// Runde 6d: Hero-Bild von WOHNEN & WACHSEN aus der Original-PDF „Ansicht WEST 100_22.pdf“ (64 MB, wird nicht ausgeliefert).
// Seite 1 wird scharf gerendert (Langseite 4800 px), weißer Rand abgeschnitten und als JPEG-Vorlage gespeichert.
// Astro erzeugt daraus AVIF/WebP in mehreren Breiten (srcset bis 2400 px).
// Ergebnis: src/assets/wohnen-wachsen/hero-west.jpg  ·  Aufruf: node scripts/ww-hero-pdf.mjs
import * as mupdf from 'mupdf';
import sharp from 'sharp';
import fs from 'node:fs';
const quelle = 'inhalte/projekte/wohnen-wachsen/Große Datei/Ansicht WEST 100_22.pdf';
const doc = mupdf.Document.openDocument(fs.readFileSync(quelle), 'application/pdf');
const seite = doc.loadPage(0);
const [x0, y0, x1, y1] = seite.getBounds();
const s = 4800 / Math.max(x1 - x0, y1 - y0);
const png = seite.toPixmap(mupdf.Matrix.scale(s, s), mupdf.ColorSpace.DeviceRGB, false).asPNG();
const bild = sharp(Buffer.from(png)).flatten({ background: '#fff' }).trim({ background: '#fff', threshold: 8 });
const { info } = await bild.clone().toBuffer({ resolveWithObject: true });
await bild.jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile('src/assets/wohnen-wachsen/hero-west.jpg');
console.log('Seiten', doc.countPages(), 'PDF (pt)', Math.round(x1 - x0), '×', Math.round(y1 - y0), '→', info.width, '×', info.height, 'px');
