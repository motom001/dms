/** Startseite selbst zusammenstellen (#2142): Kacheln lesen, ordnen, hinzufügen, entfernen, Größe und Vorgabe. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_KACHELN,
  START_VORGABE,
  bereinigt,
  entfernt,
  hinzugefuegt,
  istVorgabe,
  kachelSchluessel,
  mitDarstellung,
  mitGroesse,
  startKacheln,
  umgesetzt,
  verschoben,
  type StartKachel,
} from '../../shared/src/startkacheln';

const schluessel = (l: StartKachel[]) => l.map(kachelSchluessel);

describe('Startseite: Kacheln lesen (#2142)', () => {
  it('ohne Einstellung gilt die Vorgabe ab Werk', () => {
    const l = startKacheln({});
    assert.deepEqual(schluessel(l), ['eingang', 'post', 'termin', 'favoriten', 'zuletzt']);
    assert.ok(istVorgabe(l));
  });
  it('die früher gewählte vierte Kachel wird zur Ansicht als Zahl', () => {
    const l = startKacheln({ startseite_kachel: 'abc-123' });
    assert.deepEqual(l[3], { art: 'sicht', id: 'abc-123', darstellung: 'zahl', groesse: 'klein' });
    assert.ok(!istVorgabe(l));
    assert.ok(istVorgabe(startKacheln({ startseite_kachel: 'favoriten' })));
  });
  it('eine eigene Liste hat Vorrang, auch leer', () => {
    assert.deepEqual(startKacheln({ startseite_kacheln: [], startseite_kachel: 'x' }), []);
    assert.deepEqual(schluessel(startKacheln({ startseite_kacheln: [{ art: 'zuletzt' }, { art: 'eingang' }] })), ['zuletzt', 'eingang']);
  });
  it('Unbekanntes, Doppeltes und kaputte Ids fallen weg; Größe fällt auf die Vorgabe zurück', () => {
    const l = bereinigt([
      { art: 'eingang', groesse: 'riesig' },
      { art: 'eingang' },
      { art: 'wetter' },
      null,
      'eingang',
      { art: 'sicht', id: '../x' },
      { art: 'sicht', id: 's1', darstellung: 'liste' },
      { art: 'mappe', id: 'm1' },
    ]);
    assert.deepEqual(l, [
      { art: 'eingang', groesse: 'klein' },
      { art: 'sicht', id: 's1', darstellung: 'liste', groesse: 'mittel' },
      { art: 'mappe', id: 'm1', groesse: 'mittel' },
    ]);
  });
  it('höchstens MAX_KACHELN', () => {
    const viele = Array.from({ length: 40 }, (_, i) => ({ art: 'mappe', id: `m${i}` }));
    assert.equal(bereinigt(viele).length, MAX_KACHELN);
  });
});

describe('Startseite: anpassen (#2142)', () => {
  const l = START_VORGABE.map((k) => ({ ...k }));
  it('per Tastatur verschieben, am Rand bleibt sie stehen', () => {
    assert.deepEqual(schluessel(verschoben(l, 'post', -1)), ['post', 'eingang', 'termin', 'favoriten', 'zuletzt']);
    assert.deepEqual(schluessel(verschoben(l, 'eingang', -1)), schluessel(l));
    assert.deepEqual(schluessel(verschoben(l, 'zuletzt', 1)), schluessel(l));
  });
  it('ziehen: vor oder nach eine andere Kachel', () => {
    assert.deepEqual(schluessel(umgesetzt(l, 'zuletzt', 'eingang', 'vor')), ['zuletzt', 'eingang', 'post', 'termin', 'favoriten']);
    assert.deepEqual(schluessel(umgesetzt(l, 'eingang', 'termin', 'nach')), ['post', 'termin', 'eingang', 'favoriten', 'zuletzt']);
    assert.deepEqual(schluessel(umgesetzt(l, 'eingang', 'gibtsnicht', 'nach')), schluessel(l));
  });
  it('hinzufügen nur einmal, entfernen, Größe', () => {
    const k: StartKachel = { art: 'sicht', id: 's1', darstellung: 'zahl', groesse: 'klein' };
    const mit = hinzugefuegt(l, k);
    assert.equal(mit.length, 6);
    assert.equal(hinzugefuegt(mit, k).length, 6);
    assert.deepEqual(schluessel(entfernt(mit, 'sicht:s1')), schluessel(l));
    assert.equal(mitGroesse(l, 'eingang', 'gross')[0].groesse, 'gross');
  });
  it('Darstellung wechseln nimmt die passende Größe mit, eine eigene bleibt', () => {
    const k: StartKachel = { art: 'sicht', id: 's1', darstellung: 'zahl', groesse: 'klein' };
    assert.equal(mitDarstellung([k], 'sicht:s1', 'liste')[0].groesse, 'mittel');
    assert.equal(mitDarstellung([{ ...k, groesse: 'gross' }], 'sicht:s1', 'liste')[0].groesse, 'gross');
  });
});
