/**
 * Werkbank: nur noch eine Leiste für alle (#1957). Die eigenen Einblendungen je Person (früher „Meine Leiste“, #987)
 * gehen einmalig in die Einstellung der Installation über, die eigene Stufe fällt weg – mit TEST_DATABASE_URL über die
 * Migration 131.
 */
import assert from 'node:assert/strict';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { fuerAlle, liesAnsicht } from '../../shared/src/werkbankansicht';

const pg = process.env.TEST_DATABASE_URL;
describe('Werkbank für alle (#1957): Migration 131', { skip: !pg && 'ohne TEST_DATABASE_URL' }, () => {
  const offen: Array<() => Promise<void>> = [];
  after(async () => {
    for (const f of offen.reverse()) await f();
  });

  it('eigene Einblendungen werden für alle übernommen, die Einträge je Person gelöscht', async () => {
    const { ausUrl, alsUrl, legeDatenbankAn } = await import('../src/datenbank/anbindung');
    const { verbinde, migriere } = await import('../src/datenbank/db');
    const a = { ...ausUrl(pg)!, datenbank: `dms_wballe_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
    await legeDatenbankAn(a);
    const sql = verbinde(alsUrl(a));
    offen.push(async () => {
      await sql.end();
      const admin = verbinde(alsUrl(a, 'postgres'));
      await admin.unsafe(`DROP DATABASE IF EXISTS "${a.datenbank}" WITH (FORCE)`).catch(() => {});
      await admin.end();
    });
    // Stand vor #1957: alle Migrationen außer 131.
    const alle = fileURLToPath(new URL('../migrations', import.meta.url));
    const vorher = await mkdtemp(join(tmpdir(), 'dms-wballe-'));
    offen.push(() => rm(vorher, { recursive: true, force: true }));
    await cp(alle, vorher, { recursive: true, filter: (q) => !q.endsWith('131_werkbank_fuer_alle.sql') });
    await migriere(sql, vorher, () => {});

    const H = '00000000-0000-4000-8000-000000000001';
    // H2: nie angepasst (keine Einstellung der Installation) – nur eine eigene Auswahl. H3: ohne eigene Auswahl.
    const [H2, H3] = ['2', '3'].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
    for (const h of [H2, H3]) await sql`INSERT INTO haushalte (id, name) VALUES (${h}, 'Weitere Ablage')`;
    const P = 'werkbank_ansicht:00000000-0000-4000-8000-0000000000a1';
    const Q = 'werkbank_ansicht:00000000-0000-4000-8000-0000000000a2';
    const R = 'werkbank_ansicht:env@example.org';
    const folge = { ablage: ['demodaten', 'pakete'] };
    await sql`INSERT INTO einstellungen (haushalt_id, schluessel, wert) VALUES
      (${H}, 'werkbank_ansicht', ${sql.json({ vorlage: 'einsteiger', ein: ['webdav'], aus: ['papierkorb', 'protokoll'], folge })}),
      (${H}, ${P}, ${sql.json({ ein: ['protokoll', 'anbindung'], vorlage: 'alles' })}),
      (${H}, ${Q}, ${sql.json({ ein: ['anbindung'], experte: true })}),
      (${H}, ${R}, ${sql.json({ ein: [] })}),
      (${H2}, ${P}, ${sql.json({ ein: ['anbindung'] })}),
      (${H3}, 'werkbank_ansicht', ${sql.json({ vorlage: 'haushalt', ein: [], aus: ['vollexport'] })})`;

    await migriere(sql, alle, () => {});
    const ansicht = async (h: string) =>
      Object.fromEntries(
        (await sql`SELECT schluessel, wert FROM einstellungen WHERE haushalt_id = ${h} AND schluessel LIKE 'werkbank_ansicht%'`).map(
          (r) => [r.schluessel, r.wert],
        ),
      );
    const x = await ansicht(H);
    assert.deepEqual(Object.keys(x), ['werkbank_ansicht'], 'Einträge je Person gelöscht');
    const w = x.werkbank_ansicht as { vorlage: string; ein: string[]; aus: string[]; folge: unknown };
    assert.equal(w.vorlage, 'einsteiger', 'eigene Stufe fällt weg');
    assert.deepEqual([...w.ein].sort(), [
      'ablaufvorlagen',
      'anbindung',
      'automatisierungen',
      'protokoll',
      'rundgaenge',
      'texterkennung',
      'tipps',
      'webdav',
      'woerter',
    ]);
    assert.deepEqual(w.aus, ['papierkorb'], 'eingeblendet heißt nicht mehr ausgeblendet');
    assert.deepEqual(w.folge, folge, 'Reihenfolge bleibt');
    const gelesen = liesAnsicht(w)!;
    assert.ok(fuerAlle(gelesen, 'protokoll') && fuerAlle(gelesen, 'anbindung'));
    assert.ok(!fuerAlle(gelesen, 'papierkorb'));
    // Nie angepasst: Es bleibt alles sichtbar, nur die eigene Auswahl ist weg.
    assert.deepEqual(await ansicht(H2), {});
    assert.deepEqual((await ansicht(H3)).werkbank_ansicht, { vorlage: 'haushalt', ein: [], aus: ['vollexport'] });
  });
});
