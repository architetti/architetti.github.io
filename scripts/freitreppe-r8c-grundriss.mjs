// Runde 8c (FREITREPPE): Grundriss-Ebenen der Bauantrag-Szene passgenau übereinanderlegen.
// Ursache der Verschiebung: der leere Grundriss (A3_Grundriss_1_200_leer) stammt aus einem anderen Plot als Bild 54
// (A3_Grundriss_1_200); beide Bilder haben zwar dieselben Maße (3784 × 2992), die Zeichnung im leeren Grundriss ist aber
// leicht skaliert und verdreht (bis ca. 5 px Versatz an den Rändern). Das bestand schon vor Runde 8b; die Umrechnung
// auf Weiß (8b) ändert keine Lage (Differenz 0 px).
// Lösung: Versatz in vielen Feldern messen (Linien-Überdeckung), affine Abbildung leer → 54 per Ausgleichsrechnung,
// leeren Grundriss bilinear neu abtasten. Bild 54 (Endzustand, Marker) bleibt unverändert.
// Aufruf: node scripts/freitreppe-r8c-grundriss.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const sharp = createRequire(import.meta.url)('../.tools/node_modules/sharp');

const A = 'src/assets/freitreppe/';
const QL = `${A}r8b/bauantrag/grundriss-leer-blatt.jpg`, QE = `${A}r8b/bauantrag/entwurf-blatt.jpg`;
const ZIEL = `${A}r8c/bauantrag/grundriss-leer-blatt.jpg`;
const FB = '_feedback/runde8c';
const T = 225, R = 8, NX = 10, NY = 8;

const grau = async (f) => sharp(f).greyscale().raw().toBuffer({ resolveWithObject: true });

/** Versatz je Feld: Linien von a bei (x,y) treffen Linien von b bei (x+dx, y+dy) */
function felder(a, b, W, H) {
  const erg = [];
  for (let gy = 0; gy < NY; gy++) for (let gx = 0; gx < NX; gx++) {
    const x0 = Math.floor(gx * W / NX) + R, x1 = Math.floor((gx + 1) * W / NX) - R;
    const y0 = Math.floor(gy * H / NY) + R, y1 = Math.floor((gy + 1) * H / NY) - R;
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (a[y * W + x] < T) n++;
    if (n < 1500) continue;
    const s = new Map(); let best = [0, 0, -1];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      let z = 0;
      for (let y = y0; y < y1; y++) { const ya = y * W, yb = (y + dy) * W + dx; for (let x = x0; x < x1; x++) if (a[ya + x] < T && b[yb + x] < T) z++; }
      s.set(`${dx},${dy}`, z);
      if (z > best[2]) best = [dx, dy, z];
    }
    // Unterpixel: Parabel durch die Nachbarn
    const g = (dx, dy) => s.get(`${dx},${dy}`) ?? 0;
    const [bx, by, bz] = best;
    const px = (g(bx - 1, by) - g(bx + 1, by)) / (2 * (g(bx - 1, by) - 2 * bz + g(bx + 1, by)) || 1);
    const py = (g(bx, by - 1) - g(bx, by + 1)) / (2 * (g(bx, by - 1) - 2 * bz + g(bx, by + 1)) || 1);
    const m0 = g(0, 0) / n, m1 = bz / n;
    if (m1 < 0.4) continue; // unsichere Felder (kaum gemeinsame Linien) weglassen
    erg.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, dx: bx + Math.max(-0.5, Math.min(0.5, px)), dy: by + Math.max(-0.5, Math.min(0.5, py)), m0, m1, n });
  }
  return erg;
}

/** Ausgleich: p' = [a b c; d e f] · [x y 1] mit p' = p + d */
function affin(f) {
  const loese = (z) => {
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0];
    for (const p of f) { const r = [p.x, p.y, 1]; for (let i = 0; i < 3; i++) { v[i] += r[i] * z(p); for (let j = 0; j < 3; j++) M[i][j] += r[i] * r[j]; } }
    // Gauß
    for (let i = 0; i < 3; i++) { for (let k = i + 1; k < 3; k++) { const q = M[k][i] / M[i][i]; for (let j = i; j < 3; j++) M[k][j] -= q * M[i][j]; v[k] -= q * v[i]; } }
    const x = [0, 0, 0];
    for (let i = 2; i >= 0; i--) { let s = v[i]; for (let j = i + 1; j < 3; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  };
  return [loese((p) => p.x + p.dx), loese((p) => p.y + p.dy)];
}

const L = await grau(QL), E = await grau(QE);
const W = L.info.width, H = L.info.height;
const vorher = felder(L.data, E.data, W, H);
const [ax, ay] = affin(vorher);
console.log('Abbildung leer → 54:', ax.map((v) => v.toFixed(6)).join(' '), '|', ay.map((v) => v.toFixed(6)).join(' '));
// Umkehrung für das Abtasten: Zielpixel p → Quellpunkt q = M⁻¹ (p − t)
const [a, b, c] = ax, [d, e, f] = ay, det = a * e - b * d;
const inv = (x, y) => { const u = x - c, v = y - f; return [(e * u - b * v) / det, (-d * u + a * v) / det]; };

// Farbbild neu abtasten (bilinear), außerhalb weiß
const { data: src, info } = await sharp(QL).raw().toBuffer({ resolveWithObject: true });
const ch = info.channels, neu = Buffer.alloc(src.length);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const [qx, qy] = inv(x, y);
  const x0 = Math.floor(qx), y0 = Math.floor(qy), fx = qx - x0, fy = qy - y0;
  const o = (y * W + x) * ch;
  for (let k = 0; k < ch; k++) {
    const p = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H ? 255 : src[(yy * W + xx) * ch + k]);
    neu[o + k] = Math.round((p(x0, y0) * (1 - fx) + p(x0 + 1, y0) * fx) * (1 - fy) + (p(x0, y0 + 1) * (1 - fx) + p(x0 + 1, y0 + 1) * fx) * fy);
  }
}
await sharp(neu, { raw: { width: W, height: H, channels: ch } }).jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(ZIEL);

// Prüfung: Versatz nachher, Differenzbilder (Rot = nur leer, Blau = nur 54, Grau = beide)
const N = await grau(ZIEL);
const nachher = felder(N.data, E.data, W, H);
const stat = (f) => {
  const d = f.map((p) => Math.hypot(p.dx, p.dy));
  return { felder: f.length, mittel: +(d.reduce((s, v) => s + v, 0) / d.length).toFixed(2), max: +Math.max(...d).toFixed(2), deckung0: +(f.reduce((s, p) => s + p.m0, 0) / f.length).toFixed(3) };
};
const sv = stat(vorher), sn = stat(nachher);
const bild = async (l, name) => {
  const k = 1600 / W, w = 1600, h = Math.round(H * k);
  const a2 = await sharp(Buffer.from(l), { raw: { width: W, height: H, channels: 1 } }).resize(w, h).toColourspace("b-w").raw().toBuffer();
  const b2 = await sharp(Buffer.from(E.data), { raw: { width: W, height: H, channels: 1 } }).resize(w, h).toColourspace("b-w").raw().toBuffer();
  const o = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) { o[3 * i] = b2[i]; o[3 * i + 1] = Math.max(a2[i], b2[i]); o[3 * i + 2] = a2[i]; }
  await sharp(o, { raw: { width: w, height: h, channels: 3 } }).png().toFile(`${FB}/${name}`);
};
await bild(L.data, 'grundriss-differenz-vorher.png');
await bild(N.data, 'grundriss-differenz-nachher.png');
const txt = [
  'Grundriss leer (A3_Grundriss_1_200_leer) gegen Bild 54 – Versatz der Linien je Feld (Pixel im 3784 × 2992-Bild)',
  `vorher:  ${JSON.stringify(sv)}`,
  `nachher: ${JSON.stringify(sn)}`,
  `Abbildung leer → 54: x' = ${ax.map((v) => v.toFixed(6)).join(' · ')}   y' = ${ay.map((v) => v.toFixed(6)).join(' · ')}`,
  `Maßstab ≈ ${Math.sqrt(Math.abs(det)).toFixed(5)}, Drehung ≈ ${(Math.atan2(d, a) * 180 / Math.PI).toFixed(4)}°`,
  'Differenzbilder: Rot/Cyan-Säume = Versatz; deckungsgleiche Linien erscheinen grau.',
].join('\n');
fs.writeFileSync(`${FB}/grundriss-versatz.txt`, txt + '\n');
console.log(txt);

// ---- Lageplan (M 1:500) → Grundriss: Lage nach dem Zoom (Passung aus src/data/freitreppe-bauantrag.json) ----
// Bildpixel x von Bild 54 entspricht im vollen Lageplan u = tx·3784 + s·x (Zuschnitt x0 abgezogen).
const J = JSON.parse(fs.readFileSync('src/data/freitreppe-bauantrag.json', 'utf8'));
const LP = await grau(`${A}r8b/bauantrag/lageplan-leer-blatt.jpg`);
const zoomBild = (p) => {
  const lw = LP.info.width, lh = LP.info.height, o = Buffer.alloc(W * H), x0z = J.lageplanZuschnitt.x0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = p.tx * W + p.s * x - x0z, v = p.ty * W + p.s * y;
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
    const g = (a2, b2) => (a2 < 0 || b2 < 0 || a2 >= lw || b2 >= lh ? 255 : LP.data[b2 * lw + a2]);
    o[y * W + x] = Math.round((g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy);
  }
  return o;
};
/** globaler Versatz (Hälfte der Auflösung): Lageplan-Linien gegen Grundriss-Linien */
const globalVersatz = async (o) => {
  const w2 = W / 2, h2 = H / 2;
  const a2 = await sharp(o, { raw: { width: W, height: H, channels: 1 } }).resize(w2, h2).toColourspace("b-w").raw().toBuffer();
  const b2 = await sharp(Buffer.from(N.data), { raw: { width: W, height: H, channels: 1 } }).resize(w2, h2).toColourspace("b-w").raw().toBuffer();
  const pts = []; for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) if (a2[y * w2 + x] < 200) pts.push(y * w2 + x);
  let best = [0, 0, -1], z0 = 0;
  for (let dy = -80; dy <= 80; dy++) for (let dx = -20; dx <= 20; dx++) {
    let z = 0; const d = dy * w2 + dx;
    for (let i = 0; i < pts.length; i += 4) { const q = pts[i] + d; if (q >= 0 && q < b2.length && b2[q] < 225) z++; }
    if (!dx && !dy) z0 = z;
    if (z > best[2]) best = [dx, dy, z];
  }
  const n = Math.ceil(pts.length / 4);
  return { dx: 2 * best[0], dy: 2 * best[1], deckung0: +(z0 / n).toFixed(3), deckungBest: +(best[2] / n).toFixed(3) };
};
const pAlt = { ...J.passung, tx: 0.42547, ty: 0.39544 };
const lpVorher = await globalVersatz(zoomBild(pAlt));
const lpNeu = zoomBild(J.passung);
const lpNachher = await globalVersatz(lpNeu);
await bild(lpNeu, 'lageplan-zu-grundriss-nachher.png'); // Rot/Cyan wie oben, hier Lageplan statt leerem Grundriss
const txt2 = [
  '',
  'Lageplan 1:500 nach dem Zoom gegen den Grundriss (Versatz in Bildpixeln von Bild 54, Linien-Überdeckung)',
  `vorher (tx 0.42547, ty 0.39544): ${JSON.stringify(lpVorher)}`,
  `nachher (tx ${J.passung.tx}, ty ${J.passung.ty}): ${JSON.stringify(lpNachher)}`,
  '(Deckung < 1, weil Lageplan und Grundriss verschiedene Zeichnungen in verschiedenem Maßstab sind; entscheidend ist der Versatz 0.)',
].join('\n');
fs.appendFileSync(`${FB}/grundriss-versatz.txt`, txt2 + '\n');
console.log(txt2);
