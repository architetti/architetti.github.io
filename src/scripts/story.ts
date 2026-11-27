// Runde 5 Teil D / Runde 6b: Storytelling-Schicht der Projektseiten.
// 1 Hauptbild (Hero, data-oeffner) öffnet sich beim Scrollen aus einem Rahmen auf die volle Breite (clip-path inset, nur dieses eine Bild).
// 2 Kapitelmarken und Teaser werden „aktiv“, sobald sie im Bild sind (Projektfarbe, Maßlinie zieht sich auf).
// 3 Runde 6b – Text Wort für Wort (.w-bau, wie Startseite: Versatz gedeckelt, gesamt ≤ 600 ms), sobald er ins Bild kommt.
// 4 „mehr lesen“ (data-kt) und Vorher/Nachher-Regler (data-regler).
// Ohne Bewegung (prefers-reduced-motion / ?ruhig=1): Bild sofort offen, Marken sofort im Endzustand (CSS), Text ohne Animation.
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const anim = document.documentElement.classList.contains('anim');

const oeffner = [...document.querySelectorAll<HTMLElement>('[data-oeffner]')];
if (anim && oeffner.length) {
  let geplant = false;
  const setze = () => {
    geplant = false;
    const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.45)));
    const e = 1 - Math.pow(1 - p, 3);                          // weich auslaufend
    const rand = Math.min(56, innerWidth * 0.05) * (1 - e);
    for (const el of oeffner) el.style.clipPath = rand > 0.2 ? `inset(${rand.toFixed(1)}px ${rand.toFixed(1)}px ${(rand * 0.6).toFixed(1)}px)` : '';
  };
  addEventListener('scroll', () => { if (!geplant) { geplant = true; requestAnimationFrame(setze); } }, { passive: true });
  addEventListener('resize', setze);
  setze();
}

const aktiv = new IntersectionObserver((e) => e.forEach((x) => { if (x.isIntersecting) x.target.classList.add('an'); else if ((x.target as HTMLElement).dataset.weiter !== undefined && matchMedia('(hover: hover)').matches) x.target.classList.remove('an'); }), { rootMargin: '0px 0px -25% 0px', threshold: 0.2 });
document.querySelectorAll('[data-kapitelmarke]').forEach((m) => aktiv.observe(m));
// Teaser: auf Touch farbig, sobald er im Bild ist (am Desktop über Maus/Fokus); Abspann immer beim Erscheinen
if (!matchMedia('(hover: hover)').matches) document.querySelectorAll('[data-weiter]').forEach((m) => aktiv.observe(m));
document.querySelectorAll('[data-abspann]').forEach((m) => aktiv.observe(m));

// ---- 3 Wort für Wort ----
const worte = [...document.querySelectorAll<HTMLElement>('.w-bau')];
if (anim && worte.length) {
  document.documentElement.classList.add('wb');
  const da = new IntersectionObserver((e) => e.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('da'); da.unobserve(x.target); } }), { rootMargin: '0px 0px -12% 0px' });
  worte.forEach((w) => da.observe(w));
}

// ---- 4a „mehr lesen“ ----
let neuTimer = 0;
const neuMessen = (ms: number) => { clearTimeout(neuTimer); neuTimer = window.setTimeout(() => ScrollTrigger.refresh(), ms); };
document.querySelectorAll<HTMLElement>('[data-kt]').forEach((kt) => {
  const knopf = kt.querySelector<HTMLButtonElement>('.kt-mehr')!;
  const text = knopf.querySelector('span')!;
  knopf.addEventListener('click', () => {
    const auf = knopf.getAttribute('aria-expanded') !== 'true';
    knopf.setAttribute('aria-expanded', String(auf));
    kt.classList.toggle('offen', auf);
    text.textContent = auf ? 'weniger lesen' : 'mehr lesen';
    neuMessen(anim ? 460 : 30);
  });
});

// ---- 4b Vorher/Nachher-Regler ----
document.querySelectorAll<HTMLElement>('[data-regler]').forEach((r) => {
  const feld = r.querySelector<HTMLElement>('.rg-feld')!;
  const ein = feld.querySelector<HTMLInputElement>('input')!;
  const vor = ein.dataset.vor ?? '';
  const setze = (x: number) => { feld.style.setProperty('--x', String(x)); ein.setAttribute('aria-valuetext', `${Math.round(x)} % ${vor}`); };
  ein.addEventListener('input', () => setze(Number(ein.value)));
  ein.addEventListener('pointerdown', () => feld.classList.add('zieht'));
  addEventListener('pointerup', () => feld.classList.remove('zieht'));
  setze(Number(ein.value));
  // einmaliger Hinweis beim ersten Erscheinen: Griff gleitet kurz nach links und zurück (nur mit Bewegung)
  if (anim) {
    const b = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      b.disconnect();
      if (document.activeElement === ein || Number(ein.value) !== 50) return;
      const t0 = performance.now(), D = 1400;
      const schritt = (jetzt: number) => {
        const p = Math.min(1, (jetzt - t0) / D);
        if (document.activeElement === ein) return;
        feld.style.setProperty('--x', (50 - 14 * Math.sin(Math.PI * p) * (1 - 0.35 * p)).toFixed(2));
        if (p < 1) requestAnimationFrame(schritt); else setze(50);
      };
      setTimeout(() => requestAnimationFrame(schritt), 250);
    }, { threshold: 0.6 });
    b.observe(feld);
  }
});
