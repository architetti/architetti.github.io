// Runde 6h: Geometrie-Hilfen für die Pfeil-Vektoren (aus scripts/ww-pfeile-vektor.mjs übernommen, dort unverändert,
// damit der freigegebene Testplan 1:500 Erschließung gleich bleibt).
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const len = (a) => Math.hypot(a[0], a[1]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const f1 = (v) => +v.toFixed(1);
export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const stuetzen = (pkte, i) => {
  const p0 = pkte[i - 1] ?? sub(mul(pkte[0], 2), pkte[1]), p1 = pkte[i], p2 = pkte[i + 1], p3 = pkte[i + 2] ?? sub(mul(pkte[i + 1], 2), pkte[i]);
  return [p1, add(p1, mul(sub(p2, p0), 1 / 6)), sub(p2, mul(sub(p3, p1), 1 / 6)), p2];
};

/** Catmull-Rom durch die Punkte → SVG-Pfad aus kubischen Béziers */
export function pfadDurch(pkte) {
  if (pkte.length === 2) return `M${f1(pkte[0][0])} ${f1(pkte[0][1])}L${f1(pkte[1][0])} ${f1(pkte[1][1])}`;
  let d = `M${f1(pkte[0][0])} ${f1(pkte[0][1])}`;
  for (let i = 0; i < pkte.length - 1; i++) { const [, c1, c2, p2] = stuetzen(pkte, i); d += `C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`; }
  return d;
}
/** dieselbe Kurve fein abgetastet (für Bogenlänge und Projektion) */
export function abtasten(pkte, schritte = 24) {
  if (pkte.length === 2) { const a = []; for (let i = 0; i <= 200; i++) a.push(add(pkte[0], mul(sub(pkte[1], pkte[0]), i / 200))); return a; }
  const a = [pkte[0]];
  for (let i = 0; i < pkte.length - 1; i++) {
    const [p1, c1, c2, p2] = stuetzen(pkte, i);
    for (let s = 1; s <= schritte; s++) { const t = s / schritte, u = 1 - t;
      a.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]); }
  }
  return a;
}
export function bogen(a) { const s = [0]; for (let i = 1; i < a.length; i++) s.push(s[i - 1] + len(sub(a[i], a[i - 1]))); return s; }
export function projektion(a, s, p) { let best = 0, bd = 1e18; for (let i = 0; i < a.length; i++) { const d = (a[i][0] - p[0]) ** 2 + (a[i][1] - p[1]) ** 2; if (d < bd) { bd = d; best = i; } } return s[best]; }

/** Strichmuster entlang einer Kurve: Takt P (Ausgleichsgerade über die Strichmitten), Lage u0 des ersten Strichs */
export function muster(a, s, alle) {
  const med = median(alle.map((t) => t.n ?? 0));
  const striche = alle.filter((t) => !med || (t.n ?? 0) >= 0.85 * med);
  const u = striche.map((t) => projektion(a, s, [t.cx, t.cy])).sort((x, y) => x - y);
  const schritte = []; for (let i = 1; i < u.length; i++) schritte.push(u[i] - u[i - 1]);
  const P0 = median(schritte);
  const k = u.map((x) => Math.round((x - u[0]) / P0));
  const n = u.length, sk = k.reduce((x, y) => x + y, 0), su = u.reduce((x, y) => x + y, 0);
  const skk = k.reduce((x, y) => x + y * y, 0), sku = k.reduce((x, y, i) => x + y * u[i], 0);
  const P = n > 1 && n * skk - sk * sk ? (n * sku - sk * su) / (n * skk - sk * sk) : P0, u0 = (su - P * sk) / n;
  return { P, u0 };
}

/** Umriss eines Pixelteils (Randverfolgung auf dem Eckpunktgitter, geglättet, vereinfacht) → geschlossener Pfad */
export function umriss(teil, w) {
  const W = teil.x1 - teil.x0 + 3, H = teil.y1 - teil.y0 + 3; const g = new Uint8Array(W * H);
  for (const q of teil.px) { const x = q % w - teil.x0 + 1, y = ((q / w) | 0) - teil.y0 + 1; g[y * W + x] = 1; }
  const v = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : g[y * W + x]);
  let sx = -1, sy = -1; for (let i = 0; i < W * H && sx < 0; i++) if (g[i]) { sx = i % W; sy = (i / W) | 0; }
  const pkte = []; let x = sx, y = sy, dir = 0; const dx = [1, 0, -1, 0], dy = [0, 1, 0, -1]; let n = 0;
  do {
    pkte.push([x, y]);
    for (const nd of [(dir + 3) % 4, dir, (dir + 1) % 4, (dir + 2) % 4]) {
      const nx = x + dx[nd], ny = y + dy[nd];
      const rx = nd === 0 ? x : nd === 1 ? x - 1 : nd === 2 ? x - 1 : x, ry = nd === 0 ? y : nd === 1 ? y : nd === 2 ? y - 1 : y - 1;
      const lx = nd === 0 ? x : nd === 1 ? x : nd === 2 ? x - 1 : x - 1, ly = nd === 0 ? y - 1 : nd === 1 ? y : nd === 2 ? y : y - 1;
      if (v(rx, ry) && !v(lx, ly)) { x = nx; y = ny; dir = nd; break; }
    }
  } while (!(x === sx && y === sy) && ++n < 400000);
  const m = pkte.length; const gl = pkte.map((_, i) => { let ax = 0, ay = 0; for (let k = -2; k <= 2; k++) { const q = pkte[(i + k + m) % m]; ax += q[0]; ay += q[1]; } return [ax / 5, ay / 5]; });
  const dp = (a, tol) => { if (a.length < 3) return a; const A = a[0], B = a[a.length - 1]; let im = 0, dm = 0;
    for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((B[0] - A[0]) * (A[1] - a[i][1]) - (A[0] - a[i][0]) * (B[1] - A[1])) / (len(sub(B, A)) || 1); if (d > dm) { dm = d; im = i; } }
    return dm > tol ? [...dp(a.slice(0, im + 1), tol).slice(0, -1), ...dp(a.slice(im), tol)] : [A, B]; };
  let iw = 0, dw = 0; gl.forEach((p, i) => { const dd = len(sub(p, gl[0])); if (dd > dw) { dw = dd; iw = i; } });
  const vereinfacht = [...dp(gl.slice(0, iw + 1), 0.6).slice(0, -1), ...dp([...gl.slice(iw), gl[0]], 0.6)];
  return 'M' + vereinfacht.slice(0, -1).map((p) => `${f1(p[0] + teil.x0 - 1)} ${f1(p[1] + teil.y0 - 1)}`).join('L') + 'Z';
}
