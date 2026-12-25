/** „Alle aktualisieren“ (#2311): Vorschau je Paket mit Fortschritt; die Zusammenfassung zählt aus dem Lauf. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import './dom-ersatz';

const { ladeRunde } = await import('../src/werkbank/pakete/alle-lauf');
const { zaehler } = await import('../src/paket-runde');
type Updates = Parameters<typeof ladeRunde>[0];
type Vorschau = NonNullable<Parameters<typeof ladeRunde>[3]>;

const KATALOG = 'https://katalog.example/katalog.json';
const update = (id: string, quelle = KATALOG) =>
  ({ id, name: id, installiert: '1.0.0', neu: '1.1.0', quelle }) as unknown as Updates[number];

describe('Alle aktualisieren (#2311)', () => {
  it('zählt aus dem Lauf – auch wenn nach dem Neuladen kein Update mehr aussteht', () => {
    const n = zaehler((['fertig', 'fertig', 'fehler', 'ausgelassen'] as const).map((zustand) => ({ lauf: { zustand } })));
    assert.deepEqual([n('fertig'), n('fehler'), n('ausgelassen'), n('wartet')], [2, 1, 1, 0]);
    assert.equal(zaehler([])('fertig'), 0);
  });

  it('holt jede Vorschau genau einmal und meldet jede für sich, auch eine gescheiterte', async () => {
    const gefragt: Array<string | undefined> = [];
    const gemeldet: string[] = [];
    const vorschau: Vorschau = async (e) => {
      gefragt.push(`${e.id} ${e.quelle ?? 'Katalog'}`);
      throw new Error(`${e.id} nicht da`);
    };
    const reihe = await ladeRunde(
      [update('a'), update('b', 'https://anderer.example/katalog.json')],
      KATALOG,
      (id, zustand) => gemeldet.push(`${id} ${zustand}`),
      vorschau,
    );
    assert.deepEqual(gefragt, ['a Katalog', 'b https://anderer.example/katalog.json']);
    assert.deepEqual(gemeldet, ['a fehler', 'b fehler']);
    assert.deepEqual(
      reihe.map((e) => e.fehler),
      ['a nicht da', 'b nicht da'],
    );
  });
});
