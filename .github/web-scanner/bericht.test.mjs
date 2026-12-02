import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ernst, zaehlen, zusammenfassen } from './bericht.mjs';

const bericht = {
  site: [
    {
      '@name': 'http://127.0.0.1:3000',
      alerts: [{ riskcode: '2', alert: 'Geheim', instances: [{ uri: 'http://127.0.0.1:3000/geheim' }] }, { riskcode: '0' }],
    },
    {
      '@name': 'http://127.0.0.1:3000',
      alerts: [
        { riskcode: '1', confidence: '0' },
        { riskcode: '2', confidence: '2' },
      ],
    },
  ],
};

test('zählt Regeln je Stufe', () => {
  assert.deepEqual(zaehlen(bericht, 'http://127.0.0.1:3000'), { 3: 0, 2: 2, 1: 0, 0: 1, '-1': 1 });
  assert.deepEqual(zaehlen({}, ''), { 3: 0, 2: 0, 1: 0, 0: 0, '-1': 0 });
});

test('nennt keine Einzelheiten (öffentliches Repository)', () => {
  const md = zusammenfassen(bericht, 'http://127.0.0.1:3000');
  assert.match(md, /\| Mittel \| 2 \|/);
  assert.doesNotMatch(md, /Geheim|127\.0\.0\.1/);
});

test('ernst: nur Hoch und Mittel ohne Fehlalarm', () => {
  assert.equal(ernst(bericht, 'http://127.0.0.1:3000'), true);
  assert.equal(
    ernst(
      {
        site: [
          {
            '@name': 'http://127.0.0.1:3000',
            alerts: [
              { riskcode: '1', confidence: '3' },
              { riskcode: '2', confidence: '0' },
            ],
          },
        ],
      },
      'http://127.0.0.1:3000',
    ),
    false,
  );
});

test('zählt nur den geprüften Host', () => {
  const mitFremdem = { site: [...bericht.site, { '@name': 'https://example.org', alerts: [{ riskcode: '3', confidence: '2' }] }] };
  assert.equal(zaehlen(mitFremdem, 'http://127.0.0.1:3000/')['3'], 0);
  assert.equal(zaehlen(mitFremdem, '')['3'], 1);
  assert.match(zusammenfassen(mitFremdem, 'http://127.0.0.1:3000'), /1 andere Hosts/);
  assert.doesNotMatch(zusammenfassen(mitFremdem, 'http://127.0.0.1:3000'), /example\.org/);
});

test('ernst, wenn der geprüfte Host im Bericht fehlt', () => {
  assert.equal(ernst({ site: [{ '@name': 'http://localhost:3000', alerts: [] }] }, 'http://127.0.0.1:3000'), true);
  assert.equal(ernst({ site: [{ '@name': 'http://127.0.0.1:3000', alerts: [] }] }, 'http://127.0.0.1:3000'), false);
});
