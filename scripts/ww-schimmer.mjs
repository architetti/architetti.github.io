// Runde 6i: Lichtschimmer für durchgezogene Pfeile und Strahlen der Konzept-Schnitte 09, 11, 12.
// Durchgezogene Linien haben keine Striche, die wandern könnten; der Auftrag will den Strahl „immer sichtbar“. Darum bleiben
// sie unverändert im Bild (genau wie im PDF, auch wo Decken sie überdecken), und darüber gleitet ein heller, weicher
// Schimmer. Er ist exakt auf die Pixel des Pfeils/Strahls beschnitten (clipPath = nachgezogener Umriss), liegt also nie
// auf einer Wand oder Decke.
//  - Gruppen: Teile einer Farbe, die näher als GRUPPE px beieinander liegen (z. B. die von Decken zerschnittenen Spiralen)
//  - Richtung: Hauptachse der Gruppe; die Spitze ist das Ende mit mehr Pixeln in der Nähe. Ohne klaren Unterschied:
//    Doppelpfeil (Schimmer von der Mitte nach außen) bzw. die feste Richtung „nach“ der Klasse.
//  - kleine Gruppen (Diagonale < KLEIN px, z. B. Wirbel-Symbole) bleiben ohne Schimmer.
// Ausgabe: src/data/ww-schimmer-<name>.json, Kontrollbild _feedback/runde6i/<name>_schimmer_lage.png
// Aufruf: node --max-old-space-size=8000 scripts/ww-schimmer.mjs <name>
import sharp from 'sharp';
import fs from 'node:fs';
import { ARBEIT, ladeRoh, maske, dehnen, teile } from './ww-pfeile-analyse.mjs';
import { umriss, f1 } from './ww-pfeile-geometrie.mjs';
sharp.cache(false);

const orange = (r, g, b) => r > 235 && g > 105 && g < 150 && b < 40;
const flieder = (r, g, b) => r > 125 && r < 180 && Math.abs(r - g) < 6 && b > 245;
// Runde 6j: glanz = Farbe des Lichtbands. Auf dunklen Linien (Blau, Grau) hellt Weiß deutlich auf; auf hellen Linien
// (Orange, Flieder, Gelb) wirkt Aufhellen kaum – dort eine kräftigere, gesättigtere Fassung der Linienfarbe.
const G = { orange: '#d42e00', flieder: '#2f2fff', weiss: '#ffffff', gelb: '#ffcc00' };
// Runde 6k: 09 und 11 laufen nicht mehr mit Schimmer (scripts/ww-zeichnen.mjs); ihre Einträge bleiben nur zur Nachvollziehbarkeit.
const KONF = {
  'schnitt-09': [
    { name: 'sonne', art: 'licht', test: orange, glanz: G.orange },
    // Spiralen in den Schächten: jede Schleife ein eigener Pfeil; die Luft steigt → Schimmer von unten nach oben
    { name: 'luft', art: 'luft', test: (r, g, b) => r < 30 && g < 30 && b > 160 && b < 200, nach: [0, -1], glanz: G.weiss },
    { name: 'abluft', art: 'luft', test: flieder, glanz: G.flieder },
  ],
  'schnitt-11': [
    { name: 'sonne', art: 'licht', test: orange, glanz: G.orange },
    { name: 'luft', art: 'luft', test: flieder, glanz: G.flieder },
    // Runde 6j: Schallbögen (Dunkelblau rechts der Fassade) – Aufhellung wandert vom innersten zum äußersten Bogen;
    // der Kreispfeil (Teil mit etwa quadratischem Umriss) steht
    { name: 'schall', art: 'schall', test: (r, g, b) => r < 30 && g < 30 && b > 160 && b < 200, bereich: (x) => x > 3500, glanz: G.weiss },
    // aufsteigende Wärme über dem Boden (Grau 128; Bodenstreifen y 1826–1877 ausgenommen)
    { name: 'waerme', art: 'luft', test: (r, g, b) => r === 128 && g === 128 && b === 128, bereich: (x, y) => x > 3600 && y < 1826, nach: [0, -1], klein: 120, glanz: G.weiss },
  ],
  'schnitt-12': [
    // Sonne + Lichtkegel (gelber Verlauf) – Schimmer von der Sonne zum Gebäude
    { name: 'licht', art: 'licht', test: (r, g, b) => r > 240 && g > 240 && g - b > 12, nach: [1, 0.5], glanz: G.gelb },
  ],
};
const GRUPPE = 40, KLEIN = 220;

const name = process.argv[2]; const K = KONF[name]; if (!K) throw new Error('unbekannt: ' + name);
const roh = await ladeRoh(ARBEIT + name + '-original.png'); const { w, h } = roh;
const gruppen = [];
for (const kl of K) {
  const m = maske(roh, kl.test);
  if (kl.bereich) for (let p = 0; p < w * h; p++) if (m[p] && !kl.bereich(p % w, (p / w) | 0)) m[p] = 0;
  const { teile: tl } = teile(m, w, h, 12);
  if (kl.art === 'schall') {
    const breit = (t) => t.x1 - t.x0 + 1, hoch = (t) => t.y1 - t.y0 + 1;
    const kreis = tl.filter((t) => breit(t) / hoch(t) > 0.7 && breit(t) / hoch(t) < 1.4).sort((a, b) => b.n - a.n)[0];
    const kx = (kreis.x0 + kreis.x1) / 2, ky = (kreis.y0 + kreis.y1) / 2;
    const boegen = tl.filter((t) => t !== kreis && t.x1 < kreis.x0 && t.n > 40).map((t) => ({ t, r: t.px.reduce((s, q) => s + Math.hypot(q % w - kx, ((q / w) | 0) - ky), 0) / t.n })).sort((a, b) => a.r - b.r);
    const stufen = []; for (const b of boegen) { const st = stufen.find((s) => Math.abs(s.r - b.r) < 30); if (st) st.teile.push(b.t); else stufen.push({ r: b.r, teile: [b.t] }); }
    stufen.forEach((s, k) => gruppen.push({ art: 'schall', farbe: kl.glanz, clip: s.teile.map((t) => umriss(t, w)), stufe: k, stufen: stufen.length }));
    console.log(`schall: Kreispfeil bei (${Math.round(kx)},${Math.round(ky)}) steht; ${stufen.length} Bogenstufen, Radien ${stufen.map((s) => Math.round(s.r)).join(', ')}`);
    continue;
  }
  const { lab } = teile(dehnen(m, w, h, GRUPPE / 2), w, h, 1);
  const nachLab = new Map(); for (const t of tl) { const l = lab[t.px[0]]; if (!nachLab.has(l)) nachLab.set(l, []); nachLab.get(l).push(t); }
  for (const g of nachLab.values()) {
    const px = g.flatMap((t) => t.px); const n = px.length;
    let cx = 0, cy = 0; for (const q of px) { cx += q % w; cy += (q / w) | 0; } cx /= n; cy /= n;
    let xx = 0, yy = 0, xy = 0; for (const q of px) { const x = q % w - cx, y = ((q / w) | 0) - cy; xx += x * x; yy += y * y; xy += x * y; }
    const wk = 0.5 * Math.atan2(2 * xy, xx - yy); let ax = [Math.cos(wk), Math.sin(wk)], nx = [-ax[1], ax[0]];
    let lo = 1e9, hi = -1e9, quer = 0;
    for (const q of px) { const x = q % w - cx, y = ((q / w) | 0) - cy, u = x * ax[0] + y * ax[1]; lo = Math.min(lo, u); hi = Math.max(hi, u); quer = Math.max(quer, Math.abs(x * nx[0] + y * nx[1])); }
    const L = hi - lo; if (Math.hypot(L, 2 * quer) < (kl.klein ?? KLEIN)) { console.log(`${kl.name}: klein, ohne Schimmer (${Math.round(cx)},${Math.round(cy)})`); continue; }
    // Pixel nahe den beiden Enden (Spitze = mehr Pixel, weil der Winkel der Spitze breiter ist)
    const r = Math.max(60, 0.12 * L); let nLo = 0, nHi = 0;
    for (const q of px) { const x = q % w - cx, y = ((q / w) | 0) - cy, u = x * ax[0] + y * ax[1]; if (u < lo + r) nLo++; if (u > hi - r) nHi++; }
    let richtung, grund;
    if (kl.nach) { richtung = ax[0] * kl.nach[0] + ax[1] * kl.nach[1] >= 0 ? 1 : -1; grund = 'feste Richtung'; }
    else if (Math.max(nLo, nHi) / Math.max(1, Math.min(nLo, nHi)) > 1.3) { richtung = nHi > nLo ? 1 : -1; grund = 'zur Spitze'; }
    else { richtung = 0; grund = 'Doppelpfeil, von der Mitte nach außen'; }
    const punkt = (u) => [cx + ax[0] * u, cy + ax[1] * u];
    // Runde 6j: Band ein Viertel der Linienlänge (weiche Enden über den Verlauf)
    const H = Math.ceil(quer + 30), W = Math.round(Math.max(120, 0.25 * L));
    const lauf = (von, bis) => { const a = punkt(von), dir = Math.sign(bis - von); return { x: f1(a[0]), y: f1(a[1]), w: f1((Math.atan2(ax[1] * dir, ax[0] * dir) * 180) / Math.PI), L: f1(Math.abs(bis - von)), H, W }; };
    const mitte = (lo + hi) / 2;
    const laeufe = richtung === 1 ? [lauf(lo, hi)] : richtung === -1 ? [lauf(hi, lo)] : [lauf(mitte, hi), lauf(mitte, lo)];
    gruppen.push({ art: kl.art, farbe: kl.glanz, clip: g.map((t) => umriss(t, w)), laeufe });
    console.log(`${kl.name} (${kl.art}): ${g.length} Teile, Länge ${Math.round(L)}, ${grund} – von (${laeufe[0].x},${laeufe[0].y}) Winkel ${laeufe[0].w}°`);
  }
}
fs.writeFileSync(`src/data/ww-schimmer-${name}.json`, JSON.stringify({ viewBox: `0 0 ${w} ${h}`, gruppen }));
// Kontrolle: Schimmer-Flächen (Clip) rot über dem Original, Laufrichtung als Linie
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` + gruppen.map((g) =>
  g.clip.map((d) => `<path d="${d}" fill="#f0f" fill-opacity="0.6"/>`).join('') + (g.laeufe ?? []).map((l) => { const e = [l.x + Math.cos((l.w * Math.PI) / 180) * l.L, l.y + Math.sin((l.w * Math.PI) / 180) * l.L];
    return `<line x1="${l.x}" y1="${l.y}" x2="${e[0]}" y2="${e[1]}" stroke="#000" stroke-width="6"/><circle cx="${e[0]}" cy="${e[1]}" r="22" fill="#000"/>`; }).join('')).join('') + '</svg>';
fs.mkdirSync('_feedback/runde6j', { recursive: true });
await sharp(await sharp(roh.d, { raw: { width: w, height: h, channels: 3 } }).composite([{ input: Buffer.from(svg) }]).png().toBuffer()).resize(2400).png().toFile(`_feedback/runde6j/${name}_schimmer_lage.png`);
console.log('Gruppen mit Schimmer:', gruppen.length);
