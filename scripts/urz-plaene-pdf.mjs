// Runde 7b: URZELLE – Hero und Lagepläne neu aus den Original-PDFs (inhalte/projekte/urzelle/Große Pläne/, in .gitignore).
// Alle drei PDFs sind reine Vektorzeichnungen (keine eingebetteten Rasterbilder) → sie werden gerendert (mupdf).
// Farben wie im PDF (CMYK → RGB durch mupdf). Die graue Blattfarbe wird weiß:
//   Erschließung.pdf : Pfad 0 = Blattfläche über das ganze Blatt (CMYK 26/18/20/2) → entfällt (weißer Grund)
//   Lageplan 1000.pdf: Pfad 0 = Blattfläche über das ganze Blatt (CMYK 22/16/17/1). Innerhalb des Plans (Inhalt 142–3543 pt,
//                      dort beschneiden die Kacheln des Plans) ist dieselbe Farbe der Straßengrund → nur der Plan wird
//                      ausgeschnitten, der graue Rand um den Plan fällt weg.
//   Lageplan 500.pdf : Blatt ist schon weiß, der Plan liegt in 17–579 × 286–830 pt → nur ausgeschnitten.
// Hero: Grund OHNE die roten Straßen (die liegen als scharfer Vektor darüber und zeichnen sich), dazu eine Fassung MIT Straßen
//       für Lupe/Lightbox, und die Straßen als SVG (9 Füllformen, Farbe des Originals) in derselben viewBox.
// Ausgabe: src/assets/urzelle/r7b/ (JPEG-Vorlagen, Astro erzeugt AVIF/WebP mit srcset) · Aufruf: node scripts/urz-plaene-pdf.mjs
import * as mupdf from 'mupdf';
import sharp from 'sharp';
import fs from 'node:fs';
sharp.cache(false);

const Q = 'inhalte/projekte/urzelle/Große Pläne/';
const ZIEL = 'src/assets/urzelle/r7b/';
fs.mkdirSync(ZIEL, { recursive: true });

// Pixel je pt (Langseite der Ausgabe):
//  Hero 5120 px  = 2560 px Fenster × 2 (cover, bei 16:9 füllt die Breite)
//  1000 3600 px  ≥ größte Anzeige: Lightbox bei 2560 × 1440 → 1440 px hoch × 2 = 2880 px (quadratischer Plan), etwas Reserve
//  500  3000 px  ≥ Endlage in der Bühne (2560 × 1440: ca. 1290 px × 2 = 2580 px)
const AUFTRAG = [
  // Hero: oben 12,2 pt (2 %) weg → bei 16:9 (cover, mittig) liegt der sichtbare Streifen bei 55 % der Bildhöhe: dort fehlt am
  // wenigsten vom Straßennetz, wenn die milchige Kopfzeile mitgerechnet wird (gemessen: 82 % sichtbar, mittig 81 %, oben 77 %).
  { name: 'hero', datei: 'Erschließung.pdf', rahmen: [0, 12.2, 841.89, 595.276], breite: 5120, hero: true },
  { name: 'lageplan-1000', datei: 'Lageplan/Lageplan 1000.pdf', rahmen: [142, 142, 3543, 3543], breite: 3600 },
  { name: 'lageplan-500', datei: 'Lageplan/Lageplan 500.pdf', rahmen: [17, 286, 579, 830], breite: 3000 },
];
const ROT = (col) => Math.abs(col[0] - 0.29) < 0.02 && Math.abs(col[1] - 0.76) < 0.02; // Straßen im Hero (CMYK 29/76/78/30)

const tr = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const svgD = (p, m, n = 1) => {
  let d = '';
  const f = (x, y) => tr(m, x, y).map((v) => +v.toFixed(n)).join(' ');
  p.walk({ moveTo: (x, y) => { d += 'M' + f(x, y); }, lineTo: (x, y) => { d += 'L' + f(x, y); }, curveTo: (a, b, c, e, g, h) => { d += 'C' + f(a, b) + ' ' + f(c, e) + ' ' + f(g, h); }, closePath: () => { d += 'Z'; } });
  return d;
};
const METHODEN = ['fillPath', 'strokePath', 'clipPath', 'clipStrokePath', 'fillText', 'strokeText', 'clipText', 'clipStrokeText', 'ignoreText',
  'fillShade', 'fillImage', 'fillImageMask', 'clipImageMask', 'popClip', 'beginMask', 'endMask', 'beginGroup', 'endGroup', 'beginTile', 'endTile', 'beginLayer', 'endLayer'];

/** rendert eine Seite durch ein Filter-Gerät: weglassen(i, farbe) → Pfad i nicht zeichnen; sammeln(i, pfad, ctm, farbe) beobachtet */
function rendere(seite, m, b, h, { weglassen = () => false, sammeln = () => {} } = {}) {
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, b, h], false);
  pix.clear(255);
  const ziel = new mupdf.DrawDevice(mupdf.Matrix.identity, pix);
  let i = 0;
  const rueckrufe = Object.fromEntries(METHODEN.map((n) => [n, (...a) => ziel[n](...a)]));
  rueckrufe.fillPath = (p, eo, ctm, cs, col, alpha) => {
    const nr = i++;
    sammeln(nr, p, ctm, col);
    if (!weglassen(nr, col)) ziel.fillPath(p, eo, ctm, cs, col, alpha);
  };
  const filter = new mupdf.Device(rueckrufe);
  seite.run(filter, m);
  filter.close(); ziel.close();
  return pix;
}

const jpeg = (pix, datei) => sharp(Buffer.from(pix.asPNG())).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(ZIEL + datei);

const protokoll = {};
for (const a of AUFTRAG) {
  const t0 = Date.now();
  const doc = mupdf.Document.openDocument(fs.readFileSync(Q + a.datei), 'application/pdf');
  const seite = doc.loadPage(0);
  const [x0, y0, x1, y1] = a.rahmen;
  const s = a.breite / (x1 - x0);
  const b = a.breite, h = Math.round((y1 - y0) * s);
  const m = [s, 0, 0, s, -x0 * s, -y0 * s];
  const blatt = (nr) => nr === 0; // Pfad 0 = Blattfläche (Erschließung, 1000) bzw. Plangrund (500: nur im Plan, bleibt)
  if (a.hero) {
    const strassen = [];
    const grund = rendere(seite, m, b, h, { weglassen: (nr, col) => blatt(nr) || ROT(col), sammeln: (nr, p, ctm, col) => { if (ROT(col)) strassen.push(svgD(p, ctm)); } });
    await jpeg(grund, 'hero-grund.jpg');
    const voll = rendere(seite, m, b, h, { weglassen: blatt });
    await jpeg(voll, 'hero-voll.jpg');
    fs.writeFileSync(ZIEL + 'hero-strassen.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b} ${h}"><path fill="currentColor" fill-rule="evenodd" d="${strassen.join('')}"/></svg>\n`);
    protokoll[a.name] = { b, h, s: +s.toFixed(5), rahmen: a.rahmen, strassenFormen: strassen.length };
  } else {
    // Lagepläne: nichts weglassen – der Ausschnitt ist genau der Plan, Pfad 0 ist darin der graue Straßengrund
    const pix = rendere(seite, m, b, h);
    await jpeg(pix, a.name + '.jpg');
    protokoll[a.name] = { b, h, s: +s.toFixed(5), rahmen: a.rahmen };
  }
  console.log(a.name, `${b}×${h}`, 'px/pt', s.toFixed(4), (Date.now() - t0) / 1000 + ' s');
}
fs.writeFileSync(ZIEL + 'render.json', JSON.stringify(protokoll, null, 1) + '\n');
