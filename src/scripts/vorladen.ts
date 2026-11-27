// Lade-Reihenfolge der Projektseite (Feedback Teil A, Runde 3, Punkt 1):
//  Schritt 1  [data-lade="1"]  Ansicht 04 (Preloader + Hero)
//  Schritt 2  [data-lade="2"]  alle Ebenen der Schwarzplan-Szene (07, 06, 08, 20, 21, 22) – laden + dekodieren
//  Schritt 3  [data-lade="3"]  übrige Sequenzen (02/05, Axo, Konzept) – im Leerlauf
// Der Preloader zählt Schritt 1 + 2 in seiner Prozentanzeige mit. Auf schmalen Bildschirmen und bei „Daten sparen“
// lädt nur Schritt 1 sofort, Schritt 2 erst nach dem Preloader; Schritt 3 bleibt dort beim normalen Nachladen (lazy).
import { szeneErlaubt } from './effekte';

const holen = (img: HTMLImageElement) => {
  img.loading = 'eager';
  const da = img.complete && img.naturalWidth > 0
    ? Promise.resolve()
    : new Promise<void>((ok) => {
        img.addEventListener('load', () => ok(), { once: true });
        img.addEventListener('error', () => ok(), { once: true });
      });
  return da.then(() => img.decode?.().catch(() => {}));
};
const bilder = (schritt: number) => Array.from(document.querySelectorAll<HTMLImageElement>(`[data-lade="${schritt}"] img`));
const leerlauf = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 3000 }) : setTimeout(f, 300));

interface Folge { anteil: () => number; fertig: Promise<void> }
let folge: Folge | null = null;

/** Startet die Lade-Reihenfolge (nur einmal) und liefert den Fortschritt von Schritt 1 + 2 (0–1). */
export function ladeFolge(): Folge {
  if (folge) return folge;
  const hero = bilder(1);
  const szene = szeneErlaubt() ? bilder(2) : [];
  const verbindung = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const sparsam = verbindung?.saveData === true || window.matchMedia('(max-width: 899px)').matches;
  const vorab = sparsam ? hero.length : hero.length + szene.length;
  let n = 0;
  const zaehlen = (b: HTMLImageElement) => holen(b).then(() => { n++; });

  const fertig = Promise.all(hero.map(zaehlen))
    .then(() => (sparsam ? undefined : Promise.all(szene.map(zaehlen))))
    .then(() => {});

  fertig.then(() => {
    if (!sparsam) { leerlauf(() => bilder(3).forEach(holen)); return; }
    const spaeter = () => leerlauf(() => szene.forEach(holen));
    if (document.documentElement.classList.contains('pre-an')) window.addEventListener('preloader-fertig', spaeter, { once: true });
    else spaeter();
  });

  folge = { anteil: () => (vorab ? Math.min(1, n / vorab) : 1), fertig };
  return folge;
}
