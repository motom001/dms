/** Abgeschaltete Wortgruppen eines Pakets nach einem Update (#2314). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { wortgruppenNachUpdate } from '../src/suche';

const aus = (...woerter: string[]) => ({ woerter, aktiv: false });
const an = (...woerter: string[]) => ({ woerter, aktiv: true });
const stand = (alt: Parameters<typeof wortgruppenNachUpdate>[0], neu: string[][]) => wortgruppenNachUpdate(alt, neu).map((g) => g.aktiv);

describe('Abgeschaltete Wortgruppen nach einem Update (#2314)', () => {
  it('ohne Stand davor sind alle an', () => assert.deepEqual(stand([], [['Kfz', 'Auto']]), [true]));
  it('dieselben Wörter, auch umgeordnet und anders geschrieben, bleiben aus', () =>
    assert.deepEqual(stand([aus('Kfz', 'Auto')], [['auto', 'KFZ']]), [false]));
  it('mit neuen oder ohne einzelne Wörter bleibt die Gruppe aus', () => {
    assert.deepEqual(stand([aus('Kfz', 'Auto')], [['Kfz', 'Auto', 'Pkw']]), [false]);
    assert.deepEqual(stand([aus('Kfz', 'Auto', 'Pkw')], [['Kfz', 'Auto']]), [false]);
  });
  it('eine Gruppe, die nur ein Wort teilt, bleibt an', () =>
    assert.deepEqual(stand([aus('Kfz', 'Auto', 'Pkw')], [['Auto', 'Selbst', 'Automatik']]), [true]));
  it('schaltet je Gruppe höchstens eine ab und nie eine unveränderte eingeschaltete', () => {
    assert.deepEqual(
      stand(
        [aus('Kfz', 'Auto'), an('Auto', 'Wagen')],
        [
          ['Auto', 'Wagen'],
          ['Kfz', 'Auto', 'Pkw'],
        ],
      ),
      [true, false],
    );
    assert.deepEqual(
      stand(
        [aus('Kfz', 'Auto')],
        [
          ['Kfz', 'Auto', 'Pkw'],
          ['Kfz', 'Auto'],
        ],
      ),
      [true, false],
    );
  });
});
