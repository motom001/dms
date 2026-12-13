/**
 * Plaketten im Katalog (dms-registry #24): `plaketten` am Katalogpaket lesen – gültige Angaben übernehmen, Ungültiges
 * weglassen, ältere Kataloge ohne das Feld bleiben unverändert.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { liesKatalog, liesKatalogPlaketten } from '../../shared/src/pakete';

const katalogMit = (plaketten?: unknown) =>
  liesKatalog({
    format: 1,
    erstellt: '',
    quelle: '',
    pakete: [
      {
        id: 'haushalt',
        name: 'Haushalt',
        versionen: [{ version: '1.0.0', sha256: 'a'.repeat(64), archiv: 'x.zip' }],
        ...(plaketten === undefined ? {} : { plaketten }),
      },
    ],
  });

describe('Katalog: Plaketten (dms-registry #24)', () => {
  it('übernimmt alle gültigen Angaben', () => {
    const p = {
      pflege: 'offiziell',
      ablago: '0.352.0',
      passt: true,
      tests: 'gruen',
      geprueft: '2026-12-13T03:17:00Z',
    };
    assert.deepEqual(katalogMit(p).pakete[0].plaketten, p);
  });

  it('verwaist mit Datum, Tests rot', () => {
    assert.deepEqual(
      liesKatalogPlaketten({ pflege: 'verwaist', verwaistSeit: '2026-09-01', ablago: '0.352.0', passt: false, tests: 'rot' }),
      {
        pflege: 'verwaist',
        verwaistSeit: '2026-09-01',
        ablago: '0.352.0',
        passt: false,
        tests: 'rot',
      },
    );
  });

  it('lässt Ungültiges weg', () => {
    assert.deepEqual(
      liesKatalogPlaketten({
        pflege: 'super',
        verwaistSeit: '2026-09-01', // nur bei verwaist
        ablago: '0.352.0',
        passt: 'ja',
        tests: 'gelb',
        geprueft: '2026-12-13T03:17:00Z',
      }),
      { ablago: '0.352.0' },
    );
    // passt und tests nur mit gültiger Ablago-Version
    assert.deepEqual(liesKatalogPlaketten({ pflege: 'community', ablago: 'neu', passt: true, tests: 'gruen' }), { pflege: 'community' });
    assert.equal(liesKatalogPlaketten({ geprueft: 'gestern' }), undefined);
    assert.equal(liesKatalogPlaketten([]), undefined);
    assert.equal(liesKatalogPlaketten('offiziell'), undefined);
  });

  it('ohne oder mit ungültigem Feld: Paket bleibt, ohne Plaketten', () => {
    assert.equal(katalogMit().pakete[0].plaketten, undefined);
    assert.equal(katalogMit({ pflege: 1 }).pakete.length, 1);
    assert.equal('plaketten' in katalogMit({ pflege: 1 }).pakete[0], false);
  });
});
