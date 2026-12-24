/** Anbieter und Kosten eines Dienstes im Internet (#2431): Manifest und Katalog lesen, Nachfrage beim Update. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dienstNeu, dienstTextIn, liesDienst, liesKatalog, vertragsSeite, type PaketDienst } from '../../shared/src/pakete';

const frei: PaketDienst = {
  anbieter: 'Beispielamt',
  ort: 'Deutschland',
  kosten: ['kostenlos'],
  datenschutz: 'https://example.org/datenschutz',
};
const abo: PaketDienst = {
  ...frei,
  kosten: ['freikontingent', 'abo'],
  kostenText: { de: '5 € im Monat', en: '€5 a month' },
  preise: 'https://example.org/preise',
};
const voll: PaketDienst = {
  ...abo,
  impressum: 'https://example.org/impressum',
  serverstandort: 'nicht_genannt',
  daten: { de: 'Die Kennung.', en: 'The id.' },
  auftragsverarbeitung: 'https://example.org/avv',
};

describe('Dienst im Internet (#2431)', () => {
  it('liest gültige Angaben; fehlt das Feld, ist das kein Fehler', () => {
    assert.deepEqual(liesDienst(frei), { dienst: frei, fehler: [] });
    assert.deepEqual(liesDienst(abo), { dienst: abo, fehler: [] });
    assert.deepEqual(liesDienst(undefined), { fehler: [] });
  });

  it('liest, wohin die Daten gehen (#2449); ältere Pakete nennen es nicht', () => {
    assert.deepEqual(liesDienst(voll), { dienst: voll, fehler: [] });
    assert.equal(vertragsSeite(voll), 'https://example.org/avv');
    assert.equal(vertragsSeite({ ...voll, auftragsverarbeitung: 'nicht_noetig' }), undefined);
    assert.equal(vertragsSeite(frei), undefined);
    const falsch: Array<[Record<string, unknown>, string]> = [
      [{ impressum: 'javascript:alert(1)' }, 'impressum'],
      [{ serverstandort: '<b>DE</b>' }, 'serverstandort'],
      [{ daten: { de: 5 } }, 'daten'],
      [{ auftragsverarbeitung: 'http://example.org/avv' }, 'auftragsverarbeitung'],
    ];
    for (const [x, feld] of falsch) {
      const r = liesDienst({ ...voll, ...x });
      assert.equal(r.dienst, undefined, feld);
      assert.ok(r.fehler[0].includes(`dienst.${feld} `), r.fehler.join(' '));
    }
  });

  it('nennt jede ungültige Angabe', () => {
    const falsch: Array<[unknown, string]> = [
      ['frei', 'anbieter'],
      [{ ...frei, anbieter: ' ' }, 'anbieter'],
      [{ ...frei, anbieter: '<b>Amt</b>' }, 'anbieter'],
      [{ ...frei, ort: undefined }, 'ort'],
      [{ ...frei, kosten: [] }, 'kosten'],
      [{ ...frei, kosten: ['kostenlos', 'abo'] }, 'kosten'],
      [{ ...frei, kosten: ['guenstig'] }, 'kosten'],
      [{ ...abo, preise: undefined }, 'preise'],
      [{ ...abo, kostenText: { de: 5 } }, 'kostenText'],
      [{ ...frei, datenschutz: 'http://example.org' }, 'datenschutz'],
      [{ ...frei, datenschutz: 'javascript:alert(1)' }, 'datenschutz'],
      [{ ...frei, datenschutz: 'https://ich@example.org/' }, 'datenschutz'],
    ];
    for (const [x, feld] of falsch) {
      const r = liesDienst(x);
      assert.equal(r.dienst, undefined, feld);
      assert.ok(
        r.fehler.some((f) => f.includes(`dienst.${feld} `)),
        `${feld}: ${r.fehler.join(' ')}`,
      );
    }
  });

  it('fragt nach, wenn Kosten dazukommen oder der Anbieter wechselt', () => {
    assert.equal(dienstNeu(undefined, frei), false, 'kostenlos zum ersten Mal genannt');
    assert.equal(dienstNeu(undefined, abo), true);
    assert.equal(dienstNeu(frei, abo), true);
    assert.equal(dienstNeu(abo, abo), false);
    assert.equal(dienstNeu(abo, { ...abo, kostenText: { de: '6 € im Monat' } }), false, 'nur der Preis');
    assert.equal(dienstNeu(abo, { ...abo, kosten: ['abo', 'nutzung'] }), true);
    assert.equal(dienstNeu(abo, frei), false, 'jetzt kostenlos');
    assert.equal(dienstNeu(frei, { ...frei, anbieter: 'Andere GmbH' }), true);
    assert.equal(dienstNeu(abo, undefined), false);
  });

  it('Kosten in der Sprache der Person, sonst Englisch', () => {
    assert.equal(dienstTextIn(abo.kostenText, 'de'), '5 € im Monat');
    assert.equal(dienstTextIn(abo.kostenText, 'fr'), '€5 a month');
    assert.equal(dienstTextIn(frei.kostenText, 'de'), undefined);
  });

  it('Katalog: je Version; Ungültiges zählt als fehlend', () => {
    const version = (v: string, dienst: unknown) => ({ version: v, sha256: 'a'.repeat(64), archiv: 'x.zip', code: true, dienst });
    const k = liesKatalog({
      format: 1,
      pakete: [{ id: 'probe', versionen: [version('1.1.0', abo), version('1.0.0', { anbieter: 'x' })] }],
    });
    assert.deepEqual(
      k.pakete[0].versionen.map((v) => v.dienst),
      [abo, undefined],
    );
  });
});
