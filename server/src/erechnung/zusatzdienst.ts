/**
 * Anbindung an den Zusatzdienst „E-Rechnung“ (#2140, Beispiel in deploy/beispiele/e-rechnung): GET /status,
 * POST /pruefen, POST /anzeigen. Nur HTTP im Heimnetz, ohne Anmeldung; jede Antwort gilt als nicht vertrauenswürdig
 * (Größe begrenzt, JSON geprüft in shared/src/erechnung-pruefung.ts). Zeitgrenzen je Aufruf.
 */
import { ERECHNUNG_ANTWORT_MAX } from '../grundlagen/grenzen';
import { liesDienstStatus, liesPruefung, type ERechnungDienstStatus, type Pruefung } from '../../../shared/src/erechnung-pruefung';

/** Zeitgrenzen (ms): Status schnell, Prüfen mit Schematron kann bei großen Rechnungen dauern. */
const ZEIT = { status: 5_000, pruefen: 60_000, anzeigen: 30_000 } as const;

/** Warum es nicht ging – je Art ein Satz in den Sprachdateien (`meldungen.erkennung.zusatzdienst-<art>`). */
export class ZusatzdienstFehler extends Error {
  constructor(
    readonly art: 'nicht-erreichbar' | 'zeit' | 'antwort' | 'abgelehnt' | 'ausgelastet',
    nachricht: string,
  ) {
    super(nachricht);
  }
}

type Abruf = (url: string, init: RequestInit) => Promise<Response>;

export class Zusatzdienst {
  constructor(
    private readonly adresse: string,
    private readonly abruf: Abruf = (u, i) => fetch(u, i),
  ) {}

  private async frage(pfad: string, art: keyof typeof ZEIT, init: RequestInit, max: number): Promise<{ text: string; typ: string }> {
    let r: Response;
    try {
      r = await this.abruf(`${this.adresse}${pfad}`, { ...init, redirect: 'error', signal: AbortSignal.timeout(ZEIT[art]) });
    } catch (e) {
      const zeit = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
      throw new ZusatzdienstFehler(zeit ? 'zeit' : 'nicht-erreichbar', e instanceof Error ? e.message : String(e));
    }
    const text = await liesBegrenzt(r, max);
    if (r.status === 503) throw new ZusatzdienstFehler('ausgelastet', `HTTP ${r.status}`);
    if (r.status === 422 || r.status === 413 || r.status === 400) throw new ZusatzdienstFehler('abgelehnt', `HTTP ${r.status}`);
    if (!r.ok) throw new ZusatzdienstFehler('antwort', `HTTP ${r.status}`);
    return { text, typ: r.headers.get('content-type') ?? '' };
  }

  private async json(pfad: string, art: keyof typeof ZEIT, init: RequestInit): Promise<unknown> {
    const { text } = await this.frage(pfad, art, init, ERECHNUNG_ANTWORT_MAX.json);
    try {
      return JSON.parse(text);
    } catch {
      throw new ZusatzdienstFehler('antwort', 'kein JSON');
    }
  }

  async status(): Promise<ERechnungDienstStatus> {
    const s = liesDienstStatus(await this.json('/status', 'status', { method: 'GET' }));
    if (!s) throw new ZusatzdienstFehler('antwort', 'kein Zusatzdienst E-Rechnung');
    return s;
  }

  async pruefe(xml: string): Promise<Pruefung> {
    const p = liesPruefung(
      await this.json('/pruefen', 'pruefen', { method: 'POST', headers: { 'content-type': 'application/xml' }, body: xml }),
      new Date().toISOString(),
    );
    if (!p) throw new ZusatzdienstFehler('antwort', 'Prüfergebnis passt nicht');
    return p;
  }

  async zeige(xml: string, sprache: 'de' | 'en'): Promise<string> {
    const { text, typ } = await this.frage(
      `/anzeigen?sprache=${sprache}`,
      'anzeigen',
      { method: 'POST', headers: { 'content-type': 'application/xml' }, body: xml },
      ERECHNUNG_ANTWORT_MAX.html,
    );
    if (!/^text\/html\b/i.test(typ)) throw new ZusatzdienstFehler('antwort', 'kein HTML');
    return text;
  }
}

/** Rumpf lesen, höchstens `max` Bytes – sonst Fehler (und abbrechen). */
async function liesBegrenzt(r: Response, max: number): Promise<string> {
  if (!r.body) return '';
  const teile: Uint8Array[] = [];
  let n = 0;
  const leser = r.body.getReader();
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) {
      await leser.cancel().catch(() => {
        // Abbrechen ist nur Aufräumen; der Fehler unten sagt, warum.
      });
      throw new ZusatzdienstFehler('antwort', 'Antwort zu groß');
    }
    teile.push(value);
  }
  return Buffer.concat(teile).toString('utf8');
}
