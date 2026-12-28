/** Mappentypen wählen (#2650): Vorschläge nach Name, mit Paketen gruppiert – eigene zuerst, eingebaute zuletzt. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { Mappentyp } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';

// Die Oberfläche liest beim Laden `location` und den Speicher des Browsers (wie spalten-erwaehnung.test.ts).
const g = globalThis as Record<string, unknown>;
const speicher = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher;
g.sessionStorage ??= speicher;
g.addEventListener ??= () => {};
g.window ??= globalThis;
const { typVorschlaege } = await import('../src/werkbank/TypenWahl');

const typ = (id: string, name: string, mehr: Partial<Mappentyp> = {}) =>
  ({ id, name, felder: [], register: [], ...mehr }) as unknown as Mappentyp;
const typen = [
  typ('1', 'Vertrag', { paket: 'vertraege' }),
  typ('2', 'Garten'),
  typ('3', 'Benutzer', { system: 'benutzer' }),
  typ('4', 'Abo', { paket: 'vertraege' }),
  typ('5', 'Auto', { paket: 'fahrzeuge' }),
];
const pakete = [
  { id: 'vertraege', name: 'Verträge', typen: {}, sichten: {} },
  { id: 'fahrzeuge', name: 'Fahrzeuge', typen: {}, sichten: {} },
] as unknown as InstalliertesPaket[];

it('gruppiert nach Paket', () => {
  assert.deepEqual(
    typVorschlaege(typen, pakete).map((x) => `${x.gruppe}: ${x.text}`),
    ['Eigene (ohne Paket): Garten', 'Fahrzeuge: Auto', 'Verträge: Abo', 'Verträge: Vertrag', 'Ablago (eingebaut): Benutzer'],
  );
});
it('ohne Pakete nur nach Name, ohne Gruppen', () => {
  const v = typVorschlaege(typen);
  assert.deepEqual(
    v.map((x) => x.text),
    ['Abo', 'Auto', 'Benutzer', 'Garten', 'Vertrag'],
  );
  assert.ok(v.every((x) => !x.gruppe));
});
