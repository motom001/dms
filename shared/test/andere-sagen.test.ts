/**
 * Wörter aus Beruf und Alltag (#1917): „Wiedervorlage“ führt im Assistenten zu „Erinnern“, „Aktenart“ in der
 * Werkbank-Suche zu den Mappentypen. Dass andere-sagen.json zum Glossar passt, prüft server/test/andere-sagen-glossar.test.ts.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { andereSagen, begriffsstamm } from '../src/andere-sagen';
import { handbuchVerzeichnis, sucheImHandbuch } from '../src/handbuchsuche';
import { bereichPasst } from '../src/werkbankansicht';

describe('Wörter aus Beruf und Alltag (#1917)', () => {
  it('findet den Begriff zum Wort – ganz oder angefangen, Groß/klein egal, in der Sprache', () => {
    assert.deepEqual(andereSagen('Wiedervorlage', 'de'), ['Erinnerung']);
    assert.deepEqual(andereSagen('wiederv', 'de'), ['Erinnerung']);
    assert.deepEqual(andereSagen('aktenart', 'de-formal'), ['Mappentyp']);
    assert.deepEqual(andereSagen('resubmission', 'en'), ['Reminder']);
    assert.deepEqual(andereSagen('Wie', 'de'), [], 'zu kurz');
    assert.deepEqual(andereSagen('Erinnerung', 'de'), [], 'der Begriff selbst ist kein anderes Wort');
    assert.equal(begriffsstamm('Erinnerung'), 'Erinner');
    assert.equal(begriffsstamm('Reminder'), 'Remind');
    assert.equal(begriffsstamm('Post'), 'Post');
  });

  it('Assistent: „Wiedervorlage“ → Abschnitt „Erinnern“ vor der Seite „Begriffe“', () => {
    const v = handbuchVerzeichnis({
      docs: [
        { location: 'begriffe/', title: 'Begriffe', text: '<p>Erinnerung: … Andere sagen dazu: Wiedervorlage, Termin.</p>' },
        { location: 'eingang/', title: 'Zu erledigen', text: '<p>Was ansteht.</p>' },
        { location: 'eingang/#erinnern', title: 'Erinnern', text: '<p>Über Mappe ▾ → Erinnern lässt du dich erinnern.</p>' },
        { location: 'kalender/', title: 'Kalender', text: '<p>Jede Erinnerung steht auch im Kalender.</p>' },
      ],
    });
    assert.deepEqual(
      sucheImHandbuch(v, 'Wiedervorlage', 8, 'de').map((x) => x.abschnitt.adresse),
      ['eingang/#erinnern', 'begriffe/', 'kalender/'],
    );
    assert.deepEqual(
      sucheImHandbuch(v, 'Kalender', 8, 'de').map((x) => x.abschnitt.adresse),
      ['kalender/'],
      'ohne anderes Wort wie bisher',
    );
  });

  it('Werkbank-Suche: „Aktenart“ findet die Mappentypen', () => {
    assert.equal(bereichPasst('typen', 'Aktenart'), true);
    assert.equal(bereichPasst('benutzer', 'Aktenart'), false);
  });
});
