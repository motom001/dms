/** Melden (#2494): das Wort nach @ und die passenden Pakete dazu. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nachAt, passendePakete } from '../src/profil/melden/paketsuche';

describe('Paket mit @ auswählen (#2494)', () => {
  it('erkennt das Wort nach @ nur am Anfang eines Wortes – E-Mail-Adressen bleiben Text', () => {
    assert.deepEqual(nachAt('@', 1), { start: 0, wort: '' });
    assert.deepEqual(nachAt('Bitte @fah', 10), { start: 6, wort: 'fah' });
    assert.deepEqual(nachAt('Bitte @fah und mehr', 10), { start: 6, wort: 'fah' });
    assert.equal(nachAt('lena@example.org', 16), null);
    assert.equal(nachAt('Bitte @fah\nneu', 14), null);
  });

  it('stellt Namen, die so beginnen, nach vorn und sucht auch in der Beschreibung', () => {
    const pakete = [
      { id: 'reise', name: 'Reisen', beschreibung: 'Mit Auto und Bahn unterwegs' },
      { id: 'mietauto', name: 'Mietauto', beschreibung: '' },
      { id: 'auto', name: 'Auto', beschreibung: '' },
      { id: 'haus', name: 'Haus', beschreibung: 'Zählerstände' },
    ];
    assert.deepEqual(
      passendePakete(pakete, 'AUTO').map((p) => p.id),
      ['auto', 'mietauto', 'reise'],
    );
    assert.deepEqual(
      passendePakete(pakete, 'zahler').map((p) => p.id),
      ['haus'],
    );
    assert.equal(passendePakete(pakete, '').length, 4);
    assert.equal(passendePakete(pakete, 'garten').length, 0);
  });
});
