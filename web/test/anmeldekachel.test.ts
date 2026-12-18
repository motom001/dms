import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kachelName } from '../src/kachelname';

// #2199: „Wer bist du?“ bricht Namen nur zwischen Wörtern um; zu lange werden gekürzt.
test('kurze Namen bleiben, wie sie sind', () => {
  assert.equal(kachelName('Lena'), 'Lena');
  assert.equal(kachelName('  Anna Beispiel '), 'Anna Beispiel');
});

test('ein überlanges Wort wird mit … gekürzt', () => {
  assert.equal(kachelName('Donaudampfschifffahrt'), 'Donaudampfschif…');
});

test('ein langer Name endet nach ganzen Wörtern mit …', () => {
  assert.equal(kachelName('Maximiliane Beispiel-Musterfrau von Testhausen'), 'Maximiliane Beispiel-Muster…');
  assert.equal(kachelName('Anna Maria Beispiel von Test'), 'Anna Maria Beispiel von Test');
  assert.equal(kachelName('Anna Maria Beispiel von Testhausen'), 'Anna Maria Beispiel von …');
});
