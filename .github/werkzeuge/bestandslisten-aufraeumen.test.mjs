import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mitUmbruch } from './bestandslisten-aufraeumen.mjs';

test('Zeilenumbruch am Ende genau einmal (#1483, #1754)', () => {
  assert.equal(mitUmbruch('[]'), '[]\n');
  assert.equal(mitUmbruch('[]\n'), '[]\n');
});
