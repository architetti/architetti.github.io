// Biene (FREITREPPE): trägt die Marker „Ausführungsplan“ (Bild 18 → 53, Bild 54 → 55) an ihren Platz. Komplett getrennt von den Szenen:
// Die echten Marker bleiben unverändert an ihrer Stelle (gleiche Koordinaten); während des Flugs liegt eine Kopie des Markers in einer
// eigenen Fixed-Ebene (Biene.astro) und hängt unter der Biene. Landung = Kopie liegt exakt über dem echten Marker, dann wird er freigegeben.
// Nur mit Bewegung ab 900 px (szeneErlaubt), einmal pro Seitenaufruf je Marker. ?biene=aus / BIENE = 'aus' → tut nichts.
// Auslöser: Bauantrag (Bild 54): Szene fertig (Klasse .ba-fertig) · Bildreihe (Bild 18): Bild vollständig sichtbar.
import gsap from 'gsap';
import { schleife, mix, winkelZu, messpfade, richtungAn, flugErlaubt, NS, type P } from './flug'; // gemeinsamer Baustein (Biene + Vogel)

const HANG = 30;          // Marker hängt so viele px unter der Biene
const T_EIN = 1.6;        // s Anflug (inkl. Schleifen)
const T_AUS = 0.9;        // s Abflug in kleiner Schleife → zusammen ca. 2,5 s je Flug
const T_SPUR = 1.8;       // s, in denen die Spur nach der Landung ausblendet

const ebene = document.querySelector<HTMLElement>('[data-biene-ebene]');
const vorlage = document.querySelector<HTMLTemplateElement>('#biene-vorlage');

if (ebene && vorlage && flugErlaubt('biene')) {
  const pfad = messpfade();

  const fliegen = (m: HTMLElement, fertig: () => void) => {
    const mitte = (): P => { const r = m.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const r0 = m.getBoundingClientRect();
    const sc = r0.width / (m.offsetWidth || 22);
    const T0 = mitte();
    const vw = window.innerWidth, vh = window.innerHeight;
    // Zielpunkt der Biene: Marker liegt HANG px unter ihr. Alles relativ zum Marker (folgt ihm, falls die Seite scrollt).
    // Abflug-Richtung wie bisher nach der Lage des Markers (-1 = Marker rechts → Biene fliegt nach rechts weg)
    const seite = T0[0] > vw * 0.4 ? -1 : 1;
    const B: P = [T0[0], T0[1] - HANG];
    // Anflug: immer aus der linken unteren Bildschirmecke, knapp außerhalb des sichtbaren Bereichs; Flugbahn neu angelegt
    // (Bogen nach oben, erste Schleife auf halbem Weg, zweite kleine Schleife kurz vor dem Ziel), Ende genau auf dem Marker
    const S: P = [-70, vh + 70];
    const M1 = mix(S, B, 0.28);
    const A: P = [M1[0], M1[1] - 90];
    const C1 = mix(S, B, 0.55); C1[1] += 40;
    const loop1 = schleife(C1, 56, winkelZu(C1, A), 1);
    const C2: P = [B[0] + 64, B[1] - 76];
    const D: P = [mix(C1, B, 0.5)[0], mix(C1, B, 0.5)[1] - 34];
    const loop2 = schleife(C2, 30, winkelZu(C2, D), -1);
    const ein = [S, A, ...loop1, D, ...loop2, B].map((p) => [p[0] - T0[0], p[1] - T0[1]] as P);
    // Abflug: kleine Schleife in Flugrichtung, dann aus dem Bild
    const dirx = -seite;
    const C3: P = [B[0] + dirx * 62, B[1] - 52];
    const loop3 = schleife(C3, 38, winkelZu(C3, B), dirx > 0 ? -1 : 1);
    const X: P = [B[0] + dirx * (vw + 160), B[1] - 0.3 * vh];
    const ab = [B, ...loop3, X].map((p) => [p[0] - T0[0], p[1] - T0[1]] as P);
    const pEin = pfad(ein), pAb = pfad(ab);

    // Elemente in der Ebene: Spur, Biene, getragener Marker (Kopie)
    const spurSvg = document.createElementNS(NS, 'svg');
    spurSvg.setAttribute('class', 'flug-spur');
    const spur = document.createElementNS(NS, 'path');
    spurSvg.append(spur);
    const biene = vorlage.content.firstElementChild!.cloneNode(true) as SVGElement;
    const kopie = m.cloneNode(true) as HTMLElement;
    kopie.removeAttribute('href'); kopie.removeAttribute('data-biene'); kopie.removeAttribute('data-id');
    kopie.style.left = '0'; kopie.style.top = '0'; kopie.style.position = 'absolute';
    ebene.append(spurSvg, kopie, biene);

    const punkte: string[] = [];
    let letzt: P | null = null;
    const setze = (rel: P, richtung: number, t: number, traegt: boolean, swing: number) => {
      const Tn = mitte();
      const x = Tn[0] + rel[0], y = Tn[1] + rel[1];
      const links = Math.cos(richtung) < 0;
      biene.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${((richtung * 180) / Math.PI).toFixed(1)}deg) scale(1,${links ? -1 : 1})`;
      if (traegt) {
        const sw = Math.sin(t * 9) * 5 * swing;
        kopie.style.transform = `translate(${x.toFixed(1)}px,${(y + HANG).toFixed(1)}px) scale(${sc}) rotate(${sw.toFixed(1)}deg)`;
      }
      return [x, y] as P;
    };
    m.dataset.biene = 'flug';
    const o = { p: 0 };
    const tlEin = gsap.to(o, {
      p: 1, duration: T_EIN, ease: 'sine.out',
      onUpdate: () => {
        const s = o.p * pEin.L, q = pEin.el.getPointAtLength(s);
        const pos = setze([q.x, q.y], richtungAn(pEin, s), o.p * T_EIN, true, 1 - o.p);
        if (!letzt || Math.hypot(pos[0] - letzt[0], pos[1] - letzt[1]) > 5) { letzt = pos; punkte.push(`${punkte.length ? 'L' : 'M'}${pos[0].toFixed(1)} ${pos[1].toFixed(1)}`); spur.setAttribute('d', punkte.join('')); }
      },
      onComplete: () => {
        // Landung: Kopie liegt exakt über dem echten Marker (gleiche Mitte) → echten Marker freigeben, Kopie kurz danach entfernen
        delete m.dataset.biene;
        gsap.to(kopie, { opacity: 0, duration: 0.25, delay: 0.3, onComplete: () => kopie.remove() });
        gsap.to(spurSvg, { opacity: 0, duration: T_SPUR, ease: 'power1.in' });
        const o2 = { p: 0 };
        gsap.to(o2, {
          p: 1, duration: T_AUS, ease: 'sine.in',
          onUpdate: () => { const s = o2.p * pAb.L, q = pAb.el.getPointAtLength(s); setze([q.x, q.y], richtungAn(pAb, s), 0, false, 0); },
          onComplete: () => { biene.remove(); pEin.el.remove(); pAb.el.remove(); },
        });
        gsap.delayedCall(T_SPUR + 0.2, () => spurSvg.remove());
        fertig();
      },
    });
    // Abbruch (z. B. Szene wurde zurückgescrollt): sofort alles aufräumen, Marker steht an seinem Platz
    return () => {
      tlEin.kill();
      delete m.dataset.biene;
      kopie.remove(); biene.remove(); spurSvg.remove(); pEin.el.remove(); pAb.el.remove();
    };
  };

  const marker = Array.from(document.querySelectorAll<HTMLElement>('.gr-marker')).filter((m) => m.dataset.label === 'Ausführungsplan');
  marker.forEach((m) => {
    try {
      m.dataset.biene = 'vor';
      let geflogen = false, abbruch: (() => void) | null = null;
      const starten = () => {
        if (geflogen) return;
        geflogen = true;
        try { abbruch = fliegen(m, () => { abbruch = null; }); } catch (e) { delete m.dataset.biene; }
      };
      const sek = m.closest<HTMLElement>('[data-bauantrag]');
      if (sek) {
        // Szene fertig (Überblendung und Zoom sind durch): Klasse ba-fertig. Zurückgescrollt → Marker steht einfach an seinem Platz.
        const pruefen = () => {
          if (sek.classList.contains('ba-fertig')) starten();
          else if (abbruch) { abbruch(); abbruch = null; }
        };
        new MutationObserver(pruefen).observe(sek, { attributes: true, attributeFilter: ['class'] });
        pruefen();
      } else {
        // Bild vollständig sichtbar (bei sehr hohen Bildern: zu 90 % der Fensterhöhe)
        const feld = m.closest<HTMLElement>('[data-markerfeld]') ?? m.parentElement!;
        const h = feld.getBoundingClientRect().height || 1;
        const io = new IntersectionObserver((e) => {
          if (e.some((x) => x.isIntersecting)) { io.disconnect(); starten(); }
        }, { threshold: Math.min(0.98, (0.9 * window.innerHeight) / h) });
        io.observe(feld);
        // Runde 8c: läuft nur, solange das Bild sichtbar ist – verlässt es den Bildschirm während des Flugs, steht der Marker
        // sofort an seinem Platz (kein erneuter Flug)
        new IntersectionObserver((e) => {
          if (e.some((x) => !x.isIntersecting) && abbruch) { abbruch(); abbruch = null; }
        }).observe(feld);
      }
    } catch (e) {
      delete m.dataset.biene; // im Zweifel steht der Marker wie vorher da
    }
  });
}
