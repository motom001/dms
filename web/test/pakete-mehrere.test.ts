/** Mehrere Pakete auf einmal (#2486): was wählbar ist, was in der Auswahl bleibt und was das Fenster oben zeigt. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { KatalogPaket } from '../../shared/src/pakete';
import { gewaehlte, obenIm, verfuegbare, waehlbar } from '../src/werkbank/pakete/verfuegbar';

const paket = (id: string, mehr: object = {}) =>
  ({ id, name: id, versionen: [{ version: '1.0.0', dms: '>=0.1.0', abhaengigkeiten: {}, ...mehr }] }) as unknown as KatalogPaket;
const zustand = (installiert: string[], auswahl: string[]) =>
  ({
    stand: { installiert: installiert.map((id) => ({ id })), dms: '0.356.0', land: 'DE' },
    kataloge: {
      liste: [
        {
          url: 'a',
          offiziell: true,
          katalog: {
            pakete: [
              paket('basis'),
              paket('ocr'),
              paket('ocr.fra', { ergaenzt: { paket: 'ocr' } }),
              paket('waise', { ergaenzt: { paket: 'gibt_es_nicht' } }),
              paket('neu', { dms: '>=99.0.0' }),
            ],
          },
        },
        { url: 'b', offiziell: false, katalog: { pakete: [paket('fremd')] } },
      ],
    },
    auswahl,
  }) as unknown as Parameters<typeof gewaehlte>[0];
const ids = (l: Array<{ p: { id: string } }>) => l.map((e) => e.p.id);

describe('Mehrere Pakete auswählen (#2486)', () => {
  it('wählbar: nur aus dem offiziellen Katalog und nur, was zu dieser Version passt', () => {
    assert.deepEqual(ids(verfuegbare(zustand([], [])).filter((e) => waehlbar(e, '0.356.0'))), ['basis', 'ocr', 'ocr.fra', 'waise']);
  });

  it('Installiertes, Fremdes und Unpassendes fällt aus der Auswahl', () => {
    assert.deepEqual(ids(gewaehlte(zustand(['basis'], ['basis', 'ocr', 'neu', 'fremd', 'weg']))), ['ocr']);
  });

  it('eine Ergänzung steht im Fenster unter ihrem Hauptpaket, auch unter einem installierten; ohne Hauptpaket allein', () => {
    for (const da of [[], ['ocr']]) {
      const z = zustand(da, ['ocr.fra', 'waise']);
      assert.deepEqual(obenIm(z, gewaehlte(z)), ['ocr', 'waise']);
    }
  });
});
