// Web Worker für scripts/szene.ts → unscharfeFassung(): rechnet die unscharfe Fassung eines Bildes außerhalb des
// Hauptthreads (Datei holen, dekodieren, weichzeichnen) und schickt ein ImageBitmap zurück (ohne Kopie).
interface Auftrag { id: number; url: string; breite: number; radius: number; fuellung?: string }

self.onmessage = async (e: MessageEvent<Auftrag>) => {
  const { id, url, breite, radius, fuellung } = e.data;
  try {
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    const w = Math.max(1, Math.round(Math.min(breite, bmp.width)));
    const h = Math.max(1, Math.round((w * bmp.height) / bmp.width));
    const c = new OffscreenCanvas(w, h);
    const s = c.getContext('2d')!;
    if (fuellung) { s.fillStyle = fuellung; s.fillRect(0, 0, w, h); } // Rand läuft nicht ins Transparente aus
    s.filter = `blur(${Math.max(0.5, radius).toFixed(2)}px)`;
    if (s.filter.startsWith('blur')) s.drawImage(bmp, 0, 0, w, h);
    else {
      // ohne Canvas-Filter: verkleinern und weich vergrößern
      const k = Math.max(1.5, radius * 1.6);
      const kl = new OffscreenCanvas(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)));
      const ks = kl.getContext('2d')!;
      ks.imageSmoothingQuality = 'high'; ks.drawImage(bmp, 0, 0, kl.width, kl.height);
      s.imageSmoothingQuality = 'high'; s.drawImage(kl, 0, 0, w, h);
    }
    bmp.close();
    const bild = c.transferToImageBitmap();
    (self as unknown as Worker).postMessage({ id, bild }, [bild]);
  } catch (f) {
    (self as unknown as Worker).postMessage({ id, fehler: String(f) });
  }
};
