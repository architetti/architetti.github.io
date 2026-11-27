import { defineConfig } from 'astro/config';
import fs from 'node:fs';
import path from 'node:path';

// Positionier-Modus (?positionieren=1): der Knopf „Speichern“ schickt alle Marker hierher, die Datei in src/data wird
// direkt überschrieben. Läuft nur im Entwicklungsserver (start.bat / npm run dev), nicht in der fertigen Website.
const markerSpeichern = () => ({
  name: 'marker-speichern',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__marker', (req, res) => {
      const datei = new URL(req.url ?? '', 'http://localhost').searchParams.get('datei') ?? '';
      if (req.method !== 'POST' || !/^marker-[a-z0-9-]+\.json$/.test(datei)) { res.statusCode = 400; res.end('nicht erlaubt'); return; }
      let text = '';
      req.on('data', (teil) => { text += teil; });
      req.on('end', () => {
        try {
          const daten = JSON.parse(text);
          fs.writeFileSync(path.join(process.cwd(), 'src', 'data', datei), JSON.stringify(daten, null, 2) + '\n', 'utf8');
          res.end('gespeichert');
        } catch (fehler) {
          res.statusCode = 400;
          res.end('kein gültiges JSON');
        }
      });
    });
  },
});

// Statische Seite auf GitHub Pages: Repo architetti.github.io, Seite im Root – daher kein "base".
export default defineConfig({
  site: 'https://architetti.github.io',
  devToolbar: { enabled: false },
  vite: {
    plugins: [markerSpeichern()],
    // _vorschau (über 100.000 Bilder) und .tools nicht beobachten: sonst dauert der Start über 60 s und bricht ab.
    server: { watch: { ignored: ['**/_vorschau/**', '**/.tools/**'] } },
    // Abhängigkeiten nur in den Seiten unter src suchen, nicht in HTML-Dateien aus _vorschau.
    optimizeDeps: { entries: ['src/**/*.astro'] },
  },
});
