// Runde 6d: Städtebau-Bilder von WOHNEN & WACHSEN auf weißen Grund. In die Dateien ist die alte Blattfarbe #EEEDE8
// fest eingerechnet (multipliziert, scripts/freistellen.mjs). Umkehrung je Kanal: Wert × 255 / Grundfarbe →
// Grund wird Weiß, Zeichnung (Schwarz, Grün, Rot) bleibt in ihrem Ton. Überschreibt die Dateien (Original im Git, Tag vor-runde-6d).
//   src/assets/schwarzplan/grund-07|20|21|22.jpg   ·   src/assets/pfeil-flicken/20|21|22.webp (Alphakanal bleibt)
// Nur einmal ausführen. Aufruf: node scripts/ww-weiss.mjs
import sharp from 'sharp';
import fs from 'node:fs';
sharp.cache(false);
const GRUND = [238, 237, 232];
const faktor = GRUND.map((g) => 255 / g);
for (const nr of ['07', '20', '21', '22']) {
  const f = `src/assets/schwarzplan/grund-${nr}.jpg`;
  const buf = await sharp(fs.readFileSync(f)).removeAlpha().linear(faktor, [0, 0, 0]).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  fs.writeFileSync(f, buf); console.log(f);
}
for (const nr of ['20', '21', '22']) {
  const f = `src/assets/pfeil-flicken/${nr}.webp`;
  const buf = await sharp(fs.readFileSync(f)).ensureAlpha().linear([...faktor, 1], [0, 0, 0, 0]).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
  fs.writeFileSync(f, buf); console.log(f);
}
