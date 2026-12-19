/**
 * Stammdatenabgleich beim schnellen Zuordnen (#2176): Die Hinweise aus #1555 stehen als eigene Liste auch unter
 * „Wohin gehört das?“ – eine andere IBAN hervorgehoben mit „In … übernehmen“ und „Ist so richtig“. Gezeichnet mit
 * react-dom/server wie zuordnen-gruppen.test.ts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React, { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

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
const { Stammdatenliste } = await import(WEB + 'ablage/mappe-formular/Stammdaten.tsx');

const hinweis = {
  mappeId: 'o1',
  typId: 't1',
  titel: 'Stadtwerke Beispielstadt',
  feld: '',
  abweichungen: [
    {
      art: 'iban' as const,
      label: 'IBAN',
      hinterlegt: 'DE02 1203 0000 0000 2020 51',
      imDokument: 'DE89 3704 0044 0532 0130 00',
      fundstelle: 'IBAN DE89 …',
      werte: { iban: 'DE89370400440532013000' },
    },
    {
      art: 'nummer' as const,
      label: 'Kundennummer',
      hinterlegt: 'K-100',
      imDokument: 'K-200',
      fundstelle: 'Kundennummer K-200',
      werte: { kundennummer: 'K-200' },
    },
  ],
};
const zeichne = (liste: unknown[]) => renderToStaticMarkup(h(Stammdatenliste, { liste, setListe: () => {} }));

describe('Stammdatenabgleich beim schnellen Zuordnen (#2176)', () => {
  it('je Abweichung ein Hinweis; die IBAN hervorgehoben als Warnung mit beiden Werten und beiden Knöpfen', () => {
    const html = zeichne([hinweis]);
    const teile = html.split('class="hinweis ').slice(1);
    assert.equal(teile.length, 2);
    assert.match(teile[0], /^schlecht stammdaten" role="alert"/);
    assert.match(teile[0], /andere IBAN als bei „Stadtwerke Beispielstadt“ hinterlegt/);
    assert.match(teile[0], /DE02 1203 0000 0000 2020 51[\s\S]*DE89 3704 0044 0532 0130 00/);
    assert.match(teile[0], /In „Stadtwerke Beispielstadt“ übernehmen[\s\S]*Ist so richtig/);
    assert.match(teile[0], /auf einem anderen Weg/);
    assert.match(teile[1], /^warn stammdaten" role="status"/);
    assert.match(teile[1], /„Kundennummer“/);
  });

  it('ohne Abweichung nichts', () => {
    assert.equal(zeichne([]), '');
  });
});
