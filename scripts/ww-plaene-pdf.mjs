// Runde 6e: Pläne von WOHNEN & WACHSEN neu aus den Original-PDFs (inhalte/projekte/wohnen-wachsen/Große Datei/).
// Jede PDF enthält genau EIN Rasterbild (keine Vektoren, geprüft mit scripts/_scratch/r6e-pdf-blick.mjs). Es wird deshalb
// nicht neu gerastert, sondern das eingebettete Bild in Originalauflösung herausgezogen – unverändert in Farbe und Schärfe,
// auf Weiß gelegt (falls es durchsichtige Stellen hat). Keine Nachfärbung, kein Nachschärfen.
// Ausgabe: src/assets/wohnen-wachsen/plaene/NAME.jpg (Qualität 92, 4:4:4) · Aufruf: node scripts/ww-plaene-pdf.mjs
import * as mupdf from 'mupdf';
import sharp from 'sharp';
import fs from 'node:fs';
sharp.cache(false);
const D = 'inhalte/projekte/wohnen-wachsen/Große Datei/';
const ZIEL = 'src/assets/wohnen-wachsen/plaene/';
fs.mkdirSync(ZIEL, { recursive: true });
export const PLAENE = [
  ['Schwarzplan/Nolliplan 2000_63.pdf', 'sp-2000-nolli'],
  ['Schwarzplan/2000 Platz Erschließung_58.pdf', 'sp-2000-erschliessung'],
  ['Schwarzplan/2000 Platz Zusammenspiel_59.pdf', 'sp-2000-zusammenspiel'],
  ['Schwarzplan/2000 Platz Intimität_60.pdf', 'sp-2000-intimitaet'],
  ['Schwarzplan/500 Erschließung_54.pdf', 'sp-500-erschliessung'],
  ['Schwarzplan/500 Schwelle_55.pdf', 'sp-500-schwelle'],
  ['Schwarzplan/500 Orientierung_56.pdf', 'sp-500-orientierung'],
  ['Lageplan 1000_62.pdf', 'lageplan-1000'],
  ['Pikto Ansicht/Schnitt Nutzung_46.pdf', 'pikto-nutzung'],
  ['Pikto Ansicht/Schnitt Sokel_47.pdf', 'pikto-sockel'],
];
// höchstens diese Kantenlänge (Lageplan 9914 px → 6000 px; alle anderen bleiben in Originalgröße)
const MAX = 6000;
for (const [datei, name] of PLAENE) {
  const doc = mupdf.Document.openDocument(fs.readFileSync(D + datei), 'application/pdf');
  const seite = doc.loadPage(0);
  let bild = null, ctm = null;
  const dev = new mupdf.Device({ fillImage(img, m) { bild = img; ctm = m; }, fillPath() {}, strokePath() {}, fillText() {}, fillImageMask() {}, clipPath() {}, popClip() {} });
  seite.run(dev, mupdf.Matrix.identity); dev.close();
  const pix = bild.toPixmap();
  const w = pix.getWidth(), h = pix.getHeight();
  const png = Buffer.from(pix.asPNG());
  let s = sharp(png).flatten({ background: '#ffffff' });
  if (Math.max(w, h) > MAX) s = s.resize(w >= h ? MAX : null, h > w ? MAX : null, { kernel: 'lanczos3' });
  await s.jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(ZIEL + name + '.jpg');
  const b = seite.getBounds();
  console.log(name, `${w}×${h}`, 'Lage im Blatt', ctm.map((x) => +x.toFixed(2)).join(','), 'Blatt', b.map(Math.round).join(','));
}
// Piktogramme Ansicht: das Gebäude steht klein im quadratischen Blatt. Für die Szene ein Ausschnitt ohne den leeren
// Weißraum (nur beschnitten, nicht verändert): x 16–84 %, y 44–73 % des Blatts (Gebäude 22–78 % · 47,5–70 %).
export const PIKTO_AUSSCHNITT = { x: 0.16, y: 0.44, b: 0.68, h: 0.29 };
for (const name of ['pikto-nutzung', 'pikto-sockel']) {
  const roh = fs.readFileSync(ZIEL + name + '.jpg');
  const { width: w, height: h } = await sharp(roh).metadata();
  const a = PIKTO_AUSSCHNITT;
  await sharp(roh).extract({ left: Math.round(a.x * w), top: Math.round(a.y * h), width: Math.round(a.b * w), height: Math.round(a.h * h) })
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(ZIEL + name + '-ausschnitt.jpg');
  console.log(name + '-ausschnitt');
}
