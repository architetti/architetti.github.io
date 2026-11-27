// Messung ohne Screenshots (Auftrag ANIMATIONEN NEU, A 3): ?messen=1 bzw. ?messen=auto
//  • zählt jedes Bild (requestAnimationFrame) und lange Aufgaben (> 50 ms, PerformanceObserver „longtask“)
//  • ordnet sie der Szene zu, die gerade die Bildschirmmitte bedeckt (Abschnitte mit id, data-messen oder Klasse)
//  • ?messen=1    : Jo scrollt selbst; Ergebnis mit `messung()` in der Konsole (auch nach 3 s Scroll-Ruhe automatisch)
//  • ?messen=auto : scrollt die Seite gleichmäßig hinunter und wieder hinauf (Tempo ?tempo=1200 px/s), dann Ergebnis
// Ergebnis: Konsolentabelle + eine Zeile JSON („MESSUNG {…}“) zum Kopieren. Chrome im Hintergrund drosselt → im Vordergrund messen.

// „Arbeit je Bild“: Zeit vom Bildbeginn (rAF) bis eine danach eingereihte Aufgabe (MessageChannel) läuft ≈ Skript + Stil
// + Layout + Zeichnen auf dem Hauptthread. Zeigt Unterschiede auch auf schnellen Rechnern (Bildrate bleibt dort voll).
interface Werte { bilder: number; zeit: number; ruckler: number; ueber17: number; max: number; lang: number; langMs: number; arbeit: number[] }
const neu = (): Werte => ({ bilder: 0, zeit: 0, ruckler: 0, ueber17: 0, max: 0, lang: 0, langMs: 0, arbeit: [] });

const name = (el: Element) => (el as HTMLElement).dataset.messen || el.id || Array.from(el.classList).filter((k) => !/^(blatt|kapitel|szene|szene-an)$/.test(k))[0] || el.tagName.toLowerCase();

export function messenStarten() {
  const q = new URLSearchParams(location.search).get('messen');
  if (!q) return;
  const abschnitte = Array.from(document.querySelectorAll<HTMLElement>('main > section, main > div > section, main > .pin-spacer > section, [data-messen]'));
  const je = new Map<string, Werte>();
  const gesamt = neu();
  let intervall = 1000 / 60;
  let zuletzt = 0, letzterScroll = performance.now(), aktiv = '–', berichtet = false;

  const szeneJetzt = () => {
    const mitte = window.innerHeight / 2;
    for (const a of abschnitte) {
      const r = a.getBoundingClientRect(); // nur im Messmodus; verfälscht die Messung kaum (1 Lesezugriff je Bild nach dem Zeichnen)
      if (r.top <= mitte && r.bottom >= mitte) return name(a);
    }
    return '–';
  };
  const buchen = (w: Werte, dt: number) => {
    w.bilder++; w.zeit += dt; w.max = Math.max(w.max, dt);
    if (dt > intervall * 1.7) w.ruckler++;
    if (dt > 17.5) w.ueber17++;
  };
  // Bildintervall des Bildschirms (60/120/240 Hz) aus den ersten ruhigen Bildern schätzen
  const proben: number[] = [];
  const kanal = new MessageChannel();
  let bildStart = 0, bildSzene = '', zaehlt = false;
  kanal.port1.onmessage = () => {
    if (!zaehlt) return;
    const a = performance.now() - bildStart;
    je.get(bildSzene)?.arbeit.push(a); gesamt.arbeit.push(a);
  };
  // Auftakt (zeitgesteuert, z. B. URZELLE-Hero): die ersten 6,5 s bis zum ersten Scrollen zählen als „auftakt-zeit“
  const AUFTAKT = 6500;
  const bild = (t: number) => {
    const auftakt = !gescrollt && performance.now() < AUFTAKT;
    if (auftakt) aktiv = 'auftakt-zeit';
    bildStart = performance.now(); bildSzene = aktiv;
    zaehlt = proben.length >= 30 && (auftakt || performance.now() - letzterScroll < 400);
    if (zaehlt && !je.has(aktiv)) je.set(aktiv, neu());
    kanal.port2.postMessage(0);
    if (zuletzt) {
      const dt = t - zuletzt;
      if (proben.length < 30) { proben.push(dt); if (proben.length === 30) intervall = [...proben].sort((a, b) => a - b)[10]; }
      else if (zaehlt) { // nur während gescrollt wird (bzw. im Auftakt) zählen
        if (!je.has(aktiv)) je.set(aktiv, neu());
        buchen(je.get(aktiv)!, dt); buchen(gesamt, dt);
      }
    }
    zuletzt = t;
    aktiv = szeneJetzt();
    requestAnimationFrame(bild);
  };
  let gescrollt = false;
  requestAnimationFrame(bild);
  window.addEventListener('scroll', () => { letzterScroll = performance.now(); berichtet = false; gescrollt = true; }, { passive: true });
  try {
    new PerformanceObserver((liste) => liste.getEntries().forEach((e) => {
      const w = je.get(aktiv) ?? (je.set(aktiv, neu()), je.get(aktiv)!);
      w.lang++; w.langMs += e.duration; gesamt.lang++; gesamt.langMs += e.duration;
    })).observe({ type: 'longtask', buffered: false });
  } catch { /* longtask nicht unterstützt */ }

  const p = (a: number[], q: number) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * q))] * 100) / 100; };
  const zeile = (w: Werte) => ({
    fps: w.zeit ? Math.round((w.bilder / w.zeit) * 1000) : 0,
    arbeitMs: p(w.arbeit, 0.5), arbeitP95: p(w.arbeit, 0.95), arbeitMax: p(w.arbeit, 1),
    ruckler: w.ruckler, 'über17ms%': w.bilder ? Math.round((w.ueber17 / w.bilder) * 1000) / 10 : 0,
    maxMs: Math.round(w.max), lang: w.lang, langMs: Math.round(w.langMs), bilder: w.bilder,
  });
  const messung = () => {
    const tab: Record<string, ReturnType<typeof zeile>> = {};
    je.forEach((w, k) => { if (w.bilder > 5) tab[k] = zeile(w); });
    tab.GESAMT = zeile(gesamt);
    const kopf = { seite: location.pathname, hz: Math.round(1000 / intervall), breite: window.innerWidth, dpr: window.devicePixelRatio, sichtbar: document.visibilityState };
    console.table(tab);
    console.log('MESSUNG ' + JSON.stringify({ ...kopf, szenen: tab }));
    (window as unknown as { messErgebnis: unknown }).messErgebnis = { ...kopf, szenen: tab };
    return tab;
  };
  (window as unknown as { messung: () => unknown }).messung = messung;
  // Selbst scrollen: nach 3 s Ruhe einmal berichten
  setInterval(() => { if (!berichtet && gesamt.bilder > 30 && performance.now() - letzterScroll > 3000) { berichtet = true; messung(); } }, 1000);

  if (q === 'auto') {
    const tempo = Number(new URLSearchParams(location.search).get('tempo')) || 1200;
    const fahren = (bis: number) => new Promise<void>((ok) => {
      let t0 = 0; const von = window.scrollY, weg = bis - von, dauer = (Math.abs(weg) / tempo) * 1000;
      const schritt = (t: number) => {
        if (!t0) t0 = t;
        const p = Math.min(1, (t - t0) / dauer);
        window.scrollTo(0, von + weg * p);
        if (p < 1) requestAnimationFrame(schritt); else ok();
      };
      requestAnimationFrame(schritt);
    });
    const los = async () => {
      await new Promise((r) => setTimeout(r, Math.max(0, AUFTAKT - performance.now()))); // Auftakt (Hero/Preloader) abwarten
      await fahren(document.documentElement.scrollHeight - window.innerHeight);
      await fahren(0);
      berichtet = true;
      messung();
      document.documentElement.dataset.messung = 'fertig';
    };
    if (document.readyState === 'complete') los(); else window.addEventListener('load', () => los(), { once: true });
  }
}
