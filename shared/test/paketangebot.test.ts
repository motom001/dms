/** Ergänzungen an ihrer Stelle (#2403): welche eine Mappe bzw. ein Dokument anbietet. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Feld } from '../src/model';
import type { PaketAngebot } from '../src/pakete';
import { angebotAnDatei, passendesAngebot } from '../src/paketangebot';

const ABRUF: PaketAngebot = {
  paket: 'fahrzeuge.abruf',
  name: 'Abruf',
  netz: ['dienst.example.org'],
  typen: [{ typId: 't1', aktion: 'Daten abrufen', felder: ['bericht'] }],
};
const CODES: PaketAngebot = { paket: 'codes', name: 'Codes', netz: [], codes: true };
const FELDER = [
  { key: 'bericht', label: 'Bericht', typ: 'text', erkennung: { art: 'code', muster: 'https://.+' } },
  { key: 'notiz', label: 'Notiz', typ: 'text' },
] as Feld[];
const lage = (x: Partial<Parameters<typeof passendesAngebot>[1]> = {}) => ({
  ...{ typId: 't1', felder: FELDER, leer: () => true, neu: false, ausgefuellt: false },
  ...x,
});
const paket = (...a: Parameters<typeof passendesAngebot>) => passendesAngebot(...a)?.a.paket;

describe('Ergänzung an der Mappe (#2403)', () => {
  it('Abruf nur, wenn die Angabe da ist – am neuen Brief auch, wenn noch niemand Codes liest', () => {
    assert.equal(paket([ABRUF, CODES], lage()), undefined);
    assert.equal(paket([ABRUF, CODES], lage({ leer: () => false })), 'fahrzeuge.abruf');
    assert.equal(paket([ABRUF, CODES], lage({ neu: true })), 'fahrzeuge.abruf');
    assert.equal(paket([ABRUF], lage({ neu: true })), undefined);
    assert.equal(paket([ABRUF], lage({ typId: 't2', leer: () => false })), undefined);
  });
  it('Codes erst nach „Aus Dokument ausfüllen“ und nur für ein leeres Feld', () => {
    assert.equal(paket([CODES], lage()), undefined);
    assert.deepEqual(passendesAngebot([CODES], lage({ ausgefuellt: true }))?.felder, [FELDER[0]]);
    assert.equal(paket([CODES], lage({ ausgefuellt: true, leer: () => false })), undefined);
  });
});

describe('Ergänzung am Dokument (#2403)', () => {
  const BILDER: PaketAngebot = { paket: 'bilder', name: 'Bilder', netz: [], umwandeln: ['image/tiff'] };
  const datei = (id: string, mime: string) => ({ id, mime });
  it('am ersten Dokument, dem etwas fehlt', () => {
    const d = [datei('a', 'application/pdf'), datei('b', 'image/tiff'), datei('c', 'image/tiff')];
    const r = angebotAnDatei(d, () => ({ stand: 'ausgelassen' }), [BILDER]);
    assert.equal(r?.dokument, 'b');
    assert.equal(r?.vorschau, true);
  });
  it('nicht, solange Text da oder unterwegs ist, und nicht für andere Dateitypen', () => {
    assert.equal(
      angebotAnDatei([datei('b', 'image/tiff')], () => ({ stand: 'fertig' }), [BILDER]),
      null,
    );
    assert.equal(
      angebotAnDatei([datei('b', 'video/mp4')], () => undefined, [BILDER]),
      null,
    );
  });
});
