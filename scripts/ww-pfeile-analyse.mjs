// Runde 6g: Pfeile im Original-Rasterbild finden (über die Farbe) und als zusammenhängende Teile beschreiben.
// Gemeinsame Hilfen für scripts/ww-pfeile-retusche.mjs und scripts/ww-pfeile-vektor.mjs.
import sharp from 'sharp';
import fs from 'node:fs';
sharp.cache(false);

export const ARBEIT = 'inhalte/projekte/wohnen-wachsen/Große Datei/arbeit/';

export async function ladeRoh(datei) {
  const { data, info } = await sharp(fs.readFileSync(datei)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}

// Pfeilfarben im Plan (gemessen): Rot 255/0/0 (gepunktet), Lachs 255/115/115 (Querpfeile), Hellgrün 0/192/0 (Wellen),
// Dunkelgrün 0/104/0 (Diagonale). Grundstücksgrün 205/230/205 ist KEIN Pfeil (Abstand Grün–Rot nur ~25).
export const KLASSEN = {
  rot: (r, g, b) => r > 190 && g < 90 && b < 90,
  lachs: (r, g, b) => r > 200 && g >= 90 && g < 170 && b >= 90 && b < 170 && Math.abs(g - b) < 30,
  hellgruen: (r, g, b) => g > 140 && r < 110 && b < 110 && g - r > 70,
  dunkelgruen: (r, g, b) => g >= 60 && g <= 140 && r < 60 && b < 60,
};
export const FARBE = { rot: '#ff0000', lachs: '#ff7373', hellgruen: '#00c000', dunkelgruen: '#006800' };

// Alles, was nach Pfeil aussieht, inkl. Kantenglättung: deutlich rötlich oder deutlich grün (stärker als die Grundstücksfläche)
export const getoent = (r, g, b) => (r - g > 30 && r - b > 30) || (g - r > 36 && g - b > 36);

export function maske(roh, test) {
  const { d, w, h } = roh; const m = new Uint8Array(w * h);
  for (let i = 0, p = 0; p < w * h; i += 3, p++) if (test(d[i], d[i + 1], d[i + 2])) m[p] = 1;
  return m;
}

/** quadratische Ausdehnung um r Pixel (zwei Durchläufe) */
export function dehnen(m, w, h, r) {
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let letzte = -1e9; const o = y * w;
    for (let x = 0; x < w; x++) { if (m[o + x]) letzte = x; if (x - letzte <= r) a[o + x] = 1; }
    letzte = 1e9; for (let x = w - 1; x >= 0; x--) { if (m[o + x]) letzte = x; if (letzte - x <= r) a[o + x] = 1; } }
  for (let x = 0; x < w; x++) { let letzte = -1e9;
    for (let y = 0; y < h; y++) { if (a[y * w + x]) letzte = y; if (y - letzte <= r) b[y * w + x] = 1; }
    letzte = 1e9; for (let y = h - 1; y >= 0; y--) { if (a[y * w + x]) letzte = y; if (letzte - y <= r) b[y * w + x] = 1; } }
  return b;
}

/**
 * Runde 6h: Auffüllen wie in scripts/ww-pfeile-retusche.mjs (dort für den Testplan unverändert): je Maskenpixel die kürzere
 * Spanne (waagerecht/senkrecht) zwischen unmaskierten Nachbarn, linear; bei stark verschiedenen Randfarben die hellere Seite.
 */
export function fuellen(roh, m, MAX = 260) {
  const { w, h } = roh; const d = Buffer.from(roh.d);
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
    const unterschied = Math.abs(roh.d[a] - roh.d[b]) + Math.abs(roh.d[a + 1] - roh.d[b + 1]) + Math.abs(roh.d[a + 2] - roh.d[b + 2]);
    const hell = roh.d[a] + roh.d[a + 1] + roh.d[a + 2] >= roh.d[b] + roh.d[b + 1] + roh.d[b + 2] ? a : b;
    for (let k = 0; k < 3; k++) d[q + k] = unterschied > 45 ? roh.d[hell + k] : Math.round(roh.d[a + k] * (1 - t) + roh.d[b + k] * t);
    gefuellt++;
  }
  return { d, gefuellt, notfall };
}

/** zusammenhängende Teile (8er-Nachbarschaft) mit Pixelliste */
export function teile(m, w, h, minFlaeche = 4) {
  const lab = new Int32Array(w * h); const aus = []; const stapel = new Int32Array(w * h);
  for (let p = 0; p < w * h; p++) {
    if (!m[p] || lab[p]) continue;
    const id = aus.length + 1; let n = 0, k = 0; stapel[n++] = p; lab[p] = id; const px = [];
    while (n) { const q = stapel[--n]; px.push(q); k++; const x = q % w, y = (q / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const r = yy * w + xx; if (m[r] && !lab[r]) { lab[r] = id; stapel[n++] = r; } } }
    if (k >= minFlaeche) aus.push(beschreiben(px, w, id)); else aus.push(null);
  }
  return { teile: aus.filter(Boolean), lab };
}

export function beschreiben(px, w, id) {
  let sx = 0, sy = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const q of px) { const x = q % w, y = (q / w) | 0; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const n = px.length, cx = sx / n, cy = sy / n;
  let xx = 0, yy = 0, xy = 0;
  for (const q of px) { const x = q % w - cx, y = ((q / w) | 0) - cy; xx += x * x; yy += y * y; xy += x * y; }
  xx /= n; yy /= n; xy /= n;
  const t = (xx + yy) / 2, dd = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
  const l1 = t + dd, l2 = Math.max(t - dd, 0);
  const winkel = 0.5 * Math.atan2(2 * xy, xx - yy);
  // Länge und Breite eines gleichmäßigen Strichs aus den Trägheitsmomenten (Rechteck: l = √(12 λ))
  return { id, n, cx, cy, x0, y0, x1, y1, winkel, laenge: Math.sqrt(12 * l1), breite: Math.sqrt(12 * l2), px };
}
