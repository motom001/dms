import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ordnerSpeicher } from '../src/dateien/dateispeicher';

const SHA = 'a'.repeat(64);
const scheitert = (code: string) => async () => {
  throw Object.assign(new Error(code), { code });
};

describe('Dateispeicher auf schreibgeschütztem Speicher (WORM)', () => {
  it('verweigert der Speicher das Löschen, bleibt die Datei liegen und der Ablauf geht weiter', async () => {
    const wurzel = await mkdtemp(join(tmpdir(), 'worm-'));
    try {
      for (const code of ['EPERM', 'EACCES', 'EROFS']) {
        const s = ordnerSpeicher(wurzel, 'h', scheitert(code));
        await s.schreibe(SHA, Buffer.from('Beleg'));
        await s.loesche(SHA);
        assert.equal(await s.vorhanden!(SHA), true, code);
      }
      // Andere Fehler (Platte defekt) kommen weiter beim Aufrufer an.
      await assert.rejects(ordnerSpeicher(wurzel, 'h', scheitert('EIO')).loesche(SHA), /EIO/);
    } finally {
      await rm(wurzel, { recursive: true, force: true });
    }
  });
});
