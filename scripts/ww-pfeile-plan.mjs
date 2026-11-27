// Runde 6h: Verfahren aus Runde 6g (Testplan 1:500 Erschließung) für die übrigen Städtebau-Pläne, je Plan in einem Lauf:
//  1. Retusche: Pfeil-Pixel über die Farbe (nur die Pfeilfarben des Plans; Grundstücksgrün, grüne Bauteile und die grün
//     gepunktete Gebietsgrenze bleiben), quer zum Strich aufgefüllt (fuellen() aus ww-pfeile-analyse.mjs).
//  2. Vektoren: Striche/Punkte einer Sorte werden zu Ketten verbunden (je Teil der nächste Nachbar vorn und hinten, beidseitig
//     bestätigt; Lücken bis ~2,6 Takte geschlossen). Jede Kette = ein Pfad durch die Teilmitten, Strichlänge/Takt/Phase gemessen.
//     Spitzen (und Reststücke an Kreuzungen) werden als Umriss nachgezogen und stehen.
//  3. Richtung: zur Spitze; Spitzen an beiden Enden = Doppelpfeil, zwei Hälften von der Mitte nach außen; ohne Spitze nach der
//     Regel der Sorte (zur-mitte / weg = vom Grundstück weg / uhrzeiger), unklar → links→rechts bzw. oben→unten.
//  4. Kontrolle: zwei Differenzbilder nach _feedback/runde6h/ (Original ↔ Retusche, Original ↔ Retusche + SVG).
// Ausgabe: plaene/sp-<name>-ohne-pfeile.jpg, data/ww-pfeile-<name>.json (Format wie 6g).
// Aufruf: node --max-old-space-size=10000 scripts/ww-pfeile-plan.mjs <name> [--nur-analyse]
import sharp from 'sharp';
import fs from 'node:fs';
import { ARBEIT, ladeRoh, maske, dehnen, teile, fuellen, beschreiben } from './ww-pfeile-analyse.mjs';
import { sub, add, mul, len, norm, f1, median, pfadDurch, abtasten, bogen, projektion, muster, umriss } from './ww-pfeile-geometrie.mjs';
sharp.cache(false);

const rot = (r, g, b) => r > 230 && g < 40 && b < 40;
const PLAENE = {
  '2000-erschliessung': {
    zentrum: [2426, 1752], // Platz
    klassen: [{
      name: 'rot', test: rot, farbe: '#ff0000', kopf: (t) => t.n > 900 && t.breite > 35,
      arten: [
        { name: 'feinpunkt', n: [55, 95], punkt: true, regel: 'zur-mitte' }, // Anlauf der Pfeile von links
        { name: 'raute', n: [180, 260], punkt: true, regel: 'weg' }, // Wegenetz
        { name: 'strich', n: [380, 480], regel: 'zur-mitte', luecke: 3.2 },
      ],
    }],
  },
  '2000-zusammenspiel': {
    zentrum: [2426, 1752],
    klassen: [
      { name: 'gruen', test: (r, g, b) => g > 115 && g < 145 && r < 30 && b < 30, farbe: '#008000', kopf: (t) => t.breite > 14, arten: [{ name: 'strich', n: [450, 700] }] },
      { name: 'rot', test: rot, farbe: '#ff0000', kopf: (t) => t.breite > 14, arten: [{ name: 'punkt', n: [35, 60], punkt: true }, { name: 'strich', n: [280, 320] }] },
    ],
  },
  '500-schwelle': {
    zentrum: [4100, 3660],
    klassen: [{ name: 'rot', test: rot, farbe: '#ff0000', kopf: (t) => t.breite > 25, arten: [{ name: 'strich', n: [1100, 1300] }] }],
  },
  '500-orientierung': {
    zentrum: [4100, 3660], // Gebäudemitte
    klassen: [
      { name: 'gruen', test: (r, g, b) => g > 95 && g < 125 && r < 30 && b < 30, farbe: '#006e00', kopf: (t) => t.breite > 25, arten: [{ name: 'strich', n: [1000, 1400] }] },
      { name: 'rosa', test: (r, g, b) => r > 235 && g > 95 && g < 130 && b > 95 && b < 130, farbe: '#ff7070', kopf: (t) => t.breite > 18, arten: [{ name: 'strich', n: [200, 280], regel: 'uhrzeiger' }] },
      { name: 'dunkelrot', test: (r, g, b) => r > 150 && r < 210 && g < 40 && b < 40, farbe: '#b20000', kopf: (t) => t.breite > 25, arten: [{ name: 'strich', n: [140, 480] }] },
    ],
  },
  // Runde 6i: Konzept-Schnitt 10 (Schnitt Durchlüftung_49.pdf). Pfeile liegen UNTER dem Bild (Bild multipliziert),
  // damit Decken und Wände wie im Original über den Pfeilen stehen.
  'schnitt-10': {
    zentrum: [2358, 1180], unter: true,
    bildAus: 'src/assets/wohnen-wachsen/schnitte/schnitt-10-ohne-pfeile.jpg', feedback: '_feedback/runde6i',
    klassen: [
      { name: 'flieder', test: (r, g, b) => r > 180 && r < 212 && g > 180 && g < 212 && b > 240, farbe: '#c4c4ff', verbinde: 1, kopf: (t) => t.breite > 30, arten: [{ name: 'strich', n: [150, 2000] }] },
      { name: 'blau', test: (r, g, b) => r < 40 && g < 40 && b > 235, farbe: '#0000ff', verbinde: 1, kopf: (t) => t.breite > 22, arten: [{ name: 'strich', n: [100, 2000] }] },
    ],
  },
  // Runde 6j: Konzept-Schnitt 12 – die zwei feinen schwarzen Sichtlinien zur kleinen Figur (gestrichelt, ohne Spitze).
  // Sie wandern vom Auge der Figur weg in Blickrichtung (Regel „weg“, Zentrum = Auge), ein Takt in 2,2 s.
  'schnitt-12': {
    zentrum: [3880, 1705], unter: true,
    bildAus: 'src/assets/wohnen-wachsen/schnitte/schnitt-12-ohne-sichtlinien.jpg', feedback: '_feedback/runde6j',
    klassen: [
      { name: 'sicht', test: (r, g, b) => r === 0 && g === 0 && b === 0, bereich: (x, y) => x > 3330 && x < 3890 && y > 480 && y < 1712 && !((x < 3390 && y > 825) || (x < 3556 && y > 995)), farbe: '#000000', kopf: () => false,
        arten: [{ name: 'strich', n: [8, 400], regel: 'weg', dauer: 2.2 }] },
    ],
  },
};

const name = process.argv[2]; const NUR_ANALYSE = process.argv.includes('--nur-analyse');
const P = PLAENE[name]; if (!P) throw new Error('Plan unbekannt: ' + name);
const roh = await ladeRoh(ARBEIT + name + '-original.png'); const { w, h } = roh;
const ri = (t) => `(${Math.round(t.cx)},${Math.round(t.cy)})`;

// ---------- Ketten ----------
function naechsterAbstand(teile) {
  return median(teile.map((a) => { let b = 1e9; for (const c of teile) if (c !== a) b = Math.min(b, Math.hypot(a.cx - c.cx, a.cy - c.cy)); return b; }));
}
let SPERRE = []; // Spitzen der Farbe: zwischen zwei Teilen darf keine liegen
const gesperrt = (a, b) => { const m = mul(add(a, b), 0.5), r = len(sub(a, b)) / 2; return SPERRE.some((k) => Math.hypot(k.cx - m[0], k.cy - m[1]) < r); };
function bilden(tl, maxD) {
  const nb = tl.map(() => []); const C50 = Math.cos((50 * Math.PI) / 180), C60 = Math.cos((60 * Math.PI) / 180);
  tl.forEach((a, i) => {
    const lang = a.laenge > 1.8 * a.breite, ax = [Math.cos(a.winkel), Math.sin(a.winkel)];
    const kand = []; tl.forEach((b, j) => { if (j === i) return; const d = Math.hypot(b.cx - a.cx, b.cy - a.cy); if (d < maxD && !gesperrt([a.cx, a.cy], [b.cx, b.cy])) kand.push([d, j]); });
    kand.sort((x, y) => x[0] - y[0]);
    const richt = (j, d) => [(tl[j].cx - a.cx) / d, (tl[j].cy - a.cy) / d];
    let erst = -1, r1;
    for (const [d, j] of kand) { const v = richt(j, d); if (lang && Math.abs(v[0] * ax[0] + v[1] * ax[1]) < C50) continue; erst = j; r1 = v; break; }
    if (erst < 0) return; nb[i].push(erst);
    for (const [d, j] of kand) { if (j === erst) continue; const v = richt(j, d); if (v[0] * r1[0] + v[1] * r1[1] > -C60) continue; if (lang && Math.abs(v[0] * ax[0] + v[1] * ax[1]) < C50) continue; nb[i].push(j); break; }
  });
  const adj = tl.map(() => []);
  nb.forEach((l, i) => l.forEach((j) => { if (nb[j].includes(i) && !adj[i].includes(j)) { adj[i].push(j); adj[j].push(i); } }));
  const besucht = new Uint8Array(tl.length); const ketten = [];
  const lauf = (s) => { const k = [s]; besucht[s] = 1; let vor = -1, cur = s;
    for (;;) { const nx = adj[cur].find((x) => x !== vor && !besucht[x]); if (nx === undefined) break; besucht[nx] = 1; k.push(nx); vor = cur; cur = nx; }
    return k.map((i) => tl[i]); };
  tl.forEach((_, i) => { if (!besucht[i] && adj[i].length <= 1) ketten.push(lauf(i)); });
  tl.forEach((_, i) => { if (!besucht[i]) ketten.push(lauf(i)); }); // Ringe: irgendwo auftrennen
  return ketten;
}
const ende = (k, seite) => { const e = seite ? k.at(-1) : k[0], v = k.length > 1 ? (seite ? k.at(-2) : k[1]) : null;
  return { p: [e.cx, e.cy], t: v ? norm([e.cx - v.cx, e.cy - v.cy]) : null }; };
function verbinden(ketten, maxGap) {
  for (;;) {
    let best = null, bd = maxGap;
    for (let i = 0; i < ketten.length; i++) for (let j = i + 1; j < ketten.length; j++) for (const si of [0, 1]) for (const sj of [0, 1]) {
      const a = ende(ketten[i], si), b = ende(ketten[j], sj), v = sub(b.p, a.p), d = len(v); if (d >= bd) continue;
      const u = norm(v); if (!a.t && !b.t) continue; if (gesperrt(a.p, b.p)) continue;
      if (a.t && a.t[0] * u[0] + a.t[1] * u[1] < 0.85) continue;
      if (b.t && -(b.t[0] * u[0] + b.t[1] * u[1]) < 0.85) continue;
      bd = d; best = [i, si, j, sj];
    }
    if (!best) return ketten;
    const [i, si, j, sj] = best; const A = si ? ketten[i] : [...ketten[i]].reverse(), B = sj ? [...ketten[j]].reverse() : ketten[j];
    ketten.splice(j, 1); ketten[i] = [...A, ...B];
  }
}

// ---------- Linien ----------
const linien = [], spitzen = [], bericht = [];
// Kette teilen, wo die Strichmitten nicht in einen gleichmäßigen Takt passen (Ecken, geschlossene Lücken): sonst liefe die Phase weg
function teilen(kt) {
  const tl = kt.teile; if (tl.length < 3) return [kt];
  const pk = tl.map((t) => [t.cx, t.cy]); const a = abtasten(pk), s = bogen(a);
  const medN = median(tl.map((t) => t.n)); const u = tl.map((t) => projektion(a, s, [t.cx, t.cy]));
  const { P, u0 } = muster(a, s, tl);
  const res = u.map((x, i) => (tl[i].n >= 0.85 * medN ? x - u0 - Math.round((x - u0) / P) * P : null));
  let best = -1, bs = 2.5;
  for (let i = 1; i < tl.length; i++) {
    let l = i - 1; while (l >= 0 && res[l] === null) l--; let r = i; while (r < tl.length && res[r] === null) r++;
    if (l < 0 || r >= tl.length) continue; const spr = Math.abs(res[r] - res[l]) + Math.abs(Math.abs(u[i] - u[i - 1]) - P) * 0.5;
    if (spr > bs && i >= 1 && i <= tl.length - 1) { bs = spr; best = i; }
  }
  if (best < 0) return [kt];
  return [...teilen({ ...kt, teile: tl.slice(0, best), kopfE: null }), ...teilen({ ...kt, teile: tl.slice(best), kopfA: null })];
}
function linieAus(kt0, K) {
  const stuecke = teilen(kt0);
  if (stuecke.length > 1) {
    // Teilstücke übernehmen die Richtung der ganzen Kette (zur Spitze; Doppelpfeil: von der Mitte weg)
    const n0 = kt0.teile.length;
    stuecke.forEach((k) => {
      let erz = kt0.erzwungen;
      if (!erz && kt0.kopfA && kt0.kopfE) { const i = kt0.teile.indexOf(k.teile[0]) + k.teile.length / 2; erz = i > n0 / 2 ? 'vor' : 'rueck'; }
      else if (!erz && (kt0.kopfA || kt0.kopfE)) erz = kt0.kopfE ? 'vor' : 'rueck';
      linieAus({ ...k, kopfA: k.kopfA && !(kt0.kopfA && kt0.kopfE && erz === 'vor') ? k.kopfA : k.kopfA, erzwungen: erz }, K);
    });
    return;
  }
  const kt = kt0; const { art, teile: tl } = kt;
  if (tl.length < 2) { spitzen.push({ farbe: K.farbe, d: umriss(tl[0], w), rang: K.rang }); bericht.push(`${K.name}/${art.name} Einzelstück ${ri(tl[0])} stehend`); return; }
  const medN = median(tl.map((t) => t.n)), voll = tl.filter((t) => t.n >= 0.85 * medN);
  const L = art.punkt ? 0 : median(voll.map((t) => t.laenge));
  const b = art.punkt ? Math.sqrt((4 * medN) / Math.PI) * 1.02 : median(voll.map((t) => t.n / t.laenge));
  const halb = art.punkt ? b / 2 : L / 2;
  const pk = tl.map((t) => [t.cx, t.cy]);
  const t0 = norm(sub(pk[0], pk[1])), tn = norm(sub(pk.at(-1), pk.at(-2)));
  let kp = [add(pk[0], mul(t0, halb + 1)), ...pk, add(pk.at(-1), mul(tn, halb + 1))];
  const dash = art.punkt ? 0 : Math.max(0, L - b);
  const id = `${K.name}-${art.name}-${Math.round(tl[0].cx)}-${Math.round(tl[0].cy)}`;
  const neu = (d, off, laenge, zusatz) => linien.push({ id: id + (zusatz ?? ''), farbe: K.farbe, d, b: f1(b), dash: f1(dash), luecke: 0, off, laenge: f1(laenge), rang: K.rang, ...(art.dauer ? { dauer: art.dauer } : {}) });
  let modus, grund;
  if (kt.erzwungen && !(kt.kopfA && kt.kopfE)) { modus = kt.erzwungen; grund = 'Teilstück, Richtung der ganzen Linie'; }
  else if (kt.kopfA && kt.kopfE) { modus = 'doppel'; grund = 'Doppelpfeil, von der Mitte nach außen'; }
  else if (kt.kopfE || kt.kopfA) { modus = kt.kopfE ? 'vor' : 'rueck'; grund = 'zur Spitze'; }
  else {
    const A = kp[0], E = kp.at(-1), Z = P.zentrum, dA = len(sub(A, Z)), dE = len(sub(E, Z)), lg = len(sub(E, A));
    const lr = () => { const v = sub(E, A); return Math.abs(v[0]) >= Math.abs(v[1]) ? (v[0] >= 0 ? 'vor' : 'rueck') : (v[1] >= 0 ? 'vor' : 'rueck'); };
    if (art.regel === 'uhrzeiger') { let s = 0; for (let i = 1; i < kp.length; i++) { const p = sub(kp[i - 1], Z), q = sub(kp[i], kp[i - 1]); s += p[0] * q[1] - p[1] * q[0]; } modus = s >= 0 ? 'vor' : 'rueck'; grund = 'ohne Spitze: im Uhrzeigersinn'; }
    else if ((art.regel === 'weg' || art.regel === 'zur-mitte') && Math.abs(dA - dE) > 0.15 * lg) {
      const weg = dE > dA ? 'vor' : 'rueck'; modus = art.regel === 'weg' ? weg : (weg === 'vor' ? 'rueck' : 'vor');
      grund = art.regel === 'weg' ? 'ohne Spitze: vom Grundstück weg' : 'ohne Spitze: zum Platz hin (Anlauf eines Pfeils)';
    } else { modus = lr(); grund = 'ohne Spitze, Richtung nicht eindeutig: links→rechts bzw. oben→unten'; }
  }
  if (modus === 'rueck') kp = kp.reverse();
  const a = abtasten(kp), s = bogen(a); const { P: T, u0 } = muster(a, s, tl);
  const anfang = kp[0], ziel = kp.at(-1);
  if (modus !== 'doppel') {
    const off = ((-(u0 - dash / 2)) % T + T) % T;
    neu(pfadDurch(kp), f1(off), s.at(-1));
  } else {
    const mitte = s.at(-1) / 2, pM = a[s.findIndex((x) => x >= mitte)];
    const vorM = pk.filter((p) => projektion(a, s, p) < mitte - 5), nachM = pk.filter((p) => projektion(a, s, p) > mitte + 5);
    if (projektion(a, s, pk[0]) > projektion(a, s, pk.at(-1))) { vorM.reverse(); nachM.reverse(); }
    const h1 = [pM, ...nachM, ziel], h2 = [pM, ...vorM.reverse(), anfang];
    neu(pfadDurch(h1), f1((((mitte - (u0 - dash / 2)) % T) + T) % T), bogen(abtasten(h1)).at(-1), '-a');
    neu(pfadDurch(h2), f1(((((u0 + dash / 2) - mitte) % T) + T) % T), bogen(abtasten(h2)).at(-1), '-b');
  }
  const zl = linien.length; linien[zl - 1].luecke = f1(T - dash); if (modus === 'doppel') linien[zl - 2].luecke = f1(T - dash);
  bericht.push(`${K.name}/${art.name} ${tl.length} Teile ${ri(tl[0])}–${ri(tl.at(-1))}: Takt ${T.toFixed(1)}, Strich ${L.toFixed(1)}, Breite ${b.toFixed(1)} · ${grund}` + (modus === 'doppel' ? '' : ` → nach (${Math.round(ziel[0])},${Math.round(ziel[1])})`));
}

const alleMaske = new Uint8Array(w * h);
P.klassen.forEach((K, rang) => {
  K.rang = rang;
  const m = maske(roh, K.test);
  if (K.bereich) for (let p = 0; p < w * h; p++) if (m[p] && !K.bereich(p % w, (p / w) | 0)) m[p] = 0;
  for (let p = 0; p < w * h; p++) if (m[p]) alleMaske[p] = 1;
  // verbinde: Striche, die feine Linien darüber zerschneiden, über r px zusammenfassen (gemessen werden nur die echten Pixel)
  const T = K.verbinde ? teile(dehnen(m, w, h, K.verbinde), w, h, 1).teile.map((t) => beschreiben(t.px.filter((q) => m[q]), w, t.id)).filter((t) => t.n > 0) : teile(m, w, h, 1).teile;
  const koepfe = T.filter(K.kopf), rest = [], nachArt = K.arten.map(() => []);
  for (const t of T) { if (K.kopf(t)) continue; const ai = K.arten.findIndex((a) => t.n >= a.n[0] && t.n <= a.n[1]); if (ai < 0) rest.push(t); else nachArt[ai].push(t); }
  const ketten = []; SPERRE = koepfe;
  K.arten.forEach((art, ai) => {
    const tl = nachArt[ai]; if (tl.length < 2) { rest.push(...tl); return; }
    const takt = naechsterAbstand(tl);
    const kk = verbinden(bilden(tl, takt * 1.7), takt * (art.luecke ?? 2.6));
    for (const k of kk) { if (k.length < 2) rest.push(...k); else ketten.push({ art, teile: k, takt }); }
    console.log(`${K.name}/${art.name}: ${tl.length} Teile, Takt≈${takt.toFixed(1)}, Ketten ${kk.filter((k) => k.length >= 2).length}`);
  });
  for (const kopf of koepfe) {
    let best = null, bd = K.kopfAbstand ?? 160;
    for (const kt of ketten) for (const seite of [0, 1]) {
      if (seite ? kt.kopfE : kt.kopfA) continue;
      const e = ende(kt.teile, seite), zu = sub([kopf.cx, kopf.cy], e.p), d = len(zu);
      if (d >= bd || d > kt.takt * 2.6 + 40) continue; const u = norm(zu); if (e.t[0] * u[0] + e.t[1] * u[1] < 0.3) continue;
      bd = d; best = [kt, seite];
    }
    if (best) best[0][best[1] ? 'kopfE' : 'kopfA'] = kopf; else console.log('  Spitze ohne Linie', kopf.n, ri(kopf));
    spitzen.push({ farbe: K.farbe, d: umriss(kopf, w), rang });
  }
  for (const r of rest) { spitzen.push({ farbe: K.farbe, d: umriss(r, w), rang }); }
  console.log(`  ${K.name}: Spitzen ${koepfe.length}, Reststücke (stehend) ${rest.length}` + (rest.length ? ': ' + rest.slice(0, 30).map((r) => r.n + ri(r)).join(' ') : ''));
  for (const kt of ketten) linieAus(kt, K);
});
bericht.forEach((z) => console.log('  ' + z));
if (NUR_ANALYSE) process.exit(0);

// ---------- Ausgabe ----------
linien.sort((a, b) => a.rang - b.rang); spitzen.sort((a, b) => a.rang - b.rang);
const daten = { quelle: `Schwarzplan, ${name} (Rasterbild ${w}×${h})`, viewBox: `0 0 ${w} ${h}`, linien: linien.map(({ rang, ...l }) => l), spitzen: spitzen.map(({ rang, ...s }) => s) };
fs.writeFileSync(`src/data/ww-pfeile-${name}.json`, JSON.stringify(daten));

// Retusche (Pfeilfarben sind im Bild rein, ohne Kantenglättung: Maske 1 px erweitert)
const { d: ret, gefuellt, notfall } = fuellen(roh, dehnen(alleMaske, w, h, 1));
console.log('Retusche:', gefuellt, 'Pixel gefüllt, ohne Spanne', notfall);
await sharp(ret, { raw: { width: w, height: h, channels: 3 } }).png({ compressionLevel: 6 }).toFile(ARBEIT + name + '-ohne-pfeile.png');
await sharp(ret, { raw: { width: w, height: h, channels: 3 } }).resize(6000, 6000, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
  .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(P.bildAus ?? `src/assets/wohnen-wachsen/plaene/sp-${name}-ohne-pfeile.jpg`);

// Kontrolle
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${daten.viewBox}" width="${w}" height="${h}">` +
  daten.linien.map((z) => `<path d="${z.d}" fill="none" stroke="${z.farbe}" stroke-width="${z.b}" stroke-linecap="round" stroke-dasharray="${z.dash} ${z.luecke}" stroke-dashoffset="${z.off}"/>`).join('') +
  daten.spitzen.map((z) => `<path d="${z.d}" fill="${z.farbe}"/>`).join('') + '</svg>';
// unter: SVG auf Weiß, das Bild ohne Pfeile multipliziert darüber (wie im Browser); sonst SVG über dem Bild
const zusammen = P.unter
  ? await sharp({ create: { width: w, height: h, channels: 3, background: '#ffffff' } }).composite([{ input: Buffer.from(svg) }, { input: ret, raw: { width: w, height: h, channels: 3 }, blend: 'multiply' }]).removeAlpha().raw().toBuffer()
  : await sharp(ret, { raw: { width: w, height: h, channels: 3 } }).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).removeAlpha().raw().toBuffer();
let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let p = 0; p < w * h; p++) if (alleMaske[p]) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
const rahmen = { left: Math.max(0, x0 - 60), top: Math.max(0, y0 - 60) }; rahmen.width = Math.min(w, x1 + 60) - rahmen.left; rahmen.height = Math.min(h, y1 + 60) - rahmen.top;
const FB = P.feedback ?? '_feedback/runde6h'; fs.mkdirSync(FB, { recursive: true });
const differenz = async (bild, datei) => {
  const diff = Buffer.alloc(w * h); let stark = 0;
  for (let p = 0, i = 0; p < w * h; p++, i += 3) { const dd = Math.abs(roh.d[i] - bild[i]) + Math.abs(roh.d[i + 1] - bild[i + 1]) + Math.abs(roh.d[i + 2] - bild[i + 2]); if (dd > 150) stark++; diff[p] = 255 - Math.min(255, dd); }
  await sharp(diff, { raw: { width: w, height: h, channels: 1 } }).extract(rahmen).resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).png().toFile(datei);
  return stark;
};
await differenz(ret, `${FB}/${name}_1_original_retusche.png`);
const stark = await differenz(zusammen, `${FB}/${name}_2_original_retusche_svg.png`);
console.log(`Linien ${daten.linien.length}, Spitzen/Reststücke ${daten.spitzen.length}, stark abweichend ${stark} von ${w * h} (${((stark / (w * h)) * 100).toFixed(3)} %)`);
