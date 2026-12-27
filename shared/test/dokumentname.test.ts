/** Passender Dokumentname beim Zuordnen (#2598). Namen und Firmen sind erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alsDateistamm, dokumentnameVorschlag, istGeraetename } from '../src/dokumentname';

describe('Name vom Scanner oder von der Kamera (#2598)', () => {
  it('erkennt vergebene Namen', () => {
    for (const n of [
      'Scan_20260302_0001.pdf',
      'scan abcdef.pdf',
      'Scan.pdf',
      '20260302_101530.jpg',
      'IMG_0042.jpg',
      'IMG0042.HEIC',
      'DSC00017.JPG',
      'WhatsApp Image 2026-03-02 at 10.15.30.jpeg',
      'SKMBT_C22026030210150.pdf',
      'Dokument (3).pdf',
      'document.pdf',
      '3f2a9c1b-77de-4c0a-9b1e-0a1b2c3d4e5f.pdf',
      '9f8e7d6c5b4a.pdf',
    ])
      assert.equal(istGeraetename(n), true, n);
  });
  it('lässt gewählte Namen in Ruhe', () => {
    for (const n of [
      'Mietvertrag.pdf',
      'Scan Mietvertrag.pdf',
      '2026-03-02 Jahresabrechnung.pdf',
      'Rechnung 4711.pdf',
      'RE-2026-0815.pdf',
      'Fassade.jpg',
      'decade.pdf',
      'Zeugnis_Klasse7.pdf',
    ])
      assert.equal(istGeraetename(n), false, n);
  });
});

describe('Vorschlag für den Namen (#2598)', () => {
  it('Datum und Betreffzeile; „Ihre“, „AW:“ und das Datum am Ende fallen weg', () => {
    assert.equal(
      dokumentnameVorschlag({
        datum: '2026-03-02',
        betreff: 'Ihre Jahresabrechnung Strom 2025',
        art: 'Rechnung',
        absender: 'Stadtwerke Muster',
      }),
      '2026-03-02 Jahresabrechnung Strom 2025',
    );
    assert.equal(dokumentnameVorschlag({ datum: '2026-03-02', betreff: 'AW: Unser Angebot vom 02.03.2026' }), '2026-03-02 Angebot');
    assert.equal(dokumentnameVorschlag({ betreff: 'Angebot vom 02.03.2026' }), 'Angebot vom 02.03.2026');
  });
  it('ohne Betreff Art und Absender, ohne beides kein Vorschlag', () => {
    assert.equal(
      dokumentnameVorschlag({ datum: '2026-03-02', art: 'RECHNUNG', absender: 'Stadtwerke Muster' }),
      '2026-03-02 Rechnung Stadtwerke Muster',
    );
    assert.equal(dokumentnameVorschlag({ datum: '2026-03-02', absender: 'Stadtwerke Muster' }), '2026-03-02 Stadtwerke Muster');
    assert.equal(dokumentnameVorschlag({ datum: '2026-03-02' }), '');
    assert.equal(dokumentnameVorschlag({}), '');
  });
  it('störende Zeichen werden zu „-“, Langes endet an einer Wortgrenze', () => {
    assert.equal(alsDateistamm(' Strom/Gas: 2026? '), 'Strom-Gas- 2026');
    const lang = dokumentnameVorschlag({
      datum: '2026-03-02',
      betreff: 'Mitteilung über die Anpassung der Beiträge zur privaten Haftpflichtversicherung für das Haus zum Jahreswechsel',
    });
    assert.equal(lang, '2026-03-02 Mitteilung über die Anpassung der Beiträge zur privaten Haftpflichtversicherung');
  });
});
