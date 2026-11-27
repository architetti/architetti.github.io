// Runde 6g: Pfeile von 1:500 Erschließung als Vektoren nachzeichnen (aus dem Original-Rasterbild in voller Auflösung).
// Linien (Striche/Punkte, die sich bewegen): ein Pfad je Pfeil durch die Mitten der Striche (Catmull-Rom → kubische Bézier),
// Strichmuster (Länge, Takt, Phase) aus dem Bild gemessen. Pfeilspitzen (stehen still): Umriss des Pixelteils nachgezogen
// (Marching Squares + Vereinfachung), als gefüllte Fläche – damit exakt wie im Original.
// Ausgabe: src/data/ww-pfeile-500-erschliessung.json (viewBox, Linien, Spitzen) und das Kontroll-Differenzbild
// Original ↔ Retusche + SVG nach _feedback/runde6g/2_differenz_original_vektor.png.
// Aufruf: node --max-old-space-size=8000 scripts/ww-pfeile-vektor.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import { ARBEIT, ladeRoh, KLASSEN, FARBE, maske, teile } from './ww-pfeile-analyse.mjs';
sharp.cache(false);

const NAME = '500-erschliessung';
const roh = await ladeRoh(ARBEIT + NAME + '-original.png');
const { w, h } = roh;

// ---------- Geometrie-Helfer ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const f1 = (v) => +v.toFixed(1);

/** Catmull-Rom (zentripetal genug für gleichmäßige Abstände) → SVG-Pfad aus kubischen Béziers */
function pfadDurch(pkte) {
  if (pkte.length === 2) return `M${f1(pkte[0][0])} ${f1(pkte[0][1])}L${f1(pkte[1][0])} ${f1(pkte[1][1])}`;
  let d = `M${f1(pkte[0][0])} ${f1(pkte[0][1])}`;
  for (let i = 0; i < pkte.length - 1; i++) {
    const p0 = pkte[i - 1] ?? sub(mul(pkte[0], 2), pkte[1]), p1 = pkte[i], p2 = pkte[i + 1], p3 = pkte[i + 2] ?? sub(mul(pkte[i + 1], 2), pkte[i]);
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6)), c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    d += `C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}
/** dieselbe Kurve fein abgetastet (für Bogenlänge und Projektion) */
function abtasten(pkte, schritte = 24) {
  if (pkte.length === 2) { const a = []; for (let i = 0; i <= 200; i++) a.push(add(pkte[0], mul(sub(pkte[1], pkte[0]), i / 200))); return a; }
  const a = [pkte[0]];
  for (let i = 0; i < pkte.length - 1; i++) {
    const p0 = pkte[i - 1] ?? sub(mul(pkte[0], 2), pkte[1]), p1 = pkte[i], p2 = pkte[i + 1], p3 = pkte[i + 2] ?? sub(mul(pkte[i + 1], 2), pkte[i]);
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6)), c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    for (let s = 1; s <= schritte; s++) { const t = s / schritte, u = 1 - t;
      a.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]); }
  }
  return a;
}
function bogen(a) { const s = [0]; for (let i = 1; i < a.length; i++) s.push(s[i - 1] + len(sub(a[i], a[i - 1]))); return s; }
function projektion(a, s, p) { let best = 0, bd = 1e18; for (let i = 0; i < a.length; i++) { const d = (a[i][0] - p[0]) ** 2 + (a[i][1] - p[1]) ** 2; if (d < bd) { bd = d; best = i; } } return s[best]; }

/** Kette: ausgehend von start in Richtung dir jeweils den nächsten Kandidaten nehmen (Abstand ≤ maxD, Winkel ≤ maxW) */
function kette(start, dir, kand, maxD, maxW = 0.6) {
  const frei = new Set(kand); const aus = []; let p = start, r = norm(dir);
  for (;;) {
    let best = null, bd = 1e9;
    for (const k of frei) { const v = sub([k.cx, k.cy], p), d = len(v); if (d < 1 || d > maxD) continue;
      const c = (v[0] * r[0] + v[1] * r[1]) / d; if (c < Math.cos(maxW)) continue; if (d < bd) { bd = d; best = k; } }
    if (!best) break;
    frei.delete(best); aus.push(best); const np = [best.cx, best.cy]; r = norm(sub(np, p)); p = np;
  }
  return aus;
}

/** Umriss eines Pixelteils (Marching Squares auf dem Teil-Raster) → vereinfachter geschlossener Pfad */
function umriss(teil) {
  const W = teil.x1 - teil.x0 + 3, H = teil.y1 - teil.y0 + 3; const g = new Uint8Array(W * H);
  for (const q of teil.px) { const x = q % w - teil.x0 + 1, y = ((q / w) | 0) - teil.y0 + 1; g[y * W + x] = 1; }
  const v = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : g[y * W + x]);
  // Startkante: erstes gesetztes Pixel von oben links, Rand im Uhrzeigersinn ablaufen (Pixelecken)
  let sx = -1, sy = -1; for (let i = 0; i < W * H && sx < 0; i++) if (g[i]) { sx = i % W; sy = (i / W) | 0; }
  const pkte = []; let x = sx, y = sy, dir = 0; // 0 rechts, 1 runter, 2 links, 3 hoch (auf dem Eckpunktgitter)
  const dx = [1, 0, -1, 0], dy = [0, 1, 0, -1];
  const start = `${x},${y},${dir}`; let n = 0;
  do {
    pkte.push([x, y]);
    // Zellen links/rechts vor der Bewegung im Eckpunktgitter
    for (const nd of [(dir + 3) % 4, dir, (dir + 1) % 4, (dir + 2) % 4]) {
      const nx = x + dx[nd], ny = y + dy[nd];
      // Kante zwischen (x,y) und (nx,ny): Pixel rechts davon muss gesetzt, links frei sein
      const rx = nd === 0 ? x : nd === 1 ? x - 1 : nd === 2 ? x - 1 : x, ry = nd === 0 ? y : nd === 1 ? y : nd === 2 ? y - 1 : y - 1;
      const lx = nd === 0 ? x : nd === 1 ? x : nd === 2 ? x - 1 : x - 1, ly = nd === 0 ? y - 1 : nd === 1 ? y : nd === 2 ? y : y - 1;
      if (v(rx, ry) && !v(lx, ly)) { x = nx; y = ny; dir = nd; break; }
    }
  } while (!(x === sx && y === sy) && ++n < 200000); // einmal herum: zurück am Startpunkt
  // Ecken auf Pixelmitten der Kante setzen und Treppen glätten (gleitendes Mittel), dann Douglas-Peucker
  const m = pkte.length; const gl = pkte.map((_, i) => { let ax = 0, ay = 0; for (let k = -2; k <= 2; k++) { const q = pkte[(i + k + m) % m]; ax += q[0]; ay += q[1]; } return [ax / 5, ay / 5]; });
  const dp = (a, tol) => { if (a.length < 3) return a; const A = a[0], B = a[a.length - 1]; let im = 0, dm = 0;
    for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((B[0] - A[0]) * (A[1] - a[i][1]) - (A[0] - a[i][0]) * (B[1] - A[1])) / (len(sub(B, A)) || 1); if (d > dm) { dm = d; im = i; } }
    return dm > tol ? [...dp(a.slice(0, im + 1), tol).slice(0, -1), ...dp(a.slice(im), tol)] : [A, B]; };
  // geschlossene Linie am weitesten entfernten Punkt teilen (Douglas-Peucker braucht zwei verschiedene Endpunkte)
  let iw = 0, dw = 0; gl.forEach((p, i) => { const dd = len(sub(p, gl[0])); if (dd > dw) { dw = dd; iw = i; } });
  const vereinfacht = [...dp(gl.slice(0, iw + 1), 0.6).slice(0, -1), ...dp([...gl.slice(iw), gl[0]], 0.6)];
  return 'M' + vereinfacht.slice(0, -1).map((p) => `${f1(p[0] + teil.x0 - 1)} ${f1(p[1] + teil.y0 - 1)}`).join('L') + 'Z';
}

// ---------- Teile je Farbe ----------
const T = {};
for (const k of Object.keys(KLASSEN)) T[k] = teile(maske(roh, KLASSEN[k]), w, h, 30).teile;
const istKopf = (t) => t.n > 900 && t.breite > 30; // Spitzen sind flächig (breit), Striche schmal
const linien = [], spitzen = [];

/** Strichmuster entlang einer Kurve messen: Takt P aus den Strichmitten, Strichlänge L aus der Ausdehnung längs der Kurve */
function muster(a, s, alle) {
  // nur ganze Striche/Punkte (angeschnittene am Anfang oder an Kreuzungen verschieben die Mitte)
  const ns = alle.map((t) => t.n ?? 0).sort((x, y) => x - y), med = ns[Math.floor(ns.length / 2)];
  const striche = alle.filter((t) => !med || (t.n ?? 0) >= 0.85 * med);
  const u = striche.map((t) => projektion(a, s, [t.cx, t.cy])).sort((x, y) => x - y);
  const schritte = []; for (let i = 1; i < u.length; i++) schritte.push(u[i] - u[i - 1]);
  const P0 = [...schritte].sort((x, y) => x - y)[Math.floor(schritte.length / 2)];
  // Index je Strich (Lücken durch verdeckte Striche zulassen), Ausgleichsgerade u = u0 + k·P
  const k = u.map((x) => Math.round((x - u[0]) / P0));
  const n = u.length, sk = k.reduce((x, y) => x + y, 0), su = u.reduce((x, y) => x + y, 0);
  const skk = k.reduce((x, y) => x + y * y, 0), sku = k.reduce((x, y, i) => x + y * u[i], 0);
  const P = n > 1 ? (n * sku - sk * su) / (n * skk - sk * sk) : P0, u0 = (su - P * sk) / n;
  return { P, u0, u };
}

/**
 * Linie aus Strich-Teilen: pkte = geordnete Strichmitten vom Schwanz zum Kopf. L = Strichlänge (Spitze zu Spitze),
 * b = Strichbreite. Liefert Pfad + Muster; Pfad beginnt am Schwanzende des ersten Strichs (bzw. davor) und endet am Kopf.
 */
function linie(id, farbe, pkte, striche, L, b, { anfang = null, ende = null, rund = true, punkt = false } = {}) {
  const t0 = norm(sub(pkte[1], pkte[0])), tn = norm(sub(pkte.at(-1), pkte.at(-2)));
  const A = anfang ?? sub(pkte[0], mul(t0, L / 2 + 2)), E = ende ?? add(pkte.at(-1), mul(tn, L / 2 + 2));
  const gleich = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1;
  const kp = [...(gleich(A, pkte[0]) ? [] : [A]), ...pkte, ...(gleich(E, pkte.at(-1)) ? [] : [E])];
  const a = abtasten(kp), s = bogen(a);
  const { P, u0 } = muster(a, s, striche);
  // Strich mit runden Enden: Strichanteil = L − b (die Kappen tragen je b/2 bei); Punkte: Länge 0
  const dash = punkt ? 0 : Math.max(0, L - b);
  // Strich k hat seine Mitte bei u0 + k·P → Beginn des sichtbaren Strichs (ohne Kappe) bei u0 − dash/2
  const off = ((-(u0 - dash / 2)) % P + P) % P;
  linien.push({ id, farbe, d: pfadDurch(kp), b: f1(b), dash: f1(dash), luecke: f1(P - dash), off: f1(off), laenge: f1(s.at(-1)), rund });
  return { a, s, P, u0 };
}

// ---- Lachs: 4 gerade Querpfeile (gestrichelt, Spitze offen) ----
{
  const alle = T.lachs; const koepfe = alle.filter(istKopf), striche = alle.filter((t) => !istKopf(t));
  for (const kopf of koepfe) {
    const y = kopf.cy; const nachRechts = kopf.cx < 4000; // linke Pfeile zeigen nach rechts (Spitze bei x≈3450)
    const reihe = striche.filter((t) => Math.abs(t.cy - y) < 15 && (nachRechts ? t.cx < kopf.cx && t.cx > kopf.cx - 1700 : t.cx > kopf.cx && t.cx < kopf.cx + 1700));
    reihe.sort((p, q) => (nachRechts ? p.cx - q.cx : q.cx - p.cx));
    if (!reihe.length) { console.log('lachs ohne Striche', Math.round(kopf.cx), Math.round(y)); continue; }
    const voll = reihe.filter((t) => t.laenge > 95); const L = voll[0].laenge * 1.0, b = voll[0].n / voll[0].laenge;
    const schwanz = nachRechts ? reihe[0].x0 : reihe[0].x1;
    const kopfAnsatz = nachRechts ? kopf.x1 - 30 : kopf.x0 + 30;
    linien.length; linie(`lachs-${Math.round(kopf.cx)}-${Math.round(y)}`, FARBE.lachs, [[schwanz, y], [kopfAnsatz, y]], reihe, L, b,
      { anfang: [schwanz, y], ende: [kopfAnsatz, y] });
    spitzen.push({ farbe: FARBE.lachs, d: umriss(kopf) });
  }
}

// ---- Rot gerade (gepunktet, Rauten, Spitze gefülltes V) ----
{
  const alle = T.rot; const koepfe = alle.filter((t) => t.n > 2500);
  for (const kopf of koepfe) {
    // Punktkette senkrecht über/unter der Spitze: Breitenprofil je Zeile in einer Spalte ±14 px um die Achse
    const x = Math.round(kopf.cx), nachUnten = kopf.cy < 3500;
    const prof = [];
    const yA = nachUnten ? kopf.y0 - 340 : kopf.y1 + 1, yE = nachUnten ? kopf.y0 : kopf.y1 + 340;
    for (let y = yA; y < yE; y++) { let n = 0; for (let xx = x - 14; xx <= x + 14; xx++) { const i = (y * w + xx) * 3; if (KLASSEN.rot(roh.d[i], roh.d[i + 1], roh.d[i + 2])) n++; } prof.push([y, n]); }
    const besetzt = prof.filter(([, n]) => n > 0);
    // Rautenmitten = örtliche Maxima der Breite
    const mitten = []; for (let i = 2; i < prof.length - 2; i++) if (prof[i][1] >= 14 && prof[i][1] >= prof[i - 1][1] && prof[i][1] > prof[i + 1][1] && prof[i][1] >= prof[i - 2][1]) mitten.push(prof[i][0]);
    const dy = []; for (let i = 1; i < mitten.length; i++) dy.push(mitten[i] - mitten[i - 1]);
    const ys = besetzt.map(([y]) => y); const yMin = Math.min(...ys), yMax = Math.max(...ys);
    const schwanz = nachUnten ? yMin : yMax, ansatz = nachUnten ? kopf.y0 + 10 : kopf.y1 - 10;
    const pseudo = mitten.map((y) => ({ cx: kopf.cx, cy: y }));
    const B = Math.max(...prof.map(([, n]) => n)); // größte Rautenbreite
    linie(`rot-${x}-${Math.round(kopf.cy)}`, FARBE.rot, [[kopf.cx, schwanz], [kopf.cx, ansatz]], pseudo, 0, B * 0.92,
      { anfang: [kopf.cx, schwanz], ende: [kopf.cx, ansatz], punkt: true });
    spitzen.push({ farbe: FARBE.rot, d: umriss(kopf) });
    console.log('rot gerade', x, 'Punkte', mitten.length, 'Takt', dy.length ? (dy.reduce((a, b) => a + b, 0) / dy.length).toFixed(1) : '-', 'Breite', B);
  }
}

// ---- Rot Kreisbögen (gepunktet, kleine Rauten, Spitze) in den Treppentürmen ----
{
  const alle = T.rot; const koepfe = alle.filter((t) => t.n > 700 && t.n < 1500);
  const punkte = alle.filter((t) => t.n < 120);
  for (const kopf of koepfe) {
    const nah = punkte.filter((t) => Math.hypot(t.cx - kopf.cx, t.cy - kopf.cy) < 320);
    if (nah.length < 8) continue; // Teile der geraden Punktreihen sind keine Kreisspitzen
    // Kreis durch die Punkte (algebraische Ausgleichsrechnung)
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0; const n = nah.length;
    for (const t of nah) { const x = t.cx, y = t.cy, z = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z; }
    const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]], v = [sxz, syz, sz];
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M); const ers = (c) => M.map((r, i) => r.map((x, j) => (j === c ? v[i] : x)));
    const A = det(ers(0)) / D, B = det(ers(1)) / D, C = det(ers(2)) / D;
    const mx = A / 2, my = B / 2, r = Math.sqrt(C + mx * mx + my * my);
    // Winkel der Punkte; der Bogen läuft vom einen Ende zur Spitze. Richtung: zur Spitze hin
    const wk = (x, y) => Math.atan2(y - my, x - mx);
    const kopfW = wk(kopf.cx, kopf.cy);
    const ws = nah.map((t) => wk(t.cx, t.cy));
    // Lücke im Kreis finden (größter Winkelabstand) → Bogen beginnt hinter der Lücke
    const sortiert = [...ws].sort((a, b) => a - b); let gi = 0, gmax = 0;
    for (let i = 0; i < sortiert.length; i++) { const d = ((sortiert[(i + 1) % sortiert.length] - sortiert[i]) + 2 * Math.PI) % (2 * Math.PI); if (d > gmax) { gmax = d; gi = i; } }
    const lueckeA = sortiert[gi], lueckeB = sortiert[(gi + 1) % sortiert.length]; // Bogen läuft von lueckeB über den Kreis bis lueckeA
    // Ende, an dem die Spitze sitzt
    const dA = Math.abs(Math.atan2(Math.sin(kopfW - lueckeA), Math.cos(kopfW - lueckeA))), dB = Math.abs(Math.atan2(Math.sin(kopfW - lueckeB), Math.cos(kopfW - lueckeB)));
    const vorwaerts = dA < dB; // vorwärts = mathematisch positiv (im Bild: im Uhrzeigersinn, y nach unten)
    const w0 = vorwaerts ? lueckeB : lueckeA, spanne = (((lueckeA - lueckeB) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const pk = []; const N = 24;
    for (let i = 0; i <= N; i++) { const ww = w0 + (vorwaerts ? 1 : -1) * spanne * (i / N); pk.push([mx + r * Math.cos(ww), my + r * Math.sin(ww)]); }
    // bis zur Spitze verlängern (Abstand letzter Punkt → Spitzenansatz)
    const ext = (vorwaerts ? 1 : -1) * Math.min(dA, dB) * 0.55;
    const pkE = []; for (let i = 1; i <= 3; i++) { const ww = w0 + (vorwaerts ? 1 : -1) * spanne + ext * (i / 3); pkE.push([mx + r * Math.cos(ww), my + r * Math.sin(ww)]); }
    const dB2 = nah.reduce((a, t) => a + t.n, 0) / n;
    const durchm = Math.sqrt((4 * dB2) / Math.PI) * 1.02;
    linie(`rot-kreis-${Math.round(mx)}-${Math.round(my)}`, FARBE.rot, [...pk, ...pkE], nah, 0, durchm,
      { anfang: pk[0], ende: pkE.at(-1), punkt: true });
    spitzen.push({ farbe: FARBE.rot, d: umriss(kopf) });
    console.log('Kreis', Math.round(mx), Math.round(my), 'r', r.toFixed(1), 'Punkte', n, vorwaerts ? 'Uhrzeigersinn' : 'gegen Uhrzeigersinn');
  }
}

// ---- Hellgrün: Wellenlinien paarweise, Spitze links (Richtung nach links) ----
{
  const alle = T.hellgruen; const koepfe = alle.filter((t) => t.n > 900), striche = alle.filter((t) => t.n <= 900);
  for (const kopf of koepfe) {
    // Spitze "<": Ansatz der Linie = rechter Rand der Spitze auf Höhe der Spitzenmitte
    const ansatz = [kopf.x1 - 12, kopf.cy];
    const ret = kette(ansatz, [1, 0], striche, 140, 1.0).filter((t) => Math.abs(t.cy - kopf.cy) < 200);
    // Bewegungsrichtung: von rechts (Schwanz) zur Spitze links
    const pk = ret.map((t) => [t.cx, t.cy]).reverse();
    const L = 30 * 1.0, b = ret[3].n / ret[3].laenge;
    // Pfad endet kurz hinter dem letzten Strich (nicht in der Spitze, sonst erschiene dort ein Strich zu viel)
    linie(`welle-${Math.round(kopf.cy)}`, FARBE.hellgruen, pk, ret, ret[3].laenge, b);
    spitzen.push({ farbe: FARBE.hellgruen, d: umriss(kopf) });
    console.log('Welle', Math.round(kopf.cy), 'Striche', ret.length);
  }
}

// ---- Dunkelgrün: zwei lange Doppelpfeile (Spitzen oben und unten); Hälften laufen von der Mitte nach außen ----
{
  const alle = T.dunkelgruen; const koepfe = alle.filter((t) => t.n > 4000), striche = alle.filter((t) => t.n <= 4000);
  const oben = koepfe.filter((k) => k.cy < 3000).sort((a, b) => a.cx - b.cx), unten = koepfe.filter((k) => k.cy > 3000).sort((a, b) => a.cx - b.cx);
  for (let i = 0; i < oben.length; i++) {
    const ko = oben[i], ku = unten[i];
    // Schaftende der oberen Spitze: unterster Punkt des Teils; der unteren: oberster Punkt
    const pxO = ko.px.map((q) => [q % w, (q / w) | 0]).sort((a, b) => b[1] - a[1]);
    const endO = [pxO.slice(0, 20).reduce((s, p) => s + p[0], 0) / 20, pxO[0][1]];
    const pxU = ku.px.map((q) => [q % w, (q / w) | 0]).sort((a, b) => a[1] - b[1]);
    const endU = [pxU.slice(0, 20).reduce((s, p) => s + p[0], 0) / 20, pxU[0][1]];
    // nur ganze Striche ketten (eng geführt), sonst springt die Kette auf die Nachbarlinie (131 px daneben)
    const ret = kette(endO, sub(endU, endO), striche.filter((t) => t.n > 500), 230, 0.22);
    const pk = ret.map((t) => [t.cx, t.cy]);
    const L = ret[2].laenge, b = ret[2].n / ret[2].laenge;
    // ganze Kurve vom oberen zum unteren Schaftende, Muster messen, dann in zwei Hälften ab der Mitte teilen
    const kp = [endO, ...pk, endU]; const a = abtasten(kp), s = bogen(a);
    const { P, u0 } = muster(a, s, ret);
    const mitte = s.at(-1) / 2; let im = s.findIndex((x) => x >= mitte);
    const dash = Math.max(0, L - b);
    // Hälfte nach unten: Pfad ab Mitte; Strich k beginnt bei u0 + kP − dash/2 − mitte
    const pM = a[im];
    const ordnen = (liste) => liste; void ordnen;
    const halb = (zielEnde, punkte, richtung) => {
      const kpH = [pM, ...punkte, zielEnde]; const aH = abtasten(kpH), sH = bogen(aH);
      // Phase aus der Gesamtkurve: Abstand von der Mitte zum Beginn eines Strichs
      const offH = richtung > 0 ? (((mitte - (u0 - dash / 2)) % P) + P) % P : ((((u0 + dash / 2) - mitte) % P) + P) % P;
      linien.push({ id: `diagonale-${i}-${richtung > 0 ? 'unten' : 'oben'}`, farbe: FARBE.dunkelgruen, d: pfadDurch(kpH), b: f1(b), dash: f1(dash), luecke: f1(P - dash), off: f1(offH), laenge: f1(sH.at(-1)), rund: true });
    };
    const vorM = pk.filter((p) => projektion(a, s, p) < mitte - 5), nachM = pk.filter((p) => projektion(a, s, p) > mitte + 5);
    halb(endU, nachM, 1);
    halb(endO, [...vorM].reverse(), -1);
    spitzen.push({ farbe: FARBE.dunkelgruen, d: umriss(ko) }, { farbe: FARBE.dunkelgruen, d: umriss(ku) });
    console.log('Diagonale', i, 'Striche', ret.length, 'Takt', P.toFixed(1), 'Strich', L.toFixed(1), 'Breite', b.toFixed(1));
  }
}

// ---------- Ausgabe ----------
// Zeichenreihenfolge wie im Original: Lachs/Hellgrün/Rot unten, Dunkelgrün obenauf
const rang = { [FARBE.lachs]: 0, [FARBE.hellgruen]: 1, [FARBE.rot]: 2, [FARBE.dunkelgruen]: 3 };
linien.sort((a, b) => rang[a.farbe] - rang[b.farbe]);
spitzen.sort((a, b) => rang[a.farbe] - rang[b.farbe]);
const daten = { quelle: 'Schwarzplan/500 Erschließung_54.pdf (Rasterbild ' + w + '×' + h + ')', viewBox: `0 0 ${w} ${h}`, linien, spitzen };
fs.writeFileSync('src/data/ww-pfeile-500-erschliessung.json', JSON.stringify(daten));
console.log('Linien', linien.length, 'Spitzen', spitzen.length);

export function svgText(daten, rahmen = '') {
  const l = daten.linien.map((z) => `<path d="${z.d}" fill="none" stroke="${z.farbe}" stroke-width="${z.b}" stroke-linecap="round" stroke-dasharray="${z.dash} ${z.luecke}" stroke-dashoffset="${z.off}"/>`).join('');
  const s = daten.spitzen.map((z) => `<path d="${z.d}" fill="${z.farbe}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${daten.viewBox}" width="${w}" height="${h}">${rahmen}${l}${s}</svg>`;
}

// ---------- Kontrolle: Retusche + SVG gegen Original ----------
const ret = fs.readFileSync(ARBEIT + NAME + '-ohne-pfeile.png');
const zusammen = await sharp(ret).composite([{ input: Buffer.from(svgText(daten)), top: 0, left: 0 }]).removeAlpha().raw().toBuffer();
await sharp(zusammen, { raw: { width: w, height: h, channels: 3 } }).png().toFile(ARBEIT + NAME + '-mit-vektoren.png');
const diff = Buffer.alloc(w * h); let summe = 0, stark = 0;
for (let p = 0, i = 0; p < w * h; p++, i += 3) {
  const dd = Math.abs(roh.d[i] - zusammen[i]) + Math.abs(roh.d[i + 1] - zusammen[i + 1]) + Math.abs(roh.d[i + 2] - zusammen[i + 2]);
  summe += dd; if (dd > 150) stark++; diff[p] = 255 - Math.min(255, dd);
}
await sharp(diff, { raw: { width: w, height: h, channels: 1 } }).extract({ left: 1800, top: 800, width: 4800, height: 6000 }).resize(2400)
  .png().toFile('_feedback/runde6g/2_differenz_original_vektor.png');
console.log('Abweichung: Pixel mit starkem Unterschied', stark, 'von', w * h, `(${((stark / (w * h)) * 100).toFixed(3)} %)`);
