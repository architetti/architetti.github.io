// Radfahrer (URZELLE, Lageplan M 1:500 = 09-platz) im Retro-Spielstil: Auftakt „Rrring! Rrring!“ in der Bildmitte (wackelt wie ein
// klingelndes Telefon, kein Ton), dann kommt Maria von oben links und José von unten rechts über die Straßen. Sie treffen sich am runden
// Platz mit dem Brunnen, reden in Sprechblasen und fahren nebeneinander über die Straße nach rechts oben aus dem Bild.
// Start: sobald der Platz vollständig sichtbar ist (ruhende Kopie .lp-ende steht: Klasse „an“, Deckkraft 1 – nach Zoom und Vollbild-Übergang).
// Runde 7b: Die Sequenz (ca. 13 s) startet JEDES MAL von vorn, wenn der Lageplan 1:500 neu ins Bild kommt (erstes Erreichen,
// Zurückscrollen, erneutes Hinscrollen). Verlässt man ihn (Zoom zurück oder aus dem Fenster gescrollt), wird sie zurückgesetzt.
// Runde 7b: Plan getauscht (Lageplan 500.pdf, 3000 × 2904). Die Wegpunkte bleiben in Pixeln des alten Bilds 09-platz-s4 stehen und
// werden umgerechnet (Formsuche: src/data/urzelle-lage-7b.json „alt500“) → gleiche Stellen auf dem Plan. Der neue Plan zeigt mehr Umgebung:
// Anfangs- und Endpunkte werden in Fahrtrichtung bis hinter den Bildrand verlängert (sie lagen vorher außerhalb des Bilds).
// Nur mit Bewegung ab 900 px (flugErlaubt aus dem gemeinsamen Baustein scripts/flug.ts); ?rad=aus / RAD = 'aus' → nichts.
import gsap from 'gsap';
import { messpfade, richtungAn, flugErlaubt, type P, type Messpfad } from './flug';
// GRÖSSE der Figuren (PIXEL), Pixel-Zeichnung, Aufploppen, Wackeln: gemeinsamer Baustein scripts/retro.ts (auch Auto)
import { PIXEL, pixelSvg, ploppen, wackeln } from './retro';
import lage from '../data/urzelle-lage-7b.json';

// ===== WEGPUNKTE in Bildpixeln des ALTEN 09-platz-s4 (3200 × 2814, X nach rechts, Y nach unten – wie die Marker) =====
// (Umrechnung auf den neuen Plan unten: alsNeu)
// Glatte Kurve durch die Punkte. Start-/Endpunkte liegen außerhalb des Bilds (Ebene schneidet ab). Gemessen wird der Punkt zwischen den Rädern.
const WEGE: Record<'maria' | 'jose' | 'gemeinsam', P[]> = {
  // Maria: oben links herein, die Straße an der Baumreihe entlang nach Südosten, über den Platz bis vor den Brunnen
  maria: [
    [900, -60],
    [1000, 143],
    [1083, 286],
    [1244, 571],
    [1374, 800],
    [1514, 914],
    [1640, 900],
    [1760, 915],   // Halt (links, schaut nach rechts zu José)
  ],
  // José: unten rechts herein, die Straße nach Nordwesten, zwischen den Blöcken nach Norden, dann die Querstraße zum Platz
  jose: [
    [3300, 2490],
    [3050, 2348],
    [2825, 2220],
    [2600, 2070],
    [2690, 1800],
    [2900, 1500],
    [2938, 1335],
    [2795, 1200],
    [2720, 1125],
    [2525, 975],
    [2330, 975],
    [2100, 960],
    [1920, 915],   // Halt (rechts, schaut nach links zu Maria)
  ],
  // gemeinsam: Mittellinie der Ausfahrt über die Straße nach rechts oben (beide fahren links/rechts davon nebeneinander)
  gemeinsam: [
    [2060, 950],
    [2330, 862],
    [2600, 627],
    [2900, 372],
    [3300, 50],
  ],
};
const NEBEN = 45;      // halber Abstand nebeneinander bei der Ausfahrt (Bildpixel des alten Bilds)
const SCHRITTE = 12;   // Bewegungsschritte pro Sekunde (leicht ruckelig)
const TRITT = 5;       // Wechsel der Tritt-Bilder pro Sekunde
const T_RING = 1.55;   // s Auftakt „Rrring! Rrring!“
const T_AN = 3.6;      // s Anfahrt (beide kommen gleichzeitig an)
const T_BLASE = 1.2;   // s je Sprechblase sichtbar
const T_PAUSE = 0.15;  // s zwischen den Blasen
const T_AB = 2.8;      // s Ausfahrt
const DIALOG: ['maria' | 'jose', string][] = [
  ['maria', 'Hi, José!'],
  ['jose', 'Hey, Maria!'],
  ['maria', 'Hast du Lust auf einen Kaffee?'],
  ['jose', 'Selbstverständlich!'],
];

// ===== FIGUREN: 16 × 16, Blick nach rechts, leicht von oben (Räder als flache Ellipsen). k = schwarz, w = weiß, . = frei =====
const KOPF = {
  maria: [ // Zopf nach hinten
    '......kkkk......',
    '.....kkkkkk.....',
    '..kk.kkkwwwk....',
    '.kk..kkwwkwk....',
    '......kwwwwk....',
    '.......kkkk.....',
  ],
  jose: [ // Mütze mit Schirm nach vorn
    '......kkkk......',
    '.....kkkkkkkk...',
    '.....kkwwwwk....',
    '.....kwwwkwk....',
    '......kwwwwk....',
    '.......kkkk.....',
  ],
};
const KOERPER = [
  '......kwwwk.....',
  '......kwwwkkk...',
  '......kwwk...kk.',
  '....kkkkk....k..',
];
const RAD_TRITT = [
  [ // Tritt 1: vorderes Knie oben, Pedal vorn
    '......k.k....k..',
    '..kkk..k.k.kkk..',
    '.k...k..kkk...k.',
    'k..kkkkk.k..k..k',
    '.k...k....k...k.',
    '..kkk.......kkk.',
  ],
  [ // Tritt 2: Bein hinten unten, Pedal hinten
    '......k......k..',
    '..kkk.kk...kkk..',
    '.k...kk.kkk...k.',
    'k..kkkkk.k..k..k',
    '.k...k....k...k.',
    '..kkk.......kkk.',
  ],
];
const sprite = (wer: 'maria' | 'jose', tritt: 0 | 1) => {
  return pixelSvg([...KOPF[wer], ...KOERPER, ...RAD_TRITT[tritt]], ` class="tritt${tritt}"${tritt ? ' style="display:none"' : ''}`);
};

const ebene = document.querySelector<HTMLElement>('[data-rad-ebene]');
const platz = document.querySelector<HTMLElement>('[data-lageplan] .lp-ende');

if (ebene && platz && flugErlaubt('rad')) {
  type Wer = 'maria' | 'jose';
  const B = Number(ebene.dataset.b), H = Number(ebene.dataset.h);
  // alte Bildpixel → Pixel des neuen Plans
  const { f, x0, y0 } = lage.alt500;
  const alsNeu = (p: P): P => [x0 + f * p[0], y0 + f * p[1]];
  // Endpunkt a (Nachbar b) in Richtung b → a verlängern, bis er RAND px außerhalb des Bilds liegt
  const RAND = 80;
  const hinaus = (a: P, b: P): P => {
    const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1;
    const drin = (t: number) => { const x = a[0] + (dx / l) * t, y = a[1] + (dy / l) * t; return x > -RAND && x < B + RAND && y > -RAND && y < H + RAND; };
    let t = 0;
    while (t < 4000 && drin(t)) t += 10;
    return [a[0] + (dx / l) * t, a[1] + (dy / l) * t];
  };
  const ausAnfang = (pts: P[]): P[] => [hinaus(pts[0], pts[1]), ...pts.slice(1)];
  const ausEnde = (pts: P[]): P[] => [...pts.slice(0, -1), hinaus(pts[pts.length - 1], pts[pts.length - 2])];
  const W = {
    maria: ausAnfang(WEGE.maria.map(alsNeu)),
    jose: ausAnfang(WEGE.jose.map(alsNeu)),
    gemeinsam: ausEnde(WEGE.gemeinsam.map(alsNeu)),
  };
  const neben = NEBEN * f;

  platz.append(ebene);      // eigene Ebene über dem Plan, bewegt sich mit ihm
  const figur = { maria: ebene.querySelector<HTMLElement>('[data-rad="maria"]')!, jose: ebene.querySelector<HTMLElement>('[data-rad="jose"]')! };
  const blase = {
    ring: ebene.querySelector<HTMLElement>('[data-blase="ring"]')!,
    maria: ebene.querySelector<HTMLElement>('[data-blase="maria"]')!, jose: ebene.querySelector<HTMLElement>('[data-blase="jose"]')!,
  };
  (['maria', 'jose'] as const).forEach((wer) => { figur[wer].innerHTML = sprite(wer, 0) + sprite(wer, 1); });
  const anfang = (): Record<Wer, { p: P; links: boolean; faehrt: boolean }> => ({
    maria: { p: W.maria[0], links: false, faehrt: false }, jose: { p: W.jose[0], links: true, faehrt: false },
  });
  let zustand = anfang();
  const G = PIXEL;
  const bildschirm = (p: P): P => [Math.round(((p[0] / B) * ebene.clientWidth) / G) * G, Math.round(((p[1] / H) * ebene.clientHeight) / G) * G];

  // Zeichnen in kleinen Schritten: Lage auf dem Pixelraster, SCHRITTE mal pro Sekunde; Tritt-Bild und Wippen TRITT mal pro Sekunde
  let schrittAlt = -1;
  const zeichne = (zeit: number) => {
    const schritt = Math.floor(zeit * SCHRITTE);
    if (schritt === schrittAlt) return;
    schrittAlt = schritt;
    const tritt = Math.floor(zeit * TRITT) % 2;
    (['maria', 'jose'] as const).forEach((wer) => {
      const z = zustand[wer], [x, y] = bildschirm(z.p);
      const t = z.faehrt ? tritt : 0;
      const wipp = z.faehrt && t ? -G : 0;
      figur[wer].style.transform = `translate(${x - 8 * G}px,${y - 15 * G + wipp}px) scaleX(${z.links ? -1 : 1})`;
      const [a, b] = figur[wer].children as unknown as HTMLElement[];
      a.style.display = t ? 'none' : ''; b.style.display = t ? '' : 'none';
    });
  };

  // Ausfahrt nebeneinander: Mittellinie seitlich versetzt
  const versatz = (pts: P[], d: number): P[] => pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] - (dy / l) * d, p[1] + (dx / l) * d];
  });
  const hm = W.maria[W.maria.length - 1], hj = W.jose[W.jose.length - 1];
  const g0 = W.gemeinsam[0], g1 = W.gemeinsam[1];
  // Seite: Normale (-dy, dx) der Ausfahrt zeigt zu Maria → +NEBEN, sonst −NEBEN
  const seite = Math.sign((-(g1[1] - g0[1])) * (hm[0] - hj[0]) + (g1[0] - g0[0]) * (hm[1] - hj[1])) || 1;

  // Zustand der Sequenz: laeuft = Zeitachse aktiv · fertig = ganz abgelaufen (bleibt so, bis man den Plan verlässt)
  let laeuft = false, fertig = false, tl: gsap.core.Timeline | null = null, pfade: Messpfad[] = [];
  const pfadeWeg = () => { pfade.forEach((m) => m.el.remove()); pfade = []; };
  /** Zurück auf Anfang: Zeitachse weg, Messpfade weg, Blasen und Figuren unsichtbar – beim nächsten Erreichen läuft alles von vorn */
  const zuruecksetzen = () => {
    tl?.kill(); tl = null;
    pfadeWeg();
    gsap.set(Object.values(blase), { autoAlpha: 0, rotation: 0 });
    zustand = anfang(); schrittAlt = -1;
    ebene.hidden = true;
    laeuft = false; fertig = false;
  };

  const starten = () => {
    laeuft = true; fertig = false;
    ebene.hidden = false;
    const pfad = messpfade();
    const weg = { maria: pfad(W.maria), jose: pfad(W.jose) };
    const ab = { maria: pfad([hm, ...versatz(W.gemeinsam, seite * neben)]), jose: pfad([hj, ...versatz(W.gemeinsam, -seite * neben)]) };
    pfade = [...Object.values(weg), ...Object.values(ab)];
    const fahren = (wer: Wer, m: Messpfad, u: number) => {
      const s = u * m.L, q = m.el.getPointAtLength(s), w = richtungAn(m, s);
      zustand[wer].p = [q.x, q.y];
      if (Math.abs(Math.cos(w)) > 0.15) zustand[wer].links = Math.cos(w) < 0; // fast senkrecht: Blickrichtung behalten
    };
    (['maria', 'jose'] as const).forEach((wer) => fahren(wer, weg[wer], 0));

    // Ende: beide sind rechts aus dem Bild – Ebene aus, Messpfade weg; „fertig“, bis man den Plan verlässt
    tl = gsap.timeline({
      onComplete: () => { laeuft = false; fertig = true; pfadeWeg(); ebene.hidden = true; },
      onUpdate: () => zeichne(tl!.time()),
    });
    schrittAlt = -1;
    zeichne(0);
    // 0. Auftakt: „Rrring! Rrring!“ in der Bildmitte, zwei kurze Wackelstöße mit Pause
    const r = blase.ring;
    r.textContent = 'Rrring! Rrring!';
    gsap.set(r, { xPercent: -50, yPercent: -50 }); // mittig im Bild
    ploppen(tl, r);
    tl.add(wackeln(r));
    tl.add(wackeln(r), '+=0.3');
    tl.to(r, { autoAlpha: 0, duration: 0.15 }, '+=0.12');
    // 1. Anfahrt
    const an = { u: 0 };
    tl.to(an, {
      u: 1, duration: T_AN, ease: 'power1.out',
      onStart: () => { zustand.maria.faehrt = zustand.jose.faehrt = true; },
      onUpdate: () => (['maria', 'jose'] as const).forEach((wer) => fahren(wer, weg[wer], an.u)),
      onComplete: () => { zustand.maria.faehrt = zustand.jose.faehrt = false; zustand.maria.links = false; zustand.jose.links = true; schrittAlt = -1; },
    });
    // 2. Am Platz: Sprechblasen nacheinander über der Person, die spricht
    // Blase mittig über dem Kopf: Unterkante (mit Zipfel) 12 px über dem Punkt left/top
    gsap.set([blase.maria, blase.jose], { xPercent: -50, yPercent: -100, y: -12 });
    DIALOG.forEach(([wer, text]) => {
      const el = blase[wer];
      tl!.call(() => {
        const [x, y] = bildschirm(zustand[wer].p);
        el.textContent = text;
        el.style.left = `${x}px`;
        el.style.top = `${y - 16 * G}px`;
      }, undefined, '+=' + T_PAUSE);
      ploppen(tl!, el);
      tl!.to(el, { autoAlpha: 0, duration: 0.12 }, '+=' + (T_BLASE - 0.15));
    });
    // 3. Nebeneinander über die Straße nach rechts aus dem Bild
    const aus = { u: 0 };
    tl.to(aus, {
      u: 1, duration: T_AB, ease: 'power1.in', delay: 0.2,
      onStart: () => { zustand.maria.faehrt = zustand.jose.faehrt = true; },
      onUpdate: () => (['maria', 'jose'] as const).forEach((wer) => fahren(wer, ab[wer], aus.u)),
    });
  };

  // Auslöser (Runde 7b): Platz steht vollständig (Klasse „an“ und Deckkraft 1 bzw. ohne Inline-Deckkraft bei ?zoom=weich/bit)
  // UND liegt mindestens zu 60 % im Fenster → Start von vorn. Steht er nicht mehr oder ist er ganz aus dem Fenster → zurücksetzen.
  const steht = () => platz.classList.contains('an') && (platz.style.opacity === '' || platz.style.opacity === '1');
  let imBild = false, ganzWeg = true;
  const pruefen = () => {
    if ((!steht() || ganzWeg) && (laeuft || fertig)) zuruecksetzen();
    else if (steht() && imBild && !laeuft && !fertig) starten();
  };
  new MutationObserver(pruefen).observe(platz, { attributes: true, attributeFilter: ['class', 'style'] });
  new IntersectionObserver((e) => {
    const x = e[e.length - 1];
    imBild = x.intersectionRatio >= 0.6;
    ganzWeg = !x.isIntersecting;
    pruefen();
  }, { threshold: [0, 0.6] }).observe(platz);
}
