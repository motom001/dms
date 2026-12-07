/** GiroCode (EPC-QR, #1900): Aufbau lesen. Name, IBAN und Zweck sind erfunden bzw. die Beispiel-IBAN. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { liesGiroCode, nummerAusZweck } from '../../shared/src/girocode';

const code = (z: string[]) => z.join('\n');

describe('GiroCode lesen (#1900)', () => {
  it('Version 002 ohne BIC, Betrag, Verwendungszweck als Text', () => {
    const g = liesGiroCode(
      code(['BCD', '002', '1', 'SCT', '', 'Praxis Beispiel', 'DE89 3704 0044 0532 0130 00', 'EUR186.42', '', '', 'Re-Nr. R-2025-0815', '']),
    );
    assert.deepEqual(g, {
      name: 'Praxis Beispiel',
      iban: 'DE89370400440532013000',
      betrag: { betrag: 186.42, waehrung: 'EUR' },
      zweck: 'Re-Nr. R-2025-0815',
    });
    assert.equal(nummerAusZweck(g!), 'R-2025-0815');
  });

  it('Version 001 mit BIC und RF-Referenz; ohne Betrag; Windows-Zeilenenden', () => {
    const g = liesGiroCode(
      ['BCD', '001', '1', 'SCT', 'COBADEFFXXX', 'Versicherung AG', 'DE89370400440532013000', '', 'GDDS', 'RF18539007547034'].join('\r\n'),
    );
    assert.equal(g?.bic, 'COBADEFFXXX');
    assert.equal(g?.betrag, undefined);
    assert.equal(g?.referenz, 'RF18539007547034');
    assert.equal(nummerAusZweck(g!), null, 'RF-Referenz ist keine Rechnungsnummer');
  });

  it('kein GiroCode: anderer Inhalt, falsche Kennung, fehlende IBAN oder Name', () => {
    assert.equal(liesGiroCode('https://www.example.org'), null);
    assert.equal(liesGiroCode(code(['BCD', '003', '1', 'SCT', '', 'X', 'DE89370400440532013000'])), null);
    assert.equal(liesGiroCode(code(['BCD', '002', '1', 'INST', '', 'X', 'DE89370400440532013000'])), null);
    assert.equal(liesGiroCode(code(['BCD', '002', '1', 'SCT', '', 'X', 'keine IBAN'])), null);
    assert.equal(liesGiroCode(code(['BCD', '002', '1', 'SCT', '', '', 'DE89370400440532013000'])), null);
  });

  it('Nummer aus dem Zweck nur, wenn eine dasteht', () => {
    const z = (zweck: string) => nummerAusZweck({ name: 'X', iban: 'DE89370400440532013000', zweck });
    assert.equal(z('Rechnung 2025-0815 Mia Muster'), '2025-0815');
    assert.equal(z('4711-0815'), '4711-0815');
    assert.equal(z('Behandlung im Juli'), null);
  });
});
