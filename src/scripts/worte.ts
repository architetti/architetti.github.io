// Runde 6b: Wort für Wort (wie die Startseite, pages/index.astro): jedes Wort ein eigenes Element, Leerzeichen bleiben
// echte Leerzeichen (Vorlesen unverändert). Animation: styles/film.css (.wb .w-bau .w), Auslöser: scripts/story.ts.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const worte = (s: string, ab = 0) => s.split(' ').map((w, i) => `<span class="w" style="--i:${i + ab}">${esc(w)}</span>`).join(' ');
