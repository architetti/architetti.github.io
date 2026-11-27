// Runde 6k: Konzept-Schnitte 09 und 11 – durchgezogene Pfeile/Strahlen „zeichnen sich selbst“, Wirbel drehen sich,
// Schallwellen laufen nach außen. Verfahren:
//  1. Pfeil-Pixel über die Farbe (je Sorte), retuschiert wie in 6g–6j (fuellen aus ww-pfeile-analyse.mjs).
//  2. Je Teil das Skelett (Guo-Hall, Treppen entfernt, Sporne gekappt) als Graph; eine Spitze = Knoten mit zwei kurzen,
//     nach hinten zeigenden Widerhaken beiderseits des Schafts. Schaft = längster Weg im Rest, endet an der Spitze.
//     Teile, die Decken/Wände unterbrechen (Spiralen, Wärme unter dem Boden), werden vom Schwanz her angehängt.
//  3. Mittellinie geglättet als SVG-Pfad (Strichstärke = Pixel ÷ Länge), Spitze als Umriss der Widerhaken-Pixel.
//     Doppelpfeil: zwei Hälften von der Mitte zu beiden Spitzen.
//  4. „Deckel“: wo eine nachgezeichnete Linie im Original hinter etwas liegt (Decke, Wand, Boden, Fassade), liegt im SVG eine
//     weiße Fläche darüber – das Bild multipliziert darüber (Pfeile unter dem Bild wie Schnitt 10), Decken stehen exakt wie im Original.
//  5. Wirbel (09): Umriss je Wirbel, Drehmitte = Kreisausgleich, Drehsinn = zur Seite der Spitze.
//     Schall (11): Bögen als Umriss für den Ruhezustand + Kreismitte, Radien, Öffnungswinkel für die laufenden Wellen.
//  6. Kontrolle: _feedback/runde6k/<name>_1_original_retusche.png, _2_original_retusche_svg.png (Ruhezustand), _kontrolle.png.
// Aufruf: node --max-old-space-size=10000 scripts/ww-zeichnen.mjs schnitt-09|schnitt-11
import sharp from 'sharp';
import fs from 'node:fs';
import { ARBEIT, ladeRoh, maske, dehnen, teile, fuellen, beschreiben } from './ww-pfeile-analyse.mjs';
import { sub, add, mul, len, norm, f1, median, pfadDurch, bogen, umriss } from './ww-pfeile-geometrie.mjs';
sharp.cache(false);

const orange = (r, g, b) => r > 235 && g > 105 && g < 150 && b < 40;
const flieder = (r, g, b) => r > 125 && r < 180 && Math.abs(r - g) < 6 && b > 245;
const dunkelblau = (r, g, b) => r < 30 && g < 30 && b > 160 && b < 200;
const S = 'src/assets/wohnen-wachsen/schnitte/';
const KONF = {
  'schnitt-09': {
    klassen: [
      { name: 'sonne', art: 'pfeil', test: orange },
      { name: 'luft', art: 'pfeil', test: dunkelblau, nach: [0, -1], luecke: 260 }, // Spiralen in den Schächten
      { name: 'abluft', art: 'pfeil', test: flieder, bereich: (x, y) => y < 1100, nach: [0, -1] },
      { name: 'wirbel', art: 'wirbel', test: flieder, bereich: (x, y) => y >= 1100 },
    ],
  },
  'schnitt-11': {
    klassen: [
      { name: 'sonne', art: 'pfeil', test: orange },
      { name: 'luft', art: 'pfeil', test: flieder }, // Doppelpfeil an der Fassade
      // Wärme: auch die Enden unter dem Bodenstreifen (y 1826–1877 ausgenommen, dort Grau des Bodens)
      { name: 'waerme', art: 'pfeil', test: (r, g, b) => r === 128 && g === 128 && b === 128, bereich: (x, y) => x > 3600 && (y < 1826 || y > 1877), nach: [0, -1], gruppe: 80 },
      { name: 'schall', art: 'schall', test: dunkelblau, bereich: (x) => x > 3500 },
    ],
  },
};
const GRUPPE = 40, SPUR = 14, WIDERHAKEN = 130, LUECKE = 110, VERSATZ = 0.2, STROM = 700;

const name = process.argv[2]; const K = KONF[name]; if (!K) throw new Error('unbekannt: ' + name);
const NUR = process.argv.includes('--nur-analyse');
const roh = await ladeRoh(ARBEIT + name + '-original.png'); const { w, h } = roh;
const xy = (q) => [(q % w) + 0.5, ((q / w) | 0) + 0.5];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], kreuz = (a, b) => a[0] * b[1] - a[1] * b[0];
const hex = (v) => '#' + v.map((c) => c.toString(16).padStart(2, '0')).join('');
const OFF = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

// ---------- Skelett ----------
/** Ausdünnen nach Guo-Hall (Zhang-Suen verkürzte die 45°-Widerhaken an ihrer schrägen Kappe) */
function duennen(g, W, H) {
  for (let geaendert = true; geaendert;) { geaendert = false;
    for (const it of [0, 1]) { const weg = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (!g[p]) continue;
        const P2 = g[p - W], P3 = g[p - W + 1], P4 = g[p + 1], P5 = g[p + W + 1], P6 = g[p + W], P7 = g[p + W - 1], P8 = g[p - 1], P9 = g[p - W - 1];
        const C = (!P2 && (P3 || P4) ? 1 : 0) + (!P4 && (P5 || P6) ? 1 : 0) + (!P6 && (P7 || P8) ? 1 : 0) + (!P8 && (P9 || P2) ? 1 : 0);
        const N1 = (P9 || P2 ? 1 : 0) + (P3 || P4 ? 1 : 0) + (P5 || P6 ? 1 : 0) + (P7 || P8 ? 1 : 0);
        const N2 = (P2 || P3 ? 1 : 0) + (P4 || P5 ? 1 : 0) + (P6 || P7 ? 1 : 0) + (P8 || P9 ? 1 : 0);
        const N = Math.min(N1, N2);
        const m = it === 0 ? ((P6 || P7 || !P9) && P8) : ((P2 || P3 || !P5) && P4);
        if (C === 1 && N >= 2 && N <= 3 && !m) weg.push(p); }
      if (weg.length) { geaendert = true; for (const p of weg) g[p] = 0; } } }
}
const nachbarOff = (g, W, H, p) => { const x = p % W, y = (p / W) | 0; return OFF.filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && g[(y + dy) * W + x + dx]); };
function ringTeile(nb) {
  const gesehen = nb.map(() => false); let c = 0;
  for (let i = 0; i < nb.length; i++) { if (gesehen[i]) continue; c++; const st = [i]; gesehen[i] = true;
    while (st.length) { const a = st.pop(); for (let j = 0; j < nb.length; j++) if (!gesehen[j] && Math.max(Math.abs(nb[a][0] - nb[j][0]), Math.abs(nb[a][1] - nb[j][1])) === 1) { gesehen[j] = true; st.push(j); } } }
  return c;
}
/** Treppenpixel entfernen (8er-Linie ohne L-Ecken), Linienenden bleiben */
function treppen(g, W, H) {
  for (let geaendert = true; geaendert;) { geaendert = false;
    for (let p = 0; p < W * H; p++) {
      if (!g[p]) continue; const nb = nachbarOff(g, W, H, p); if (nb.length < 2 || nb.length > 3) continue;
      // nur echte Treppenecken: zwei achsparallele Nachbarn, die einander diagonal berühren (bei 3 Nachbarn: Ecke eines 2×2-Blocks)
      const achs = nb.filter(([dx, dy]) => dx === 0 || dy === 0);
      if (achs.length !== 2 || achs[0][0] === -achs[1][0] && achs[0][1] === -achs[1][1]) continue;
      if (nb.length === 3 && ringTeile(nb) !== 1) continue;
      g[p] = 0; geaendert = true;
    } }
}
function graph(g, W, H) {
  const N = (p) => { const r = []; const x = p % W, y = (p / W) | 0; for (const [dx, dy] of OFF) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (g[q]) r.push(q); } return r; };
  const pix = []; for (let p = 0; p < W * H; p++) if (g[p]) pix.push(p);
  const grad = new Map(pix.map((p) => [p, N(p).length]));
  const kid = new Map(), knoten = [];
  for (const p of pix) {
    if (grad.get(p) === 2 || kid.has(p)) continue;
    const id = knoten.length, k = { px: [], kanten: [] }; knoten.push(k); const st = [p]; kid.set(p, id);
    while (st.length) { const a = st.pop(); k.px.push(a); for (const q of N(a)) if (grad.get(q) !== 2 && !kid.has(q)) { kid.set(q, id); st.push(q); } }
    k.ende = k.px.length === 1 && grad.get(k.px[0]) <= 1;
    k.pos = mul(k.px.reduce((s, q) => add(s, [(q % W) + 0.5, ((q / W) | 0) + 0.5]), [0, 0]), 1 / k.px.length);
  }
  const kanten = [], besucht = new Set();
  for (let id = 0; id < knoten.length; id++) for (const s of knoten[id].px) for (const q of N(s)) {
    if (kid.has(q) || besucht.has(q)) continue;
    const pfad = [s, q]; besucht.add(q); let prev = s, cur = q, b = -1;
    for (;;) {
      const nx = N(cur).find((r) => r !== prev && !(pfad.length === 2 && kid.get(r) === id && r !== s && false)); if (nx === undefined) break;
      pfad.push(nx); if (kid.has(nx)) { b = kid.get(nx); break; } if (besucht.has(nx)) break; besucht.add(nx); prev = cur; cur = nx;
    }
    let laenge = 0; for (let i = 1; i < pfad.length; i++) laenge += Math.hypot((pfad[i] % W) - (pfad[i - 1] % W), ((pfad[i] / W) | 0) - ((pfad[i - 1] / W) | 0));
    const e = { a: id, b, px: pfad, laenge }; const ei = kanten.length; kanten.push(e); knoten[id].kanten.push(ei); if (b >= 0 && b !== id) knoten[b].kanten.push(ei);
  }
  return { knoten, kanten, kid };
}

// ---------- ein Teil: Schaft + Spitzen ----------
function analysieren(t) {
  const W = t.x1 - t.x0 + 3, H = t.y1 - t.y0 + 3, ox = t.x0 - 1, oy = t.y0 - 1;
  const lok = (q) => (((q / w) | 0) - oy) * W + ((q % w) - ox), glob = (p) => (((p / W) | 0) + oy) * w + ((p % W) + ox);
  const g = new Uint8Array(W * H); for (const q of t.px) g[lok(q)] = 1;
  duennen(g, W, H); treppen(g, W, H);
  let G;
  for (let it = 0; it < 5; it++) {
    G = graph(g, W, H); let weg = false;
    for (const e of G.kanten) {
      if (e.b < 0 || e.a === e.b) continue; const A = G.knoten[e.a], B = G.knoten[e.b];
      const sp = A.ende && B.kanten.length >= 3 ? e.a : B.ende && A.kanten.length >= 3 ? e.b : -1;
      if (sp < 0 || e.laenge >= SPUR) continue;
      for (const p of e.px) if (!G.kid.has(p) || G.kid.get(p) === sp) g[p] = 0; weg = true;
    }
    if (!weg) break; treppen(g, W, H);
  }
  const { knoten: roheKnoten, kanten: roheKanten } = G; if (!roheKanten.length) return null;
  // Verzweigungen, die nur wenige Pixel auseinanderliegen (Spitze: Schaft und Widerhaken treffen sich selten in einem Punkt),
  // zu einem Knoten zusammenfassen
  const uf = roheKnoten.map((_, i) => i), fi = (i) => (uf[i] === i ? i : (uf[i] = fi(uf[i])));
  for (const e of roheKanten) if (e.b >= 0 && e.a !== e.b && !roheKnoten[e.a].ende && !roheKnoten[e.b].ende && e.laenge < 35) uf[fi(e.a)] = fi(e.b);
  const knoten = roheKnoten.map(() => ({ px: [], kanten: [], ende: false, pos: [0, 0] }));
  roheKnoten.forEach((k, i) => { const z = knoten[fi(i)]; z.px.push(...k.px); z.ende = k.ende && fi(i) === i && roheKnoten.filter((_, j) => fi(j) === i).length === 1; });
  knoten.forEach((z) => { if (z.px.length) z.pos = mul(z.px.reduce((s, q) => add(s, [(q % W) + 0.5, ((q / W) | 0) + 0.5]), [0, 0]), 1 / z.px.length); });
  const intern = [];
  const kanten = roheKanten.map((e) => { const a = fi(e.a), b = e.b >= 0 ? fi(e.b) : -1; return { ...e, a, b }; });
  kanten.forEach((e, ei) => { if (e.b >= 0 && e.a === e.b && roheKanten[ei].a !== roheKanten[ei].b) { intern.push(ei); return; } knoten[e.a].kanten.push(ei); if (e.b >= 0 && e.b !== e.a) knoten[e.b].kanten.push(ei); });
  const pt = (p) => [(p % W) + 0.5 + ox, ((p / W) | 0) + 0.5 + oy];
  const anderes = (ei, id) => (kanten[ei].a === id ? kanten[ei].b : kanten[ei].a);
  const vonAus = (ei, id) => (kanten[ei].a === id ? kanten[ei].px : [...kanten[ei].px].reverse());
  const richt = (ei, id) => { const px = vonAus(ei, id); return norm(sub(pt(px[Math.min(px.length - 1, 25)]), add(knoten[id].pos, [ox, oy]))); };
  // Spitzen
  const koepfe = [], haken = new Set();
  knoten.forEach((k, id) => {
    const inc = k.kanten.filter((ei) => kanten[ei].a !== kanten[ei].b && kanten[ei].b >= 0); if (inc.length < 3) return;
    const kand = inc.filter((ei) => { const o = anderes(ei, id); return knoten[o].ende && kanten[ei].laenge <= WIDERHAKEN; }).sort((a, b) => kanten[a].laenge - kanten[b].laenge);
    if (kand.length < 2) return;
    for (let i = 0; i < kand.length; i++) for (let j = i + 1; j < kand.length; j++) {
      const b1 = kand[i], b2 = kand[j]; if (kanten[b2].laenge > 3 * kanten[b1].laenge + 10) continue;
      const rest = inc.filter((x) => x !== b1 && x !== b2).sort((a, b) => kanten[b].laenge - kanten[a].laenge); if (!rest.length) continue;
      const rs = richt(rest[0], id), r1 = richt(b1, id), r2 = richt(b2, id);
      if (dot(rs, r1) < 0.25 || dot(rs, r2) < 0.25 || kreuz(rs, r1) * kreuz(rs, r2) >= 0) continue;
      koepfe.push({ id, haken: [b1, b2] }); haken.add(b1); haken.add(b2); return;
    }
  });
  // Schaft = längster Weg ohne Widerhaken (bei Spitzen: ab einer Spitze; bei zwei Spitzen: von Spitze zu Spitze)
  const nutzbar = kanten.map((e, i) => !haken.has(i) && e.b >= 0 && !(e.a === e.b && e.laenge < 8));
  const kopfIds = koepfe.map((k) => k.id);
  const grad = knoten.map((k) => k.kanten.filter((ei) => nutzbar[ei]).length);
  const starts = kopfIds.length ? kopfIds : knoten.map((_, i) => i).filter((i) => grad[i] === 1);
  let best = { wert: -1, folge: [] };
  const benutzt = new Set();
  const dfs = (id, start, laenge, folge) => {
    const wert = laenge + (kopfIds.length === 2 && id !== start && kopfIds.includes(id) ? 1e6 : 0);
    if (wert > best.wert) best = { wert, folge: [...folge], start };
    for (const ei of knoten[id].kanten) { if (!nutzbar[ei] || benutzt.has(ei)) continue; benutzt.add(ei); folge.push([ei, id]); dfs(anderes(ei, id), start, laenge + kanten[ei].laenge, folge); folge.pop(); benutzt.delete(ei); }
  };
  for (const s of starts) dfs(s, s, 0, []);
  if (!best.folge.length) return null;
  const pfad = []; for (const [ei, id] of best.folge) { const px = vonAus(ei, id); for (let i = pfad.length ? 1 : 0; i < px.length; i++) pfad.push(px[i]); }
  let poly = pfad.map(pt);
  const endId = anderes(best.folge.at(-1)[0], best.folge.at(-1)[1]);
  const kopfAnfang = kopfIds.includes(best.start), kopfEnde = kopfIds.includes(endId);
  if (kopfAnfang && !kopfEnde) poly.reverse(); // Schaft endet an der Spitze
  // Pixel zu Spitze (Widerhaken + Spitzenknoten) oder Schaft: nächstes Skelettpixel, Breitensuche im Teil
  const lbl = new Int8Array(W * H).fill(-1), q = [];
  const kopfVon = new Map(); koepfe.forEach((k, i) => { for (const ei of k.haken) for (const p of kanten[ei].px) kopfVon.set(p, i); for (const p of knoten[k.id].px) kopfVon.set(p, i); for (const ei of intern) if (kanten[ei].a === k.id) for (const p of kanten[ei].px) kopfVon.set(p, i); });
  for (let p = 0; p < W * H; p++) if (g[p]) { lbl[p] = kopfVon.has(p) ? kopfVon.get(p) + 1 : 0; q.push(p); }
  const voll = new Uint8Array(W * H); for (const qq of t.px) voll[lok(qq)] = 1;
  for (let i = 0; i < q.length; i++) { const p = q[i], x = p % W, y = (p / W) | 0; for (const [dx, dy] of OFF) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const r = yy * W + xx; if (voll[r] && lbl[r] < 0) { lbl[r] = lbl[p]; q.push(r); } } }
  const kopfPx = koepfe.map(() => []); let schaftN = 0;
  for (let p = 0; p < W * H; p++) { if (!voll[p] || lbl[p] < 0) continue; if (lbl[p] === 0) schaftN++; else kopfPx[lbl[p] - 1].push(glob(p)); }
  const kopfPos = koepfe.map((k) => add(knoten[k.id].pos, [ox, oy]));
  // Reihenfolge der Spitzen: [an poly-Ende, an poly-Anfang]
  const sortiert = koepfe.map((_, i) => i).sort((a, b) => len(sub(kopfPos[a], poly.at(-1))) - len(sub(kopfPos[b], poly.at(-1))));
  return { poly, koepfe: sortiert.map((i) => ({ pos: kopfPos[i], px: kopfPx[i] })), schaftN, laenge: bogen(poly).at(-1) };
}

function komponenten(px) {
  const set = new Set(px), aus = [];
  for (const s of px) { if (!set.has(s)) continue; set.delete(s); const st = [s], k = [];
    while (st.length) { const a = st.pop(); k.push(a); const x = a % w, y = (a / w) | 0; for (const [dx, dy] of OFF) { const r = (y + dy) * w + x + dx; if (set.has(r)) { set.delete(r); st.push(r); } } }
    aus.push(k); }
  return aus;
}
const umrisse = (px) => komponenten(px).filter((k) => k.length >= 3).map((k) => umriss(beschreiben(k, w, 0), w));
function glatt(poly, schritt = 6) {
  const s = bogen(poly), L = s.at(-1), n = Math.max(1, Math.round(L / schritt)), pts = []; let j = 0;
  for (let i = 0; i <= n; i++) { const t = (L * i) / n; while (j < s.length - 2 && s[j + 1] < t) j++; const u = Math.min(1, Math.max(0, (t - s[j]) / (s[j + 1] - s[j] || 1))); pts.push(add(poly[j], mul(sub(poly[j + 1], poly[j]), u))); }
  return pts.map((p, i) => { if (i < 2 || i > pts.length - 3) return p; let ax = 0, ay = 0; for (let k = -2; k <= 2; k++) { ax += pts[i + k][0]; ay += pts[i + k][1]; } return [ax / 5, ay / 5]; });
}
function kreis(px) { // Kreisausgleich nach Kåsa (zentriert)
  const P = px.map(xy); const mx = P.reduce((s, p) => s + p[0], 0) / P.length, my = P.reduce((s, p) => s + p[1], 0) / P.length;
  let Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0, Sx = 0, Sy = 0; const n = P.length;
  for (const [X, Y] of P) { const x = X - mx, y = Y - my, z = x * x + y * y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z; Sx += x; Sy += y; }
  const M = [[Sxx, Sxy, Sx], [Sxy, Syy, Sy], [Sx, Sy, n]], r = [-Sxz, -Syz, -Sz];
  const det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  const D0 = det(M), sp = (k) => M.map((z, i) => z.map((v, j) => (j === k ? r[i] : v)));
  const D = det(sp(0)) / D0, E = det(sp(1)) / D0, F = det(sp(2)) / D0;
  const cx = -D / 2, cy = -E / 2; return { cx: cx + mx, cy: cy + my, r: Math.sqrt(cx * cx + cy * cy - F) };
}
const modusFarbe = (px) => { const m = new Map(); for (const q of px) { const k = roh.d[q * 3] + ',' + roh.d[q * 3 + 1] + ',' + roh.d[q * 3 + 2]; m.set(k, (m.get(k) || 0) + 1); } return hex([...m].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)); };

// ---------- Sorten ----------
const alleMaske = new Uint8Array(w * h), kreisMaske = new Uint8Array(w * h);
const pfeile = [], wirbel = [], bericht = []; let schall = null;
for (const kl of K.klassen) {
  const m = maske(roh, kl.test);
  if (kl.bereich) for (let p = 0; p < w * h; p++) if (m[p] && !kl.bereich(p % w, (p / w) | 0)) m[p] = 0;
  // Für die Analyse feine Linien über dem Pfeil (1–3 px) überbrücken: Schließen mit r = 2 (Retusche nur echte Pixel)
  const zu = kl.art === 'pfeil' ? (() => { const d = dehnen(m, w, h, 2), n = new Uint8Array(w * h); for (let p = 0; p < w * h; p++) n[p] = d[p] ? 0 : 1; const e = dehnen(n, w, h, 2); for (let p = 0; p < w * h; p++) n[p] = e[p] ? 0 : 1; for (let p = 0; p < w * h; p++) if (m[p]) n[p] = 1; return n; })() : m;
  const { teile: tl } = teile(zu, w, h, 6);
  const farbe = modusFarbe(tl.flatMap((t) => t.px).filter((q) => m[q]));

  if (kl.art === 'schall') {
    const br = (t) => t.x1 - t.x0 + 1, ho = (t) => t.y1 - t.y0 + 1;
    const kr = tl.filter((t) => br(t) / ho(t) > 0.7 && br(t) / ho(t) < 1.4).sort((a, b) => b.n - a.n)[0];
    for (const q of kr.px) kreisMaske[q] = 1;
    const boegen = tl.filter((t) => t !== kr && t.x1 < kr.x0 && t.n > 40);
    for (const t of boegen) for (const q of t.px) alleMaske[q] = 1;
    const fits = boegen.filter((t) => t.n > 200).map((t) => kreis(t.px));
    const cx = median(fits.map((f) => f.cx)), cy = median(fits.map((f) => f.cy));
    const info = boegen.map((t) => { const P = t.px.map(xy); const r = P.reduce((s, p) => s + len(sub(p, [cx, cy])), 0) / P.length;
      const mitte = norm(P.reduce((s, p) => add(s, norm(sub(p, [cx, cy]))), [0, 0]));
      const halb = Math.max(...P.map((p) => { const v = norm(sub(p, [cx, cy])); return Math.abs(Math.atan2(kreuz(mitte, v), dot(mitte, v))); })) * 180 / Math.PI;
      return { t, r, mitte, halb }; }).sort((a, b) => a.r - b.r);
    const ganz = info.filter((i) => i.t.n > 200);
    const mitte = norm(ganz.reduce((s, i) => add(s, i.mitte), [0, 0])), halb = median(ganz.map((i) => i.halb));
    const b = median(ganz.map((i) => i.t.n / (i.r * 2 * halb * Math.PI / 180)));
    const rmin = info[0].r, rmax = info.at(-1).r;
    schall = { cx: f1(cx), cy: f1(cy), r0: f1(0.7 * rmin), r1: f1(rmax), b: f1(b), farbe, mitte: f1(Math.atan2(mitte[1], mitte[0]) * 180 / Math.PI), halb: f1(halb), ruhe: boegen.flatMap((t) => umrisse(t.px)) };
    bericht.push(`schall: Mitte (${Math.round(cx)},${Math.round(cy)}), Bögen ${boegen.length} (Radien ${info.map((i) => Math.round(i.r)).join(', ')}), Öffnung ±${halb.toFixed(0)}° um ${schall.mitte}°, Breite ${b.toFixed(1)}, Welle r ${schall.r0}→${schall.r1}; Kreispfeil (${Math.round(kr.cx)},${Math.round(kr.cy)}) steht`);
    continue;
  }
  for (let p = 0; p < w * h; p++) if (m[p]) alleMaske[p] = 1;
  const { lab } = teile(dehnen(m, w, h, (kl.art === 'wirbel' ? 12 : kl.gruppe ?? GRUPPE) / 2), w, h, 1);
  const nachLab = new Map(); for (const t of tl) { const l = lab[t.px[0]]; if (!nachLab.has(l)) nachLab.set(l, []); nachLab.get(l).push(t); }
  const gruppen = [...nachLab.values()];

  if (kl.art === 'wirbel') {
    gruppen.forEach((gr, i) => {
      const px = gr.flatMap((t) => t.px); const k = kreis(px);
      const bins = new Array(36).fill(0), aussen = new Array(36).fill(0);
      for (const q of px) { const p = xy(q), v = sub(p, [k.cx, k.cy]); const a = ((Math.atan2(v[1], v[0]) * 180 / Math.PI) + 360) % 360; const bi = Math.floor(a / 10) % 36; bins[bi]++; if (Math.abs(len(v) - k.r) > Math.max(4, 0.22 * k.r)) aussen[bi]++; }
      // größte Lücke (leere Fächer) → Enden des Bogens
      let bl = 0, bs = 0; for (let s = 0; s < 36; s++) { let l = 0; while (l < 36 && bins[(s + l) % 36] <= 1) l++; if (l > bl) { bl = l; bs = s; } }
      const endePlus = (bs + 35) % 36, endeMinus = (bs + bl) % 36; // Bogen läuft von endeMinus (steigend) bis endePlus
      const masse = (e, r) => { let s = 0; for (let d = 0; d < 5; d++) s += aussen[(e + r * d + 36) % 36]; return s; };
      const dir = masse(endePlus, -1) >= masse(endeMinus, 1) ? 1 : -1;
      wirbel.push({ d: gr.flatMap((t) => umrisse(t.px)).join(''), farbe, cx: f1(k.cx), cy: f1(k.cy), dir, v: f1(((i * 0.37) % 1.5)) });
      bericht.push(`wirbel ${i}: (${Math.round(k.cx)},${Math.round(k.cy)}) r ${k.r.toFixed(0)}, Lücke ${bl * 10}°, ${dir > 0 ? 'im' : 'gegen den'} Uhrzeigersinn`);
    });
    continue;
  }

  // Pfeile
  const nachher = [], restOhne = [];
  for (const gr of gruppen) {
    const A = gr.map(analysieren).filter((a) => a && a.poly.length > 1);
    const mit = A.filter((a) => a.koepfe.length), ohne = A.filter((a) => !a.koepfe.length);
    const pf = mit.map((a) => ({ poly: a.poly, koepfe: a.koepfe, doppel: a.koepfe.length >= 2, schaftN: a.schaftN, laenge: a.laenge }));
    nachher.push(...pf); restOhne.push(...ohne);
  }
  {
    const pf = nachher, ohne = restOhne;
    // unterbrochene Stücke (Decken, Wände, Boden) vom Schwanz her anhängen – auch über Gruppen hinweg
    for (;;) {
      let best = null, bd = kl.luecke ?? LUECKE;
      for (const p of pf) { if (p.doppel) continue; const tail = p.poly[0];
        for (const o of ohne) for (const seite of [0, 1]) { const e = seite ? o.poly.at(-1) : o.poly[0]; const d = len(sub(e, tail)); if (d < bd) { bd = d; best = [p, o, seite]; } } }
      if (!best) break; const [p, o, seite] = best;
      p.poly = [...(seite ? o.poly : [...o.poly].reverse()), ...p.poly]; p.schaftN += o.schaftN; p.laenge += o.laenge + bd; ohne.splice(ohne.indexOf(o), 1); p.stuecke = (p.stuecke ?? 1) + 1;
    }
    for (const o of ohne) { bericht.push(`${kl.name}: Stück ohne Spitze und ohne Anschluss bei (${Math.round(o.poly[0][0])},${Math.round(o.poly[0][1])}), Länge ${o.laenge.toFixed(0)} – eigene Linie`); pf.push({ poly: o.poly, koepfe: [], doppel: false, schaftN: o.schaftN, laenge: o.laenge }); }
  }
  const b = median(nachher.map((p) => p.schaftN / Math.max(1, p.laenge))) * 0.95; // geschlossene Lücken zählen mit
  for (const p of nachher) {
    if (!p.koepfe.length && kl.nach && dot(sub(p.poly.at(-1), p.poly[0]), kl.nach) < 0) p.poly.reverse();
    const kd = p.koepfe.map((k) => umrisse(k.px));
    if (p.doppel) {
      const s = bogen(p.poly), mi = s.findIndex((x) => x >= s.at(-1) / 2);
      const a = p.poly.slice(mi), z = p.poly.slice(0, mi + 1).reverse();
      pfeile.push({ klasse: kl.name, poly: a, kopf: kd[0], farbe, b, schwanz: p.poly[mi], spitze: a.at(-1) });
      pfeile.push({ klasse: kl.name, poly: z, kopf: kd[1] ?? [], farbe, b, schwanz: p.poly[mi], spitze: z.at(-1), zwilling: true });
      bericht.push(`${kl.name}: Doppelpfeil (${Math.round(a.at(-1)[0])},${Math.round(a.at(-1)[1])})↔(${Math.round(z.at(-1)[0])},${Math.round(z.at(-1)[1])}), von der Mitte nach außen`);
    } else {
      pfeile.push({ klasse: kl.name, poly: p.poly, kopf: kd[0] ?? [], farbe, b, schwanz: p.poly[0], spitze: p.poly.at(-1) });
      bericht.push(`${kl.name}: (${Math.round(p.poly[0][0])},${Math.round(p.poly[0][1])})→(${Math.round(p.poly.at(-1)[0])},${Math.round(p.poly.at(-1)[1])}), Länge ${p.laenge.toFixed(0)}${p.stuecke ? `, ${p.stuecke} Stücke` : ''}${p.koepfe.length ? '' : ', OHNE Spitze'}`);
    }
  }
  console.log(`${kl.name}: ${nachher.length} Pfeile, Farbe ${farbe}, Strich ${b.toFixed(1)}`);
}

// Versatz: Pfeile einer Sorte, deren Schwänze nah beieinander liegen (< STROM), bilden einen Strom; Start je 0,2 s versetzt
const klassen = [...new Set(pfeile.map((p) => p.klasse))];
for (const k of klassen) {
  const ps = pfeile.filter((p) => p.klasse === k && !p.zwilling); const grp = ps.map((_, i) => i);
  const find = (i) => (grp[i] === i ? i : (grp[i] = find(grp[i])));
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (len(sub(ps[i].schwanz, ps[j].schwanz)) < STROM) grp[find(i)] = find(j);
  const stroeme = new Map(); ps.forEach((p, i) => { const r = find(i); if (!stroeme.has(r)) stroeme.set(r, []); stroeme.get(r).push(p); });
  for (const st of stroeme.values()) {
    const fl = norm(st.reduce((s, p) => add(s, norm(sub(p.spitze, p.schwanz))), [0, 0]));
    st.sort((a, b) => { const d = dot(a.schwanz, fl) - dot(b.schwanz, fl); return Math.abs(d) > 20 ? d : a.schwanz[0] - b.schwanz[0]; });
    st.forEach((p, i) => { p.v = f1(i * VERSATZ); });
  }
}
for (const p of pfeile) if (p.zwilling) p.v = pfeile.find((q) => !q.zwilling && q.schwanz === p.schwanz).v;
const daten = {
  quelle: `${name} (Rasterbild ${w}×${h}), scripts/ww-zeichnen.mjs`, viewBox: `0 0 ${w} ${h}`,
  pfeile: pfeile.map((p) => ({ d: pfadDurch(glatt(p.poly)), farbe: p.farbe, b: f1(p.b), kopf: p.kopf, v: p.v })),
  wirbel, schall, deckel: '',
};
bericht.forEach((z) => console.log('  ' + z));
if (NUR) process.exit(0);

// ---------- Deckel: wo die Linie im Original verdeckt ist ----------
const strichSvg = (extra, farbe = '#000') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${daten.viewBox}" width="${w}" height="${h}">` +
  daten.pfeile.map((p) => `<path d="${p.d}" fill="none" stroke="${farbe}" stroke-width="${p.b + extra}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') +
  (schall && extra ? (() => { const s = schall, a0 = (s.mitte - s.halb - 3) * Math.PI / 180, a1 = (s.mitte + s.halb + 3) * Math.PI / 180, ri = s.r0 - s.b - 2, ra = s.r1 + s.b + 2;
    const P = (r, a) => `${f1(s.cx + r * Math.cos(a))} ${f1(s.cy + r * Math.sin(a))}`;
    return `<path d="M${P(ra, a0)}A${ra} ${ra} 0 0 1 ${P(ra, a1)}L${P(ri, a1)}A${ri} ${ri} 0 0 0 ${P(ri, a0)}Z" fill="#000"/>`; })() : '') + '</svg>';
const kor = await sharp(Buffer.from(strichSvg(6))).flatten({ background: '#fff' }).greyscale().raw().toBuffer();
const frei = dehnen(alleMaske, w, h, 2), kreisFrei = dehnen(kreisMaske, w, h, 3), dm = new Uint8Array(w * h);
for (let p = 0, i = 0; p < w * h; p++, i += 3) if (kor[p] < 128 && !frei[p] && !kreisFrei[p] && roh.d[i] + roh.d[i + 1] + roh.d[i + 2] < 3 * 240) dm[p] = 1;
const { teile: dt } = teile(dm, w, h, 3);
daten.deckel = dt.map((t) => umriss(t, w)).join('');
fs.writeFileSync(`src/data/ww-zeichnen-${name}.json`, JSON.stringify(daten));

// ---------- Retusche ----------
const { d: ret, gefuellt, notfall } = fuellen(roh, dehnen(alleMaske, w, h, 1));
console.log('Retusche:', gefuellt, 'Pixel gefüllt, ohne Spanne', notfall, '· Deckel', dt.length);
await sharp(ret, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(S + `${name}-ohne-pfeile.jpg`);

// ---------- Kontrolle (Ruhezustand: Linien ganz, Spitzen, Wirbel, Schallbögen, Deckel) ----------
const ruheSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${daten.viewBox}" width="${w}" height="${h}">` +
  daten.pfeile.map((p) => `<path d="${p.d}" fill="none" stroke="${p.farbe}" stroke-width="${p.b}" stroke-linecap="round" stroke-linejoin="round"/>` + p.kopf.map((k) => `<path d="${k}" fill="${p.farbe}"/>`).join('')).join('') +
  wirbel.map((v) => `<path d="${v.d}" fill="${v.farbe}"/>`).join('') + (schall ? schall.ruhe.map((d) => `<path d="${d}" fill="${schall.farbe}"/>`).join('') : '') +
  `<path d="${daten.deckel}" fill="#fff"/></svg>`;
const zusammen = await sharp({ create: { width: w, height: h, channels: 3, background: '#ffffff' } })
  .composite([{ input: Buffer.from(ruheSvg) }, { input: ret, raw: { width: w, height: h, channels: 3 }, blend: 'multiply' }]).removeAlpha().raw().toBuffer();
const FB = '_feedback/runde6k'; fs.mkdirSync(FB, { recursive: true });
const differenz = async (bild, datei) => {
  const diff = Buffer.alloc(w * h); let stark = 0;
  for (let p = 0, i = 0; p < w * h; p++, i += 3) { const dd = Math.abs(roh.d[i] - bild[i]) + Math.abs(roh.d[i + 1] - bild[i + 1]) + Math.abs(roh.d[i + 2] - bild[i + 2]); if (dd > 150) stark++; diff[p] = 255 - Math.min(255, dd); }
  await sharp(diff, { raw: { width: w, height: h, channels: 1 } }).resize(2400).png().toFile(datei);
  return stark;
};
await differenz(ret, `${FB}/${name}_1_original_retusche.png`);
const stark = await differenz(zusammen, `${FB}/${name}_2_original_retusche_svg.png`);
const pruef = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${daten.viewBox}" width="${w}" height="${h}">` +
  daten.pfeile.map((p, i) => `<path d="${p.d}" fill="none" stroke="#f0f" stroke-width="4"/>` + p.kopf.map((k) => `<path d="${k}" fill="#f00"/>`).join('') + `<circle cx="${pfeile[i].schwanz[0]}" cy="${pfeile[i].schwanz[1]}" r="9" fill="#0a0"/><text x="${pfeile[i].schwanz[0] + 12}" y="${pfeile[i].schwanz[1]}" font-size="34" fill="#0a0">${p.v}</text>`).join('') +
  wirbel.map((v) => `<path d="${v.d}" fill="#f0f"/><circle cx="${v.cx}" cy="${v.cy}" r="5" fill="#0a0"/><text x="${v.cx + 8}" y="${v.cy}" font-size="34" fill="#0a0">${v.dir > 0 ? '↻' : '↺'}</text>`).join('') +
  `<path d="${daten.deckel}" fill="#0cf" fill-opacity="0.6"/></svg>`;
await sharp(await sharp(ret, { raw: { width: w, height: h, channels: 3 } }).composite([{ input: Buffer.from(pruef) }]).png().toBuffer()).resize(2400).png().toFile(`${FB}/${name}_kontrolle.png`);
console.log(`Pfeile ${daten.pfeile.length}, Wirbel ${wirbel.length}, Schall ${schall ? 'ja' : 'nein'}, stark abweichend ${stark} von ${w * h} (${((stark / (w * h)) * 100).toFixed(3)} %)`);
