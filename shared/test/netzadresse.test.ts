import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adresseImNetz, nurAufDiesemRechner } from '../src/geraete';

describe('Adresse für das iPhone (#2488)', () => {
  it('erkennt Adressen, die nur auf diesem Rechner gelten', () => {
    for (const a of ['http://127.0.0.1:41230', 'http://localhost:41230', 'http://ablago.localhost', 'http://[::1]:41230'])
      assert.ok(nurAufDiesemRechner(a), a);
    for (const a of ['http://192.168.1.20:41230', 'https://ablago.example.org', 'http://pc.local:41230', 'https://localhost.example.org'])
      assert.ok(!nurAufDiesemRechner(a), a);
  });

  it('setzt den Namen des PCs ein und behält den Port', () => {
    assert.equal(adresseImNetz('http://127.0.0.1:41230', 'wohnzimmer-pc.local'), 'http://wohnzimmer-pc.local:41230');
  });
});
