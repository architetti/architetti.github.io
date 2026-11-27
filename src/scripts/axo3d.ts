// 3D-Axonometrie Smartspo(r)t (Runde 5): Linienzeichnung aus dem Rhino-Modell, verdeckte Kanten entfallen.
// Daten: public/modelle/smartsport-axo.bin.gz (je Ebene Kanten + vereinfachte weiße Verdeck-Flächen, 16 bit, nach Höhe sortiert).
// Parallelprojektion (orthografisch, Axo-Optik). Bedienung wie Rhino: frei drehen um den Modellmittelpunkt ohne Überschlag, verschieben, zoomen.
// Maßstab aus dem festen Rahmen der Ausgangsansicht: Drehen ändert die Größe nicht.
// Wird erst nach dem ersten Bild nachgeladen (siehe index.astro); das Standbild (gleiche Ansicht, gleicher Rahmen) ist Platzhalter und Rückfall.
import { WebGLRenderer, Scene, OrthographicCamera, BufferGeometry, BufferAttribute, Mesh, MeshBasicMaterial, Group, Color, Vector3 } from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

type Ebene = { n: string; k: number; v: number; t: number; i32: boolean };
type Optionen = { feld: HTMLElement; tinte: string; grund: string; dauer?: number; aufbauen?: boolean; fertig?: () => void; los?: Promise<boolean | void>; faktor?: number };   // los: Aufbau wartet darauf (Intro), true = sofort fertig

export const AZ0 = -0.62, EL = 0.5;      // Ausgangsansicht: Drehung um die Hochachse und Neigung
const ZOOM = [1, 4];        // Zoom 1× bis 4×
const FEIN = 0.4, RAND = 0.9; // Linienstärke in Bildschirm-Pixeln: alle Kanten fein, Außenumriss mittel (bleibt beim Zoomen gleich)
const TAU = 75;                           // Nachziehen: Zeitkonstante in ms (gleich auf 60 und 120 Hz)

async function laden(url: string) {
  const r = await fetch(url); if (!r.ok) throw new Error('Modell fehlt');
  let b = new Uint8Array(await r.arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const lang = dv.getUint32(4, true); const kopf = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + lang))) as { box: number[]; gr: number; e: Ebene[] };
  let o = 8 + lang; o += (4 - (o % 4)) % 4;
  const nimm = <T>(Art: new (a: ArrayBuffer, o: number, n: number) => T, n: number, bpe: number) => { const a = new Art(b.buffer as ArrayBuffer, b.byteOffset + o, n); o += n * bpe; o += (4 - (o % 4)) % 4; return a; };
  const ebenen = kopf.e.map((e) => ({ ...e, kanten: nimm(Uint16Array, e.k * 6, 2), ecken: nimm(Uint16Array, e.v * 3, 2), dreiecke: e.i32 ? nimm(Uint32Array, e.t * 3, 4) : nimm(Uint16Array, e.t * 3, 2) }));
  return { ...kopf, ebenen };
}

// zwischen den teuren Schritten die Hauptschleife freigeben (keine Long Tasks > 100 ms)
const pause = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 200 }) : setTimeout(r, 16)));

export async function starteAxo3d(url: string, o: Optionen) {
  const datenP = laden(url);
  const { feld } = o;
  await pause();
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  const daten = await datenP;
  await pause();
  renderer.setClearColor(0x000000, 0);
  const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true');
  const szene = new Scene();
  const kamera = new OrthographicCamera(-1, 1, 1, -1, -100, 100);
  // Modell in Einheitsmaß: 16-bit-Werte (normalisiert 0..1) × Größe, Mitte in den Ursprung (= Drehpunkt)
  const [x0, y0, z0, x1, y1, z1] = daten.box, gr = daten.gr;
  const mitte = [(x1 - x0) / 2 / gr, (y1 - y0) / 2 / gr, (z1 - z0) / 2 / gr];
  const modell = new Group(); modell.position.set(-mitte[0], -mitte[1], -mitte[2]);
  szene.add(modell);
  // fester Rahmen für alle Drehlagen: Halbbreite = Radius um die Hochachse, Halbhöhe = Radius · sin(Neigung) + halbe Höhe · cos(Neigung)
  const R = Math.hypot(mitte[0], mitte[2]), HB = R, HH = R * Math.sin(EL) + mitte[1] * Math.cos(EL);
  const tinte = new Color(o.tinte), grund = new Color(o.grund);
  // Linien als Bildschirm-Linien (LineSegments2): Stärke in Pixeln, unabhängig vom Zoom; die Breite setzt groesse() je nach Pixeldichte
  const linie = new LineMaterial({ color: tinte.getHex(), linewidth: FEIN, worldUnits: false });
  // Außenumriss: Flächen in Linienfarbe, in einem Kranz um RAND Pixel versetzt, unter den weißen Flächen → nur der Rand außen bleibt sichtbar
  const randMat = new MeshBasicMaterial({ color: tinte, depthTest: false, depthWrite: false });
  const flaeche = new MeshBasicMaterial({ color: grund, polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 1.2 });
  const teile = daten.ebenen.map((e) => {
    const gl = new LineSegmentsGeometry(); { const fl = new Float32Array(e.kanten.length); for (let i = 0; i < fl.length; i++) fl[i] = e.kanten[i] / 65535; gl.setPositions(fl); }
    const gf = new BufferGeometry(); gf.setAttribute('position', new BufferAttribute(e.ecken, 3, true)); gf.setIndex(new BufferAttribute(e.dreiecke, 1));
    const l = new LineSegments2(gl, linie), f = new Mesh(gf, flaeche);
    l.frustumCulled = f.frustumCulled = false; l.visible = f.visible = false;
    modell.add(f, l);
    return { l, f, nk: e.k * 2, nt: e.t * 3 };
  });

  // ---------- Kamera (wie Rhino: Drehen um den Modellmittelpunkt, waagerecht 360°, senkrecht von genau oben bis genau unten,
  //            ohne Überschlag – die Hochachse bleibt senkrecht im Bild; Verschieben in der Bildebene; Zoom begrenzt) ----------
  let faktor = o.faktor ?? 1;   // Runde 11b: Intro-Größe über die Kamera (0,5 = halbe Größe), 1 = Endgröße
  let az = AZ0, el = EL, zoom = 1, zAz = AZ0, zEl = EL, zZoom = 1, versatz = 0;
  const mittel = new Vector3(), zMittel = new Vector3(), rechts = new Vector3(), oben = new Vector3();
  let w = 1, h = 1;
  const groesse = () => {
    // Runde 11a: Layoutgröße ohne CSS-Transform (das Intro verschiebt/skaliert das Feld)
    const r = feld.getBoundingClientRect(), sk = feld.offsetWidth && r.width ? r.width / feld.offsetWidth : 1; w = Math.max(1, r.width / sk); h = Math.max(1, r.height / sk);
    // kleine Zeichenfläche (Handy, niedrige Fenster): dichte Lamellen würden zu einem grauen Block zulaufen →
    // mehr Bildpunkte je CSS-Pixel (die Linienstärke bleibt in CSS-Pixeln gleich)
    const d = Math.min(1, Math.max(0.45, Math.sqrt(w * h) / 560));
    renderer.setPixelRatio(Math.min(d < 1 ? 3 : 2, devicePixelRatio));
    renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const pr = renderer.getPixelRatio(); linie.linewidth = FEIN * pr; linie.resolution.set(w * pr, h * pr);
    zeichnen();
  };
  // Maßstab: fester Rahmen der Ausgangsansicht (Drehen zoomt nicht nach, wie in Rhino) – das Standbild deckt sich damit
  const massstab = () => (Math.max(HB / (w / h), HH) * 1.02) / (zoom * faktor);
  const kameraSetzen = () => {
    const a = az + versatz;
    // Gieren um die Hochachse, dann Neigen (Reihenfolge YXZ): kein Rollen, daher kein Überschlag, auch genau von oben/unten
    kamera.rotation.set(-el, a, 0, 'YXZ');
    kamera.position.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(10).add(mittel);
    kamera.updateMatrixWorld();
    const asp = w / h, s = massstab();
    kamera.left = -s * asp; kamera.right = s * asp; kamera.top = s; kamera.bottom = -s;
    kamera.updateProjectionMatrix();
  };
  // Zeichnen in zwei Durchgängen: erst der Außenumriss (versetzte Flächen in Linienfarbe), dann Flächen und Linien normal darüber
  const N_RAND = 14;
  const rendern = () => {
    const sicht = teile.filter((p) => p.l.visible);
    renderer.autoClear = false; renderer.clear();
    sicht.forEach((p) => { p.l.visible = false; p.f.material = randMat; });
    const P = kamera.projectionMatrix.elements, ex = P[12], ey = P[13];
    for (let i = 0; i < N_RAND; i++) { const a = (i / N_RAND) * Math.PI * 2; P[12] = ex + (2 * RAND * Math.cos(a)) / w; P[13] = ey + (2 * RAND * Math.sin(a)) / h; renderer.render(szene, kamera); }
    P[12] = ex; P[13] = ey;
    sicht.forEach((p) => { p.l.visible = true; p.f.material = flaeche; });
    renderer.clearDepth(); renderer.render(szene, kamera);
  };
  let geplant = false;
  const zeichnen = () => { if (geplant) return; geplant = true; requestAnimationFrame(() => { geplant = false; kameraSetzen(); rendern(); }); };
  // weiches Nachführen zu den Zielwerten, zeitbasiert
  let laeuft = false, tAlt = 0;
  const nachfuehren = (t: number) => {
    const dt = Math.min(64, tAlt ? t - tAlt : 16.7); tAlt = t;
    const k = 1 - Math.exp(-dt / TAU); az += (zAz - az) * k; el += (zEl - el) * k; zoom += (zZoom - zoom) * k; mittel.lerp(zMittel, k);
    kameraSetzen(); rendern();
    if (Math.abs(zAz - az) + Math.abs(zEl - el) + Math.abs(zZoom - zoom) + mittel.distanceTo(zMittel) > 0.0005) requestAnimationFrame(nachfuehren); else { laeuft = false; tAlt = 0; }
  };
  const anstossen = () => { if (!laeuft) { laeuft = true; requestAnimationFrame(nachfuehren); } };
  const ziel = (a: number, e: number, z = zZoom) => { zAz = a; zEl = Math.min(Math.PI / 2, Math.max(-Math.PI / 2, e)); zZoom = Math.min(ZOOM[1], Math.max(ZOOM[0], z)); anstossen(); };

  await pause();
  // Shader vorab übersetzen (eigener Task), Ebenen werden erst beim Sichtbarwerden hochgeladen
  teile[0].l.visible = teile[0].f.visible = true; renderer.compile(szene, kamera); teile[0].l.visible = teile[0].f.visible = false;
  await pause();
  feld.prepend(cv); groesse();
  new ResizeObserver(groesse).observe(feld);

  // ---------- Aufbau: Ebene für Ebene (10 → 01), jede von unten nach oben; ohne Aufbau sofort fertig (nach dem Standbild) ----------
  const ganz = () => { teile.forEach((p) => { p.l.visible = p.f.visible = true; p.l.geometry.instanceCount = Infinity; p.f.geometry.setDrawRange(0, Infinity); }); zeichnen(); o.fertig?.(); };
  const aufbau = o.aufbauen === false ? Promise.resolve().then(ganz) : (o.los ?? Promise.resolve()).then((sofort) => sofort ? undefined : new Promise<void>((fertig) => {
    const dauer = o.dauer ?? 4200, je = dauer / teile.length;
    const t0 = performance.now();
    const bild = (t: number) => {
      const z = t - t0;
      teile.forEach((p, i) => { const q = Math.min(1, Math.max(0, (z - i * je * 0.8) / (je * 1.2))); const s = q * q * (3 - 2 * q); p.l.visible = p.f.visible = q > 0; p.l.geometry.instanceCount = Math.floor(s * p.nk / 2); p.f.geometry.setDrawRange(0, Math.floor((s * p.nt) / 3) * 3); });
      kameraSetzen(); rendern();
      if (z < dauer + je) requestAnimationFrame(bild); else fertig();
    };
    requestAnimationFrame(bild);
  })).then(ganz);

  // ---------- Drehen, Verschieben, Zoomen: Maus/Finger, Tastatur; Rückkehr in die Axo-Ansicht ----------
  const api = {
    aufbau,
    /** leichte Mitdrehung um die Hochachse mit Scroll (0..1) und Maus (−0,5..0,5), solange nicht selbst gedreht */
    mitdrehen(scroll: number, mx: number) { versatz = mx * 0.22 + scroll * 0.17; zeichnen(); },
    drehen(da: number, de = 0) { ziel(zAz + da, zEl + de); },
    /** Verschieben in der Bildebene um dx/dy Bildschirm-Pixel */
    verschieben(dx: number, dy: number) {
      const proPx = (2 * (Math.max(HB / (w / h), HH) * 1.02 / zZoom)) / h; kamera.updateMatrixWorld();
      rechts.setFromMatrixColumn(kamera.matrixWorld, 0); oben.setFromMatrixColumn(kamera.matrixWorld, 1);
      zMittel.addScaledVector(rechts, -dx * proPx).addScaledVector(oben, dy * proPx);
      const g = 1.2; zMittel.clampScalar(-g, g); anstossen();
    },
    /** Zoom um den Faktor f; mit (px, py) = Zeigerlage in CSS-Pixeln relativ zur Bildmitte bleibt der Punkt unter dem Zeiger stehen */
    zoomen(f: number, px = 0, py = 0) {
      const alt = zZoom, neu = Math.min(ZOOM[1], Math.max(ZOOM[0], alt * f)); if (neu === alt) return;
      const proPx = (2 * (Math.max(HB / (w / h), HH) * 1.02 / alt)) / h; kamera.updateMatrixWorld();
      rechts.setFromMatrixColumn(kamera.matrixWorld, 0); oben.setFromMatrixColumn(kamera.matrixWorld, 1);
      const k = proPx * (1 - alt / neu);
      zMittel.addScaledVector(rechts, px * k).addScaledVector(oben, -py * k);
      if (neu <= 1.001) zMittel.set(0, 0, 0); else zMittel.clampScalar(-1.2, 1.2);
      ziel(zAz, zEl, neu);
    },
    /** Intro: Größenfaktor der Ausgangsansicht (Kamera, scharf) */
    introMass(f: number) { faktor = f; zeichnen(); },
    zielZoom: () => zZoom,
    zurueck() { versatz = 0; zMittel.set(0, 0, 0); ziel(AZ0, EL, 1); },
    gedreht: () => Math.abs(zAz - AZ0) + Math.abs(zEl - EL) + Math.abs(zZoom - 1) + zMittel.length() > 0.01,
    /** Seitenverhältnis des festen Rahmens (Breite : Höhe), für das Standbild */
    rahmen: HB / HH,
    zeichnen,
  };
  return api;
}
