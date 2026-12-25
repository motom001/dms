/**
 * Baustein Fenster (#2213): das große Fenster aus @basis-app/ui mit Ablagos Texten – Titel als Name, ✕ „Schließen“,
 * Hinweis über den Knöpfen, ohne `schliessen` kein ✕, Schritte mit Zustand; die Farben (--ba-*) folgen tokens.css.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import './dom-ersatz';
import { Fenster, FensterSchritt, FensterSchritte } from '../src/bausteine';

const CSS = new URL('../src/stile/', import.meta.url);

describe('Baustein Fenster (#2213)', () => {
  it('ist das Fenster aus @basis-app/ui: benannt nach dem Titel, ✕ mit Ablagos Text, Hinweis über den Knöpfen', () => {
    const html = renderToStaticMarkup(
      h(Fenster, {
        titel: '14 Pakete aktualisieren',
        einleitung: 'Alles in einem Durchgang.',
        schliessen: () => {},
        hinweis: 'Ohne Zustimmung bleibt Trennblatt auf 1.2.1.',
        knoepfe: h('button', null, 'Alle 14 aktualisieren'),
        children: 'Inhalt',
      }),
    );
    assert.match(html, /^<dialog class="ba-dialog ba-dialog--medium" aria-labelledby="([^"]+)"/);
    const id = /aria-labelledby="([^"]+)"/.exec(html)![1];
    assert.match(html, new RegExp(`<h2 id="${id}"[^>]*>14 Pakete aktualisieren</h2>`));
    assert.match(html, /aria-label="Schließen"/);
    assert.ok(html.indexOf('Ohne Zustimmung') < html.indexOf('Alle 14 aktualisieren'), 'Hinweis vor den Knöpfen');
  });

  it('ohne schliessen kein ✕; gross ist das große Fenster', () => {
    const html = renderToStaticMarkup(h(Fenster, { titel: 'Mein Konto', groesse: 'gross', verlauf: false }));
    assert.match(html, /ba-dialog--large/);
    assert.doesNotMatch(html, /aria-label="Schließen"/);
  });

  it('Schritte sagen ihren Zustand auch für Screenreader', () => {
    const html = renderToStaticMarkup(
      h(
        FensterSchritte,
        null,
        h(FensterSchritt, { zustand: 'fertig', titel: '13 laufen ohne Rückfrage' }),
        h(FensterSchritt, { zustand: 'frage', nr: 1, titel: 'Trennblatt braucht dich' }),
      ),
    );
    assert.match(html, /data-state="done"/);
    assert.match(html, /data-state="ask"/);
    assert.match(html, /\(erledigt\)/);
    assert.match(html, /\(braucht dich\)/);
  });

  it('die Farben von basis-app folgen Ablagos Tokens, ohne eigene Werte', async () => {
    const { readFile } = await import('node:fs/promises');
    const css = await readFile(new URL('basis-app.css', CSS), 'utf8');
    const werte = [...css.matchAll(/--ba-[\w-]+:\s*([^;]+);/g)].map((m) => m[1]);
    assert.ok(werte.length > 10);
    for (const w of werte) assert.match(w, /^var\(--[\w-]+(, 1)?\)$/); // „, 1“: --skala fehlt bei Größe „Normal“
    const index = await readFile(new URL('index.css', CSS), 'utf8');
    assert.ok(index.indexOf("'./basis-app.css'") < index.indexOf("'@basis-app/ui/dialog.css'"));
  });
});
