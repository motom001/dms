/** Mehrere Pakete auf einmal (#2486): was wählbar ist, was in der Auswahl bleibt und was das Fenster oben zeigt. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { KatalogPaket } from '../../shared/src/pakete';
import { ohneNichtErlaubte } from '../src/werkbank/paket-ablauf/schritte';
import {
  eineGruppe,
  ergaenzungenZu,
  gegliedert,
  gewaehlte,
  nichtErlaubteAus,
  verfuegbare,
  waehlbar,
} from '../src/werkbank/pakete/verfuegbar';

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
    nichtErlaubt: {},
  }) as unknown as Parameters<typeof gewaehlte>[0];
const ids = (l: Array<{ p: { id: string } }>) => l.map((e) => e.p.id);

describe('Mehrere Pakete auswählen (#2486)', () => {
  it('wählbar: nur aus dem offiziellen Katalog und nur, was zu dieser Version passt', () => {
    assert.deepEqual(ids(verfuegbare(zustand([], [])).filter((e) => waehlbar(e, zustand([], [])))), ['basis', 'ocr', 'ocr.fra', 'waise']);
  });

  it('Installiertes, Fremdes und Unpassendes fällt aus der Auswahl', () => {
    assert.deepEqual(ids(gewaehlte(zustand(['basis'], ['basis', 'ocr', 'neu', 'fremd', 'weg']))), ['ocr']);
  });

  it('jeder Eintrag steht genau einmal in der Liste, die Zahl am Reiter stimmt (#2645)', () => {
    for (const da of [[], ['ocr'], ['basis', 'ocr']]) {
      const z = zustand(da, []);
      const g = gegliedert(z, false);
      const oben = [...g.empfohlen, ...g.weitere, ...g.sprachen, ...g.zuInstallierten.flatMap((x) => x.liste)];
      const alle = [...oben, ...oben.flatMap(g.unter)];
      assert.equal(new Set(alle).size, alle.length);
      assert.equal(alle.length, verfuegbare(z).length);
    }
  });

  it('Ergänzungen: unter ihrem Paket, bei installiertem Paket im eigenen Abschnitt, ohne Hauptpaket allein (#2645)', () => {
    const g = gegliedert(zustand([], []), false);
    const ocr = [...g.empfohlen, ...g.weitere].find((e) => e.p.id === 'ocr')!;
    assert.deepEqual(ids(g.unter(ocr)), ['ocr.fra']);
    assert.ok(ids(g.weitere).includes('waise'));
    const da = gegliedert(zustand(['ocr'], []), false).zuInstallierten;
    assert.deepEqual(
      da.map((x) => [x.id, ids(x.liste)]),
      [['ocr', ['ocr.fra']]],
    );
    assert.deepEqual(ids(ergaenzungenZu(zustand(['ocr'], []), 'ocr')), ['ocr.fra']);
  });

  it('nicht erlaubt: nicht wählbar, auch über eine Abhängigkeit; der Haken bleibt gemerkt (#2645)', () => {
    const z = zustand([], ['ocr', 'ocr.fra']);
    const katalog = z.kataloge!.liste[0].katalog!;
    katalog.pakete[2].versionen[0].abhaengigkeiten = { ocr: '>=1.0.0' };
    const stufen = [{ id: 'ocr', stufe: 'lokal' as const, erlaubt: false, grund: 'eigener Code', netz: [], adressen: [] }];
    const nichtErlaubt = nichtErlaubteAus(z, stufen);
    assert.deepEqual(nichtErlaubt, { ocr: 'eigener Code', 'ocr.fra': 'eigener Code' });
    assert.deepEqual(ids(gewaehlte({ ...z, nichtErlaubt })), []);
    assert.deepEqual(ids(gewaehlte(z)), ['ocr', 'ocr.fra'], 'nach dem Erlauben wieder da');
    // Ist das Hauptpaket schon installiert, zählt nur die Ergänzung selbst.
    assert.deepEqual(
      nichtErlaubteAus({ ...z, stand: { ...z.stand!, installiert: [{ id: 'ocr', version: '1.0.0' }] as never } }, stufen),
      {},
    );
  });

  it('Link beim Hauptpaket: der Name der Gruppe, wenn es nur eine gibt', () => {
    const e = (gruppe?: string) => ({ p: paket('x', { ergaenzt: { paket: 'y', gruppe } }) }) as never;
    assert.equal(eineGruppe([e('Weitere Sprachen'), e('Weitere Sprachen')]), 'Weitere Sprachen');
    assert.equal(eineGruppe([e('Weitere Sprachen'), e()]), null);
  });

  it('„Ohne diese installieren“: was es braucht, fällt mit weg – auch über mehrere Stufen (#2645)', () => {
    const p = (id: string, fuer: string[], gewaehlt: boolean, fehlercodes: string[] = []) => ({
      id,
      fuer,
      gewaehlt,
      vorschau: { fehlercodes },
    });
    const r = ohneNichtErlaubte([
      p('dienst', ['mitte'], false, ['darf']),
      p('mitte', ['oben'], false),
      p('oben', [], true),
      p('haushalt', [], true),
    ]);
    assert.deepEqual(r, { weg: ['dienst', 'mitte', 'oben'], bleibt: 1 });
  });
});
