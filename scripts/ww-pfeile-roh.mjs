// Runde 6g/6h: Original-Rasterbild eines Plans in voller Auflösung verlustfrei als PNG nach Große Datei/arbeit/ ziehen.
// Aufruf: node scripts/ww-pfeile-roh.mjs <name> "<pdf relativ zu Große Datei>"
import * as mupdf from 'mupdf'; import fs from 'node:fs';
import { ARBEIT } from './ww-pfeile-analyse.mjs';
const [name, pdf] = process.argv.slice(2);
const D = 'inhalte/projekte/wohnen-wachsen/Große Datei/';
const doc = mupdf.Document.openDocument(fs.readFileSync(D + pdf), 'application/pdf');
let bild = null;
const dev = new mupdf.Device({ fillImage(img) { bild = img; }, fillPath() {}, strokePath() {}, fillText() {}, fillImageMask() {}, clipPath() {}, popClip() {} });
doc.loadPage(0).run(dev, mupdf.Matrix.identity); dev.close();
const pix = bild.toPixmap();
fs.writeFileSync(ARBEIT + name + '-original.png', pix.asPNG());
console.log(name, pix.getWidth(), pix.getHeight());
