/**
 * Bausteine der Paketverwaltung aus `@basis-app/packages` (#2498): Ablagos Meldungen und Grenzen gelten weiter, und jeder
 * Grund, den Ablago von dort übernimmt, steht auf Deutsch und Englisch bereit.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TEXTS_DE, TEXTS_EN } from '@basis-app/packages/texts';
import { inSprache } from '../../shared/src/sprache';
import { zipPuffer } from '../src/formate/zip';
import { Fachfehler } from '../src/grundlagen/fehler';
import { basisText } from '../src/pakete/basistexte';
import { liesSchluessel, pruefeSignatur } from '../src/pakete/katalogsignatur';
import { holeDaten } from '../src/pakete/verwaltung/abruf';
import { liesZip, zipNamen } from '../src/pakete/verwaltung/zip-lesen';
import { oeffentlichPem, signatur, TEST_SEED } from './katalogschluessel';

const zip = (...namen: string[]) => zipPuffer(namen.map((name) => ({ name, daten: Buffer.from('x'.repeat(100)) })));
/** Dateinamen gleicher Länge im fertigen Archiv ersetzen; `zipPuffer` selbst schreibt keine ungültigen oder doppelten. */
const umbenannt = (z: Buffer, alt: string, neu: string) => Buffer.from(z.toString('latin1').replaceAll(alt, neu), 'latin1');
const fehler = (status: number, text: RegExp) => (e: unknown) => e instanceof Fachfehler && e.status === status && text.test(e.message);

describe('Bausteine der Paketverwaltung aus basis-app (#2498)', () => {
  it('jeder Grund für Signatur, Download und Archiv steht auf Deutsch und Englisch bereit', () => {
    const gruende = Object.keys(TEXTS_EN).filter((k) => /^(signature|fetch|zip)\./.test(k));
    assert.ok(gruende.length > 20);
    const luecken = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
    for (const k of gruende) {
      assert.ok(TEXTS_DE[k], `${k} fehlt auf Deutsch`);
      assert.deepEqual(luecken(TEXTS_DE[k]), luecken(TEXTS_EN[k]), k);
    }
  });

  it('der Grund kommt in der Sprache der Anfrage', () => {
    assert.equal(
      inSprache('de', () => basisText('signature.tooLarge')),
      'Signaturdatei zu groß',
    );
    assert.equal(
      inSprache('en', () => basisText('signature.tooLarge')),
      'signature file too large',
    );
  });

  it('Archiv: Ablagos Meldungen mit Status 422', () => {
    assert.throws(() => liesZip(Buffer.from('kein ZIP')), fehler(422, /^Das Archiv ist kein gültiges ZIP\.$/));
    assert.throws(() => zipNamen(zip('a', 'b'), 1), fehler(422, /mehr als 1 Dateien/));
    assert.throws(() => liesZip(umbenannt(zip('aa/a'), 'aa/a', '../a')), fehler(422, /Ungültiger Dateiname im Archiv: \.\.\/a/));
    assert.throws(() => liesZip(umbenannt(zip('eins', 'zwei'), 'zwei', 'eins')), fehler(422, /Die Datei eins steht zweimal/));
    assert.throws(() => liesZip(zip('a'), { dateien: 5, entpackt: 50 }), fehler(422, /entpackt zu groß/));
  });

  it('Archiv: Code und Beispiel-Dokumente zählen nicht zur Grenze der übrigen Dateien, das Budget gilt für mehrere Archive', () => {
    const erlaubt = zip('paket.json', 'code/a.wasm', 'inhalt/beispiele/a.pdf', 'ordner/inhalt/beispiele/b.pdf');
    assert.equal(liesZip(erlaubt, { dateien: 5, entpackt: 100 }).size, 4);
    assert.throws(() => liesZip(zip('paket.json', 'ordner/code/a'), { dateien: 5, entpackt: 100 }), fehler(422, /entpackt zu groß/));
    const budget = { rest: 150 };
    liesZip(zip('a'), { dateien: 5, entpackt: 100, budget });
    assert.throws(() => liesZip(zip('a'), { dateien: 5, entpackt: 100, budget }), fehler(422, /Sammeldatei/));
  });

  it('Signatur: passt, unbekannter Schlüssel, veränderte Daten', () => {
    const daten = Buffer.from('{}');
    const sig = signatur(daten, TEST_SEED.signier);
    const s = liesSchluessel(oeffentlichPem(TEST_SEED.signier));
    const gut = pruefeSignatur(daten, sig, [s]);
    assert.equal(gut.ok && gut.schluessel, s);
    assert.equal(pruefeSignatur(daten, sig, []).ok, false);
    assert.equal(pruefeSignatur(Buffer.from('{ }'), sig, [s]).ok, false);
    assert.throws(() => liesSchluessel('x'), /^Error: kein öffentlicher Schlüssel im PEM-Format$/);
  });

  it('Download: nur HTTPS, Netzfehler bleiben, wie Node sie wirft', async () => {
    await assert.rejects(holeDaten('http://katalog.test/katalog.json'), fehler(422, /nur über HTTPS/));
    await assert.rejects(holeDaten('http://127.0.0.1:1/'), (e) => e instanceof TypeError && !(e instanceof Fachfehler));
  });
});
