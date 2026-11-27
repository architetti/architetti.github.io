// Pfeile einmal einzeichnen, an den Scrollfortschritt gekoppelt (Dynamik-Redesign Schritt 1; Markup: components/Pfeile.astro).
// pfeilStand(svg) liefert eine Funktion (r: 0 … 1). Sie schreibt nur bei Änderung – im Stillstand entsteht keine Arbeit.
// Mehrere Pfeile eines Bildes erscheinen leicht gestaffelt nacheinander (in der Reihenfolge der Daten).
// Animiert werden nur transform (Wischmaske) und opacity (Abdeckung, Strichel, Spitzen).

const kl = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const weich = (x: number) => x * x * (3 - 2 * x); // smoothstep: ruhiger Anfang und ruhiges Ende je Pfeil

type Teil = { el: SVGGraphicsElement; art: string; wert: string; laenge?: number; anteil?: number; kette?: number };

/** Anteil r_k der Teilgruppe k von n bei Gesamtstand r: Fenster je Gruppe = FENSTER, Starts gleichmäßig verteilt. */
const FENSTER = 0.55;
const gestaffelt = (r: number, k: number, n: number) => (n <= 1 ? r : kl((r - (k / (n - 1)) * (1 - FENSTER)) / FENSTER));

export function pfeilStand(svg: SVGSVGElement | null) {
  if (!svg || !svg.classList.contains('pfeile--einzeichnen')) return () => {};
  const teile: Teil[] = Array.from(svg.querySelectorAll<SVGGraphicsElement>('.pf-teil')).map((el) => ({
    el,
    art: el.dataset.art ?? '',
    wert: '',
    laenge: Number(el.dataset.laenge || 0),
    anteil: Number(el.dataset.anteil || 0),
    kette: Number(el.dataset.kette || 0),
  }));
  const wischer = new Map<SVGGraphicsElement, SVGRectElement | null>();
  teile.forEach((t) => {
    if (t.art !== 'wisch') return;
    const id = t.el.getAttribute('mask')?.match(/#([^)]+)/)?.[1];
    wischer.set(t.el, id ? svg.querySelector<SVGRectElement>(`#${CSS.escape(id)} .pf-wisch`) : null);
  });
  // Gruppen für die Staffelung: Wisch-/Blende-Teile einzeln, Strichel je Kette, Spitzen am Schluss
  const flaechen = teile.filter((t) => t.art === 'wisch' || t.art === 'blende');
  const ketten = Math.max(0, ...teile.filter((t) => t.art === 'strich').map((t) => t.kette! + 1));
  const gruppenZahl = flaechen.length + ketten;
  let alt = NaN;
  svg.classList.add('pf-gesteuert');
  // Flicken erst laden, wenn die Szene näher als anderthalb Bildschirme ist (nicht mit dem Seitenstart)
  const flicken = Array.from(svg.querySelectorAll<SVGImageElement>('image[data-href]'));
  if (flicken.length) {
    const laden = () => flicken.forEach((b) => { if (!b.getAttribute('href')) b.setAttribute('href', b.dataset.href!); });
    const ort = svg.closest('section') ?? svg.parentElement;
    if (!ort || typeof IntersectionObserver === 'undefined') laden();
    else {
      const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); laden(); } }, { rootMargin: '150% 0px' });
      io.observe(ort);
    }
  }

  const setze = (t: Teil, wert: string) => {
    if (t.wert === wert) return;
    t.wert = wert;
    if (t.art === 'wisch') wischer.get(t.el)?.setAttribute('transform', wert);
    else t.el.style.opacity = wert;
  };

  return (r: number) => {
    r = kl(r);
    if (r === alt) return;
    alt = r;
    flaechen.forEach((t, k) => {
      const q = weich(gestaffelt(r, k, gruppenZahl));
      if (t.art === 'wisch') setze(t, q <= 0 ? '' : `translate(${(q * t.laenge!).toFixed(1)} 0)`);
      else setze(t, (1 - q).toFixed(3));
    });
    teile.forEach((t) => {
      if (t.art === 'strich') {
        const q = gestaffelt(r, flaechen.length + t.kette!, gruppenZahl);
        // jeder Strichel blendet kurz auf, wenn die Zeichenfront ihn erreicht
        setze(t, kl((q * 1.15 - t.anteil!) / 0.15).toFixed(3));
      } else if (t.art === 'spitze') {
        setze(t, kl((r - 0.82) / 0.18).toFixed(3));
      }
    });
  };
}
