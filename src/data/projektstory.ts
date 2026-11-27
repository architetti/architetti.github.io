// Runde 5 Teil D: gemeinsame Storytelling-Schicht der drei Master-Projektseiten.
// Nur vorhandene Angaben (text.md-Frontmatter, Bildtitel mit Maßstab, Lebenslauf, Auf-einen-Blick der Seiten).
// Fehlt eine Angabe, steht `null`: die Seite zeigt dann sichtbar „offen“ (Lücke, im Bericht aufgelistet).
import type { ImageMetadata } from 'astro';
import { original as ftOriginal } from './freitreppe';
import urzHaupt from '../assets/urzelle/r7b/hero-voll.jpg'; // Runde 7c: Teaser = neuer Hero (vorher orig/10-rein.jpg)
import wwHero from '../assets/wohnen-wachsen/hero-west.jpg'; // Runde 8a: Teaser = Hero von W&W (Ansicht West aus PDF; vorher Bild 04)

export type Kenndaten = { ort: string; jahr: string | null; modul: string | null; massstab: string | null; rolle: string | null; team?: string };
export type Kapitel = { nr: string; name: string; bezug: string };
export type Story = { id: string; titel: string; farbe: 'gruen' | 'rot' | 'orange'; ort: string; satz: string; bild: ImageMetadata; alt: string; kenndaten: Kenndaten; kapitel: Kapitel[] };

// Die fünf Schritte der Erzählung, auf jeder Seite gleich
export const SCHRITTE = ['Ort', 'Idee', 'Entwurf', 'Konstruktion und Detail', 'Ergebnis'] as const;
const k = (bezug: string[]) => SCHRITTE.map((name, i) => ({ nr: String(i + 1).padStart(2, '0'), name, bezug: bezug[i] }));

export const STORIES: Story[] = [
  {
    id: 'wohnen-wachsen', titel: 'Wohnen & Wachsen', farbe: 'gruen',
    ort: 'Stadtbaustein, Köln Ehrenfeld', satz: 'Ein lebendiger Stadtbaustein für modernes urbanes Leben.',
    bild: wwHero, alt: 'Ansicht West zum Platz: zwei fünfgeschossige Wohntürme mit begrünten Balkonen, dazwischen der Mittelbau mit Holz- und Grünfassade über der offenen Markthalle im Erdgeschoss.',
    // Runde 6: Jahr 2024 (Vorgabe). Maßstab als Spanne der Planbeschriftungen auf der Seite (Lageplan M 1:1000, Grundriss M 1:200).
    kenndaten: { ort: 'Köln Ehrenfeld, Max-Beck-Areal', jahr: '2024', modul: null, massstab: 'M 1:2000 – 1:50', rolle: 'Markthalle als Einzelentwurf; städtebaulicher Rahmen in Gruppe mit vier Kommilitonen' },
    // Runde 6: Bezug = Titel der Bilder, die im Kapitel stehen (Reihenfolge unverändert)
    kapitel: k(['Nolli Plan · Erschließung des Platzes · Hochpunkte', 'Nutzung · Erschließung · Schwelle zum Quartiersplatz', 'Lageplan → Grundriss · Fassadenschnitt · Geschosse', 'Ansicht Süd → Lüftung · Begrünung · Belichtung', 'Ansicht Süd · Vergänglichkeit · Was ich gelernt habe']),
  },
  {
    id: 'urzelle', titel: 'Urzelle', farbe: 'rot',
    ort: 'Städtebau, Bergisch Gladbach', satz: 'Verschlossen: das Werk. Aufgeschlossen: die Stadt.',
    bild: urzHaupt, alt: 'Erschließung: das Straßennetz von Bergisch Gladbach als rote Linien auf dem Stadtgrundriss',
    kenndaten: { ort: 'Bergisch Gladbach, Zanders-Areal', jahr: '2023', modul: null, massstab: 'M 1:10.000 – 1:500', rolle: null, team: 'mit Hanna Greis, Jana Passetschnik, Viola Pritzkau' },
    // Runde 7a: Maßstab = Spanne der Planbeschriftungen auf der Seite (Schwarzplan M 1:10.000 … Lageplan und Schnitte M 1:500)
    kapitel: k(['Ort & Geschichte', 'Schwarzplan Bestand → Entwurf', 'Bestand → Entwurf, Lageplan', 'Straßenschnitte', 'Mitte']),
  },
  {
    id: 'freitreppe-ebertplatz', titel: 'Freitreppe Ebertplatz 0?', farbe: 'orange',
    ort: 'Reallabor, Köln Ebertplatz', satz: 'Temporäre Architektur schafft neue Aufenthaltsqualitäten am Ebertplatz.',
    bild: ftOriginal['17'], alt: 'Vorentwurf der Freitreppe am Ebertplatz',
    kenndaten: { ort: 'Köln, Ebertplatz', jahr: '10/2021 – Sommer 2023', modul: null, massstab: 'M 1:500 – 1:200', rolle: null, team: 'Reallabor mit sieben Studierenden' },
    // Runde 8a: Maßstab = Spanne der Planbeschriftungen auf der Seite (Bauantrag: Lageplan M 1:500, Grundriss M 1:200)
    kapitel: k(['Vorentwurf, Workshops, Beteiligung', 'Leitfragen, Phase 0, Interventionen', 'Perspektiven', 'Bauantrag und Aufbau', 'Die gebaute Freitreppe']),
  },
];

export const story = (id: string) => STORIES.find((s) => s.id === id)!;
/** Reihenfolge der Teaser: Wohnen & Wachsen → Urzelle → Freitreppe Ebertplatz 0? → zurück zu Wohnen & Wachsen */
export const naechste = (id: string) => STORIES[(STORIES.findIndex((s) => s.id === id) + 1) % STORIES.length];
