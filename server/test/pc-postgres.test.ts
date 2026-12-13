/**
 * Mitgeliefertes PostgreSQL am PC (#1960): anlegen, nur auf 127.0.0.1 starten, Rolle `ablago` ohne Superuser mit den
 * Erweiterungen, ein zweiter Start nutzt das laufende weiter, sauber beenden. Braucht die Programme von PostgreSQL
 * (initdb, pg_ctl): in der Windows-CI aus dem Pfad, unter Linux aus /usr/lib/postgresql/<n>/bin; sonst übersprungen.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { after, describe, it } from 'node:test';
import postgres from 'postgres';
import { beendePostgres, postgresAdresse, postgresLaeuft, startePostgres } from '../src/pc';

const EXE = process.platform === 'win32' ? '.exe' : '';
function pgBin(): string | null {
  const kandidaten = [
    process.env.ABLAGO_TEST_PGBIN,
    ...(process.env.PATH ?? process.env.Path ?? '').split(delimiter),
    ...(existsSync('/usr/lib/postgresql')
      ? readdirSync('/usr/lib/postgresql')
          .sort((a, b) => Number(b) - Number(a))
          .map((v) => `/usr/lib/postgresql/${v}/bin`)
      : []),
  ];
  return kandidaten.find((d) => d && existsSync(join(d, `initdb${EXE}`)) && existsSync(join(d, `pg_ctl${EXE}`))) ?? null;
}
const BIN = pgBin();
// initdb verweigert root (Container) – dann wie ohne PostgreSQL.
const GRUND = !BIN ? 'initdb und pg_ctl nicht gefunden' : process.getuid?.() === 0 ? 'initdb läuft nicht als root' : false;

describe('Mitgeliefertes PostgreSQL am PC (#1960)', { skip: GRUND, timeout: 300_000 }, () => {
  let ordner = '';
  after(async () => {
    if (!ordner) return;
    await beendePostgres({ bin: BIN!, ordner: join(ordner, 'pg') }).catch(() => {});
    await rm(ordner, { recursive: true, force: true });
  });

  it('anlegen, starten, Ablago verbindet sich als Rolle ohne Superuser; zweiter Start nutzt das laufende; beenden', async () => {
    ordner = await mkdtemp(join(tmpdir(), 'ablago-pc-pg-'));
    const o = { bin: BIN!, ordner: join(ordner, 'pg') };
    const schritte: string[] = [];
    const z = await startePostgres(o, (s) => schritte.push(s));
    assert.deepEqual(schritte, ['pg-anlegen', 'pg-start', 'pg-bereit']);
    assert.match(await readFile(join(o.ordner, 'pg_hba.conf'), 'utf8'), /^host\s+all\s+all\s+127\.0\.0\.1\/32\s+scram-sha-256$/m);
    const sql = postgres(postgresAdresse(z), { max: 1, onnotice: () => {} });
    try {
      const [r] = await sql`SELECT current_user AS wer, (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS su`;
      assert.equal(r.wer, 'ablago');
      assert.equal(r.su, false);
      const erw =
        await sql`SELECT e.extname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE n.nspname = 'erweiterungen_dms' ORDER BY 1`;
      assert.deepEqual(
        erw.map((x) => x.extname),
        ['pg_trgm', 'unaccent'],
      );
      const [h] = await sql`SELECT current_setting('listen_addresses') AS l`;
      assert.equal(h.l, '127.0.0.1');
    } finally {
      await sql.end({ timeout: 5 });
    }
    const zweiter: string[] = [];
    const z2 = await startePostgres(o, (s) => zweiter.push(s));
    assert.equal(z2.port, z.port);
    assert.deepEqual(zweiter, ['pg-start', 'pg-bereit']);
    await beendePostgres(o);
    assert.equal(await postgresLaeuft(o), false);
  });
});
