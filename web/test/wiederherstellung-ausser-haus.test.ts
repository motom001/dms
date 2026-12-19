/**
 * Aus einem Ziel außer Haus holen (#2270): Der Assistent „Aus Sicherung wiederherstellen“ bietet auf dem frischen
 * System an, eine Sicherung direkt von WebDAV oder S3 zu holen; die Aufrufe gehen an /api/wiederherstellung/ziel/….
 * Ohne Browser; den ganzen Weg prüft der Abnahmetest mit einem frischen Container.
 */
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
g.location = new URL('http://127.0.0.1/');
g.localStorage = speicher();
g.sessionStorage = speicher();
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.dispatchEvent = () => true;
g.window = globalThis;
g.document = {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};

const { renderToStaticMarkup } = await import('react-dom/server');
const { AusserHausHolen, zielApi } = await import('../src/wiederherstellung/ausser-haus');
type W = Parameters<typeof AusserHausHolen>[0]['w'];

describe('Aus einem Ziel außer Haus holen (#2270)', () => {
  it('zeigt zuerst nur den Hinweis und den Knopf', () => {
    const html = renderToStaticMarkup(React.createElement(AusserHausHolen, { w: {} as W }));
    assert.match(html, /Aus einem Ziel außer Haus holen/);
    assert.match(html, /WebDAV, Nextcloud oder ein S3-Speicher/);
  });

  it('spricht nur die Routen fürs frische System an, mit Paket, Werten und Name', async () => {
    const aufrufe: Array<[string, string, unknown]> = [];
    g.fetch = async (url: string, o: { method: string; body?: string }) => {
      aufrufe.push([o.method, url, o.body ? JSON.parse(o.body) : null]);
      return new Response(JSON.stringify({}), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    await zielApi.auswahl();
    await zielApi.vorbereiten('sicherung_s3');
    await zielApi.auflisten('sicherung_s3', { adresse: 'https://s3.example.org' });
    await zielApi.holen('sicherung_s3', '2026-12-19_1144-manuell');
    await zielApi.lauf();
    await zielApi.verwerfen();
    assert.deepEqual(
      aufrufe.map(([m, u, b]) => [m, String(u).replace(/^https?:\/\/[^/]+/, ''), b]),
      [
        ['GET', '/api/wiederherstellung/ziel', null],
        ['POST', '/api/wiederherstellung/ziel/vorbereiten', { paket: 'sicherung_s3' }],
        ['POST', '/api/wiederherstellung/ziel/auflisten', { paket: 'sicherung_s3', werte: { adresse: 'https://s3.example.org' } }],
        ['POST', '/api/wiederherstellung/ziel/holen', { paket: 'sicherung_s3', name: '2026-12-19_1144-manuell' }],
        ['GET', '/api/wiederherstellung/ziel/lauf', null],
        ['POST', '/api/wiederherstellung/ziel/verwerfen', null],
      ],
    );
  });
});
