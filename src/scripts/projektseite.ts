// Gemeinsames Verhalten der Projektseiten (Muster WOHNEN & WACHSEN): Vorladen, Hero wächst nach dem Preloader,
// driftende große Schrift, Signet → Seitenanfang, Kapitelleiste mit Fortschritt.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { bewegt } from './effekte';
import { ladeFolge } from './vorladen';
import { messenStarten } from './messen';
import { einmalAktualisieren, bereitMachen } from './szene';

export interface ProjektseiteOptionen {
  /** W&W Runde 7, Punkt 1: Marker im Hero fliegen vom linken Bildschirmrand herein (gestaffelt, nur transform),
   *  erst wenn das Hero-Bild dekodiert ist (und der Preloader fertig ist). Ohne Option: Marker blenden ein (wie bisher). */
  markerEinflug?: boolean;
}

export function projektseite(o: ProjektseiteOptionen = {}) {
  gsap.registerPlugin(ScrollTrigger);
  messenStarten(); // nur mit ?messen=1 / ?messen=auto

  // Bilder in fester Reihenfolge vorladen (auch wenn der Preloader in dieser Sitzung schon lief)
  ladeFolge();

  if (bewegt()) {
    // Hero: Leitbild steht zuerst so groß wie die Preloader-Bühne und wächst dann weich auf die Hero-Größe
    const hero = document.querySelector<HTMLElement>('.buehne--hero, .hero-bild');
    const vor = document.querySelector<HTMLElement>('#preloader .buehne');
    const preAn = document.documentElement.classList.contains('pre-an');
    const marker = hero ? Array.from(hero.querySelectorAll<HTMLElement>('.gr-marker')) : [];
    // W&W: Fliegt der Vogel (html.vogel-an, scripts/vogel.ts), trägt er die Marker – dann entfällt der Einflug von links
    const vogel = document.documentElement.classList.contains('vogel-an');
    const einflug = !!o.markerEinflug && !!hero && marker.length > 0 && !vogel;
    // data-wachsen="nein": Preloader zeigt ein anderes Motiv (URZELLE: Silhouette 03, Hero 04) → kein Wachsen
    const wachsen = !!(hero && vor && hero.dataset.wachsen !== 'nein' && preAn && vor.offsetWidth);
    if (wachsen) {
      gsap.set(hero, { scale: vor!.offsetWidth / hero!.offsetWidth });
      if (!einflug && !vogel) gsap.set(marker, { opacity: 0 });
      window.addEventListener('preloader-fertig', () => {
        gsap.to(hero, { scale: 1, duration: 1.1, ease: 'power3.inOut' });
        if (!einflug && !vogel) gsap.to(marker, { opacity: 1, duration: 0.3, stagger: 0.08, delay: 1, clearProps: 'opacity' });
      }, { once: true });
    }
    if (einflug) {
      // Marker warten links außerhalb des Bildschirms (Lage erst beim Start gemessen); unsichtbar, bis sie fliegen
      gsap.set(marker, { autoAlpha: 0 });
      const bild = hero!.querySelector<HTMLImageElement>('img');
      const dekodiert = bild ? bereitMachen([bild]) : Promise.resolve();
      const nachPreloader = preAn ? new Promise<void>((ok) => window.addEventListener('preloader-fertig', () => ok(), { once: true })) : Promise.resolve();
      Promise.all([dekodiert, nachPreloader]).then(() => {
        const s = Number(gsap.getProperty(hero!, 'scale')) || 1;
        marker.forEach((m) => {
          const r = m.getBoundingClientRect();
          // xPercent/yPercent 0: GSAP übernimmt sonst das CSS-„translate: -50% -50%“ zusätzlich in transform (doppelter Versatz)
          gsap.set(m, { x: -(r.right + 40) / s, xPercent: 0, yPercent: 0, autoAlpha: 1 });
        });
        gsap.to(marker, { x: 0, duration: 1.3, ease: 'power3.out', stagger: 0.14, delay: wachsen ? 0.7 : 0.25, clearProps: 'transform' });
      });
    }

    // Große Schrift driftet beim Scrollen leicht waagerecht (Richtung: data-drift = 1 oder -1)
    document.querySelectorAll<HTMLElement>('[data-drift]').forEach((el) => {
      const r = Number(el.dataset.drift) || 1;
      gsap.fromTo(el, { x: () => r * -0.035 * window.innerWidth }, {
        x: () => r * 0.035 * window.innerWidth, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
      });
    });
    // Runde 6b – Tiefe: Ebenen leicht versetzt (data-tiefe = Stärke, ±; dezent: höchstens ~28 px senkrecht)
    document.querySelectorAll<HTMLElement>('[data-tiefe]').forEach((el) => {
      const r = Number(el.dataset.tiefe) || 1;
      gsap.fromTo(el, { y: 28 * r }, {
        y: -28 * r, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.8 },
      });
    });
  }

  // Signet unten rechts: zurück zum Seitenanfang – weich, bei reduzierter Bewegung direkter Sprung
  document.querySelector<HTMLAnchorElement>('.signet')?.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: bewegt() ? 'smooth' : 'instant' });
  });

  // Kapitelleiste: Fortschritt + aktives Kapitel (Runde 6b: .fortschritt = nur feine Linie, ohne Kapitel)
  const leiste = document.querySelector<HTMLElement>('.leiste, .fortschritt');
  if (leiste) {
    const punkte = Array.from(leiste.querySelectorAll<HTMLAnchorElement>('a'));
    const ziele = punkte.map((a) => document.querySelector<HTMLElement>(a.getAttribute('href')!));
    // Sitzung A: keine Layout-Abfragen im Scroll – Lage der Kapitel nur nach refresh/resize vermessen
    let wartet = false, max = 0, oben: number[] = [], aktivAlt = -1, wegAlt = '';
    // Runde 6: Kapitel, die mitten in einer angehefteten Szene beginnen (Zwischentitel, data-anteil), liegen an der
    // entsprechenden Stelle des Scrollwegs der Szene – nicht an der Lage des Ankers im Layout
    const szenenLage = (z: HTMLElement) => {
      if (!z.dataset.anteil) return null;
      const st = ScrollTrigger.getAll().find((s) => s.trigger instanceof HTMLElement && s.trigger.classList.contains('szene-huelle') && s.trigger.contains(z));
      return st ? Math.round(st.start + Number(z.dataset.anteil) * (st.end - st.start)) : null;
    };
    const vermessen = () => {
      max = document.documentElement.scrollHeight - window.innerHeight;
      oben = ziele.map((z) => {
        if (!z) return Infinity;
        const s = szenenLage(z);
        return s !== null ? s + window.innerHeight * 0.5 : z.getBoundingClientRect().top + window.scrollY;
      });
    };
    punkte.forEach((a, i) => a.addEventListener('click', (e) => {
      const z = ziele[i];
      const s = z ? szenenLage(z) : null;
      if (s === null) return;
      e.preventDefault();
      window.scrollTo({ top: s + 2, behavior: 'instant' });
      history.replaceState(null, '', a.getAttribute('href'));
    }));
    const zeigen = () => {
      wartet = false;
      const weg = String(max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
      if (weg !== wegAlt) { wegAlt = weg; leiste.style.setProperty('--weg', weg); }
      const linie = window.scrollY + window.innerHeight * 0.5;
      let aktiv = 0;
      oben.forEach((o, i) => { if (o <= linie) aktiv = i; });
      if (aktiv !== aktivAlt) { aktivAlt = aktiv; punkte.forEach((a, i) => a.classList.toggle('aktiv', i === aktiv)); }
    };
    window.addEventListener('scroll', () => { if (!wartet) { wartet = true; requestAnimationFrame(zeigen); } }, { passive: true });
    ScrollTrigger.addEventListener('refresh', () => { vermessen(); zeigen(); });
    window.addEventListener('resize', vermessen);
    vermessen();
    zeigen();
  }

  // Bildschirmfüllendes Leitbild (object-fit: cover): sichtbaren Bildausschnitt für Fadenkreuz/Lupe mitteilen
  const voll = document.querySelector<HTMLElement>('.hero-bild[data-messbild]');
  const vollBild = voll?.querySelector<HTMLImageElement>('img');
  if (voll && vollBild) {
    const ausschnitt = () => {
      const W = voll.clientWidth, H = voll.clientHeight;
      const iw = Number(vollBild.getAttribute('width')) || vollBild.naturalWidth, ih = Number(vollBild.getAttribute('height')) || vollBild.naturalHeight;
      if (!W || !H || !iw || !ih) return;
      const s = Math.max(W / iw, H / ih), b = W / (iw * s), h = H / (ih * s);
      voll.dataset.ausschnitt = [(1 - b) / 2, (1 - h) / 2, b, h].map((v) => v.toFixed(4)).join(',');
    };
    ausschnitt();
    window.addEventListener('resize', ausschnitt);
  }

  // Mehrere angeheftete Abschnitte auf einer Seite: nach dem Laden in Seitenreihenfolge sortieren und neu vermessen
  einmalAktualisieren();
}
