/** Name in der Mappe beim Zuordnen (#2598): was im Feld steht und was mitgeht. Erfundene Beispieldaten. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React from 'react';

const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
};
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher();
g.sessionStorage ??= speicher();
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
g.React = React;
const WEB = new URL('../../web/src/', import.meta.url).href;
const { gewaehlteNamen, nameFuer } = (await import(
  WEB + 'ablage/uebernehmen/namenswahl.ts'
)) as typeof import('../src/ablage/uebernehmen/namenswahl');

const SCAN = { id: 'a', name: 'Scan_0001.pdf' };
const EIGEN = { id: 'b', name: 'Mietvertrag.pdf' };
const V = { a: '2026-03-02 Jahresabrechnung', b: '2020-01-01 Mietvertrag Wohnung' };

describe('Name in der Mappe (#2598)', () => {
  it('der Vorschlag ersetzt nur einen Scannernamen; Eingetragenes geht vor', () => {
    assert.equal(nameFuer(SCAN, V, {}), V.a);
    assert.equal(nameFuer(SCAN, {}, {}), 'Scan_0001');
    assert.equal(nameFuer(EIGEN, V, {}), 'Mietvertrag');
    assert.equal(nameFuer(SCAN, V, { a: 'Strom' }), 'Strom');
  });
  it('mit dem Zuordnen geht nur, was sich ändert', () => {
    assert.deepEqual(gewaehlteNamen([SCAN, EIGEN], V, {}, false), { a: V.a });
    assert.deepEqual(gewaehlteNamen([SCAN, EIGEN], V, { a: 'Scan_0001', b: '  ' }, false), {});
  });
  it('mit Namensregel entscheidet das Register, außer jemand trägt selbst etwas ein', () => {
    assert.deepEqual(gewaehlteNamen([SCAN, EIGEN], V, {}, true), {});
    assert.deepEqual(gewaehlteNamen([SCAN, EIGEN], V, { b: 'Mietvertrag' }, true), { b: 'Mietvertrag' });
  });
});
