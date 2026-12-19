/**
 * „Verbindung testen“ gleich nach dem Installieren (#2268): Die Ergebnisseite des Paket-Ablaufs und der Abschluss des
 * Einrichtungsassistenten bieten die Aktionen ohne Rückfrage an – nur für Pakete mit gespeicherten Einstellungen, in der
 * Sprache der Oberfläche; „Einstellungen ändern“ nicht im Assistenten.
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
const { GleichPruefen } = await import(WEB + 'werkbank/paket-ablauf/gleich-pruefen.tsx');

const s3 = {
  id: 'sicherung_s3',
  name: 'Sicherungsziel S3-kompatibel',
  version: '1.1.0',
  einstellungen: 'fertig' as const,
  aktionen: [{ schluessel: 'verbindung_testen', name: 'Verbindung testen', hilfe: 'Meldet sich an.' }],
};

describe('Gleich prüfen nach dem Installieren (#2268)', () => {
  it('je Paket mit gespeicherten Einstellungen seine Aktionen und „Einstellungen ändern“', () => {
    const html = renderToStaticMarkup(h(GleichPruefen, { installiert: [s3] }));
    assert.match(html, /Gleich prüfen/);
    assert.match(html, /<strong>Sicherungsziel S3-kompatibel<\/strong>/);
    assert.match(html, /<button[^>]*title="Meldet sich an\."[^>]*>.*Verbindung testen/);
    assert.match(html, /href="\/werkbank\/pakete\/sicherung_s3\?reiter=einstellungen"/);
  });

  it('nichts ohne Aktionen oder mit Einstellungen für später', () => {
    const ohne = { ...s3, aktionen: undefined };
    const spaeter = { ...s3, einstellungen: 'spaeter' as const };
    assert.equal(renderToStaticMarkup(h(GleichPruefen, { installiert: [ohne, spaeter] })), '');
  });

  it('im Einrichtungsassistenten ohne Link in die Werkbank', () => {
    const html = renderToStaticMarkup(h(GleichPruefen, { installiert: [s3], aendern: false }));
    assert.match(html, /Verbindung testen/);
    assert.doesNotMatch(html, /reiter=einstellungen/);
  });
});
