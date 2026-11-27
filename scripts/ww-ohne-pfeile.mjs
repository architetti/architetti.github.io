// Runde 6d: Konzept-Diagramme 09–12 ohne gedruckte Pfeile (für Pfeile HINTER den Schnittlinien).
// Original (src/assets/wohnen-wachsen/orig/NN.jpg, 3200 px) bleibt überall, wo kein Pfeil liegt. Unter den Pfeilformen
// (src/data/pfeile.json, viewBox 2048 × 1024, etwas aufgeweitet) kommt die vorhandene Fassung ohne Pfeil
// (src/assets/pfeil-flicken/NN.webp – Wände/Decken dort schon nachgezeichnet), hochskaliert und von der alten Blattfarbe
// #EEEDE8 auf Weiß umgerechnet. Ergebnis: src/assets/wohnen-wachsen/ohne-pfeile/NN.jpg
// Aufruf: node scripts/ww-ohne-pfeile.mjs
import sharp from 'sharp';
import fs from 'node:fs';
const pfeile = JSON.parse(fs.readFileSync('src/data/pfeile.json', 'utf8'));
const ziel = 'src/assets/wohnen-wachsen/ohne-pfeile';
fs.mkdirSync(ziel, { recursive: true });
const GRUND = [238, 237, 232]; // alte Blattfarbe in den Flicken
const WEIT = 12; // Aufweitung der Pfeilform in Bildpixeln (2048er-Raster), deckt die Kantenglättung des Originals

for (const nr of ['09', '10', '11', '12']) {
  const p = pfeile[nr];
  const orig = sharp(`src/assets/wohnen-wachsen/orig/${nr}.jpg`);
  const { width: W, height: H } = await orig.metadata();
  const formen = p.gruppen.map((g) => `<path d="${g.d}" fill="#fff" stroke="#fff" stroke-width="${g.art === 'glut' ? 4 * WEIT : 2 * WEIT}" stroke-linejoin="round"/>`).join('');
  const maske = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${p.w} ${p.h}"><rect width="100%" height="100%" fill="#000"/>${formen}</svg>`))
    .blur(1.2).greyscale().raw().toBuffer();
  const flicken = await sharp(`src/assets/pfeil-flicken/${nr}.webp`).resize(W, H, { kernel: 'lanczos3' }).ensureAlpha()
    .linear([...GRUND.map((g) => 255 / g), 1], [0, 0, 0, 0]).raw().toBuffer(); // RGBA – außerhalb der Flicken durchsichtig
  const basis = await orig.removeAlpha().raw().toBuffer();
  const aus = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const a = (maske[i] / 255) * (flicken[i * 4 + 3] / 255);
    for (let k = 0; k < 3; k++) aus[i * 3 + k] = Math.round(basis[i * 3 + k] * (1 - a) + flicken[i * 4 + k] * a);
    // im Pfeilbereich: fast weiße Reste (Kantenglättung, Schatten der Flicken) auf Reinweiß
    if (a > 0.02 && aus[i * 3] > 228 && aus[i * 3 + 1] > 228 && aus[i * 3 + 2] > 222) aus[i * 3] = aus[i * 3 + 1] = aus[i * 3 + 2] = 255;
  }
  await sharp(aus, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92, mozjpeg: true }).toFile(`${ziel}/${nr}.jpg`);
  console.log(nr, W, H);
}
