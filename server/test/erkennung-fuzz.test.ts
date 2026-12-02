/**
 * Fuzz-Tests der Dokument-Erkennung: zufällig veränderte Texte, E-Rechnungen und Antworten von Paketen gehen in die
 * Erkennung – so, wie sie aus fremden Dokumenten (PDF, Texterkennung, E-Mail, XRechnung) und Paketen kommen. Erwartet
 * wird: kein Fehler, kein Hänger, keine auffällig langsame Eingabe, und nur Vorschläge, die zu den Feldern passen.
 * Gegenstück zu den Tests mit kaputten PDFs (`pdf-fuzz.test.ts`, #823), die die Lesestellen der PDF-Stelle prüfen.
 *
 * - **Arbeiter:** Jeder Fall läuft in einem eigenen Thread (`fuzz/erkennung-arbeiter.ts`). Hängt er länger als
 *   `HAENGT_MS` (etwa ein regulärer Ausdruck mit Rückverfolgung), beendet der Test den Thread und meldet den Fall.
 * - **Langsam:** Ein Fall über `LANGSAM_MS` zählt als Fund – die Erkennung läuft bei jeder neuen Post.
 * - **Umfang:** in der normalen CI `DMS_FUZZ_FAELLE` = 120 Fälle je Art (Vorgabe), nach Zeitplan deutlich mehr
 *   (`.github/workflows/fuzz.yml`). `DMS_FUZZ_SEED` setzt den Startwert; mit `DMS_FUZZ_AUSGABE=<ordner>` landet die
 *   auslösende Eingabe dort (zum Nachstellen und als neuer fester Testfall).
 *
 * Ohne neue Abhängigkeit (#543): eigene Veränderungen statt fast-check oder Jazzer.js. Alle Beispiele sind erfunden.
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { after, describe, it } from 'node:test';
import type { Ergebnis, Fall } from './fuzz/erkennung-arbeiter';
import { BRIEFE, CII, TEXT_MAX, TYPEN, UBL, veraendereText, veraendereXml } from './fuzz/erkennung-vorlagen';
import { zufall, type Zufall } from './fuzz/zufall';

const FAELLE = Math.max(1, Number(process.env.DMS_FUZZ_FAELLE) || 120);
const SEED = Number(process.env.DMS_FUZZ_SEED) || 1043;
/** Ab hier gilt ein Fall als Hänger: Der Thread wird beendet. */
const HAENGT_MS = 20_000;
/** Ab hier gilt ein Fall als auffällig langsam (bis 200.000 Zeichen Text, alle Typen, Abgleich und Vorschläge). */
const LANGSAM_MS = 5_000;

/** Ein Thread für die Fälle; nach einem Hänger ein neuer. */
class Pruefer {
  private w: Worker | null = null;
  private thread() {
    this.w ??= new Worker(new URL('./fuzz/erkennung-arbeiter.ts', import.meta.url));
    return this.w;
  }
  async pruefe(f: Fall): Promise<Ergebnis | 'haengt'> {
    const w = this.thread();
    return new Promise((ok, nein) => {
      const uhr = setTimeout(() => {
        aus();
        this.w = null;
        void w.terminate();
        ok('haengt');
      }, HAENGT_MS);
      const antwort = (e: Ergebnis) => {
        aus();
        ok(e);
      };
      const fehler = (e: Error) => {
        aus();
        this.w = null;
        nein(e);
      };
      const aus = () => {
        clearTimeout(uhr);
        w.off('message', antwort);
        w.off('error', fehler);
      };
      w.on('message', antwort);
      w.on('error', fehler);
      w.postMessage(f);
    });
  }
  async ende() {
    await this.w?.terminate();
  }
}

const pruefer = new Pruefer();

async function pruefe(f: Fall, wo: string) {
  const e = await pruefer.pruefe(f);
  const fund =
    e === 'haengt'
      ? `hängt (über ${HAENGT_MS / 1000} s)`
      : !e.gut
        ? e.fehler
        : e.ms > LANGSAM_MS
          ? `zu langsam: ${Math.round(e.ms)} ms bei ${f.eingabe.length} Zeichen`
          : null;
  if (!fund) return;
  // Fund festhalten: Mit DMS_FUZZ_AUSGABE liegt die Eingabe danach dort – zum Nachstellen.
  const aus = process.env.DMS_FUZZ_AUSGABE;
  if (aus) {
    mkdirSync(aus, { recursive: true });
    writeFileSync(join(aus, `fund-${f.art}-${wo.replace(/[^A-Za-z0-9]+/g, '-')}.${f.art === 'xml' ? 'xml' : 'txt'}`), f.eingabe);
  }
  assert.fail(`${wo} (${f.art}, ${f.eingabe.length} Zeichen): ${fund}`);
}

/* ---------- Antworten von Paketen ---------- */

const WERTE: unknown[] = [
  null,
  true,
  0,
  -1,
  1e308,
  Number.MAX_SAFE_INTEGER,
  '',
  ' ',
  'x'.repeat(10_000),
  '2026-02-30',
  '2026-12-02',
  '12.03.2026',
  'DE89370400440532013000',
  'DE00 0000',
  'a@b',
  'lena@example.org',
  '+49 351 123456',
  'https://example.org',
  '01067',
  'strom',
  'unbekannt',
  { betrag: 12.5, waehrung: 'EUR' },
  { betrag: '12,50', waehrung: 'EURO' },
  { betrag: -5, waehrung: 'EUR' },
  { anzahl: 3, einheit: 'monate' },
  { anzahl: -1, einheit: 'jahrhunderte' },
  [],
  ['strom', 'strom'],
  { wert: { wert: 1 } },
  { __proto__: { x: 1 } },
  { constructor: { prototype: { x: 1 } } },
];

function zufallsAntwort(z: Zufall, tiefe = 0): unknown {
  if (tiefe < 2 && z.r() < 0.6) {
    const felder = [...TYPEN.flatMap((t) => t.felder.map((f) => f.key)), '__proto__', 'constructor', 'wert', 'codes', ''];
    return Object.fromEntries(
      Array.from({ length: z.n(8) }, () => [
        z.aus(felder),
        z.r() < 0.5
          ? {
              wert: zufallsAntwort(z, tiefe + 1),
              sicherheit: z.aus(['hoch', 'mittel', 'x', 1]),
              fundstelle: z.aus(['', 'x', 7, 'y'.repeat(2000)]),
            }
          : zufallsAntwort(z, tiefe + 1),
      ]),
    );
  }
  if (tiefe < 2 && z.r() < 0.2)
    return {
      codes: Array.from({ length: z.n(z.r() < 0.1 ? 400 : 4) }, () => ({
        art: z.aus(['qr', 'ean13', '', 3]),
        inhalt: z.aus(WERTE),
        seite: z.aus([1, 0, -1, 1.5, '1']),
      })),
    };
  return z.aus(WERTE);
}

/** Bausteine für lange Wiederholungen: Zeichen, die in Adressen, Nummern, Daten und Beträgen vorkommen. */
const LANG = [
  'a',
  'a.',
  'a-',
  'a_',
  '1',
  '1.',
  '1,',
  '1-',
  '1 ',
  '0,',
  '.',
  '-',
  '/',
  ' ',
  '\n',
  'A\n',
  'DE',
  'DE1',
  'x@',
  'a@a.',
  'www.',
  'www.a',
  'http://',
  '€',
  '%',
  '12. ',
  '01.01.2026 ',
  'vom ',
  'Tel ',
  'T 1',
  'Nr. ',
  'Kundennummer ',
  'Lena Muster\n',
  'Musterstraße 1\n',
  '01067 Musterstadt\n',
  '\u00a0',
  'BEISPIELPRÜF ',
];

describe('Fuzz-Tests der Dokument-Erkennung', () => {
  after(() => pruefer.ende());

  it('feste Beispiele: Briefe, E-Rechnungen und leere Eingaben laufen ohne Fund durch', async () => {
    for (const [i, b] of BRIEFE.entries()) await pruefe({ art: 'text', eingabe: b }, `Brief ${i}`);
    for (const t of ['', ' ', '\n\n', '\ud800', '\u0000']) await pruefe({ art: 'text', eingabe: t }, `leer ${JSON.stringify(t)}`);
    await pruefe({ art: 'xml', eingabe: CII }, 'CII');
    await pruefe({ art: 'xml', eingabe: UBL }, 'UBL');
  });

  it('lange Wiederholungen bis zur Höchstlänge: keine quadratische Laufzeit', async () => {
    // Ein regulärer Ausdruck, der an jeder Stelle bis zum Ende probiert, braucht bei 200.000 gleichen Zeichen Sekunden
    // bis Minuten – der Zufall trifft das selten genau.
    for (const s of LANG)
      await pruefe(
        { art: 'text', eingabe: `Rechnung\n${s.repeat(Math.floor(TEXT_MAX / s.length) - 2)}` },
        `Wiederholung ${JSON.stringify(s)}`,
      );
  });

  it(`zufällig veränderte Texte (${FAELLE} Fälle, Startwert ${SEED}): kein Fehler, kein Hänger, passende Vorschläge`, async () => {
    const z = zufall(SEED);
    for (let i = 0; i < FAELLE; i++) {
      let t = z.aus(BRIEFE);
      for (let k = 0, n = 1 + z.n(4); k < n; k++) t = veraendereText(t, z);
      await pruefe({ art: 'text', eingabe: t }, `Fall ${i} (Startwert ${SEED})`);
    }
  });

  it(`zufällig veränderte E-Rechnungen (${FAELLE} Fälle, Startwert ${SEED}): kein Fehler, kein Hänger`, async () => {
    const z = zufall(SEED + 1);
    for (let i = 0; i < FAELLE; i++) {
      let x = z.aus([CII, UBL]);
      for (let k = 0, n = 1 + z.n(4); k < n; k++) x = veraendereXml(x, z);
      await pruefe({ art: 'xml', eingabe: x }, `Fall ${i} (Startwert ${SEED})`);
    }
  });

  it(`zufällige Antworten von Paketen (${FAELLE} Fälle, Startwert ${SEED}): Prüfung wirft nie, lässt nur Passendes durch`, async () => {
    const z = zufall(SEED + 2);
    for (let i = 0; i < FAELLE; i++) {
      const a = zufallsAntwort(z);
      const json = JSON.stringify(a) ?? 'null';
      await pruefe({ art: 'antwort', eingabe: z.r() < 0.1 ? json.slice(0, z.n(json.length + 1)) : json }, `Fall ${i} (Startwert ${SEED})`);
    }
  });
});
