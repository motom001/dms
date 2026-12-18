/**
 * Zahlen mit Leerzeichen und Zählerstände (#2187). Texte erfunden („Prüfdienst Muster“).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { vorschlaegeAus } from '../src/erkennung';
import { liesZahlAmAnfang } from '../src/erkennung/beschriftet';
import { istZaehlerstand, pruefeZaehlerstand } from '../src/erkennung/plausibel';
import type { Feld, Mappentyp } from '../src/model';

const KM: Feld = {
  key: 'kilometerstand',
  label: 'Kilometerstand',
  typ: 'zahl',
  min: 0,
  erkennung: { woerter: { vor: ['(4)', 'km-St.'] } },
};
const HU: Pick<Mappentyp, 'felder'> = { felder: [KM] };

describe('Zahlen mit Leerzeichen (#2187)', () => {
  it('Leerzeichen jeder Breite als Tausendertrennung', () => {
    for (const l of [' ', '\u00a0', '\u2009', '\u202f']) {
      const g = liesZahlAmAnfang(`12${l}345 km`, 'kilometerstand');
      assert.deepEqual(g, { wert: 12345, laenge: 6 }, JSON.stringify(l));
    }
    assert.deepEqual(liesZahlAmAnfang('1 234 567', 'zahl'), { wert: 1234567, laenge: 9 });
  });

  it('„93 63“ ist 9363, aber nur unsicher – nie „93“ als sicher', () => {
    const g = liesZahlAmAnfang('93 63', 'kilometerstand');
    assert.ok(g && g !== 'passtNicht');
    assert.equal(g.wert, 9363);
    assert.equal(g.sicherheit, 'niedrig');
    assert.ok(g.hinweis);
    const v = vorschlaegeAus(HU, 'Prüfdienst Muster\n(4) km-St. 93 63\n(7) Ergebnis: OM');
    assert.equal(v.kilometerstand?.wert, 9363);
    assert.equal(v.kilometerstand?.sicherheit, 'niedrig');
    assert.ok(v.kilometerstand?.hinweis);
  });

  it('eine lange Zahl vor einer zweiten bleibt sicher und für sich („9363 12 Monate“)', () => {
    const v = vorschlaegeAus(HU, '(4) km-St. 9363 12 Monate');
    assert.equal(v.kilometerstand?.wert, 9363);
    assert.equal(v.kilometerstand?.sicherheit, 'hoch');
  });

  it('ein Datum dahinter wird nicht angehängt', () => {
    const g = liesZahlAmAnfang('93 12.03.2026', 'kilometerstand');
    assert.deepEqual(g, { wert: 93, laenge: 2 });
  });
});

describe('Zählerstand gegen frühere Stände (#2187)', () => {
  it('erkennt Kilometer- und Zählerstände, nicht jede Zahl', () => {
    assert.ok(istZaehlerstand(KM));
    assert.ok(istZaehlerstand({ key: 'stand', label: 'Zählerstand', typ: 'zahl' }));
    assert.ok(!istZaehlerstand({ key: 'anzahl', label: 'Anzahl', typ: 'zahl' }));
    assert.ok(!istZaehlerstand({ key: 'kilometerstand', label: 'Kilometerstand', typ: 'text' }));
  });

  it('kleiner als ein früherer Stand → unsicher mit Hinweis; späterer Stand zählt nicht', () => {
    const x = { wert: 93, sicherheit: 'hoch' as const, fundstelle: '' };
    assert.ok(!pruefeZaehlerstand({ ...x }, '2026-01-14', [{ wert: 12000, datum: '2026-05-01' }], String));
    const y = { ...x };
    assert.ok(
      pruefeZaehlerstand(
        y,
        '2026-01-14',
        [
          { wert: 5000, datum: '2024-01-10' },
          { wert: 80, datum: '2022-01-10' },
        ],
        String,
      ),
    );
    assert.equal(y.sicherheit, 'niedrig');
    assert.match(String((y as { hinweis?: string }).hinweis), /5000/);
  });
});
