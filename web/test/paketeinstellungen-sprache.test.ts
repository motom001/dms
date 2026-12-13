/**
 * Paketeinstellungen in der Sprache der Oberfläche (#1815): Abschnitt, Feldname, Hilfe und Optionen kommen aus den
 * `beschriftungen` des Manifests; gespeichert (value) bleibt der feste Wert. Ohne englischen Text bleibt der bisherige.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React, { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { setzeSprache } from '../../shared/src/sprache';
import { liesBeschreibung } from '../../shared/src/paketeinstellungen';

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
const { Block } = await import(WEB + 'werkbank/paket-einstellungen/block.tsx');

const { beschreibung } = liesBeschreibung({
  einstellungen: [
    {
      abschnitt: 'Archivfassung anlegen für …',
      beschriftungen: { en: { abschnitt: 'Create an archive copy for …' } },
      felder: [
        {
          schluessel: 'text_pdf',
          name: 'PDFs mit Text',
          typ: 'janein',
          hilfe: 'z. B. Online-Rechnungen',
          beschriftungen: { en: { name: 'PDFs with text', hilfe: 'e.g. online invoices' } },
        },
        {
          schluessel: 'art',
          name: 'Art',
          typ: 'auswahl',
          optionen: ['strom', 'gas'],
          beschriftungen: { en: { optionen: { strom: 'Electricity' } } },
        },
        {
          schluessel: 'farben',
          name: 'Farben',
          typ: 'mehrfachauswahl',
          optionen: ['rot'],
          beschriftungen: { en: { optionen: { rot: 'red' } } },
        },
      ],
    },
  ],
});
const zeige = () =>
  renderToStaticMarkup(
    h(Block, {
      blk: beschreibung!.bloecke[0],
      werte: { art: 'strom', farben: ['rot'] },
      setze: () => {},
      fehler: {},
      auswahl: { typen: [], benutzer: [], rollen: [], sichten: [] },
      kern: { paket: { id: 'pdfa', name: 'PDF/A' }, d: {} },
    }),
  );

describe('Paketeinstellungen in der Sprache der Oberfläche (#1815)', () => {
  it('Englisch: Abschnitt, Name, Hilfe und Optionen auf Englisch, gespeichert bleibt der feste Wert', () => {
    setzeSprache('en');
    const html = zeige();
    assert.match(html, /Create an archive copy for …/);
    assert.match(html, /PDFs with text/);
    assert.match(html, /e\.g\. online invoices/);
    assert.match(html, /<option value="strom" selected="">Electricity<\/option>/);
    assert.match(html, /<option value="gas">gas<\/option>/);
    assert.match(html, /<span>red<\/span>/);
    assert.doesNotMatch(html, /PDFs mit Text|Archivfassung/);
  });

  it('Deutsch: die Texte aus dem Manifest wie bisher', () => {
    setzeSprache('de');
    const html = zeige();
    assert.match(html, /Archivfassung anlegen für …/);
    assert.match(html, /PDFs mit Text/);
    assert.match(html, /<option value="strom" selected="">strom<\/option>/);
    assert.doesNotMatch(html, /Electricity|PDFs with text/);
  });
});
