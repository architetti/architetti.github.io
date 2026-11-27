// Versatz je Bildregion (volle Auflösung), Linienmaske = Grauwert < T
const sharp = require('../.tools/node_modules/sharp');
const [fa, fb, T = 225, R = 12] = process.argv.slice(2);
(async () => {
  const lade = async (f) => sharp(f).flatten({ background: '#fff' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const A = await lade(fa), B = await lade(fb);
  const W = A.info.width, H = A.info.height, t = +T, r = +R;
  if (B.info.width !== W || B.info.height !== H) console.log('MASSE VERSCHIEDEN', W, H, B.info.width, B.info.height);
  const zellen = [];
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++) {
    const x0 = Math.floor(gx * W / 3) + r, x1 = Math.floor((gx + 1) * W / 3) - r, y0 = Math.floor(gy * H / 3) + r, y1 = Math.floor((gy + 1) * H / 3) - r;
    let best = [0, 0, -1], s0 = 0, n = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) if (A.data[y * W + x] < t) n++;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      let s = 0;
      for (let y = y0; y < y1; y += 2) { const ya = y * W, yb = (y + dy) * W + dx; for (let x = x0; x < x1; x += 2) if (A.data[ya + x] < t && B.data[yb + x] < t) s++; }
      if (!dx && !dy) s0 = s;
      if (s > best[2]) best = [dx, dy, s];
    }
    zellen.push(`[${gx},${gy}] d=(${best[0]},${best[1]}) Deckung ${n ? (s0 / n).toFixed(2) : '-'}→${n ? (best[2] / n).toFixed(2) : '-'} n=${n}`);
  }
  console.log(zellen.join('\n'));
})();
