// Print-Portfolio (Lauf 1, M2): inhalte/2026_Portfolio_Jo_Chirchietti.pdf wird beim Bauen als
// /portfolio/2026_Portfolio_Jo_Chirchietti.pdf ausgegeben (Download bzw. Öffnen in neuem Tab). Fehlt die Datei, entsteht keine Seite.
import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';

export const PDF_NAME = '2026_Portfolio_Jo_Chirchietti.pdf';
const PDF_DATEI = path.join(process.cwd(), 'inhalte', PDF_NAME);

export function getStaticPaths() {
  return fs.existsSync(PDF_DATEI) ? [{ params: { datei: PDF_NAME } }] : [];
}

export const GET: APIRoute = () =>
  new Response(fs.readFileSync(PDF_DATEI), { headers: { 'Content-Type': 'application/pdf' } });