/**
 * Wörter aus Beruf und Alltag (#1917): shared/src/andere-sagen.json muss zu `andere_sagen` in docs/glossar.yml und
 * docs/glossar.en.yml passen – sonst `python3 docs/handbuch/werkzeuge/glossar.py` ausführen und das Ergebnis committen.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import woerter from '../../shared/src/andere-sagen.json';

type Begriff = { begriff: string; andere_sagen?: string[] };
const glossar = (datei: string) => parse(readFileSync(new URL(`../../docs/${datei}`, import.meta.url), 'utf8')) as unknown;

/** Wort → Begriffe, sortiert wie glossar.py. */
function erwartet(paare: Array<[string, string]>): Record<string, string[]> {
  const m: Record<string, string[]> = {};
  for (const [w, b] of paare) if (!(m[w] ??= []).includes(b)) m[w].push(b);
  return Object.fromEntries(Object.entries(m).map(([w, b]) => [w, [...b].sort()]));
}

describe('Wörter aus Beruf und Alltag: eine Quelle (#1917)', () => {
  it('andere-sagen.json passt zum Glossar (sonst: python3 docs/handbuch/werkzeuge/glossar.py)', () => {
    const de = (glossar('glossar.yml') as { begriffe: Begriff[] }).begriffe;
    const en = (glossar('glossar.en.yml') as { begriffe: Record<string, Begriff> }).begriffe;
    assert.deepEqual(woerter.de, erwartet(de.flatMap((b) => (b.andere_sagen ?? []).map((w): [string, string] => [w, b.begriff]))));
    assert.deepEqual(
      woerter.en,
      erwartet(
        de.flatMap((b) => {
          const e = en[b.begriff];
          return (e?.andere_sagen ?? []).map((w): [string, string] => [w, e.begriff || b.begriff]);
        }),
      ),
    );
  });
});
