// Runde 6i: Bilder der Konzept-Schnitte 09–12 und der Ansichten Nord, Ost, Süd neu aus den Original-PDFs.
//  - Schnitte: das eingebettete Rasterbild in voller Auflösung (4717 × 2359, über scripts/ww-pfeile-roh.mjs nach
//    Große Datei/arbeit/schnitt-NN-original.png gezogen) → src/assets/wohnen-wachsen/schnitte/schnitt-NN.jpg.
//    Zuordnung (inhaltlich deckungsgleich mit den bisherigen Bildern, Versatz ≤ 1 px bei 2048 px):
//    09 ← Schnitt Luftzug_50 · 10 ← Schnitt Durchlüftung_49 · 11 ← Schnitt Belichtung_52 · 12 ← Schnitt Belichtung_51
//  - Ansichten: Seite 1 scharf gerendert (Langseite 4800 px), weißer Rand abgeschnitten (wie scripts/ww-hero-pdf.mjs)
//    → src/assets/wohnen-wachsen/ansichten/ansicht-{nord,ost,sued}.jpg. Astro liefert AVIF/WebP mit srcset; die PDFs nicht.
//  - Kontrolle für 09/11/12 (keine Retusche, siehe scripts/ww-schimmer.mjs): Differenz Original ↔ ausgeliefertes Bild.
// Aufruf: node --max-old-space-size=8000 scripts/ww-schnitte-ansichten.mjs
import * as mupdf from 'mupdf';
import sharp from 'sharp';
import fs from 'node:fs';
import { ARBEIT, ladeRoh } from './ww-pfeile-analyse.mjs';
sharp.cache(false);

const S = 'src/assets/wohnen-wachsen/schnitte/', A = 'src/assets/wohnen-wachsen/ansichten/';
fs.mkdirSync(S, { recursive: true }); fs.mkdirSync(A, { recursive: true }); fs.mkdirSync('_feedback/runde6i', { recursive: true });
for (const nr of ['09', '10', '11', '12']) {
  const roh = await ladeRoh(ARBEIT + `schnitt-${nr}-original.png`);
  const jpg = await sharp(roh.d, { raw: { width: roh.w, height: roh.h, channels: 3 } }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  fs.writeFileSync(S + `schnitt-${nr}.jpg`, jpg);
  if (nr === '10') continue; // 10: Retusche + Vektoren über scripts/ww-pfeile-plan.mjs schnitt-10
  const zur = await sharp(jpg).removeAlpha().raw().toBuffer();
  const diff = Buffer.alloc(roh.w * roh.h); let stark = 0;
  for (let p = 0, i = 0; p < roh.w * roh.h; p++, i += 3) { const d = Math.abs(roh.d[i] - zur[i]) + Math.abs(roh.d[i + 1] - zur[i + 1]) + Math.abs(roh.d[i + 2] - zur[i + 2]); if (d > 150) stark++; diff[p] = 255 - Math.min(255, d); }
  const png = await sharp(diff, { raw: { width: roh.w, height: roh.h, channels: 1 } }).resize(2400).png().toBuffer();
  fs.writeFileSync(`_feedback/runde6i/schnitt-${nr}_1_original_retusche.png`, png); // keine Retusche: Bild = Original
  fs.writeFileSync(`_feedback/runde6i/schnitt-${nr}_2_original_retusche_svg.png`, png); // Schimmer in Ruhe unsichtbar
  console.log(`schnitt-${nr}: stark abweichend ${stark} (${((stark / (roh.w * roh.h)) * 100).toFixed(3)} %)`);
}

const D = 'inhalte/projekte/wohnen-wachsen/Große Datei/Ansicht/';
for (const [name, datei] of [['nord', 'Ansicht Nord 200_24.pdf'], ['ost', 'Ansicht Ost 200_25.pdf'], ['sued', 'Ansicht SÜD 100_21.pdf']]) {
  const doc = mupdf.Document.openDocument(fs.readFileSync(D + datei), 'application/pdf');
  const seite = doc.loadPage(0); const [x0, y0, x1, y1] = seite.getBounds();
  const s = 4800 / Math.max(x1 - x0, y1 - y0);
  const png = seite.toPixmap(mupdf.Matrix.scale(s, s), mupdf.ColorSpace.DeviceRGB, false).asPNG();
  const bild = sharp(Buffer.from(png)).flatten({ background: '#fff' }).trim({ background: '#fff', threshold: 8 });
  const { info } = await bild.clone().toBuffer({ resolveWithObject: true });
  await bild.jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(A + `ansicht-${name}.jpg`);
  console.log(`Ansicht ${name}: PDF ${Math.round(x1 - x0)} × ${Math.round(y1 - y0)} pt → ${info.width} × ${info.height} px`);
}
