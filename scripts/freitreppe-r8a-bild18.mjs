// Runde 8a: FREITREPPE – Bild 18 neu aus dem Original-PDF
//   inhalte/projekte/freitreppe-ebertplatz/Original Bilder/230114_…_GRUNDRISS_ANSICHT_SCHNITT_FERTIG.pdf (in .gitignore)
// Das PDF (1683,84 × 1190,64 pt) enthält ein Renderbild 7016 × 4961 px (mit Alpha, Gruppe 80 % Deckkraft) und Vektorfiguren
// in #EF7D1B. Es wird gerendert (mupdf), Farben wie im PDF. Die graue Blattfarbe (Grund unter dem Schnitt, zusammenhängend
// mit dem unteren Bildrand) wird per Flutfüllung vom unteren Rand aus auf Weiß gesetzt; Himmel und Gebäude bleiben.
// Runde 8c: Bild 18 steht über die volle Fensterbreite → größte Anzeige 2560 px × 2 = 5120 px (Aufruf mit BREITE=5120, ZIEL=r8c).
// Ausgabe: src/assets/freitreppe/r8a/18.jpg (JPEG-Vorlage, Astro erzeugt AVIF/WebP mit srcset)
// Aufruf: node scripts/freitreppe-r8a-bild18.mjs
import * as mupdf from 'mupdf';
import sharp from 'sharp';
import fs from 'node:fs';
sharp.cache(false);

const Q = 'inhalte/projekte/freitreppe-ebertplatz/Original Bilder/230114_WS2223_WM_InterventionEbertplatz_rhino6_master_GRUNDRISS_ANSICHT_SCHNITT_FERTIG.pdf';
const ZIEL = process.env.ZIEL || 'src/assets/freitreppe/r8a/';
const BREITE = Number(process.env.BREITE || 3840);
fs.mkdirSync(ZIEL, { recursive: true });

const doc = mupdf.Document.openDocument(fs.readFileSync(Q), 'application/pdf');
const seite = doc.loadPage(0);
const [x0, y0, x1, y1] = seite.getBounds();
const s = BREITE / (x1 - x0);
const pix = seite.toPixmap([s, 0, 0, s, -x0 * s, -y0 * s], mupdf.ColorSpace.DeviceRGB, false, true);
const b = pix.getWidth(), h = pix.getHeight();
const roh = Buffer.from(pix.getPixels()); // RGB
const n = pix.getNumberOfComponents();

// Blattfarbe = häufigste Farbe 10 Zeilen über dem unteren Rand (die letzten 3 Zeilen sind ein hellerer Saum des Blattrands)
const RAND = 10;
const zaehl = new Map();
for (let x = 0; x < b; x++) { const i = ((h - RAND) * b + x) * n; const k = `${roh[i]},${roh[i + 1]},${roh[i + 2]}`; zaehl.set(k, (zaehl.get(k) || 0) + 1); }
const blatt = [...zaehl.entries()].sort((a, c) => c[1] - a[1])[0][0].split(',').map(Number);
const TOL = 6;
const gleich = (i) => Math.abs(roh[i] - blatt[0]) <= TOL && Math.abs(roh[i + 1] - blatt[1]) <= TOL && Math.abs(roh[i + 2] - blatt[2]) <= TOL;
// Saum der untersten 3 Zeilen (heller als die Blattfarbe, neutral) → Weiß
for (let y = h - 3; y < h; y++) for (let x = 0; x < b; x++) {
  const i = (y * b + x) * n;
  if (roh[i] >= blatt[0] - TOL && Math.abs(roh[i] - roh[i + 1]) <= 3 && Math.abs(roh[i + 1] - roh[i + 2]) <= 3) roh[i] = roh[i + 1] = roh[i + 2] = 255;
}
// Flutfüllung (4er-Nachbarschaft) von der Zeile RAND über dem unteren Rand aus
const besucht = new Uint8Array(b * h);
const stapel = [];
for (let x = 0; x < b; x++) { const p = (h - RAND) * b + x; if (gleich(p * n)) { besucht[p] = 1; stapel.push(p); } }
let gefuellt = 0;
while (stapel.length) {
  const p = stapel.pop();
  const i = p * n;
  roh[i] = roh[i + 1] = roh[i + 2] = 255; gefuellt++;
  const x = p % b, y = (p - x) / b;
  for (const q of [x > 0 ? p - 1 : -1, x < b - 1 ? p + 1 : -1, y > 0 ? p - b : -1, y < h - 1 ? p + b : -1]) {
    if (q < 0 || besucht[q]) continue;
    besucht[q] = 1;
    if (gleich(q * n)) stapel.push(q);
  }
}
// Kantensaum (Antialiasing zwischen Grau und Linie): Pixel neben der Füllung, die heller als die Blattfarbe-Mischung sind,
// werden um denselben Betrag aufgehellt (Grau → Weiß linear), damit kein grauer Saum bleibt.
const hell = (i) => Math.max(roh[i], roh[i + 1], roh[i + 2]);
for (let y = 1; y < h - 1; y++) for (let x = 1; x < b - 1; x++) {
  const p = y * b + x;
  if (besucht[p] && roh[p * n] === 255) continue;
  if (!(besucht[p - 1] || besucht[p + 1] || besucht[p - b] || besucht[p + b])) continue;
  const i = p * n;
  for (let k = 0; k < 3; k++) roh[i + k] = Math.min(255, Math.round(roh[i + k] * 255 / blatt[k]));
}
await sharp(roh, { raw: { width: b, height: h, channels: n } })
  .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' })
  .toFile(ZIEL + '18.jpg');
const info = { quelle: Q, pt: [x1 - x0, y1 - y0], px: [b, h], pxJePt: +s.toFixed(5), blattfarbe: blatt, toleranz: TOL, weissGesetzt: gefuellt };
fs.writeFileSync(ZIEL + 'render.json', JSON.stringify(info, null, 1) + '\n');
console.log(JSON.stringify(info));
