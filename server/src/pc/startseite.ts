/**
 * Startseite am PC (#2484): Der Starter öffnet den Browser sofort und zeigt, was gerade passiert – schon bevor es die
 * Datenbank gibt. Dafür hält er einen eigenen Port auf 127.0.0.1, bis er endet. Ist Ablago bereit, geht die Seite selbst
 * weiter: Sie holt sich beim Starter einen Einmal-Link (einmal.ts) und ist damit angemeldet.
 *
 * Ein anderer Windows-Benutzer am selben PC erreicht 127.0.0.1 ebenfalls. Darum steht in der Adresse, die das
 * Ablago-Symbol öffnet, hinter „#“ ein Zufallswert: Ohne ihn gibt es weder den Stand noch den Einmal-Link, und für den
 * Einmal-Link gilt er genau einmal. Der eigene Port (statt dem von Ablago) bleibt durchgehend beim Starter – beim Wechsel
 * zu Ablago entsteht keine Lücke, in der ein fremdes Programm den Port nehmen und den Wert bekommen könnte.
 */
import { createHash, randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mitSprache, startseitenSprache, t } from '../sprache/sprache';

/** Kopf, in dem die Seite ihren Wert schickt; ein eigener Kopf hält zugleich fremde Webseiten ab (CORS). */
export const START_KOPF = 'x-ablago-start';
/** So lange nach dem Öffnen darf der Browser brauchen, bis die Seite sich meldet. */
const BROWSER_MS = 20_000;

const PHASEN = ['datenbank', 'ablago', 'oeffnen'] as const;
/** Schritte des Starters, bevor Ablago selbst läuft; alle anderen gehören zu Ablago. */
const DATENBANK_SCHRITTE = new Set(['pg-anlegen', 'pg-upgrade', 'pg-zurueck', 'pg-start', 'pg-bereit', 'sicherung', 'wiederherstellen']);
/** Schritte, die auf der Seite anders heißen als auf der Startseite im Container (start.schritt.*). */
const EIGENE_TEXTE = new Set(['pg-upgrade', 'pg-zurueck', 'pg-bereit', 'sicherung', 'wiederherstellen', 'beenden']);

export interface PcStartstand {
  zustand: 'startet' | 'bereit' | 'fehler' | 'ende';
  schritt: string;
  nr: number | null;
  von: number | null;
  /** Meldung bei `fehler`. */
  fehler: string | null;
}

const html = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const pruefwert = (s: string) => createHash('sha256').update(s).digest('hex');

export class PcStartseite {
  private stand: PcStartstand = { zustand: 'startet', schritt: 'pg-start', nr: null, von: null, fehler: null };
  /** Prüfwerte der geöffneten Adressen, deren Einmal-Link noch nicht abgeholt ist. */
  private werte = new Set<string>();
  private zuschauer = new Set<() => void>();
  private wartende = new Set<() => void>();
  private geoeffnet = 0;
  /** Hat eine Seite ihren Einmal-Link schon geholt? Dann ist der Browser bereits bei Ablago. */
  private weitergegangen = false;
  private erstStart = false;
  private server = createServer((a, b) => void this.antworte(a, b));

  /** `einmalLink`: neuer Einmal-Link, sobald Ablago bereit ist. */
  constructor(
    private einmalLink: () => Promise<string>,
    private browserMs = BROWSER_MS,
  ) {}

  async starte(): Promise<this> {
    await new Promise<void>((ok, nein) => {
      this.server.once('error', nein);
      this.server.listen({ port: 0, host: '127.0.0.1', exclusive: true }, ok);
    });
    return this;
  }
  private get host() {
    return `127.0.0.1:${(this.server.address() as AddressInfo | null)?.port ?? 0}`;
  }

  /** Neue Adresse für den Browser; der Wert darin gilt nur für dieses Fenster. */
  neueAdresse(): string {
    const wert = randomBytes(32).toString('base64url');
    this.werte.add(pruefwert(wert));
    this.geoeffnet = Date.now();
    return `http://${this.host}/#${wert}`;
  }

  setze(s: Partial<PcStartstand>) {
    if (s.schritt === 'pg-anlegen') this.erstStart = true;
    this.stand = { ...this.stand, ...(s.schritt ? { nr: null, von: null } : {}), ...s };
    for (const f of this.zuschauer) f();
  }

  /** Sieht gerade jemand zu? Wurde die Seite eben erst geöffnet, wartet die Antwort kurz auf den Browser. */
  async wirdAngesehen(): Promise<boolean> {
    const rest = this.geoeffnet + this.browserMs - Date.now();
    if (this.weitergegangen || this.zuschauer.size) return true;
    if (!this.geoeffnet || rest <= 0) return false;
    return new Promise<boolean>((ok) => {
      const da = () => {
        clearTimeout(uhr);
        this.wartende.delete(da);
        ok(true);
      };
      const uhr = setTimeout(() => {
        this.wartende.delete(da);
        ok(false);
      }, rest);
      this.wartende.add(da);
    });
  }

  schliesse() {
    this.server.close();
    this.server.closeAllConnections();
  }

  private gueltig(a: IncomingMessage): string | null {
    const wert = a.headers[START_KOPF];
    const p = typeof wert === 'string' ? pruefwert(wert) : '';
    return this.werte.has(p) ? p : null;
  }

  private async antworte(a: IncomingMessage, b: ServerResponse) {
    b.setHeader('cache-control', 'no-store');
    b.setHeader('x-content-type-options', 'nosniff');
    b.setHeader('referrer-policy', 'no-referrer');
    b.setHeader(
      'content-security-policy',
      "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
    const ende = (code: number, typ = 'text/plain; charset=utf-8', text = '') => {
      b.writeHead(code, { 'content-type': typ });
      b.end(text);
    };
    // Ein fremder Name in `Host` heißt DNS-Rebinding (wie bei Ablago selbst, zugang.ts).
    if (a.headers.host !== this.host) return ende(421);
    const spr = startseitenSprache(a.headers['accept-language']);
    const weg = `${a.method} ${a.url}`;
    if (weg === 'GET /')
      return ende(
        200,
        'text/html; charset=utf-8',
        mitSprache(spr, () => seite(spr)),
      );
    if (weg === 'GET /start.js') return ende(200, 'text/javascript; charset=utf-8', SKRIPT);
    if (weg !== 'GET /stand' && weg !== 'POST /weiter') return ende(404);
    const p = this.gueltig(a);
    if (!p) return ende(403);
    if (weg === 'GET /stand') return this.verfolge(b, spr);
    if (this.stand.zustand !== 'bereit') return ende(409);
    // Erst verbrauchen, dann ausgeben: Zwei gleichzeitige Anfragen bekommen nicht beide einen Link.
    this.werte.delete(p);
    this.weitergegangen = true;
    try {
      ende(200, 'application/json', JSON.stringify({ adresse: await this.einmalLink() }));
    } catch {
      ende(500);
    }
  }

  /** Stand als offene Antwort, je Änderung eine Zeile JSON – so merkt der Starter auch, wenn das Fenster zugeht. */
  private verfolge(b: ServerResponse, spr: 'de' | 'en') {
    b.writeHead(200, { 'content-type': 'application/x-ndjson' });
    const schreibe = () => void b.write(`${JSON.stringify(mitSprache(spr, () => this.ansicht()))}\n`);
    this.zuschauer.add(schreibe);
    b.on('close', () => this.zuschauer.delete(schreibe));
    schreibe();
    for (const f of [...this.wartende]) f();
  }

  private ansicht() {
    const { zustand, schritt, nr, von, fehler } = this.stand;
    const phase = zustand === 'bereit' ? 2 : DATENBANK_SCHRITTE.has(schritt) ? 0 : 1;
    return {
      zustand,
      phase,
      text: zustand === 'fehler' ? fehler : zustand === 'bereit' ? t('start.pc.bereit') : this.schrittText(),
      anteil: zustand === 'startet' && schritt === 'migration' && nr && von ? Math.round(((nr - 1) / von) * 100) : null,
    };
  }
  private schrittText(): string {
    const { schritt, nr, von } = this.stand;
    if (schritt === 'migration' && this.erstStart) return t('start.pc.schritt.tabellen', { nr: nr ?? '', von: von ?? '' });
    return t.frei(`start.${EIGENE_TEXTE.has(schritt) ? 'pc.' : ''}schritt.${schritt}`, { nr: nr ?? '', von: von ?? '' });
  }
}

function seite(spr: 'de' | 'en'): string {
  return `<!doctype html>
<html lang="${spr}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${html(t('start.titel'))}</title>
<style>
:root{color-scheme:light dark;--grund:#f5f7f8;--karte:#fff;--text:#1c2328;--leise:#5b6670;--akzent:#00796b;--rand:#dde2e6;--fehler:#b3261e}
@media (prefers-color-scheme:dark){:root{--grund:#101417;--karte:#1a2025;--text:#e6eaed;--leise:#9aa5ae;--akzent:#4db6ac;--rand:#2c343a;--fehler:#f2b8b5}}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--grund);color:var(--text);font:16px/1.5 system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
main{box-sizing:border-box;width:min(560px,100% - 32px);background:var(--karte);border:1px solid var(--rand);border-radius:14px;padding:28px}
h1{margin:0 0 16px;font-size:1.4rem}
ol{list-style:none;margin:0 0 16px;padding:0}
li{display:flex;gap:12px;padding:6px 0;color:var(--leise)}
li::before{content:"";box-sizing:border-box;flex:none;width:20px;height:20px;margin-top:2px;border:2px solid var(--rand);border-radius:50%}
li.fertig{color:var(--text)}
li.fertig::before{content:"✓";border-color:var(--akzent);background:var(--akzent);color:var(--karte);font:700 13px/16px system-ui;text-align:center}
li.aktiv{color:var(--text);font-weight:600}
li.aktiv::before{border-color:var(--akzent)}
#schritt{margin:12px 0 0}
.fehler #schritt{color:var(--fehler);font-weight:600;overflow-wrap:anywhere}
.fehler progress,.ende progress,.ende ol,.ende .nur-start,.fehler .nur-start{display:none}
.leise{color:var(--leise);font-size:.93rem}
progress{width:100%;height:10px;accent-color:var(--akzent)}
[hidden]{display:none}
</style></head>
<body><main id="start" data-fehler="${html(t('start.fehler.titel'))}" data-ende="${html(t('start.pc.ende.titel'))}">
<h1 id="titel">${html(t('start.titel'))}</h1>
<ol>${PHASEN.map((p) => `<li>${html(t(`start.pc.phase.${p}`))}</li>`).join('')}</ol>
<progress id="balken" aria-labelledby="schritt"></progress>
<p id="schritt" role="status"></p>
<p class="leise nur-start">${html(t('start.pc.dauer'))}</p>
<p class="leise" id="hilfe-fehler" hidden>${html(t('start.pc.fehler.tun'))}</p>
<p id="hilfe-ende" hidden>${html(t('start.pc.ende.text'))}</p>
</main><script src="/start.js"></script></body></html>
`;
}

/** Läuft im Browser. Der Wert hinter „#“ bleibt in der Adresse, bis es weitergeht – so übersteht die Seite ein Neuladen. */
const SKRIPT = `'use strict';
(() => {
  const wert = location.hash.slice(1);
  const e = (id) => document.getElementById(id);
  const kopf = { headers: { '${START_KOPF}': wert } };
  let zustand = 'startet';
  function ende() {
    if (zustand === 'fehler' || zustand === 'weiter') return;
    e('start').className = 'ende';
    e('titel').textContent = document.title = e('start').dataset.ende;
    e('schritt').textContent = '';
    e('hilfe-ende').hidden = false;
  }
  async function weiter() {
    zustand = 'weiter';
    const r = await fetch('/weiter', { method: 'POST', ...kopf });
    if (!r.ok) throw new Error('kein Link');
    location.replace((await r.json()).adresse);
  }
  function zeige(s) {
    zustand = s.zustand;
    e('schritt').textContent = s.text;
    document.querySelectorAll('li').forEach((li, i) => {
      li.className = i < s.phase ? 'fertig' : i === s.phase ? 'aktiv' : '';
    });
    if (s.anteil === null) e('balken').removeAttribute('value');
    else {
      e('balken').max = 100;
      e('balken').value = s.anteil;
    }
    e('start').className = s.zustand;
    if (s.zustand === 'fehler') {
      e('titel').textContent = document.title = e('start').dataset.fehler;
      e('hilfe-fehler').hidden = false;
    }
  }
  async function verfolge() {
    const r = await fetch('/stand', kopf);
    if (!r.ok) return ende();
    const leser = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { done, value } = await leser.read();
      if (done) return ende();
      const zeilen = (rest + value).split('\\n');
      rest = zeilen.pop();
      for (const z of zeilen) {
        const s = JSON.parse(z);
        if (s.zustand === 'ende') return ende();
        zeige(s);
        if (s.zustand === 'bereit') return await weiter();
      }
    }
  }
  verfolge().catch(() => {
    if (zustand === 'weiter') zustand = 'ende';
    ende();
  });
})();
`;
