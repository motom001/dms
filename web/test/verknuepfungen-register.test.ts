/** Register „Verknüpfungen“ (#2653): Reihenfolge der gefüllten Gruppen und was unter „Noch nicht gefüllt“ steht. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const g = globalThis as Record<string, unknown>;
const speicher = { getItem: () => null, setItem() {}, removeItem() {}, clear() {}, key: () => null, length: 0 };
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher;
g.sessionStorage ??= speicher;
g.addEventListener ??= () => {};
g.removeEventListener ??= () => {};
g.window ??= globalThis;
g.document ??= {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};
const { ordneGruppen, verknuepfungsGruppen } = await import(new URL('../../web/src/ablage/mappe-formular/hilfen.ts', import.meta.url).href);

const typ = (id: string, name: string, felder = ['fahrzeug'], mehr = {}) => ({
  id,
  name,
  felder: felder.map((key) => ({ key, label: key, typ: 'referenz', zielTypen: ['rad'] })),
  register: [],
  ...mehr,
});
const typen = [
  typ('rechnung', 'Rechnung', ['aussteller', 'fahrzeug']),
  typ('post', 'Post', ['fahrzeug'], { system: 'post' }),
  typ('vertrag', 'Vertrag'),
  typ('gutachten', 'Gutachten'),
  typ('bescheid', 'Bescheid'),
  typ('geheim', 'Geheim', ['fahrzeug'], { darfAnlegen: false }),
];
const r = (quelleTypId: string, quelleId: string, tag: number, feldKey = 'fahrzeug') => ({
  quelleTypId,
  quelleId,
  feldKey,
  titel: quelleId,
  erstellt: `2026-12-${String(tag).padStart(2, '0')}T08:00:00.000Z`,
});
const register = { key: 'v', name: 'Verknüpfungen', art: 'verknuepfungen', quellen: [] };
const gruppen = (details: unknown) => ordneGruppen(verknuepfungsGruppen({ typen }, { id: 'm' }, 'rad', register, details));
type Gruppe = { t: { name: string }; f: { key: string }; mitFeld: boolean; anzahl: number; treffer: Array<{ quelleId: string }> };
const namen = (l: Gruppe[]) => l.map((x) => (x.mitFeld ? `${x.t.name} (${x.f.key})` : x.t.name));

describe('Register „Verknüpfungen“ (#2653)', () => {
  it('Gefülltes mit dem neuesten Eintrag zuerst, Leeres nach Namen – ohne Post und ohne, was man nicht anlegen darf', () => {
    const x = gruppen({ rueckverweise: [r('vertrag', 'v1', 3), r('bescheid', 'b1', 5), r('bescheid', 'b2', 9), r('vertrag', 'v2', 7)] });
    assert.deepEqual(namen(x.gefuellt), ['Bescheid', 'Vertrag']);
    assert.deepEqual(
      x.gefuellt[0].treffer.map((y: { quelleId: string }) => y.quelleId),
      ['b2', 'b1'],
    );
    assert.deepEqual(namen(x.leer), ['Gutachten', 'Rechnung (aussteller)', 'Rechnung (fahrzeug)']);
  });

  it('Post erscheint, sobald eine verknüpft ist', () => {
    assert.deepEqual(namen(gruppen({ rueckverweise: [r('post', 'p1', 1)] }).gefuellt), ['Post']);
  });

  it('nimmt die Zahl des Servers, wenn er nur die neuesten nennt', () => {
    const x = gruppen({ rueckverweise: [r('vertrag', 'v1', 3)], verweiszahlen: [{ typId: 'vertrag', feldKey: 'fahrzeug', anzahl: 250 }] });
    assert.equal(x.gefuellt[0].anzahl, 250);
  });
});
