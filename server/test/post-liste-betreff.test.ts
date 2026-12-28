/**
 * „Neue Post“ zeigt den Betreff (#2588): Migration 148 stellt die mitgelieferte Trefferliste der Post um, lässt eigene
 * Spalten des Administrators aber stehen. Nur mit TEST_DATABASE_URL.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { eigeneDatenbank, MIGRATIONEN } from './hilfe-db';

const ALT = ['datum', 'stand', 'kanal', 'von'];
const NEU = ['betreff', 'von', 'datum', 'stand', 'kanal'];
const HAUSHALT = '00000000-0000-4000-8000-000000000001';

describe('Spalten der Post (#2588)', { skip: !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' }, () => {
  it('stellt nur die unveränderte Standardliste um', async () => {
    const { sql } = await eigeneDatenbank('postliste');
    const migration = await readFile(join(MIGRATIONEN, '148_post_liste_betreff.sql'), 'utf8');
    const liste = (name: string, spalten: string[], standard: boolean) => ({ name, spalten, standard });
    const nach = async (vorher: ReturnType<typeof liste>[]) => {
      await sql`DELETE FROM mappentypen WHERE system = 'post'`;
      await sql`INSERT INTO mappentypen (id, haushalt_id, name, system, trefferlisten) VALUES (${randomUUID()}, ${HAUSHALT}, 'Post', 'post', ${sql.json(vorher)})`;
      await sql.unsafe(migration);
      const [z] = await sql<{ trefferlisten: unknown }[]>`SELECT trefferlisten FROM mappentypen WHERE system = 'post'`;
      return z!.trefferlisten;
    };
    const eigene = liste('Kurz', ALT, false);
    assert.deepEqual(await nach([liste('Standard', ALT, true), eigene]), [liste('Standard', NEU, true), eigene]);
    const geaendert = [liste('Standard', ['datum', 'von'], true)];
    assert.deepEqual(await nach(geaendert), geaendert, 'eigene Spalten bleiben');
    assert.deepEqual(await nach([]), []);
  });
});
