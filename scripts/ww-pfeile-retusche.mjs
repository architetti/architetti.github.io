// Runde 6g: Pfeile aus dem Original-Rasterbild 1:500 Erschließung entfernen (immer vom Original in voller Auflösung).
// 1. Pfeil-Pixel über die Farbe (Rot-, Lachs-, Grüntöne inkl. Kantenglättung; Grundstücksgrün bleibt) → Maske, 3 px erweitert.
// 2. Auffüllen quer zum Strich: für jedes Maskenpixel die kürzere der beiden Spannen (waagerecht/senkrecht) bis zu
//    unmaskierten Nachbarn, linear zwischen deren Farben. So laufen Linien, die den Pfeil kreuzen (Straßen, Kanten),
//    ungebrochen durch, Flächen (Weiß, Grünfläche) bleiben eben. Sind die Randfarben stark verschieden, gilt die hellere.
// 3. Kontrolle: Differenzbild Original ↔ Retusche nach _feedback/runde6g/.
// Ausgabe: arbeit/500-erschliessung-ohne-pfeile.png (volle Auflösung), src/assets/wohnen-wachsen/plaene/sp-500-erschliessung-ohne-pfeile.jpg
// Aufruf: node --max-old-space-size=8000 scripts/ww-pfeile-retusche.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import { ARBEIT, ladeRoh, maske, dehnen, getoent } from './ww-pfeile-analyse.mjs';
sharp.cache(false);

const NAME = '500-erschliessung';
const roh = await ladeRoh(ARBEIT + NAME + '-original.png');
const { w, h } = roh;
const m = dehnen(maske(roh, getoent), w, h, 3);
const d = Buffer.from(roh.d);
const MAX = 260; // längste Spanne (Pfeilspitzen sind bis ~60 px dick, gekreuzte Pfeile mehr)

// Spannen je Zeile / Spalte: Abstand zum letzten unmaskierten Pixel davor und danach
const links = new Int32Array(w * h), rechts = new Int32Array(w * h), oben = new Int32Array(w * h), unten = new Int32Array(w * h);
for (let y = 0; y < h; y++) {
  const o = y * w; let l = -1;
  for (let x = 0; x < w; x++) { if (!m[o + x]) l = x; else links[o + x] = l; }
  let r = -1; for (let x = w - 1; x >= 0; x--) { if (!m[o + x]) r = x; else rechts[o + x] = r; }
}
for (let x = 0; x < w; x++) {
  let l = -1; for (let y = 0; y < h; y++) { if (!m[y * w + x]) l = y; else oben[y * w + x] = l; }
  let r = -1; for (let y = h - 1; y >= 0; y--) { if (!m[y * w + x]) r = y; else unten[y * w + x] = r; }
}
let gefuellt = 0, notfall = 0;
for (let p = 0; p < w * h; p++) {
  if (!m[p]) continue;
  const x = p % w, y = (p / w) | 0;
  const l = links[p], r = rechts[p], o = oben[p], u = unten[p];
  const sh = l >= 0 && r >= 0 ? r - l : 1e9, sv = o >= 0 && u >= 0 ? u - o : 1e9;
  let a, b, t;
  if (sh <= sv && sh < MAX) { a = (y * w + l) * 3; b = (y * w + r) * 3; t = (x - l) / sh; }
  else if (sv < MAX) { a = (o * w + x) * 3; b = (u * w + x) * 3; t = (y - o) / sv; }
  else { notfall++; continue; }
  const q = p * 3;
  // Randfarben ähnlich → Verlauf; stark verschieden (eine Linie läuft am Rand entlang, z. B. Pflasterfuge) → die hellere
  // Seite, sonst entstünde ein grauer Verlauf über die ganze Strichbreite
  const unterschied = Math.abs(roh.d[a] - roh.d[b]) + Math.abs(roh.d[a + 1] - roh.d[b + 1]) + Math.abs(roh.d[a + 2] - roh.d[b + 2]);
  const hell = roh.d[a] + roh.d[a + 1] + roh.d[a + 2] >= roh.d[b] + roh.d[b + 1] + roh.d[b + 2] ? a : b;
  for (let k = 0; k < 3; k++) d[q + k] = unterschied > 45 ? roh.d[hell + k] : Math.round(roh.d[a + k] * (1 - t) + roh.d[b + k] * t);
  gefuellt++;
}
console.log('Maske', gefuellt, 'Pixel gefüllt, ohne Spanne', notfall);

await sharp(d, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 6 }).toFile(ARBEIT + NAME + '-ohne-pfeile.png');
await sharp(d, { raw: { width: w, height: h, channels: 3 } }).resize(6000, 6000, { fit: 'inside', kernel: 'lanczos3' })
  .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile('src/assets/wohnen-wachsen/plaene/sp-' + NAME + '-ohne-pfeile.jpg');

// Differenzbild: Weiß = gleich, je dunkler desto größer der Unterschied (×3 verstärkt), Ausschnitt mit allen Pfeilen
const diff = Buffer.alloc(w * h);
for (let p = 0, i = 0; p < w * h; p++, i += 3) {
  const dd = Math.abs(roh.d[i] - d[i]) + Math.abs(roh.d[i + 1] - d[i + 1]) + Math.abs(roh.d[i + 2] - d[i + 2]);
  diff[p] = 255 - Math.min(255, dd);
}
fs.mkdirSync('_feedback/runde6g', { recursive: true });
await sharp(diff, { raw: { width: w, height: h, channels: 1 } }).extract({ left: 1800, top: 800, width: 4800, height: 6000 }).resize(2400)
  .png().toFile('_feedback/runde6g/1_differenz_original_retusche.png');
console.log('fertig');
