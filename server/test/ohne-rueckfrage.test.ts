/**
 * Ohne Rückfrage ablegen nur je Mappentyp (#1695): genug Beispiele im Selbsttest (#1675), „sicher, aber falsch“ unter 1 % in
 * beide Richtungen, und zurück auf „vorlegen“, wenn Korrekturen (#1676) häufiger werden. Erfundene Kennungen.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Korrektur } from '../../shared/src/korrekturen';
import {
  BEISPIELE_MIN,
  KORREKTUREN_TAGE,
  KORREKTUREN_ZURUECK,
  ohneRueckfrage,
  ohneRueckfrageJeTyp,
  sichereKorrekturen,
} from '../../shared/src/ohne-rueckfrage';
import { fasseZusammen, type SelbsttestFall } from '../../shared/src/selbsttest';

const JETZT = new Date('2026-12-17T12:00:00Z');
const TAG = 86_400_000;
const vor = (tage: number) => new Date(JETZT.getTime() - tage * TAG).toISOString();

const fall = (typ: string, bekommen: string | null, sicherheit = 0.9, i = 0): SelbsttestFall => ({
  mappe: `${typ}-${i}-${Math.random()}`,
  typ,
  bekommen,
  sicherheit,
  top3: true,
  felder: [],
});
const viele = (n: number, typ: string, bekommen: string | null = typ, sicherheit = 0.9) =>
  Array.from({ length: n }, (_, i) => fall(typ, bekommen, sicherheit, i));
const test = (faelle: SelbsttestFall[], am = vor(10)) =>
  fasseZusammen(faelle, 0.3, { am, von: null, umfang: 'alle', mitKi: false, dauerMs: 1, bestand: faelle.length, uebersprungen: 0 });
const korrektur = (am: string, vorgeschlagen: string, gewaehlt: string, stufe = 0.9): Korrektur => ({
  id: `${am}-${gewaehlt}-${Math.random()}`,
  am,
  von: null,
  ziel: 'm',
  typ: { vorgeschlagen, stufe, gewaehlt },
});

describe('Ohne Rückfrage ablegen je Mappentyp (#1695)', () => {
  it('Selbsttest zählt „sicher, aber falsch“ in beide Richtungen', () => {
    const e = test([...viele(30, 'ka'), ...viele(2, 'v', 'ka'), fall('ka', 'v')]);
    const ka = e.jeTyp.find((x) => x.typId === 'ka')!;
    const v = e.jeTyp.find((x) => x.typId === 'v')!;
    assert.deepEqual([ka.platz1.von, ka.sicherFalsch, ka.sicherFalschAls], [31, 1, 2]);
    assert.deepEqual([v.platz1.von, v.sicherFalsch, v.sicherFalschAls], [2, 2, 1]);
  });

  it('frei erst ab genug Beispielen und unter 1 % „sicher, aber falsch“', () => {
    assert.deepEqual(ohneRueckfrage('ka', null, [], JETZT), { stand: 'kein-selbsttest' });
    assert.deepEqual(ohneRueckfrage('ka', test(viele(BEISPIELE_MIN - 1, 'ka')), [], JETZT), { stand: 'zu-wenige', beispiele: 19 });
    assert.deepEqual(ohneRueckfrage('ka', test(viele(BEISPIELE_MIN, 'ka')), [], JETZT), { stand: 'frei', beispiele: 20, fehler: 0 });
    // Ein Fehler bei 20 sind 5 % – zu viel; auch ein Fehler in die andere Richtung zählt.
    assert.equal(ohneRueckfrage('ka', test([...viele(20, 'ka'), fall('ka', 'v')]), [], JETZT).stand, 'fehler');
    assert.deepEqual(ohneRueckfrage('ka', test([...viele(20, 'ka'), fall('v', 'ka')]), [], JETZT), {
      stand: 'fehler',
      beispiele: 20,
      fehler: 1,
    });
    // Ein Fehler bei 150 liegt unter 1 %.
    assert.equal(ohneRueckfrage('ka', test([...viele(150, 'ka'), fall('v', 'ka')]), [], JETZT).stand, 'frei');
    // Nur „sicher“ zählt als Fehler: Ein „wahrscheinlicher“ falscher Typ hält nicht auf.
    assert.equal(ohneRueckfrage('ka', test([...viele(20, 'ka'), fall('v', 'ka', 0.5)]), [], JETZT).stand, 'frei');
  });

  it('ein abgebrochener oder älterer Selbsttest (ohne Gegenrichtung) gibt nichts frei', () => {
    assert.equal(ohneRueckfrage('ka', { ...test(viele(30, 'ka')), abgebrochen: true }, [], JETZT).stand, 'kein-selbsttest');
    const alt = test(viele(30, 'ka'));
    const ohne = { ...alt, jeTyp: alt.jeTyp.map(({ sicherFalschAls: _, ...x }) => x) };
    assert.equal(ohneRueckfrage('ka', ohne, [], JETZT).stand, 'kein-selbsttest');
  });

  it('häufigere Korrekturen seit dem Selbsttest: zurück auf „vorlegen“; ein neuer Selbsttest gibt wieder frei', () => {
    const e = test(viele(40, 'ka'), vor(20));
    const zwei = [korrektur(vor(5), 'ka', 'v'), korrektur(vor(3), 'ka', 'rechnung')];
    assert.deepEqual(ohneRueckfrage('ka', e, zwei, JETZT), { stand: 'korrekturen', beispiele: 40, fehler: 0, korrekturen: 2 });
    // Eine allein, „wahrscheinliche“ Vorschläge, übernommene oder andere Typen zählen nicht.
    const zaehltNicht = [
      korrektur(vor(5), 'ka', 'v'),
      korrektur(vor(4), 'ka', 'v', 0.5),
      korrektur(vor(3), 'ka', 'ka'),
      korrektur(vor(2), 'v', 'ka'),
    ];
    assert.equal(ohneRueckfrage('ka', e, zaehltNicht, JETZT).stand, 'frei');
    // Vor dem Selbsttest bzw. vor der Frist: zählt nicht.
    assert.equal(sichereKorrekturen('ka', [korrektur(vor(25), 'ka', 'v'), korrektur(vor(22), 'ka', 'v')], e.am), 0);
    const lange = test(viele(40, 'ka'), vor(100));
    assert.equal(
      ohneRueckfrage('ka', lange, [korrektur(vor(KORREKTUREN_TAGE + 5), 'ka', 'v'), korrektur(vor(KORREKTUREN_TAGE + 1), 'ka', 'v')], JETZT)
        .stand,
      'frei',
    );
    assert.equal(KORREKTUREN_ZURUECK, 2);
    // Neuer Selbsttest nach den Korrekturen: der Typ ist neu gemessen und wieder frei.
    assert.equal(ohneRueckfrage('ka', test(viele(40, 'ka'), vor(1)), zwei, JETZT).stand, 'frei');
  });

  it('je Typ für die Werkbank: Typen des Selbsttests und weitere', () => {
    const r = ohneRueckfrageJeTyp(['neu'], test(viele(25, 'ka')), [], JETZT);
    assert.deepEqual(Object.keys(r).sort(), ['ka', 'neu']);
    assert.equal(r.ka.stand, 'frei');
    assert.deepEqual(r.neu, { stand: 'zu-wenige', beispiele: 0 });
  });
});
