// Versatz zweier Ebenen messen: dunkle Linien als Maske, beste Verschiebung (dx,dy) per Überdeckung
const sharp = require('../.tools/node_modules/sharp');
async function maske(f, w) {
  const { data, info } = await sharp(f).flatten({ background: '#fff' }).greyscale().resize(w).raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(data.length); for (let i = 0; i < data.length; i++) m[i] = data[i] < 140 ? 1 : 0;
  return { m, w: info.width, h: info.height };
}
async function versatz(a, b, w = 950, r = 30) {
  const A = await maske(a, w), B = await maske(b, w);
  let best = [0, 0, -1], null0 = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    let s = 0;
    for (let y = r; y < A.h - r; y += 1) { const ya = y * A.w, yb = (y + dy) * B.w; for (let x = r; x < A.w - r; x++) if (A.m[ya + x] && B.m[yb + x + dx]) s++; }
    if (dx === 0 && dy === 0) null0 = s;
    if (s > best[2]) best = [dx, dy, s];
  }
  let na = 0; for (const v of A.m) na += v;
  const f = 3784 / w;
  return { dx: best[0], dy: best[1], dxOrig: +(best[0] * f).toFixed(1), dyOrig: +(best[1] * f).toFixed(1), deckung0: +(null0 / na).toFixed(3), deckungBest: +(best[2] / na).toFixed(3) };
}
module.exports = { versatz, maske };
if (require.main === module) versatz(process.argv[2], process.argv[3], +(process.argv[4] || 950)).then((r) => console.log(JSON.stringify(r)));
