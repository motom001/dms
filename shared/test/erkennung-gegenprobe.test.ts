/**
 * Gegenprobe über die Summe der Posten (#2189). Beträge und Texte erfunden („Werkstatt Muster“).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bestaetigteSummen, gegenprobeBetrag, vorschlaegeAus } from '../src/erkennung';
import type { Feld, Mappentyp } from '../src/model';

/** Posten, Zwischensummen (netto, Steuer) und ein verlesener Gesamtbetrag. */
const VERLESEN = `Werkstatt Muster · Musterweg 1 · 12345 Musterstadt
Rechnung 2026-117 vom 14.01.2026
Hauptuntersuchung 92,81 €
Plakette 1,19 €
Prüfgebühr 12,80 €
Netto 89,75 €
MwSt. 19 % 17,05 €
106,90 €`;

const RICHTIG = VERLESEN.replace('106,90', '106,80');

const KOSTEN: Pick<Mappentyp, 'felder'> = { felder: [{ key: 'kosten', label: 'Kosten', typ: 'betrag', erkennung: {} } as Feld] };

describe('Gegenprobe über die Summe der Posten (#2189)', () => {
  it('bestätigt die Summe aus Posten und Zwischensummen – auch wenn sie verlesen dasteht', () => {
    assert.deepEqual(
      bestaetigteSummen(VERLESEN).map((s) => s.betrag),
      [106.8],
    );
    const r = bestaetigteSummen(RICHTIG);
    assert.equal(r[0].betrag, 106.8);
    assert.ok(r[0].stelle);
  });

  it('der geklickte Betrag passt, ist verlesen oder weicht ab', () => {
    assert.deepEqual(gegenprobeBetrag(RICHTIG, 106.8), { art: 'passt' });
    assert.deepEqual(gegenprobeBetrag(VERLESEN, 106.9), { art: 'verlesen', betrag: 106.8 });
    assert.deepEqual(gegenprobeBetrag(VERLESEN, 150), { art: 'anders', betrag: 106.8 });
  });

  it('ein Posten selbst und ein Text ohne Posten werden nicht geprüft', () => {
    assert.equal(gegenprobeBetrag(VERLESEN, 12.8), null);
    assert.equal(gegenprobeBetrag('Bitte überweisen Sie 106,90 € bis zum 31.01.2026.', 106.9), null);
  });

  it('„Aus Dokument ausfüllen“ findet den Gesamtbetrag ohne „Summe“ und ersetzt einen verlesenen', () => {
    const betrag = (w: unknown) => (w as { betrag?: number } | undefined)?.betrag;
    assert.equal(betrag(vorschlaegeAus(KOSTEN, RICHTIG).kosten?.wert), 106.8);
    const v = vorschlaegeAus(KOSTEN, VERLESEN).kosten;
    assert.equal(betrag(v?.wert), 106.8);
    assert.equal(v?.sicherheit, 'niedrig');
    assert.ok(v?.hinweis);
  });
});
