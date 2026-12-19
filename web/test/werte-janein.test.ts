/**
 * Ja/Nein im Formular (#2190): Ein Haken, den nie jemand gesetzt hat, ist leer – nicht „nein“. So füllen Erkennung,
 * „Alles erledigen“ und Pakete ihn wie jedes leere Feld; erst ein Klick macht daraus „ja“ oder „nein“.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Feld, Mappentyp } from '../../shared/src/model';
import { istLeer } from '../../shared/src/model';
import { setzeSprache } from '../../shared/src/sprache';

const g = globalThis as Record<string, unknown>;
g.document = { documentElement: { lang: 'de', dataset: {} } };
const { ausRoh, standardRoh, zuRoh } = await import('../src/werte');

describe('Ja/Nein im Formular (#2190)', () => {
  setzeSprache('de');
  const f = { key: 'pruefplakette', label: 'Prüfplakette zugeteilt', typ: 'janein' } as Feld;

  it('nie gesetzt bleibt leer – auch auf dem Weg ins Formular und zurück', () => {
    assert.equal(zuRoh(f, null), '');
    assert.equal(zuRoh(f, undefined as never), '');
    assert.equal(ausRoh(f, ''), null);
    assert.equal(ausRoh(f, undefined), null);
    assert.ok(istLeer(ausRoh(f, zuRoh(f, null))));
  });

  it('„ja“ und „nein“ bleiben, was sie sind', () => {
    assert.equal(zuRoh(f, true), true);
    assert.equal(zuRoh(f, false), false);
    assert.equal(ausRoh(f, true), true);
    assert.equal(ausRoh(f, false), false);
    assert.ok(!istLeer(ausRoh(f, false)), 'ein gesetztes „nein“ ist nicht leer');
  });

  it('eine neue Mappe beginnt mit leerem Haken; nur ein Standard „ja“ setzt ihn', () => {
    const typ = (standard?: unknown) => ({ felder: [{ ...f, ...(standard === undefined ? {} : { standard }) }] }) as unknown as Mappentyp;
    assert.equal(standardRoh(typ()).pruefplakette, '');
    assert.equal(standardRoh(typ(false)).pruefplakette, '');
    assert.equal(standardRoh(typ(true)).pruefplakette, true);
  });
});
