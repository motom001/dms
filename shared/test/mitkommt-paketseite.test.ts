/** „Was mitkommt“ auf der Paketseite (#2390): nimmt „Gehört dazu“ auf, auch bei Installationen ohne Angaben dazu. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { mitkommtAusKatalog, mitkommtVon } from '../src/mitkommt';

const katalog = {
  inhalt: { mappentypen: [{ schluessel: 'vollmacht', name: 'Vollmacht' }], sichten: [], beispiele: 0 },
  code: false,
};
const name = { typ: (id: string) => (id === 't1' ? 'Vollmacht' : undefined), sicht: (id: string) => (id === 's1' ? 'Gültige' : undefined) };

it('ohne Katalog und ohne Angaben: Mappentypen und Ansichten der Installation, gelöschte mit ihrem Schlüssel', () => {
  const m = mitkommtVon({ typen: { vollmacht: 't1', alt: 'weg' }, sichten: { gueltig: 's1' } }, null, name)!;
  assert.deepEqual(
    m.mappentypen.map((e) => e.name),
    ['Vollmacht', 'alt'],
  );
  assert.deepEqual(m.sichten, [{ schluessel: 'gueltig', name: 'Gültige' }]);
});
it('nichts doppelt, wenn das Paket sie selbst nennt', () => {
  const m = mitkommtVon({ mitkommt: mitkommtAusKatalog(katalog), typen: { vollmacht: 't1' }, sichten: {} }, null, name)!;
  assert.equal(m.mappentypen.length, 1);
});
it('nicht installiert: aus dem Katalog, sonst nichts', () => {
  assert.equal(mitkommtVon(null, katalog, name)?.mappentypen[0].name, 'Vollmacht');
  assert.equal(mitkommtVon(null, null, name), null);
});
