// Runde 8b (FREITREPPE): eingerechnetes Blattgrau (#EEEDE8 aus Lauf 2 „Tonwert“) auf Weiß umrechnen.
// Nur die Blattfläche: Pixel, deren Farbstich dem Blattgrau entspricht (unbunt im Sinne des Blatts), werden in den hellen
// Tönen auf Weiß gedehnt; dunkle Töne (Zeichnung) bleiben, farbige Pixel (Orange, Himmel, Grün) bleiben unverändert.
// Pixelgenau gleiche Maße → Marker, Pfeile, Bäume und Passungen bleiben deckungsgleich.
// Aufruf: node scripts/freitreppe-r8b-weiss.mjs   (schreibt src/assets/freitreppe/r8b/… und _feedback/runde8b/…)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const sharp = createRequire(import.meta.url)('../.tools/node_modules/sharp');

const A = 'src/assets/freitreppe/';
const auftraege = [
  ...['15-farbe', '15-grau', '19', '20', '21-farbe', '21-grau', '21-baeume'].map((n) => [`${A}tonwert/${n}.jpg`, `${A}r8b/${n}.jpg`]),
  // nachträglich gefunden (Prüfung der ganzen Seite): Piktogramme 13/14/16 und die Axo-Ebenen von Bild 02 tragen dasselbe Blattgrau
  ...['13-farbe', '13-grau', '14-farbe', '14-grau', '16-farbe', '16-grau'].map((n) => [`${A}${n}.jpg`, `${A}r8b/${n}.jpg`]),
  ...['02-oben', '02-unten'].map((n) => [`${A}${n}.png`, `${A}r8b/${n}.png`]),
  ...['entwurf-blatt', 'lageplan-leer-blatt', 'grundriss-leer-blatt'].map((n) => [`${A}bauantrag/${n}.jpg`, `${A}r8b/bauantrag/${n}.jpg`]),
  ...fs.readdirSync(`${A}baeume-scharf-tonwert`).filter((f) => f.endsWith('.png')).map((f) => [`${A}baeume-scharf-tonwert/${f}`, `${A}r8b/baeume/${f}`]),
];
const FB = '_feedback/runde8b';
fs.mkdirSync(FB, { recursive: true });

/** Blattfarbe = häufigste helle Farbe (Raster über das Bild, nur deckende Pixel) */
function blattfarbe(d, ch) {
  const z = new Map();
  for (let i = 0; i < d.length; i += ch * 5) {
    if (ch === 4 && d[i + 3] < 250) continue;
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    if (r + g + b < 600) continue;
    const k = (r << 16) | (g << 8) | b;
    z.set(k, (z.get(k) || 0) + 1);
  }
  const [k] = [...z].sort((a, b) => b[1] - a[1])[0];
  return [k >> 16, (k >> 8) & 255, k & 255];
}

const bericht = [];
for (const [ein, aus] of auftraege) {
  const { data, info } = await sharp(ein).raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  // Bei den Bäumen (freigestellt) kommt die Blattfarbe aus Bild 21 – gleiche Tonwert-Korrektur
  const bg = ein.includes('baeume') ? (globalThis.bg21 ??= blattfarbe((await sharp(`${A}tonwert/21-farbe.jpg`).raw().toBuffer()), 3)) : blattfarbe(data, ch);
  const bm = (bg[0] + bg[1] + bg[2]) / 3;
  const knie = bg.map((c) => c - 60);
  const kurve = (v, c) => (v <= knie[c] ? v : v >= bg[c] ? 255 : knie[c] + ((v - knie[c]) * (255 - knie[c])) / (bg[c] - knie[c]));
  const neu = Buffer.from(data);
  let geaendert = 0;
  for (let i = 0; i < data.length; i += ch) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const m = (r + g + b) / 3;
    // Abstand des Farbstichs zum Blatt (0 = gleicher Stich wie das Blatt)
    const d = Math.max(Math.abs(r - m - (bg[0] - bm)), Math.abs(g - m - (bg[1] - bm)), Math.abs(b - m - (bg[2] - bm)));
    const w = Math.max(0, Math.min(1, 1 - (d - 3) / 6));
    if (w === 0) continue;
    for (let c = 0; c < 3; c++) {
      const v = data[i + c];
      neu[i + c] = Math.round(v + w * (kurve(v, c) - v));
    }
    if (neu[i] !== r || neu[i + 1] !== g || neu[i + 2] !== b) geaendert++;
  }
  fs.mkdirSync(path.dirname(aus), { recursive: true });
  const bild = sharp(neu, { raw: { width: info.width, height: info.height, channels: ch } });
  if (aus.endsWith('.png')) await bild.png({ compressionLevel: 9 }).toFile(aus);
  else await bild.jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(aus);
  // Differenzbild (Prüfung: nur Blattfläche geändert, Lage gleich) – nur für die großen Bilder
  if (!ein.includes('baeume-scharf-tonwert')) {
    const diff = Buffer.alloc(info.width * info.height);
    for (let i = 0, p = 0; i < data.length; i += ch, p++) diff[p] = 255 - Math.min(255, 4 * Math.max(Math.abs(neu[i] - data[i]), Math.abs(neu[i + 1] - data[i + 1]), Math.abs(neu[i + 2] - data[i + 2])));
    await sharp(diff, { raw: { width: info.width, height: info.height, channels: 1 } }).resize(1200).jpeg({ quality: 80 }).toFile(`${FB}/differenz-${path.basename(aus, path.extname(aus))}.jpg`);
  }
  const z = `${path.relative('src/assets/freitreppe', aus)}: ${info.width}×${info.height}, Blatt rgb(${bg.join(',')}) → weiß, ${(100 * geaendert / (info.width * info.height)).toFixed(1)} % der Pixel geändert`;
  bericht.push(z); console.log(z);
}
fs.writeFileSync(`${FB}/weiss.txt`, bericht.join('\n') + '\n');
