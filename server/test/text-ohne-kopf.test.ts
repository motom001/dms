/** Text ohne Kopf für Vektoren (#1712). Alle Namen, Anschriften und Nummern sind erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { textOhneKopf } from '../../shared/src/erkennung';

const BRIEF = [
  'Funkwelt Mobil GmbH',
  'Mobilfunk',
  '',
  'Funkwelt Mobil GmbH · Antennenweg 1 · 56782 Feldhausen',
  '',
  'Feldhausen, 06.05.2025',
  '',
  'Lena Becker',
  'Lindenstraße 23',
  '34569 Ahornfeld',
  '',
  'Ihre Rechnung Mai 2025',
  'Kundennummer: 30-8841-22 · Rechnungsnummer: FW-R-202505-41120',
  'Grundpreis Funk 15 GB 19,99 €',
  'Der Betrag wird am 15.05.2025 von Ihrem Konto abgebucht.',
  '',
  'Funkwelt Mobil GmbH',
  'Antennenweg 1, 56782 Feldhausen',
  'Tel. 01234 9200-0',
  'kundenservice@funkwelt.example',
  'www.funkwelt.example',
  'IBAN DE30 1234 5678 0000 9200 06',
  'USt-IdNr. DE999999981',
].join('\n');

describe('Text ohne Kopf (#1712)', () => {
  it('ohne eigene Anschrift, Absenderzeile, Firmenzeile und Fußzeile; Inhalt und Datum bleiben', () => {
    const t = textOhneKopf(BRIEF, [{ namen: ['Lena Becker'] }]);
    for (const weg of [
      'Lena Becker',
      'Lindenstraße',
      'Ahornfeld',
      'Antennenweg',
      'Tel.',
      'funkwelt.example',
      'IBAN',
      'USt-IdNr',
      'Funkwelt Mobil GmbH',
    ])
      assert.ok(!t.includes(weg), weg);
    for (const bleibt of ['Ihre Rechnung Mai 2025', 'Kundennummer: 30-8841-22', 'Grundpreis Funk', 'abgebucht', 'Feldhausen, 06.05.2025'])
      assert.ok(t.includes(bleibt), bleibt);
  });

  it('ohne eigene Namen bleibt der Name, die Anschrift mit Postleitzahl geht', () => {
    const t = textOhneKopf(BRIEF);
    assert.ok(t.includes('Lena Becker'));
    assert.ok(!t.includes('34569 Ahornfeld'));
    assert.ok(!t.includes('Lindenstraße 23'));
  });

  it('der Inhalt in der Mitte langer Seiten bleibt, auch mit IBAN; jede Seite hat ihren Kopf und Fuß', () => {
    const mitte = Array.from({ length: 30 }, (_, i) => `Zeile ${i + 1} des Inhalts`);
    const seite = [
      'Beispiel Versicherung AG',
      ...mitte.slice(0, 15),
      'Bitte überweisen Sie an IBAN DE02 1203 0000 0000 2020 51',
      ...mitte.slice(15),
      'Tel. 0800 123456',
    ].join('\n');
    const t = textOhneKopf(`${seite}\f${seite}`);
    assert.equal(t.split('\f').length, 2);
    for (const s of t.split('\f')) {
      assert.ok(s.includes('IBAN DE02'), 'IBAN im Inhalt bleibt');
      assert.ok(!s.includes('Beispiel Versicherung AG'));
      assert.ok(!s.includes('Tel. 0800'));
    }
  });

  it('bleibt fast nichts übrig, kommt der Text unverändert zurück', () => {
    const nurKopf = 'Beispiel GmbH\nTel. 01234 5678\nwww.beispiel.example';
    assert.equal(textOhneKopf(nurKopf), nurKopf);
    assert.equal(textOhneKopf(''), '');
  });
});
