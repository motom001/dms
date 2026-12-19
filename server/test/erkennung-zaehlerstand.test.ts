/**
 * Zählerstände gegen frühere Stände (#2187): ein Kilometerstand kleiner als ein früherer zum selben Fahrzeug ist nicht
 * sicher. Daten erfunden.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pruefeZaehlerstaende } from '../src/erkennung/zaehlerstand';
import type { Vorschlaege } from '../../shared/src/erkennung';
import type { Mappe, Mappentyp } from '../../shared/src/model';

const HU = {
  id: 'typ-hu',
  name: 'Hauptuntersuchung',
  felder: [
    { key: 'fahrzeug', label: 'Fahrzeug', typ: 'referenz', ziel: 'typ-fahrzeug' },
    { key: 'geprueft_am', label: 'Geprüft am', typ: 'datum' },
    { key: 'kilometerstand', label: 'Kilometerstand', typ: 'zahl' },
  ],
} as unknown as Mappentyp;

const mappe = (id: string, werte: Record<string, unknown>) => ({ id, typId: HU.id, titel: id, werte }) as unknown as Mappe;
const FRUEHER = [mappe('hu-2024', { fahrzeug: 'auto', geprueft_am: '2024-01-10', kilometerstand: 5000 })];

function dienst(andere: Mappe[], lesbar = true) {
  return {
    repo: {
      rueckverweise: async (ziel: string) =>
        ziel === 'auto' ? andere.map((m) => ({ quelleId: m.id, quelleTypId: HU.id, feldKey: 'fahrzeug', titel: m.titel ?? '' })) : [],
      holeMappen: async (ids: string[]) => andere.filter((m) => ids.includes(m.id)),
    },
    rechte: { lesbare: async (_z: unknown, ids: string[]) => new Set(lesbar ? ids : []) },
  };
}

const vorschlaege = (km: number): Vorschlaege => ({
  fahrzeug: { wert: 'auto', sicherheit: 'hoch', fundstelle: '' },
  geprueft_am: { wert: '2026-01-14', sicherheit: 'hoch', fundstelle: '' },
  kilometerstand: { wert: km, sicherheit: 'hoch', fundstelle: '' },
});

describe('Zählerstände gegen frühere Stände (#2187)', () => {
  it('kleiner als der Stand der früheren HU → unsicher mit Hinweis', async () => {
    const v = vorschlaege(93);
    await pruefeZaehlerstaende(dienst(FRUEHER), HU, { vorschlaege: v });
    assert.equal(v.kilometerstand.sicherheit, 'niedrig');
    assert.ok(v.kilometerstand.hinweis);
  });

  it('größer als der frühere Stand bleibt sicher', async () => {
    const v = vorschlaege(9363);
    await pruefeZaehlerstaende(dienst(FRUEHER), HU, { vorschlaege: v });
    assert.equal(v.kilometerstand.sicherheit, 'hoch');
  });

  it('Bezug aus der Mappe, die gerade gefüllt wird; sie selbst zählt nicht', async () => {
    const v = vorschlaege(93);
    delete v.fahrzeug;
    const selbst = mappe('neu', { fahrzeug: 'auto' });
    await pruefeZaehlerstaende(
      dienst([...FRUEHER, { ...selbst, werte: { ...selbst.werte, geprueft_am: '2020-01-01', kilometerstand: 99999 } }]),
      HU,
      {
        vorschlaege: v,
        mappe: selbst,
      },
    );
    assert.equal(v.kilometerstand.sicherheit, 'niedrig');
    assert.match(v.kilometerstand.hinweis!, /5[.,\u202f ]?000/);
  });

  it('nicht lesbare Mappen zählen nicht', async () => {
    const v = vorschlaege(93);
    await pruefeZaehlerstaende(dienst(FRUEHER, false), HU, { vorschlaege: v });
    assert.equal(v.kilometerstand.sicherheit, 'hoch');
  });
});
