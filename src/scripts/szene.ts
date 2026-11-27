// Gemeinsame Bausteine für flüssige Szenen (Auftrag ANIMATIONEN NEU, Sitzung A). Regeln:
//  1. Animiert werden nur transform und opacity. Keine filter/mask/clip-path-Animation auf großen Flächen:
//     Weichzeichnen = vorab gerechnete unscharfe Fassung (unscharfeFassung) überblenden.
//  2. Bilder sind vor dem Szenenstart geladen UND dekodiert (bereitMachen). Größe per srcset (scripts/bildbreiten.ts).
//  3. will-change nur, solange die Szene läuft (szene → ebenen).
//  4. Ein Ticker (GSAP), ScrollTrigger mit leicht geglättetem scrub, keine Layout-Abfragen im Scroll
//     (Maße nur in onRefresh lesen), ScrollTrigger.refresh() einmal nach dem Laden (einmalAktualisieren).
//  5. Zeitgesteuerte Effekte außerhalb des Bildschirms anhalten (nurSichtbar).
//  6. Mobil, prefers-reduced-motion, ?ruhig=1: unverändert über bewegt()/szeneErlaubt() (scripts/effekte.ts).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const SCRUB = 0.4;

const lade = (img: HTMLImageElement) =>
  img.complete && img.naturalWidth > 0
    ? Promise.resolve()
    : new Promise<void>((ok) => {
        img.addEventListener('load', () => ok(), { once: true });
        img.addEventListener('error', () => ok(), { once: true });
      });

/** Lädt und dekodiert Bilder (lazy → eager), damit beim ersten Einblenden nichts mehr dekodiert werden muss. */
export function bereitMachen(bilder: HTMLImageElement[]): Promise<void> {
  return Promise.all(bilder.map((img) => {
    if (img.loading === 'lazy') img.loading = 'eager';
    return lade(img).then(() => img.decode?.().catch(() => {}));
  })).then(() => {});
}
export const istBereit = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/** Opazität nur bei Änderung schreiben; bei 0 fällt die Ebene ganz aus dem Zeichnen (visibility: hidden). */
export function deck(el: HTMLElement | SVGElement, v: number) {
  const s = v <= 0 ? '0' : v >= 1 ? '1' : v.toFixed(3);
  if (el.style.opacity !== s) el.style.opacity = s;
  const sicht = v <= 0 ? 'hidden' : '';
  if (el.style.visibility !== sicht) el.style.visibility = sicht;
}

/** will-change setzen/entfernen (nur während der Szene). */
export function ebenenAktiv(ebenen: (HTMLElement | SVGElement)[], an: boolean, wert = 'transform, opacity') {
  ebenen.forEach((e) => { e.style.willChange = an ? wert : ''; });
}

/** Ruft an(true/false) auf, wenn das Element den Bildschirm betritt/verlässt (für Laufband, Diashow, Pfeile, Bit-Effekte). */
export function nurSichtbar(el: Element, an: (sichtbar: boolean) => void, rand = '10%') {
  const b = new IntersectionObserver((e) => e.forEach((x) => an(x.isIntersecting)), { rootMargin: rand });
  b.observe(el);
  return () => b.disconnect();
}

/** Ein einziges ScrollTrigger.refresh() nach dem Laden (mehrfache Aufrufe werden zusammengefasst). */
let aktualisierenGeplant = false;
export function einmalAktualisieren() {
  if (aktualisierenGeplant) return;
  aktualisierenGeplant = true;
  const los = () => { ScrollTrigger.sort(); ScrollTrigger.refresh(); };
  if (document.readyState === 'complete') requestAnimationFrame(los);
  else window.addEventListener('load', los, { once: true });
}

/** Höhe ohne Layout-Lesen im Scroll – liegt in effekte.ts (ohne GSAP), hier mit angeboten. */
export { hoeheVon } from './effekte';

/**
 * Unscharfe Fassung eines Bildes, einmal vorab gerechnet (statt filter: blur im Scroll). Liefert eine Leinwand,
 * die deckungsgleich über dem Bild liegt (gleiche CSS-Lage) und nur per opacity eingeblendet wird.
 * Gerechnet wird in einem Web Worker (unscharf.worker.ts: Datei holen, dekodieren, weichzeichnen) – der Hauptthread
 * übernimmt nur das fertige Bild (bitmaprenderer, ohne Kopie). Gemessen: synchron im Hauptthread 38 ms,
 * createImageBitmap(img) 88–100 ms – beides sichtbare Ruckler beim Scrollen.
 * radius = Weichzeichner in Leinwandpixeln · breite = Leinwandbreite · fuellung = Grundfarbe unter dem Bild
 * Ohne Worker/OffscreenCanvas: Rückfall auf die synchrone Fassung im Leerlauf (unscharfeFassungSofort).
 */
let arbeiter: Worker | null = null, auftragNr = 0;
const offen = new Map<number, (b: ImageBitmap | null) => void>();
export async function unscharfeFassung(img: HTMLImageElement, o: { breite?: number; radius?: number; fuellung?: string } = {}): Promise<HTMLCanvasElement> {
  const breite = Math.min(o.breite ?? 1600, img.naturalWidth), radius = o.radius ?? 1.5;
  const sofort = () => new Promise<HTMLCanvasElement>((ok) => (window.requestIdleCallback ?? setTimeout)(() => ok(unscharfeFassungSofort(img, radius, { breite, grund: o.fuellung }))));
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return sofort();
  try {
    arbeiter ??= (() => {
      const w = new Worker(new URL('./unscharf.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ id: number; bild?: ImageBitmap; fehler?: string }>) => { offen.get(e.data.id)?.(e.data.bild ?? null); offen.delete(e.data.id); };
      return w;
    })();
    const id = ++auftragNr;
    const bild = await new Promise<ImageBitmap | null>((ok) => { offen.set(id, ok); arbeiter!.postMessage({ id, url: img.currentSrc || img.src, breite, radius, fuellung: o.fuellung }); });
    if (!bild) return sofort();
    const c = document.createElement('canvas');
    c.width = bild.width; c.height = bild.height;
    const br = c.getContext('bitmaprenderer');
    if (br) br.transferFromImageBitmap(bild);
    else { c.getContext('2d')!.drawImage(bild, 0, 0); bild.close(); }
    return c;
  } catch {
    return sofort();
  }
}

/**
 * Synchrone Fassung (Rückfall): radius = Weichzeichner-Radius in Leinwandpixeln · breite = Leinwandbreite (≤ Bildbreite)
 * grund/multiplizieren = wie „mix-blend-mode: multiply“ auf Blattfarbe (weißer Bildgrund → Blattfarbe).
 */
export function unscharfeFassungSofort(img: HTMLImageElement, radius: number, o: { breite?: number; grund?: string; multiplizieren?: boolean } = {}) {
  const w = Math.max(1, Math.round(Math.min(o.breite ?? 1600, img.naturalWidth)));
  const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
  const roh = document.createElement('canvas');
  roh.width = w; roh.height = h;
  const r = roh.getContext('2d')!;
  if (o.grund) { r.fillStyle = o.grund; r.fillRect(0, 0, w, h); }
  if (o.multiplizieren) r.globalCompositeOperation = 'multiply';
  r.drawImage(img, 0, 0, w, h);
  const aus = document.createElement('canvas');
  aus.width = w; aus.height = h;
  const s = aus.getContext('2d')!;
  const rad = Math.max(0.5, radius);
  const mitFilter = 'filter' in s && (() => { s.filter = 'blur(1px)'; const ok = s.filter === 'blur(1px)'; s.filter = 'none'; return ok; })();
  if (mitFilter) {
    if (o.grund) { s.fillStyle = o.grund; s.fillRect(0, 0, w, h); } // Rand nicht ins Transparente auslaufen lassen
    s.filter = `blur(${rad.toFixed(2)}px)`;
    s.drawImage(roh, 0, 0);
    s.filter = 'none';
  } else {
    // Ohne Canvas-Filter (ältere Safari): verkleinern und weich wieder vergrößern (zweistufig ≈ Weichzeichner)
    const k = document.createElement('canvas');
    k.width = Math.max(1, Math.round(w / (rad * 1.6))); k.height = Math.max(1, Math.round(h / (rad * 1.6)));
    const ks = k.getContext('2d')!;
    ks.imageSmoothingQuality = 'high'; ks.drawImage(roh, 0, 0, k.width, k.height);
    s.imageSmoothingQuality = 'high'; s.drawImage(k, 0, 0, w, h);
  }
  roh.width = roh.height = 0;
  return aus;
}

export interface SzeneOptionen {
  trigger: HTMLElement;
  /** Scrollweg in Pixeln (wird bei jedem refresh neu gefragt) */
  laenge: () => number;
  pin?: boolean | HTMLElement;
  start?: string;
  scrub?: number;
  /** Zeitachse 0 … ende; zeige(t) wird nur bei Änderung von t aufgerufen */
  ende?: number;
  zeige: (t: number) => void;
  /** Maße lesen (Bühne, Leinwand …) – nur hier, nicht in zeige() */
  messen?: () => void;
  /** Ebenen, die während der Szene will-change bekommen */
  ebenen?: (HTMLElement | SVGElement)[];
  /** Bilder, die vor dem Szenenstart geladen/dekodiert sein sollen (Start ca. einen Bildschirm vorher) */
  bilder?: HTMLImageElement[];
}

/**
 * Dynamik-Redesign Schritt 1: Anheften per CSS position: sticky statt GSAP-Pin (position: fixed).
 * Gemessen (Audit Schritt 0): Der Wechsel auf position: fixed am Anfang und Ende jeder Szene zählt in Chrome als
 * Layout-Shift (0,86–0,99 je Szene, Summe 3,76 auf W&W). Sticky bleibt im Fluss und läuft im Compositor – kein Sprung.
 * Die Szene liegt in einer Hülle (.szene-huelle) mit Höhe = Szenenhöhe + Scrollweg; ScrollTrigger misst an der Hülle.
 * Während ScrollTrigger neu vermisst (refreshInit … refresh), ist sticky aus, damit keine verschobene Lage gemessen wird.
 * Nur für start 'top top' und 'center center'; alles andere läuft wie bisher über den GSAP-Pin.
 */
function klebend(el: HTMLElement, start: string, laenge: () => number) {
  const huelle = document.createElement('div');
  huelle.className = 'szene-huelle';
  const cs = getComputedStyle(el);
  // Lage im Elternlayout übernehmen (wie der pin-spacer von GSAP)
  (['marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'gridArea', 'alignSelf', 'justifySelf', 'flexGrow', 'flexShrink', 'flexBasis', 'order'] as const)
    .forEach((k) => { (huelle.style as any)[k] = cs[k]; });
  el.style.margin = '0';
  el.before(huelle);
  huelle.append(el);
  el.classList.add('szene-klebt');
  const mitte = start === 'center center';
  let h = 0;
  const vermessen = () => {
    el.classList.remove('szene-klebt');
    h = el.offsetHeight;
    huelle.style.height = `${Math.round(h + laenge())}px`;
    el.style.top = mitte ? `${Math.round((window.innerHeight - h) / 2)}px` : '0px';
  };
  vermessen();
  el.classList.add('szene-klebt');
  ScrollTrigger.addEventListener('refreshInit', vermessen);
  ScrollTrigger.addEventListener('refresh', () => el.classList.add('szene-klebt'));
  return { huelle, start: () => (mitte ? `top+=${Math.round(h / 2)} center` : 'top top') };
}

/** Angeheftete Scroll-Szene nach den gemeinsamen Regeln. Liefert die Zeitachse (tl.scrollTrigger für Überspringen). */
export function szene(o: SzeneOptionen) {
  const st = { t: 0 };
  let zuletzt = NaN;
  const ende = o.ende ?? 1;
  const zeigen = () => { if (st.t !== zuletzt) { zuletzt = st.t; o.zeige(st.t); } };
  if (o.bilder?.length) {
    const vorab = nurSichtbar(o.trigger, (s) => { if (s) { vorab(); bereitMachen(o.bilder!); } }, '100% 0px 100% 0px');
  }
  const start = o.start ?? 'top top';
  const k = (o.pin ?? true) === true && (start === 'top top' || start === 'center center') ? klebend(o.trigger, start, o.laenge) : null;
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: k ? k.huelle : o.trigger,
      start: k ? k.start : start,
      end: () => '+=' + Math.round(o.laenge()),
      pin: k ? false : (o.pin ?? true),
      scrub: o.scrub ?? SCRUB,
      invalidateOnRefresh: true,
      onRefresh: () => { o.messen?.(); zuletzt = NaN; zeigen(); },
      onToggle: (self) => { if (o.ebenen) ebenenAktiv(o.ebenen, self.isActive); },
    },
  });
  tl.to(st, { t: ende, duration: 1, ease: 'none', onUpdate: zeigen });
  o.messen?.();
  zeigen();
  return tl;
}
