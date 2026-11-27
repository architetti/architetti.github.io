// Gemeinsame kleine Effekte: Scan-Übergang und Bit-Effekt (Text-Scramble)

/** Höhe eines Elements ohne Layout-Lesen im Scroll (ResizeObserver, zwischengespeichert). */
const hoehen = new WeakMap<Element, number>();
let hoehenBeobachter: ResizeObserver | null = null;
export function hoeheVon(el: HTMLElement) {
  let h = hoehen.get(el);
  if (h === undefined) {
    h = el.offsetHeight; // einmal beim ersten Aufruf
    hoehen.set(el, h);
    hoehenBeobachter ??= new ResizeObserver((e) => e.forEach((x) => hoehen.set(x.target, (x.target as HTMLElement).offsetHeight)));
    hoehenBeobachter.observe(el);
  }
  return h;
}

export const bewegt = () => document.documentElement.classList.contains('anim');

/** Scan-Übergang: setzt für Fortschritt p (0–1) die Lage der beiden grünen Linien als --sa/--sb (in %). */
export function scanWerte(p: number, band = 16): [number, number] {
  return [Math.max(0, Math.min(100, p * (100 + band) - band)), Math.min(100, p * (100 + band))];
}

export function scan(el: HTMLElement, p: number, band = 16) {
  const [oben, unten] = scanWerte(p, band);
  const h = hoeheVon(el); // zwischengespeichert, kein Layout-Lesen je Bild (Sitzung A)
  el.style.setProperty('--sa', oben + '%');
  el.style.setProperty('--sb', unten + '%');
  el.style.setProperty('--ya', (oben / 100) * h + 'px');
  el.style.setProperty('--yb', (unten / 100) * h + 'px');
  el.classList.toggle('scan-laeuft', p > 0.001 && p < 0.999);
}

/** Bit-Feld: füllt ein Feld blockweise (zufällige Reihenfolge) mit Farbe und löst es wieder auf. */
export function bitFeld(feld: HTMLElement, farbe: string, block = 7, dauer = 300) {
  const c = document.createElement('canvas');
  c.className = 'bitfeld';
  c.setAttribute('aria-hidden', 'true');
  feld.prepend(c);
  const stift = c.getContext('2d')!;
  let spalten = 0, reihen = 0, folge = new Float32Array(0);
  let p = 0, ziel = 0, raf = 0, zuletzt = 0;

  const messen = () => {
    const r = feld.getBoundingClientRect();
    c.width = Math.ceil(r.width);
    c.height = Math.ceil(r.height);
    spalten = Math.ceil(c.width / block);
    reihen = Math.ceil(c.height / block);
    folge = Float32Array.from({ length: spalten * reihen }, () => Math.random());
  };
  const zeichnen = () => {
    stift.clearRect(0, 0, c.width, c.height);
    stift.fillStyle = farbe;
    for (let i = 0; i < folge.length; i++) {
      if (folge[i] < p) stift.fillRect((i % spalten) * block, Math.floor(i / spalten) * block, block, block);
    }
    feld.classList.toggle('gefuellt', p > 0.5);
  };
  const lauf = (jetzt: number) => {
    const schritt = (jetzt - zuletzt) / dauer;
    zuletzt = jetzt;
    p = ziel > p ? Math.min(ziel, p + schritt) : Math.max(ziel, p - schritt);
    zeichnen();
    raf = p !== ziel ? requestAnimationFrame(lauf) : 0;
  };
  const setze = (z: number) => {
    if (!spalten) messen();
    ziel = z;
    if (!bewegt()) { p = z; zeichnen(); return; }
    if (!raf) { zuletzt = performance.now(); raf = requestAnimationFrame(lauf); }
  };
  feld.addEventListener('pointerenter', () => setze(1));
  feld.addEventListener('pointerleave', () => { if (document.activeElement !== feld || !feld.matches(':focus-visible')) setze(0); });
  feld.addEventListener('focus', () => setze(1));
  feld.addEventListener('blur', () => setze(0));
  window.addEventListener('resize', () => { spalten = 0; });
}

/** Angeheftete Scroll-Szenen nur mit Bewegung und auf breiten Bildschirmen; sonst stehen die Bilder untereinander. */
export const szeneErlaubt = () => bewegt() && window.matchMedia('(min-width: 900px)').matches;

/** „[ÜBERSPRINGEN]“ oben rechts in einer angehefteten Sequenz: springt ans Ende der Sequenz. */
export function ueberspringen(sek: HTMLElement, ende: () => number) {
  const k = document.createElement('button');
  k.type = 'button';
  k.className = 'skip mono';
  k.textContent = '[Überspringen]';
  k.addEventListener('click', () => window.scrollTo({ top: ende() + 2, behavior: 'instant' }));
  sek.append(k);
}

/** Passung zweier Pläne: Ziel liegt im Ausgangsplan mit Maßstab s, Drehung grad, Versatz tx/ty
 *  (alles in Anteilen der Bühnenbreite). f/ox/oy = Endlage des Ziels in der Bühne, cx/cy = Blickpunkt beim Zoomen. */
export interface Passung { s: number; grad: number; tx: number; ty: number; f?: number; ox?: number; oy?: number; cx: number; cy: number }

/** CSS-Matrix für Zoomfortschritt k (0 = Ausgangsplan füllt die Bühne, 1 = Zielplan liegt deckungsgleich in der Bühne). */
export function zoomMatrix(k: number, p: Passung, breite: number) {
  const f = p.f ?? 1, ox = p.ox ?? 0, oy = p.oy ?? 0;
  const S = Math.exp(k * Math.log(f / p.s));
  const w = (-p.grad * Math.PI * k) / 180;
  const c = Math.cos(w) * S, s = Math.sin(w) * S;
  // Endlage des Blickpunkts: E(c) = F · M⁻¹(c)
  const we = (-p.grad * Math.PI) / 180, Se = f / p.s;
  const dx = p.cx - p.tx, dy = p.cy - p.ty;
  const ex = ox + Se * (Math.cos(we) * dx - Math.sin(we) * dy);
  const ey = oy + Se * (Math.sin(we) * dx + Math.cos(we) * dy);
  const zx = p.cx + (ex - p.cx) * k, zy = p.cy + (ey - p.cy) * k;
  const e = (zx - (c * p.cx - s * p.cy)) * breite, g = (zy - (s * p.cx + c * p.cy)) * breite;
  return `matrix(${c.toFixed(5)},${s.toFixed(5)},${(-s).toFixed(5)},${c.toFixed(5)},${e.toFixed(2)},${g.toFixed(2)})`;
}

const ZEICHEN ='ABCDEFGHIKLMNOPRSTUVWXZ0123456789/+#–';

/** Bit-Effekt: Zeichen flackern kurz zufällig durch, dann steht das Wort. Der echte Text bleibt als aria-label lesbar. */
export function bit(el: HTMLElement, dauer = 520) {
  if (!bewegt() || el.dataset.laeuft) return;
  const text = el.dataset.bit || el.textContent || '';
  el.dataset.bit = text;
  // enthält das Element den Vornamen als eigenes Element (<span class="vorname">), danach das Original-HTML wiederherstellen
  const htmlSicher = el.querySelector('.vorname') ? el.innerHTML : null;
  el.dataset.laeuft = '1';
  const start = performance.now();
  const bild = (jetzt: number) => {
    const p = Math.min(1, (jetzt - start) / dauer);
    const fest = Math.floor(p * text.length);
    let aus = text.slice(0, fest);
    for (let i = fest; i < text.length; i++) {
      aus += text[i] === ' ' ? ' ' : ZEICHEN[Math.floor(Math.random() * ZEICHEN.length)];
    }
    el.textContent = aus;
    if (p < 1) requestAnimationFrame(bild);
    else { if (htmlSicher !== null) el.innerHTML = htmlSicher; else el.textContent = text; delete el.dataset.laeuft; }
  };
  requestAnimationFrame(bild);
}

/** Alle Elemente mit [data-bit] bekommen den Effekt beim Hovern/Fokussieren ihres Links. */
export function bitStarten() {
  document.querySelectorAll<HTMLElement>('[data-bit]').forEach((el) => {
    const ziel = el.closest('a, button') ?? el;
    const los = () => bit(el, el.dataset.bitDauer ? Number(el.dataset.bitDauer) : undefined);
    ziel.addEventListener('pointerenter', los);
    ziel.addEventListener('focus', los);
  });
}
