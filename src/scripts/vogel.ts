// Vogel (W&W): ein einziger Vogel fliegt vom Bildschirmrand herein, trägt alle vier Grundriss-Marker der Ansicht West und legt sie
// nacheinander ab (von oben nach unten: 3. OG → 1. OG → ZG (Galerie) → EG). Je Station hält er kurz inne, der Marker samt Etikett sinkt
// weich an seine bisherige Position; dazwischen kleine geschwungene Bögen, am Ende fliegt er in einer Schleife aus dem Bild.
// Die echten Marker behalten ihre Koordinaten; während des Flugs liegen Kopien in der Ebene (Vogel.astro). Hilfen: scripts/flug.ts.
// Nur mit Bewegung ab 900 px (Klasse html.vogel-an, gesetzt in Vogel.astro), einmal pro Seitenaufruf, ca. 4 s. ?vogel=aus / VOGEL = 'aus' → nichts.
import gsap from 'gsap';
import { schleife, mix, winkelZu, messpfade, richtungAn, flugErlaubt, NS, type P, type Messpfad } from './flug';

const REIHENFOLGE = ['grundriss-3og', 'grundriss-1og', 'grundriss-zg', 'grundriss-eg'];
const HANG = 30;      // Abstand des untersten getragenen Markers unter dem Vogel (px)
const DY = 18;        // Abstand der getragenen Marker untereinander (Kette)
const SINK = 34;      // so weit sinkt der Marker beim Ablegen (px)
const T_EIN = 0.95, T_HALT = 0.4, T_BOGEN = 0.33, T_AUS = 0.6; // s → ca. 4,1 s gesamt
const T_SPUR = 1.8;   // s, in denen die Spur nach dem Ende ausblendet

const ebene = document.querySelector<HTMLElement>('[data-vogel-ebene]');
const vorlage = document.querySelector<HTMLTemplateElement>('#vogel-vorlage');

if (ebene && vorlage && document.documentElement.classList.contains('vogel-an') && flugErlaubt('vogel')) {
  const marker = REIHENFOLGE.map((id) => document.querySelector<HTMLElement>(`.gr-marker[data-id="${id}"]`)).filter((m): m is HTMLElement => !!m);
  const freigeben = (m: HTMLElement) => { m.dataset.vogel = 'da'; };
  try {
    if (marker.length === 0) throw new Error('keine Marker');
    marker.forEach((m) => { m.dataset.vogel = 'vor'; });
    const pfad = messpfade();
    const weich = gsap.parseEase('sine.out'), rein = gsap.parseEase('sine.in'), raus = gsap.parseEase('sine.inOut');

    const fliegen = () => {
      const n = marker.length;
      const mitte = (m: HTMLElement): P => { const r = m.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const ziel = marker.map(mitte);                                // bisherige Positionen (Bildschirm)
      const sc = marker[0].getBoundingClientRect().width / (marker[0].offsetWidth || 22);
      const vw = window.innerWidth, vh = window.innerHeight;
      const hang = (i: number) => HANG + (n - 1 - i) * DY;          // der nächste Marker hängt am tiefsten
      const H: P[] = ziel.map((T, i) => [T[0], T[1] - hang(i) - SINK]); // Haltepunkte des Vogels über jeder Station

      // Segmente: Anflug, je Station Halt + Bogen, Abflug
      type Seg = { t0: number; dur: number; pfad: Messpfad | null; fix: P; ease: (u: number) => number; station?: number };
      const segs: Seg[] = [];
      let t = 0;
      const S: P = [-70, Math.max(50, Math.min(vh - 140, H[0][1] - 0.16 * vh))];
      const A: P = mix(S, H[0], 0.5); A[1] -= 70;
      segs.push({ t0: t, dur: T_EIN, pfad: pfad([S, A, H[0]]), fix: H[0], ease: weich }); t += T_EIN;
      for (let i = 0; i < n; i++) {
        segs.push({ t0: t, dur: T_HALT, pfad: null, fix: H[i], ease: (u) => u, station: i }); t += T_HALT;
        if (i < n - 1) {
          const a = H[i], b = H[i + 1], mid = mix(a, b, 0.5);
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, bog = 46 * (i % 2 ? 1 : -1);
          const X: P = [mid[0] + (-dy / len) * bog, mid[1] + (dx / len) * bog];
          segs.push({ t0: t, dur: T_BOGEN, pfad: pfad([a, X, b]), fix: b, ease: raus }); t += T_BOGEN;
        }
      }
      const L = H[n - 1], dirx = 1; // Abflug immer nach rechts aus dem Bild
      const C: P = [L[0] + dirx * 54, L[1] - 44];
      const X: P = [L[0] + dirx * (vw + 160), L[1] - 0.28 * vh];
      segs.push({ t0: t, dur: T_AUS, pfad: pfad([L, ...schleife(C, 30, winkelZu(C, L), dirx > 0 ? -1 : 1), X]), fix: X, ease: rein }); t += T_AUS;
      const GESAMT = t;

      // Elemente in der Ebene: Spur, Vogel, getragene Marker (Kopien)
      const spurSvg = document.createElementNS(NS, 'svg');
      spurSvg.setAttribute('class', 'flug-spur');
      const spur = document.createElementNS(NS, 'path');
      spurSvg.append(spur);
      const vogel = vorlage.content.firstElementChild!.cloneNode(true) as SVGElement;
      const kopien = marker.map((m) => {
        const k = m.cloneNode(true) as HTMLElement;
        ['href', 'data-vogel', 'data-id'].forEach((a) => k.removeAttribute(a));
        k.style.left = '0'; k.style.top = '0'; k.style.position = 'absolute';
        return k;
      });
      ebene.append(spurSvg, ...kopien, vogel);
      marker.forEach((m) => { m.dataset.vogel = 'flug'; });

      const frei: boolean[] = marker.map(() => false);
      const ablegen = (i: number) => {
        if (frei[i]) return;
        frei[i] = true;
        freigeben(marker[i]);
        gsap.to(kopien[i], { opacity: 0, duration: 0.25, delay: 0.25, onComplete: () => kopien[i].remove() });
      };
      const punkte: string[] = [];
      let letzt: P | null = null, letzteRichtung = 0;
      const ref0 = ziel[0];
      const render = (zeit: number) => {
        const s = segs.find((g) => zeit <= g.t0 + g.dur) ?? segs[segs.length - 1];
        const u = Math.max(0, Math.min(1, (zeit - s.t0) / s.dur));
        let px: number, py: number;
        if (s.pfad) {
          const q = s.pfad.el.getPointAtLength(s.ease(u) * s.pfad.L);
          px = q.x; py = q.y; letzteRichtung = richtungAn(s.pfad, s.ease(u) * s.pfad.L);
        } else { px = s.fix[0]; py = s.fix[1]; }
        // folgt dem Bild, falls die Seite während des Flugs scrollt
        const r = mitte(marker[0]);
        px += r[0] - ref0[0]; py += r[1] - ref0[1];
        const links = Math.cos(letzteRichtung) < 0;
        vogel.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) rotate(${((letzteRichtung * 180) / Math.PI).toFixed(1)}deg) scale(1,${links ? -1 : 1})`;
        for (let k = 0; k < n; k++) {
          if (frei[k]) continue;
          const sinkt = s.station === k;
          const verlegt = segs.some((g) => g.station === k && zeit >= g.t0 + g.dur);
          if (verlegt) { ablegen(k); continue; }
          const off = hang(k) + (sinkt ? SINK * weich(u) : 0);
          const sw = sinkt ? 0 : Math.sin(zeit * 9 + k) * 4;
          kopien[k].style.transform = `translate(${px.toFixed(1)}px,${(py + off).toFixed(1)}px) scale(${sc}) rotate(${sw.toFixed(1)}deg)`;
        }
        if (!letzt || Math.hypot(px - letzt[0], py - letzt[1]) > 5) {
          letzt = [px, py];
          punkte.push(`${punkte.length ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`);
          spur.setAttribute('d', punkte.join(''));
        }
      };

      const o = { t: 0 };
      gsap.to(o, {
        t: GESAMT, duration: GESAMT, ease: 'none', onUpdate: () => render(o.t),
        onComplete: () => {
          marker.forEach((_, i) => ablegen(i));
          vogel.remove();
          segs.forEach((g) => g.pfad?.el.remove());
          gsap.to(spurSvg, { opacity: 0, duration: T_SPUR, ease: 'power1.in', onComplete: () => spurSvg.remove() });
        },
      });
      render(0);
    };

    // Start: Ansicht vollständig sichtbar = Preloader vorbei und Hero-Bild gewachsen (1,1 s), Bild dekodiert, Hero im Fenster
    const feld = marker[0].closest<HTMLElement>('[data-markerfeld]') ?? marker[0].parentElement!;
    const bild = feld.querySelector('img');
    const nachPreloader = document.documentElement.classList.contains('pre-an')
      ? new Promise<void>((ok) => window.addEventListener('preloader-fertig', () => setTimeout(ok, 1300), { once: true }))
      : new Promise<void>((ok) => setTimeout(ok, 300));
    const dekodiert = bild && bild.decode ? bild.decode().catch(() => {}) : Promise.resolve();
    Promise.all([nachPreloader, dekodiert]).then(() => {
      const io = new IntersectionObserver((e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        io.disconnect();
        try { fliegen(); } catch (err) { marker.forEach(freigeben); }
      }, { threshold: 0.5 });
      io.observe(feld);
    });
  } catch (e) {
    marker.forEach(freigeben); // im Zweifel stehen die Marker einfach da
  }
}
