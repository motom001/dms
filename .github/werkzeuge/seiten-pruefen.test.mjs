// Tests für seiten-pruefen.mjs (#2437): node --test .github/werkzeuge/seiten-pruefen.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seitenInCss, vergleicheSeiten, zaehleSeiten } from './seiten-pruefen.mjs';

const texte = (css) => seitenInCss(css).map((f) => f.text);

test('findet Eigenschaften und Werte mit fester Seite', () => {
  const css = [
    '.a { margin-left: 4px; padding-right: 0 }',
    '.b { left: 0; border-left-color: red; border-top-right-radius: 2px; }',
    '.c { text-align: right; float: left; scroll-margin-left: 1px; }',
  ].join('\n');
  assert.deepEqual(
    seitenInCss(css).map((f) => f.zeile),
    [1, 1, 2, 2, 2, 3, 3, 3],
  );
});

test('Kurzformen zählen nur, wenn sich rechts und links unterscheiden', () => {
  assert.deepEqual(texte('.a { padding: 0 8px 0 4px; }'), ['padding: 0 8px 0 4px']);
  assert.deepEqual(texte('.a { padding: 1px 8px 2px 8px; margin: 0 4px 2px; inset: 0; }'), []);
  assert.deepEqual(texte('.a { margin: 0 calc(1px + 2px) 0 calc(1px + 2px); }'), []);
});

test('Anfang und Ende, Kommentare, Selektoren und andere Wörter sind in Ordnung', () => {
  const css = [
    '.a { margin-inline-start: 4px; inset-inline-end: 0; text-align: start; }',
    '.left:hover { color: var(--tinte); } /* margin-left: 1px; */',
    '.b { justify-content: left; transition: left .2s; background-position: left top; }',
  ].join('\n');
  assert.deepEqual(texte(css), []);
});

test('mit Grund erlaubt, ohne Grund nicht', () => {
  assert.deepEqual(texte('.a { left: 0; /* seite-fest: Marke auf der Dokumentseite */ }'), []);
  assert.deepEqual(texte('.a { left: 0; /* seite-fest: */ }'), ['left: 0']);
});

test('vergleicht je Datei mit dem Bestand', () => {
  const funde = (n) => Array.from({ length: n }, () => ({ zeile: 1, text: '' }));
  const { mehr, weniger } = vergleicheSeiten({ 'a.css': 1, 'b.css': 2, 'weg.css': 1 }, [
    { datei: 'a.css', funde: funde(2) },
    { datei: 'b.css', funde: funde(1) },
    { datei: 'neu.css', funde: funde(1) },
  ]);
  assert.deepEqual(
    mehr.map((d) => d.datei),
    ['a.css', 'neu.css'],
  );
  assert.deepEqual(weniger, ['b.css', 'weg.css']);
  assert.equal(zaehleSeiten({ 'a.css': 1, 'b.css': 2 }), 3);
});
