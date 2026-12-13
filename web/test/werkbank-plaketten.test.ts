/**
 * Plaketten aus dem Katalog (dms-registry #24): Die Liste „Verfügbar“ zeigt nur Warnungen (verwaist, Tests rot), die
 * Paketseite eine Zeile „Prüfung“ mit allen Plaketten; ohne Plaketten nichts.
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
const { PlakettenWarnungen, PlakettenZeile } = await import(WEB + 'werkbank/pakete/plaketten.tsx');

const zeichne = (el: React.ReactElement) => renderToStaticMarkup(el);
const GUT = { pflege: 'offiziell', ablago: '0.352.0', passt: true, tests: 'gruen', geprueft: '2026-12-13T03:17:00Z' };

describe('Plaketten aus dem Katalog (dms-registry #24)', () => {
  it('Liste: keine Warnung bei gepflegtem Paket mit grünen Tests', () => {
    assert.equal(zeichne(h(PlakettenWarnungen, { p: GUT })), '');
    assert.equal(zeichne(h(PlakettenWarnungen, {})), '');
  });

  it('Liste: verwaist und Tests rot als Warnung', () => {
    const html = zeichne(h(PlakettenWarnungen, { p: { pflege: 'verwaist', ablago: '0.352.0', tests: 'rot' } }));
    assert.match(html, /data-etikett="warn"[^>]*>Verwaist</);
    assert.match(html, /data-etikett="warn"[^>]*>Tests rot</);
  });

  it('Paketseite: Zeile „Prüfung“ mit allen Plaketten', () => {
    const html = zeichne(h('dl', null, h(PlakettenZeile, { p: GUT })));
    assert.match(html, /<dt>Prüfung<\/dt>/);
    assert.match(html, /vom Ablago-Projekt gepflegt/);
    assert.match(html, /data-etikett="gut"[^>]*>passt zu Ablago 0\.352\.0</);
    assert.match(html, /Tests grün mit Ablago 0\.352\.0 am /);
  });

  it('Paketseite: passt nicht, verwaist seit, ohne Plaketten keine Zeile', () => {
    const html = zeichne(h(PlakettenZeile, { p: { pflege: 'verwaist', verwaistSeit: '2026-09-01', ablago: '0.352.0', passt: false } }));
    assert.match(html, /verwaist seit /);
    assert.match(html, /data-etikett="warn"[^>]*>passt nicht zu Ablago 0\.352\.0</);
    assert.doesNotMatch(html, /Tests/);
    assert.equal(zeichne(h(PlakettenZeile, {})), '');
    assert.equal(zeichne(h(PlakettenZeile, { p: {} })), '');
  });
});
