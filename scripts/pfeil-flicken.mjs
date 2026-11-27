// Dynamik-Redesign Schritt 1: „Flicken“ für das Einzeichnen der Pfeile (components/Pfeile.astro).
// Ein Flicken zeigt das Diagramm an den Stellen der gedruckten Pfeile so, als gäbe es dort keinen Pfeil: Die Pfeilflächen
// (aus src/data/pfeile.json, leicht vergrößert) werden von außen nach innen aus den Nachbarpixeln aufgefüllt.
// Gespeichert werden nur diese Flächen (Rest transparent). Auf der Seite liegt der Flicken über dem Pfeil und wird beim
// Scrollen weggewischt – statt einer einfarbigen Abdeckung, die über Linien und Flächen als helle Schliere sichtbar war.
// Die Originalbilder bleiben unverändert. Ausgabe: src/assets/pfeil-flicken/NN.webp
//   09–12: Quelle orig/NN.jpg, Blattfarbe eingerechnet (wie mix-blend-mode: multiply auf --grund im Browser)
//   20–22: Quelle schwarzplan/grund-NN.jpg (Blattfarbe dort schon eingerechnet)
// Aufruf: node scripts/pfeil-flicken.mjs
import sharp from 'sharp';
import fs from 'fs';

const daten = JSON.parse(fs.readFileSync('src/data/pfeile.json', 'utf8'));
const GRUND = [0xee, 0xed, 0xe8]; // --grund (src/styles/global.css)
const quellen = {
  '09': ['src/assets/wohnen-wachsen/orig/09.jpg', true], '10': ['src/assets/wohnen-wachsen/orig/10.jpg', true],
  '11': ['src/assets/wohnen-wachsen/orig/11.jpg', true], '12': ['src/assets/wohnen-wachsen/orig/12.jpg', true],
  '20': ['src/assets/schwarzplan/grund-20.jpg', false], '21': ['src/assets/schwarzplan/grund-21.jpg', false], '22': ['src/assets/schwarzplan/grund-22.jpg', false],
};
// Vergrößerung der Pfeilfläche (Strichbreite in Bildpixeln): erfasst die Kantenglättung des Drucks und Strichel,
// die die nachgezeichnete Form nicht ganz einschließt (gestrichelte Pfeile in 20–22)
const RAND = 10;
const geflickt = (g) => g.art === 'fluss' || g.art === 'puls' || g.art === 'glut';
fs.mkdirSync('src/assets/pfeil-flicken', { recursive: true });

// Schritt 1b – Vorlage statt Raten (09–11): Die Schnitte 09, 10, 11 haben dieselbe Grundzeichnung (Decken, Wände,
// Feinlinien). Unter einem Pfeil in 09 wird diese Zeichnung aus 10 und 11 übernommen (wo dort kein Pfeil liegt);
// zählt nur, was in beiden Vorlagen steht (hellerer Wert je Kanal), damit Eigenes einer Vorlage nicht durchschlägt.
// Der Farbton des Blattes (z. B. grüne Kerne in 09) kommt als Verhältnis Bild/Vorlage aus der Umgebung.
// Lage der Vorlage im Bild (gemessen an grauen Bauteilen, Raster 2048 × 1024): x_bild = cx + (x_vorlage − cx)·sk + dx
const VORLAGEN = {
  '09': [['10', { sk: 1, dx: 0, dy: -2 }], ['11', { sk: 0.999, dx: 2, dy: -1 }]],
  '10': [['11', { sk: 1.001, dx: 0, dy: 0.5 }], ['09', { sk: 1.004, dx: -3, dy: 1.5 }]],
  '11': [['10', { sk: 0.999, dx: 0, dy: -0.5 }], ['09', { sk: 1, dx: -2, dy: 2 }]],
};
// Schritt 1b – Sonnenstrahl 12 (glut): halbtransparente gelbe Fläche über der Zeichnung (multiplizierend). Ihr Farbton Y
// wird an Stellen über weißem Grund abgelesen (dort Bild = Y), über die Fläche verteilt und herausgerechnet: Grund = Bild / Y.
const ENTFAERBEN = new Set(['12']);

const lade = async (nr) => sharp(quellen[nr][0]).resize(daten[nr].w, daten[nr].h, { fit: 'fill' }).removeAlpha().raw().toBuffer();
const maske = async (nr, rand, alle = false) => {
  const p = daten[nr];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.w}" height="${p.h}">${p.gruppen.filter((g) => alle || geflickt(g)).map((g) => `<path d="${g.d}" fill="#fff" stroke="#fff" stroke-width="${rand}" stroke-linejoin="round"/>`).join('')}</svg>`;
  const m = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const out = new Uint8Array(p.w * p.h);
  for (let i = 0; i < out.length; i++) out[i] = m[i * 4 + 3] > 8 ? 1 : 0;
  return out;
};
// Auffüllen in Wellen von außen nach innen: jedes unbekannte Pixel bekommt das Mittel seiner schon bekannten 8 Nachbarn
function auffuellen(feld, bekanntIn, W, H) {
  const N = W * H;
  const rgb = feld;
  const bekannt = Uint8Array.from(bekanntIn);
  let rand = [];
  for (let i = 0; i < N; i++) if (!bekannt[i]) { const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && bekannt[yy * W + xx]) { rand.push(i); dy = dx = 2; } } }
  let wellen = 0;
  while (rand.length) {
    wellen++;
    const neu = [];
    for (const i of rand) {
      const x = i % W, y = (i / W) | 0; let r = 0, g = 0, b = 0, z = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (bekannt[j] === 1) { const w = dx && dy ? 0.7 : 1; r += rgb[j * 3] * w; g += rgb[j * 3 + 1] * w; b += rgb[j * 3 + 2] * w; z += w; } }
      if (z) { rgb[i * 3] = r / z; rgb[i * 3 + 1] = g / z; rgb[i * 3 + 2] = b / z; }
    }
    for (const i of rand) bekannt[i] = 2; // erst nach der Welle als bekannt zählen (gleichmäßiges Wachsen)
    for (const i of rand) {
      bekannt[i] = 1;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (bekannt[j] === 0) { bekannt[j] = 3; neu.push(j); } }
    }
    for (const j of neu) bekannt[j] = 0;
    rand = neu;
  }
  return wellen;
}
// bilineares Abtasten eines RGB-Puffers
const abtasten = (b, W, H, x, y, aus) => {
  if (x < 0 || y < 0 || x > W - 1.001 || y > H - 1.001) return false;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  for (let c = 0; c < 3; c++) {
    const i = (y0 * W + x0) * 3 + c;
    aus[c] = (b[i] * (1 - fx) + b[i + 3] * fx) * (1 - fy) + (b[i + W * 3] * (1 - fx) + b[i + W * 3 + 3] * fx) * fy;
  }
  return true;
};

for (const [nr, [, mischen]] of Object.entries(quellen)) {
  const p = daten[nr];
  const W = p.w, H = p.h, N = W * H;
  if (!p.gruppen.some(geflickt)) { fs.rmSync(`src/assets/pfeil-flicken/${nr}.webp`, { force: true }); console.log(nr, 'nichts zu flicken'); continue; }
  const bild = await lade(nr);
  // Strahl (12): weichere Kante als die Pfeile → breiterer Rand; Entfärben ändert weißen Grund nicht (Y = weiß)
  // 09–11 (Vorlage): breiterer Rand erfasst auch den zarten Farbsaum der Pfeile – die Vorlage rät nichts dazu
  const lochBreite = ENTFAERBEN.has(nr) ? 2.4 * RAND : VORLAGEN[nr] ? 2 * RAND : RAND;
  const loch = await maske(nr, lochBreite);
  const rgb = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) rgb[i] = bild[i];
  const bekannt = new Uint8Array(N);
  for (let i = 0; i < N; i++) bekannt[i] = loch[i] ? 0 : 1;
  let wellen = 0, art = 'auffuellen';

  if (ENTFAERBEN.has(nr)) {
    // Farbton Y der gelben Fläche: abgelesen, wo der Grund weiß ist (Rot ≈ 255, deutlich gelb), dann verteilt
    art = 'entfaerben';
    const Y = new Float32Array(N * 3).fill(255);
    const yBekannt = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (!loch[i]) { yBekannt[i] = 1; continue; } // außerhalb: kein Gelb (Y = weiß)
      const r = bild[i * 3], g = bild[i * 3 + 1], b = bild[i * 3 + 2];
      if (r >= 249 && g >= 240) { yBekannt[i] = 1; Y[i * 3] = r; Y[i * 3 + 1] = g; Y[i * 3 + 2] = b; }
    }
    wellen = auffuellen(Y, yBekannt, W, H);
    for (let i = 0; i < N; i++) if (loch[i]) {
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, (bild[i * 3 + c] * 255) / Math.max(1, Y[i * 3 + c]));
      // Zeichnung unter dem Strahl ist unbunt: wo Y überschätzt ist (graues Dach), nicht ins Bläuliche kippen
      rgb[i * 3 + 2] = Math.min(rgb[i * 3 + 2], Math.max(rgb[i * 3], rgb[i * 3 + 1]) + 2);
    }
  } else {
    wellen = auffuellen(rgb, bekannt, W, H); // Rückfall (auch für Stellen ohne Vorlage)
  }

  let ausVorlage = 0;
  if (VORLAGEN[nr]) {
    art = 'vorlage';
    const cx = W / 2, cy = H / 2;
    const vorlagen = [];
    for (const [v, t] of VORLAGEN[nr]) vorlagen.push({ b: await lade(v), m: await maske(v, RAND + 6, true), t });
    // Vorlage R im Bildraster, nur aus Vorlagen ohne Pfeil an dieser Stelle. Bei zweien bestimmt die erste (besser
    // deckende) die Lage; die zweite muss eine dunkle Stelle im Umkreis von 1 px bestätigen (sonst zählt ihr Papier) –
    // so schlägt Eigenes einer Vorlage nicht durch, und 1 px Versatz zwischen den Vorlagen löscht keine Feinlinie.
    const R = new Float32Array(N * 3), hatR = new Uint8Array(N);
    const tmp = [0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let n = 0;
      for (const { b, m, t } of vorlagen) {
        const xv = cx + (x - cx - t.dx) / t.sk, yv = cy + (y - cy - t.dy) / t.sk;
        const xi = Math.round(xv), yi = Math.round(yv);
        if (xi < 1 || yi < 1 || xi >= W - 1 || yi >= H - 1 || m[yi * W + xi]) continue;
        if (n === 0) {
          if (!abtasten(b, W, H, xv, yv, tmp)) continue;
          for (let c = 0; c < 3; c++) R[i * 3 + c] = tmp[c];
        } else {
          for (let c = 0; c < 3; c++) {
            let mn = 255;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mn = Math.min(mn, b[((yi + dy) * W + xi + dx) * 3 + c]);
            R[i * 3 + c] = Math.max(R[i * 3 + c], mn);
          }
        }
        n++;
      }
      hatR[i] = n ? 1 : 0;
    }
    // Farbton des Blattes: Verhältnis Bild / Vorlage, nur wo beide Papier zeigen (hell, auch 2 px Umgebung –
    // sonst macht ein Versatz von 1–2 px aus einer Deckenkante einen falschen Abdunklungsfaktor)
    const V = new Float32Array(N * 3).fill(1), vBekannt = new Uint8Array(N);
    const sperre = await maske(nr, lochBreite + 16); // Farbton nicht im Saum der Pfeile ablesen
    // nur glatte Flächen: Vorlage = Papier, Bild hell, und in 5 × 5 px weder im Bild noch in der Vorlage eine Linie
    const lumR = new Float32Array(N), lumB = new Float32Array(N);
    for (let i = 0; i < N; i++) { lumR[i] = hatR[i] ? (R[i * 3] + R[i * 3 + 1] + R[i * 3 + 2]) / 3 : 0; lumB[i] = (bild[i * 3] + bild[i * 3 + 1] + bild[i * 3 + 2]) / 3; }
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * W + x;
      if (sperre[i] || !hatR[i] || lumR[i] < 235 || lumB[i] < 190) continue;
      let rMin = 255, rMax = 0, bMin = 255, bMax = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = i + dy * W + dx; rMin = Math.min(rMin, lumR[j]); rMax = Math.max(rMax, lumR[j]); bMin = Math.min(bMin, lumB[j]); bMax = Math.max(bMax, lumB[j]); }
      if (rMax - rMin > 12 || bMax - bMin > 12) continue;
      vBekannt[i] = 1;
      for (let c = 0; c < 3; c++) V[i * 3 + c] = Math.min(1.15, Math.max(0.5, bild[i * 3 + c] / Math.max(1, R[i * 3 + c])));
    }
    // Verteilen entlang Zeile oder Spalte: lineare Mischung der nächsten bekannten Werte links/rechts bzw. oben/unten;
    // genommen wird die Richtung, deren beide Enden besser übereinstimmen (grüne Kerne = senkrechte Streifen →
    // senkrecht, Kanten bleiben gerade). Wo keine Richtung greift: Auffüllen in Wellen.
    const SUCHE = 220;
    const ende = (i, sx, sy) => { let x = i % W, y = (i / W) | 0; for (let k = 1; k <= SUCHE; k++) { x += sx; y += sy; if (x < 0 || y < 0 || x >= W || y >= H) return null; const j = y * W + x; if (vBekannt[j]) return [j, k]; } return null; };
    const V2 = Float32Array.from(V), v2Bekannt = Uint8Array.from(vBekannt);
    for (let i = 0; i < N; i++) {
      if (!loch[i] || vBekannt[i]) continue;
      let best = null;
      for (const [a, b] of [[ende(i, -1, 0), ende(i, 1, 0)], [ende(i, 0, -1), ende(i, 0, 1)]]) {
        if (!a || !b) continue;
        // Abweichung der Enden + Weglänge (kurze Richtung bevorzugt: ein Pfeil quer durch einen Kern wird senkrecht
        // überbrückt, nicht waagerecht von Papier zu Papier)
        let d = (a[1] + b[1]) / 150; for (let c = 0; c < 3; c++) d += Math.abs(V[a[0] * 3 + c] - V[b[0] * 3 + c]);
        if (!best || d < best.d) best = { a, b, d };
      }
      if (!best) continue;
      const t = best.a[1] / (best.a[1] + best.b[1]);
      for (let c = 0; c < 3; c++) V2[i * 3 + c] = V[best.a[0] * 3 + c] * (1 - t) + V[best.b[0] * 3 + c] * t;
      v2Bekannt[i] = 1;
    }
    V.set(V2);
    auffuellen(V, v2Bekannt, W, H);
    for (let i = 0; i < N; i++) {
      if (!loch[i] || !hatR[i]) continue;
      ausVorlage++;
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, R[i * 3 + c] * V[i * 3 + c]);
    }
    // Eigene Linien des Bildes (z. B. grüne Fassadenlinie in 11), die keine Vorlage kennt: läuft eine Linie gerade
    // unter dem Pfeil durch (gleiche Farbe an beiden Lochenden, kurze Lücke) und weicht das Vorlage-Ergebnis davon
    // deutlich ab, werden die beiden Enden verbunden (senkrecht oder waagerecht, kürzere Lücke zuerst).
    const LUECKE = 90;
    const rand2 = (i, sx, sy) => { let x = i % W, y = (i / W) | 0; for (let k = 1; k <= LUECKE; k++) { x += sx; y += sy; if (x < 0 || y < 0 || x >= W || y >= H) return null; const j = y * W + x; if (!loch[j]) return [j, k]; } return null; };
    const farbe = (j) => [bild[j * 3], bild[j * 3 + 1], bild[j * 3 + 2]];
    const abst = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    const neuRgb = Float32Array.from(rgb);
    let verbunden = 0;
    for (let i = 0; i < N; i++) {
      if (!loch[i]) continue;
      // zeigt die Vorlage hier ein Bauteil (Decke, Wand), gilt die Vorlage – nicht über eine Decke hinweg verbinden
      if (hatR[i] && (R[i * 3] + R[i * 3 + 1] + R[i * 3 + 2]) / 3 < 200) continue;
      const kand = [];
      for (const [a, b, sx, sy] of [[rand2(i, 0, -1), rand2(i, 0, 1), 0, 1], [rand2(i, -1, 0), rand2(i, 1, 0), 1, 0]]) {
        if (!a || !b) continue;
        const fa = farbe(a[0]), fb = farbe(b[0]);
        if (abst(fa, fb) > 36) continue; // Enden passen nicht zusammen
        // dieselbe Linie: hinter beiden Enden läuft die Farbe in Suchrichtung weiter (eine quer getroffene Linie nicht)
        const weiter = (j, f, r) => { for (const s of [3, 6, 9]) { const x = (j % W) + r * sx * s, y = ((j / W) | 0) + r * sy * s; if (x < 0 || y < 0 || x >= W || y >= H) return false; const q = y * W + x; if (loch[q] || abst(farbe(q), f) > 40) return false; } return true; };
        if (!weiter(a[0], fa, -1) || !weiter(b[0], fb, 1)) continue;
        const t = a[1] / (a[1] + b[1]);
        const v = [0, 1, 2].map((c) => fa[c] * (1 - t) + fb[c] * t);
        kand.push({ v, lang: a[1] + b[1] });
      }
      if (!kand.length) continue;
      kand.sort((p, q) => p.lang - q.lang);
      const { v } = kand[0];
      const jetzt = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
      if (abst(v, jetzt) < 60) continue; // Vorlage stimmt schon
      // nur, wenn die Endfarbe nicht Papier ist (eine Linie / Fläche des Bildes) – Papier liefert die Vorlage richtig
      if (v[0] + v[1] + v[2] > 3 * 225) continue;
      for (let c = 0; c < 3; c++) neuRgb[i * 3 + c] = v[c];
      verbunden++;
    }
    rgb.set(neuRgb);
    if (verbunden) console.log(nr, 'eigene Linien verbunden (Pixel):', verbunden);
  }
  // Ausgabe: nur die Lochflächen, Blattfarbe ggf. eingerechnet, Rest transparent
  const aus = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    if (!loch[i]) continue;
    for (let c = 0; c < 3; c++) { const v = rgb[i * 3 + c]; aus[i * 4 + c] = Math.round(mischen ? (v * GRUND[c]) / 255 : v); }
    aus[i * 4 + 3] = 255;
  }
  const ziel = `src/assets/pfeil-flicken/${nr}.webp`;
  await sharp(aus, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 86, alphaQuality: 100, effort: 6 }).toFile(ziel);
  const lp = loch.reduce((a, v) => a + v, 0);
  console.log(nr, `${W}×${H}`, art, 'Lochpixel', lp, ausVorlage ? `aus Vorlage ${Math.round((100 * ausVorlage) / lp)} %` : '', 'Wellen', wellen, '→', ziel, Math.round(fs.statSync(ziel).size / 1024) + ' KB');
}
