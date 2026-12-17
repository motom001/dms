/**
 * Prüfstand mit KI-Assistent (--ki): Einstellungen aus Umgebungsvariablen (KI_*), Einrichten über die Schnittstelle der
 * Werkbank, Kostenbremse und der Abschnitt „KI-Dienst“ im Bericht. Der Schlüssel steht nie im Ergebnis oder Bericht.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const w = (n: string) => new URL(`../werkzeuge/pruefstand/${n}`, import.meta.url).href;
type Ki = Record<string, unknown> & { preis: { ein: number; aus: number }; budget: number | null; schluessel: string };
const ki = (await import(w('ki.mjs'))) as {
  KI_PAKET: string;
  kiAusUmgebung: (env: Record<string, string | undefined>) => Ki | null;
  kiBeschreibung: (k: Ki | null) => Record<string, unknown> | null;
  richteKiEin: (api: unknown, k: Ki, log: (s: string) => void) => Promise<void>;
  kiVerbrauch: (api: unknown, k: Ki) => Promise<Record<string, unknown>>;
  dienstFuerBericht: (dienst: string, zeigen?: boolean) => string;
};
const bericht = (await import(w('bericht.mjs'))) as {
  markdown: (b: unknown, v: unknown) => string;
  zeiten: (ms: number[]) => { mittel: number; p90: number; n: number } | null;
  ohneKi: (name: string) => string;
};

const SCHLUESSEL = 'sk-ant-test-nie-im-bericht';

describe('Prüfstand: KI-Assistent aus Umgebungsvariablen', () => {
  it('ohne KI_MODELL nichts; Claude mit Vorgaben für Adresse, Preis und Budget', () => {
    assert.equal(ki.kiAusUmgebung({}), null);
    const k = ki.kiAusUmgebung({ KI_MODELL: 'claude-haiku-5-5', KI_SCHLUESSEL: SCHLUESSEL })!;
    assert.equal(k.anbieter, 'Claude (Anthropic)');
    assert.equal(k.dienst, 'https://api.anthropic.com/v1');
    assert.deepEqual(k.preis, { ein: 0.1, aus: 0.5 });
    assert.equal(k.budget, 5);
    assert.equal(k.klassifizieren, true);
    assert.equal(k.ausfuellen, true);
    assert.equal(k.antwortlaenge, undefined, 'nicht gesetzt = Vorgabe des Pakets');
  });

  it('alle Einstellungen, ANTHROPIC_API_KEY als Ersatz, eigener Preis', () => {
    const k = ki.kiAusUmgebung({
      KI_ANBIETER: 'claude',
      KI_MODELL: 'claude-neu-9',
      ANTHROPIC_API_KEY: SCHLUESSEL,
      KI_ANTWORTLAENGE: '1200',
      KI_KONTEXT: '32768',
      KI_ZEITGRENZE: '40',
      KI_HINWEIS_AUSFUELLEN: 'Beträge immer brutto.',
      KI_HINWEIS_WOHIN: 'Arztbriefe gehören nie zu Rechnung.',
      KI_KLASSIFIZIEREN: 'ja',
      KI_AUSFUELLEN: 'nein',
      KI_PREIS_EIN: '1',
      KI_PREIS_AUS: '5',
      KI_BUDGET: '2.5',
    })!;
    assert.equal(k.schluessel, SCHLUESSEL);
    assert.deepEqual([k.antwortlaenge, k.kontext, k.zeitgrenze, k.ausfuellen, k.budget], [1200, 32768, 40, false, 2.5]);
    assert.deepEqual(k.preis, { ein: 1, aus: 5 });
    const b = ki.kiBeschreibung(k)!;
    assert.equal(JSON.stringify(b).includes(SCHLUESSEL), false, 'kein Schlüssel in der Beschreibung');
    assert.deepEqual([b.hinweisAusfuellen, b.hinweisWohin], ['Beträge immer brutto.', 'Arztbriefe gehören nie zu Rechnung.']);
  });

  it('Fehler, bevor irgendetwas startet', () => {
    assert.throws(() => ki.kiAusUmgebung({ KI_MODELL: 'claude-haiku-5-5' }), /KI_SCHLUESSEL/);
    assert.throws(() => ki.kiAusUmgebung({ KI_MODELL: 'claude-neu-9', KI_SCHLUESSEL: 'x' }), /KI_PREIS_EIN/);
    assert.throws(() => ki.kiAusUmgebung({ KI_MODELL: 'claude-haiku-5-5', KI_SCHLUESSEL: 'x', KI_ZEITGRENZE: '90' }), /10 und 55/);
    assert.throws(() => ki.kiAusUmgebung({ KI_MODELL: 'claude-haiku-5-5', KI_SCHLUESSEL: 'x', KI_AUSFUELLEN: 'vielleicht' }), /Ja\/Nein/);
    assert.throws(() => ki.kiAusUmgebung({ KI_ANBIETER: 'openai', KI_MODELL: 'granite4.1:3b' }), /KI_DIENST/);
    // Ohne Preis keine Kostengrenze – nur mit KI_KOSTENLOS=ja (lokaler Dienst), dann auch ohne Budget.
    assert.throws(
      () => ki.kiAusUmgebung({ KI_ANBIETER: 'openai', KI_MODELL: 'gpt-x', KI_DIENST: 'https://api.example.org/v1' }),
      /KI_KOSTENLOS/,
    );
    const o = ki.kiAusUmgebung({
      KI_ANBIETER: 'openai',
      KI_MODELL: 'granite4.1:3b',
      KI_DIENST: 'http://ollama:11434/v1/',
      KI_KOSTENLOS: 'ja',
    })!;
    assert.deepEqual([o.anbieter, o.dienst, o.budget], ['OpenAI-kompatibel', 'http://ollama:11434/v1', null]);
  });

  it('richtet das Paket ein wie die Werkbank: Einstellungen, Kosten mit hartem Budget, Standard mit Datenabfluss, Test', async () => {
    const aufrufe: Array<[string, string, unknown]> = [];
    const api = {
      json: async (m: string, p: string, o?: { body?: unknown }) => {
        aufrufe.push([m, p, o?.body]);
        if (m === 'GET') return { werte: { ki_typen: null, fragen_grenzen: null, antwortlaenge: 800 } };
        if (p.endsWith('/verbindung_testen')) return { ok: true, text: 'Erreichbar.' };
        return {};
      },
    };
    const k = ki.kiAusUmgebung({
      KI_MODELL: 'claude-sonnet-5-5',
      KI_SCHLUESSEL: SCHLUESSEL,
      KI_ZEITGRENZE: '30',
      KI_HINWEIS_WOHIN: 'Nie raten.',
    })!;
    const log: string[] = [];
    await ki.richteKiEin(api, k, (s) => log.push(s));
    const [, put, kosten, standard, test] = aufrufe;
    assert.equal(put[1], '/api/werkbank/pakete/ki_assistent/einstellungen');
    const b = put[2] as { werte: Record<string, unknown>; adresseBestaetigt: boolean };
    assert.equal(b.adresseBestaetigt, true);
    assert.equal(b.werte.schluessel, SCHLUESSEL);
    assert.equal(b.werte.erkennen_sekunden, 30);
    assert.equal(b.werte.hinweis_klassifizieren, 'Nie raten.');
    assert.equal('hinweis_erkennen' in b.werte, false, 'nicht gesetzt = bleibt, wie es ist');
    assert.equal(b.werte.antwortlaenge, 800, 'nicht gesetzte Werte bleiben');
    assert.equal(b.werte.klassifizieren, true);
    assert.deepEqual(kosten, [
      'PUT',
      '/api/werkbank/system/extern/kosten',
      { preise: { ki_assistent: { ein: 2, aus: 10 } }, waehrung: 'USD', budget: 5, hart: true },
    ]);
    assert.deepEqual(standard, ['PUT', '/api/werkbank/erkennung', { paket: 'ki_assistent', abfluss: true }]);
    assert.equal(test[1], '/api/werkbank/pakete/ki_assistent/aktionen/verbindung_testen');
    assert.equal(log.join('\n').includes(SCHLUESSEL), false, 'kein Schlüssel im Protokoll');

    const kaputt = {
      json: async (m: string, p: string) =>
        p.endsWith('/verbindung_testen') ? { ok: false, text: 'Schlüssel abgelehnt' } : m === 'GET' ? {} : {},
    };
    await assert.rejects(
      ki.richteKiEin(kaputt, k, () => {}),
      /Schlüssel abgelehnt/,
    );
  });

  it('Verbrauch aus der Messung der externen Dienste, Budget erreicht', async () => {
    const api = {
      json: async (_m: string, p: string) =>
        p.includes('/pakete/')
          ? { dienste: [{ dienst: 'ki', paket: 'ki_assistent', anzahl: 10, fehler: 1, zeit: 0, tokenEin: 1_000_000, tokenAus: 100_000 }] }
          : { budget: { erreicht: true } },
    };
    const k = ki.kiAusUmgebung({ KI_MODELL: 'claude-sonnet-5-5', KI_SCHLUESSEL: SCHLUESSEL })!;
    assert.deepEqual(await ki.kiVerbrauch(api, k), {
      aufrufe: 10,
      fehler: 1,
      zeitueberschreitungen: 0,
      tokenEin: 1_000_000,
      tokenAus: 100_000,
      kostenUsd: 3,
      budgetErreicht: true,
    });
  });

  it('Bericht: Abschnitt „KI-Dienst“ nur bei Läufen mit KI, ohne Schlüssel', () => {
    const k = ki.kiBeschreibung(ki.kiAusUmgebung({ KI_MODELL: 'claude-haiku-5-5', KI_SCHLUESSEL: SCHLUESSEL })!)!;
    const lauf = (mitKi: boolean) => ({
      ergebnisse: [
        {
          id: 'a',
          form: 'pdf',
          seltenheit: 'haeufig',
          erwartet: { typ: null, typId: null, mappe: 'm' },
          wegeStand: [{ weg: 'ki', stand: mitKi ? 'ok' : 'aus' }],
        },
      ],
      dauerS: 60,
      ...(mitKi
        ? { ki: { ...k, verbrauch: { aufrufe: 2, fehler: 0, zeitueberschreitungen: 0, tokenEin: 9000, tokenAus: 700, kostenUsd: 0.0013 } } }
        : {}),
    });
    const md = bericht.markdown(
      {
        erstellt: '2026-12-06T18:00:00Z',
        satz: { name: 'demodaten', commit: 'abc', dokumente: 1 },
        ablago: {},
        laeufe: { messen: lauf(false), 'messen-ki': lauf(true) },
      },
      { zeilen: [], hinweise: [], dokumente: [] },
    );
    assert.match(md, /## KI-Dienst/);
    assert.match(md, /Claude \(Anthropic\) · claude-haiku-5-5/);
    assert.match(md, /„Wohin gehört das\?“ geantwortet \| ok 1 \|/);
    assert.match(md, /0\.00 USD \(Budget 5\)/);
    assert.equal(md.includes(SCHLUESSEL), false);
    const ohne = bericht.markdown(
      { erstellt: '2026-12-06T18:00:00Z', satz: { dokumente: 1 }, ablago: {}, laeufe: { messen: lauf(false) } },
      { zeilen: [], hinweise: [], dokumente: [] },
    );
    assert.equal(ohne.includes('## KI-Dienst'), false);
  });

  it('Bericht zum Weitergeben (#1698): Dienst nur als Hostname, Heimnetz und auf Wunsch ausgeblendet', () => {
    assert.equal(ki.dienstFuerBericht('https://api.anthropic.com/v1'), 'api.anthropic.com');
    assert.equal(ki.dienstFuerBericht('http://nutzer:pw@ollama.fritz.box:11434/v1'), 'ollama.fritz.box');
    assert.equal(ki.dienstFuerBericht('http://ollama.fritz.box:11434/v1', false), 'ausgeblendet');
    for (const a of [
      'http://192.168.178.20:11434/v1',
      'http://10.0.0.5/v1',
      'http://172.20.1.1/v1',
      'http://[fd00::5]:11434/v1',
      'http://127.0.0.1:11434',
    ])
      assert.equal(ki.dienstFuerBericht(a), 'eigenes Netz', a);
    const k = ki.kiAusUmgebung({
      KI_ANBIETER: 'openai',
      KI_MODELL: 'granite4.1:3b',
      KI_DIENST: 'http://192.168.178.20:11434/v1',
      KI_KOSTENLOS: 'ja',
    })!;
    assert.equal(k.dienst, 'http://192.168.178.20:11434/v1', 'die Ablago bekommt die volle Adresse');
    const b = ki.kiBeschreibung(k)!;
    assert.equal(JSON.stringify(b).includes('192.168'), false, 'der Bericht nicht');
    const aus = ki.kiAusUmgebung({
      KI_ANBIETER: 'openai',
      KI_MODELL: 'granite4.1:3b',
      KI_DIENST: 'http://ollama:11434/v1',
      KI_KOSTENLOS: 'ja',
      KI_DIENST_ZEIGEN: 'nein',
    });
    assert.equal(ki.kiBeschreibung(aus)!.dienst, 'ausgeblendet');
  });

  it('Bericht (#1698): Zeit je Dokument, verworfene Antworten, Vergleich mit dem Lauf ohne KI', () => {
    assert.deepEqual(bericht.zeiten([1000, 3000, 2000, 4000, 5000, 6000, 7000, 8000, 9000, 10000]), { mittel: 5500, p90: 9000, n: 10 });
    assert.equal(bericht.zeiten([]), null);
    assert.deepEqual(['ki-assistent', 'lernen-ki-assistent', 'messen-claude', 'messen'].map(bericht.ohneKi), [
      'messen',
      'lernen',
      'messen',
      'messen',
    ]);
    const k = ki.kiBeschreibung(ki.kiAusUmgebung({ KI_MODELL: 'claude-haiku-5-5', KI_SCHLUESSEL: SCHLUESSEL })!)!;
    const dok = (id: string, mitKi: boolean, richtig: boolean) => ({
      id,
      form: 'pdf',
      seltenheit: 'haeufig',
      erwartet: { typ: 'vertraege:vertrag', typId: 't', mappe: 'm' },
      typen: [{ typ: richtig ? 'vertraege:vertrag' : 'rechnung_bestellung:rechnung', sicherheit: 0.8, belege: [] }],
      ms: mitKi ? 9000 : 4000,
      msErkennung: mitKi ? 6000 : 1000,
      wegeStand: [{ weg: 'ki', stand: mitKi ? 'ok' : 'aus', ...(mitKi && id === 'a' ? { verworfen: 1 } : {}) }],
      ...(mitKi
        ? { ausfuellen: { ki_assistent: { abfragen: 2, verworfen: id === 'b' ? 3 : 0 } } }
        : { ausfuellen: { eingebaut: { abfragen: 2, verworfen: 0 } } }),
    });
    const md = bericht.markdown(
      {
        erstellt: '2026-12-16T18:00:00Z',
        satz: { name: 'demodaten', commit: 'abc', dokumente: 2 },
        ablago: {},
        laeufe: {
          messen: { ergebnisse: [dok('a', false, true), dok('b', false, false)], dauerS: 60 },
          'ki-assistent': {
            ergebnisse: [dok('a', true, true), dok('b', true, true)],
            dauerS: 90,
            ki: { ...k, verbrauch: { aufrufe: 8, fehler: 0, zeitueberschreitungen: 0, tokenEin: 9000, tokenAus: 700, kostenUsd: 0.0013 } },
          },
        },
      },
      { zeilen: [], hinweise: [], dokumente: [] },
    );
    assert.match(md, /\| Zeit je Dokument \(Mittel · 90 %\) \| 4\.0 s · 4\.0 s \| 9\.0 s · 9\.0 s \|/);
    assert.match(md, /\| Dienst \| api\.anthropic\.com \|/);
    assert.match(md, /\| Aufrufe je Dokument \| 4\.0 \|/);
    assert.match(md, /\| Von der Prüfung verworfen \(Wohin · Ausfüllen\) \| 1 · 3 von 4 Abfragen \|/);
    assert.match(md, /## Mit und ohne KI-Assistent/);
    assert.match(md, /\| ki-assistent gegen messen \| Mappentyp Platz 1 \| 50\.0 % \(1\/2\) \| 100\.0 % \(2\/2\) \| \+50\.0 \|/);
    assert.match(md, /Erkennung je Dokument \(Mittel · 90 %\) \| 1\.0 s · 1\.0 s \| 6\.0 s · 6\.0 s \| \+5\.0 s \|/);
    assert.equal(md.includes(SCHLUESSEL), false);
  });
});
