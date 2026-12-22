/**
 * Werkzeuge für die Videos (#2028): Browser mit Aufnahme, sichtbarem Mauszeiger und Schrittbalken oben.
 *
 * Der Schrittbalken zeigt Nummer und Text des aktuellen Schritts (aus videos.json). Jeder Schritt merkt sich, wann er
 * im Video beginnt; nachbearbeiten.py rechnet die Zeiten nach dem Kürzen um und die Videoseite springt dorthin.
 * Mausbewegungen und Scrollen sind bewusst langsam, damit man beim Zuschauen mitkommt.
 */
import { chromium } from '../../../web/rauchtest/playwright.mjs';

// Die Seite ist so breit angelegt wie bei den Bildschirmfotos (1536 × 864 Punkte) und wird mit 125 % Skalierung
// gezeigt: Das Video hat Full HD (1920 × 1080) und gut lesbare Schrift. Die Skalierung kommt als Startoption des
// Browsers; nur damit nimmt Playwright in Gerätepixeln auf (mit deviceScaleFactor wäre das Video 1536 × 864). CSS-zoom
// ginge auch, vergrößert aber Höhen in vh mit und schiebt zentrierte Inhalte nach unten.
export const BREITE = 1536;
export const HOEHE = 864;
const SCHAERFE = 1.25;
const BALKEN = 48;
// Fenstergröße des ganzen Browsers, damit innen BREITE × HOEHE Punkte bleiben: 87 Punkte für Reiter und Adresszeile, dazu
// rundet er auf (gemessen mit innerWidth und innerHeight; einen Punkt schmaler, sonst verkleinert Playwright das Bild).
const FENSTER = `${BREITE - 2},${HOEHE + 85}`;
// Höchstens so viele Punkte pro Sekunde bewegt sich der Mauszeiger, damit man ihm im Video folgen kann.
const MAUS_TEMPO = 560;
const BILDER_PRO_SEKUNDE = 30;

const VORBEREITUNG = `
(() => {
  const dazu = () => {
    if (document.getElementById('__zeiger')) return;
    const z = document.createElement('div'); z.id = '__zeiger';
    z.style.cssText = 'position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(240,120,30,.35);border:2px solid rgba(220,90,10,.9);pointer-events:none;transition:transform .12s;left:-50px;top:-50px';
    document.documentElement.appendChild(z);
    addEventListener('mousemove', (e) => { z.style.left = e.clientX + 'px'; z.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => (z.style.transform = 'scale(.6)'), true);
    addEventListener('mouseup', () => (z.style.transform = 'scale(1)'), true);
    // Beim Scrollen erscheint neben dem Zeiger ein Mausrad mit Pfeil in Scrollrichtung.
    const r = document.createElement('div'); r.id = '__rad';
    r.style.cssText = 'position:fixed;z-index:2147483647;width:34px;height:52px;margin:16px 0 0 16px;pointer-events:none;opacity:0;transition:opacity .2s;left:-80px;top:-80px';
    r.innerHTML = '<svg viewBox="0 0 26 40" width="34" height="52"><rect x="2" y="2" width="22" height="36" rx="11" fill="rgba(255,255,255,.92)" stroke="rgb(220,90,10)" stroke-width="2.5"/><line x1="13" y1="8" x2="13" y2="15" stroke="rgb(220,90,10)" stroke-width="3" stroke-linecap="round"/><path id="__pfeil" d="M7 22 L13 31 L19 22" fill="none" stroke="rgb(31,58,92)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(r);
    addEventListener('mousemove', (e) => { r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; }, true);
    let radAus = 0;
    addEventListener('wheel', (e) => {
      document.getElementById('__pfeil').setAttribute('d', e.deltaY < 0 ? 'M7 31 L13 22 L19 31' : 'M7 22 L13 31 L19 22');
      r.style.opacity = '1';
      clearTimeout(radAus);
      radAus = setTimeout(() => (r.style.opacity = '0'), 450);
    }, { capture: true, passive: true });
    const b = document.createElement('div'); b.id = '__balken';
    b.style.cssText = 'position:fixed;z-index:2147483646;left:0;right:0;top:0;height:${BALKEN}px;display:flex;align-items:center;gap:14px;padding:0 24px;background:#1f3a5c;color:#fff;font:600 19px/1.2 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2)';
    b.innerHTML = '<span id="__nr" style="background:#f0a020;color:#1f3a5c;border-radius:14px;padding:3px 11px;font-size:16px"></span><span id="__text"></span>';
    document.documentElement.appendChild(b);
    document.body.style.marginTop = '${BALKEN}px';
    // Der Balken schiebt die Seite um seine Höhe nach unten; der Rahmen der Ablage (100dvh) wird um so viel kürzer,
    // sonst ragte er unten hinaus und Mausrad oder Heranrollen verschöben die ganze Seite samt Kopfzeile.
    const kuerzer = document.createElement('style');
    kuerzer.textContent = '.rahmen.ablage, .rahmen.werkbank { height: calc(100dvh - ${BALKEN}px) !important; }';
    document.head.appendChild(kuerzer);
    window.__schritt = (n, t) => {
      sessionStorage.setItem('__schritt', JSON.stringify([n, t]));
      document.getElementById('__nr').textContent = n;
      document.getElementById('__text').textContent = t;
      document.getElementById('__nr').style.visibility = n ? 'visible' : 'hidden';
    };
    const [n, t] = JSON.parse(sessionStorage.getItem('__schritt') || '["",""]');
    window.__schritt(n, t);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', dazu); else dazu();
})();`;

/**
 * Startet einen Browser. Mit `aufnahme` (Ordner) wird das Video dorthin geschrieben.
 * `schritte` sind die Texte der Schritte aus videos.json in der `sprache` des Videos, Nummer = Stelle + 1.
 */
export async function starte({ aufnahme = null, sitzung = null, schritte = [], sprache = 'de' } = {}) {
  const gebiet = sprache === 'en' ? 'en-GB' : 'de-DE';
  // channel: Der ganze Browser statt der schlanken Hülle – nur er schreibt Datumsfelder in der Sprache des Videos.
  const browser = await chromium.launch({
    channel: 'chromium',
    env: { ...process.env, LANGUAGE: gebiet.replace('-', '_') },
    args: [`--lang=${gebiet}`, `--force-device-scale-factor=${SCHAERFE}`, `--window-size=${FENSTER}`],
  });
  const ctx = await browser.newContext({
    // Fenstergröße und Skalierung kommen aus den Startoptionen.
    viewport: null,
    locale: gebiet,
    timezoneId: 'Europe/Berlin',
    colorScheme: 'light',
    acceptDownloads: true,
    ...(aufnahme ? { recordVideo: { dir: aufnahme, size: { width: BREITE * SCHAERFE, height: HOEHE * SCHAERFE } } } : {}),
    ...(sitzung ? { storageState: sitzung } : {}),
  });
  await ctx.addInitScript(VORBEREITUNG);
  const s = await ctx.newPage();
  const beginn = Date.now();
  const marken = [];
  const pause = (ms) => s.waitForTimeout(ms);
  // Wo der Mauszeiger gerade ist (Fenstermitte am Anfang); Playwright selbst verrät es nicht.
  let maus = { x: BREITE / 2, y: HOEHE / 2 };

  /** Mauszeiger gleichmäßig zu (x, y) bewegen, höchstens MAUS_TEMPO Bildpunkte pro Sekunde. */
  async function zeige(x, y) {
    const weg = Math.hypot(x - maus.x, y - maus.y);
    const n = Math.max(8, Math.ceil((weg / MAUS_TEMPO) * BILDER_PRO_SEKUNDE));
    const von = maus;
    for (let i = 1; i <= n; i++) {
      // Sanft anfahren und abbremsen.
      const t = 0.5 - Math.cos((Math.PI * i) / n) / 2;
      await s.mouse.move(von.x + (x - von.x) * t, von.y + (y - von.y) * t);
      await pause(1000 / BILDER_PRO_SEKUNDE);
    }
    maus = { x, y };
  }

  /** Schritt n (ab 1) zeigen und seine Startzeit im Video merken. */
  async function schritt(n) {
    const text = schritte[n - 1];
    if (!text) throw new Error(`Schritt ${n} fehlt in videos.json`);
    marken.push([n, (Date.now() - beginn) / 1000]);
    await s.evaluate(([n, t]) => window.__schritt && window.__schritt(n, t), [String(n), text]);
    await pause(1400);
  }
  async function sanftZu(ort) {
    // Das Mausrad rollt die Spalte unter dem Zeiger: erst in die Spalte des Ziels gehen.
    const b0 = await ort.boundingBox();
    if (b0) await zeige(Math.min(BREITE - 20, Math.max(20, b0.x + b0.width / 2)), HOEHE * 0.5);
    for (let i = 0; i < 80; i++) {
      const b = await ort.boundingBox();
      if (!b) return;
      const d = b.y - HOEHE * 0.45;
      if (Math.abs(d) < 40) return;
      await s.mouse.wheel(0, Math.sign(d) * Math.min(30, Math.abs(d)));
      await pause(28);
    }
  }
  /** Mauszeiger langsam hinbewegen; liegt das Ziel außerhalb, vorher sanft dorthin scrollen. */
  async function hin(ort) {
    await ort.waitFor({ state: 'visible', timeout: 30000 });
    // Die Seite kann sich gerade neu aufbauen (etwa wenn die Paketliste nachlädt); dann kurz warten und neu messen.
    const box = async () => {
      for (let i = 0; i < 20; i++) {
        const b = await ort.boundingBox().catch(() => null);
        if (b) return b;
        await pause(250);
      }
      throw new Error(`Element nicht zu sehen: ${ort}`);
    };
    const b0 = await box();
    // Unten liegt oft eine feste Leiste (Speichern, Löschen): was dort endet, gilt als verdeckt.
    if (b0.y < BALKEN + 12 || b0.y + b0.height > HOEHE - 72) await sanftZu(ort);
    const b = await box();
    await zeige(b.x + b.width / 2, b.y + b.height / 2);
    await pause(350);
  }
  /** Langsam scrollen, um dy Punkte der Seite, in Schritten von 25 Pixeln. */
  async function sanft(dy) {
    const n = Math.max(1, Math.round(Math.abs(dy) / 25));
    for (let i = 0; i < n; i++) {
      await s.mouse.wheel(0, Math.sign(dy) * 25);
      await pause(28);
    }
    await pause(500);
  }
  async function klick(ort) {
    await hin(ort);
    // Knöpfe, die noch arbeiten (aria-busy, etwa während Ablago den Paketkatalog fragt), dürfen länger brauchen.
    for (let i = 0; i < 180 && !(await ort.isEnabled().catch(() => true)); i++) await pause(1000);
    await ort.click();
    await pause(700);
  }
  async function tippe(ort, text) {
    await hin(ort);
    await ort.click();
    await ort.fill('');
    await ort.pressSequentially(text, { delay: 90 });
    await pause(500);
  }
  /** Schließt den Browser und gibt den Pfad des Videos zurück (oder null). */
  async function ende() {
    const video = s.video();
    await ctx.close();
    await browser.close();
    return video ? await video.path() : null;
  }
  return { browser, ctx, s, pause, schritt, zeige, hin, sanft, sanftZu, klick, tippe, ende, marken };
}
