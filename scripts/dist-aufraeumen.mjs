// Nach `astro build`: entfernt Bilddateien aus dist/_astro, auf die keine ausgelieferte Datei verweist.
// Astro legt jedes importierte Bild zusätzlich im Original ab (auch alte Rückfall-Bilder) – Besucher laden
// diese nie. Verweise werden in allen Text-Dateien von dist gesucht (HTML, JS, CSS, JSON, SVG, XML, Webmanifest).
// Aufruf: node scripts/dist-aufraeumen.mjs [--probe]   (--probe = nur auflisten, nichts löschen)
import { readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIST = 'dist';
const probe = process.argv.includes('--probe');
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.xml', '.webmanifest', '.txt']);
const BILD = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);

const alle = [];
const gehen = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) gehen(p);
    else alle.push(p);
  }
};
gehen(DIST);

let text = '';
for (const p of alle) if (TEXT.has(extname(p).toLowerCase())) text += readFileSync(p, 'utf8') + '\n';

const astroOrdner = join(DIST, '_astro');
const los = alle.filter((p) => p.startsWith(astroOrdner) && BILD.has(extname(p).toLowerCase()))
  .filter((p) => !text.includes(p.slice(astroOrdner.length + 1).replace(/\\/g, '/')));

let summe = 0;
for (const p of los) {
  summe += statSync(p).size;
  if (!probe) unlinkSync(p);
}
console.log(`dist-aufraeumen: ${los.length} unverwiesene Bilder, ${(summe / 1048576).toFixed(1)} MB ${probe ? '(nur Probe)' : 'entfernt'}`);
