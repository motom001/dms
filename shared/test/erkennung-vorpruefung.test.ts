/** Vorprüfung beim Abgleich (#2319): Sie spart nur Arbeit – was `wertMuster` findet, darf sie nie ausschließen. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findeMappen, kannStehen, kompakt, wertMuster, type Erkennungsart } from '../src/erkennung';

const FAELLE: Array<[Erkennungsart, string, string]> = [
  ['nummer', '100-4711', 'Ihre Kundennummer: 1004711.'],
  ['nummer', '1004711', 'Kundennummer 100 4711'],
  ['nummer', '4711/2027', 'Rechnung 4711-2027'],
  ['nummer', 'AB(12)34', 'Nr. AB(12)34 vom'],
  ['iban', 'DE12 3456 7890 1234 5678 90', 'IBAN de12345678901234567890'],
  ['email', 'Rechnung@Example.org', 'an rechnung@example.org schreiben'],
  ['internet', 'https://www.stadtwerke.example/kontakt', 'siehe STADTWERKE.EXAMPLE oder'],
  ['internet', 'info@stadtwerke.example', 'service@stadtwerke.example'],
  ['telefon', '+49 30 1234567', 'Tel. (030) 123 45-67'],
  ['telefon', '030/1234567', 'Tel. +49 (0) 30 1234567'],
  ['name', 'Müller & Söhne  GmbH', 'MÜLLER & SÖHNE\n GMBH, Musterweg 1'],
  ['name', 'Straße Süd', 'die straße\tsüd'],
  ['name', 'St. Marien-Klinik', 'in der St. Marien-Klinik'],
];

test('lässt jeden Fund durch: andere Trennzeichen, Groß- und Kleinschreibung, Vorwahl', () => {
  for (const [art, wert, text] of FAELLE) {
    assert.ok(wertMuster(wert, art)?.test(text), `Fall stimmt: ${wert}`);
    assert.equal(kannStehen(kompakt(text), wert, art), true, `${art}: ${wert}`);
  }
});

test('schließt aus, was nicht im Text steht, ohne einen Ausdruck zu bauen', () => {
  const k = kompakt('Stadtwerke Musterstadt, Kundennummer 100-4711, Tel. 030 1234567');
  assert.equal(kannStehen(k, '100-4712', 'nummer'), false);
  assert.equal(kannStehen(k, 'Beispiel GmbH', 'name'), false);
  assert.equal(kannStehen(k, '030 7654321', 'telefon'), false);
  assert.equal(kannStehen(k, 'kein Wert', 'internet'), false);
});

test('20.000 Mappen vergleicht der Abgleich in unter einer Sekunde', () => {
  const typ = {
    id: 't',
    felder: [
      { key: 'name', label: 'Name', typ: 'text' as const, wiederfinden: true, erkennung: { art: 'name' as const } },
      { key: 'nr', label: 'Kundennummer', typ: 'text' as const, wiederfinden: true, erkennung: { art: 'nummer' as const } },
    ],
  };
  const mappen = Array.from({ length: 20_000 }, (_, i) => ({
    id: `m${i}`,
    typId: 't',
    werte: { name: `Beispiel ${i} GmbH`, nr: `10${i}-4711` },
  }));
  const text = `${'Sehr geehrte Damen und Herren, vielen Dank für Ihren Auftrag. '.repeat(100)}Beispiel 777 GmbH, Kundennummer 10777 4711`;
  const start = performance.now();
  const treffer = findeMappen(text, [typ], mappen);
  const ms = performance.now() - start;
  assert.deepEqual([treffer[0].mappeId, treffer[0].gruende.length], ['m777', 2]);
  assert.ok(ms < 1000, `dauerte ${Math.round(ms)} ms`);
});
