/**
 * Beiblätter (AGB, Widerrufsbelehrung …) in Suche und Vektoren (#2231): Der Volltext behält seine Seiten, Treffer nur auf
 * einem Beiblatt kommen nach Treffern im Brief, und Pakete mit Vektoren bekommen den Text ohne Beiblätter – im
 * Arbeitsspeicher und (mit TEST_DATABASE_URL) in PostgreSQL.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { seitenZusammensetzen } from '../../shared/src/seitensprachen';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { pdfMitText } from './hilfen';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const ICH = { id: '00000000-0000-4000-8000-0000000000aa', rolle: 'admin' as const, email: 'lena@example.org' };
const offen: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const f of offen.splice(0)) await f();
});

const BRIEF =
  'Muster Energie GmbH\n\nSehr geehrte Frau Beispiel,\nanbei Ihre Jahresabrechnung für den Zähler 4711.\nMit freundlichen Grüßen';
const AGB =
  'Allgemeine Geschäftsbedingungen\n§ 1 Geltung\nDer Schiedsspruch gilt. Schiedsspruch, Schiedsspruch, Schiedsspruch und Schiedsspruch.\n§ 2 Haftung\nDie Haftung ist beschränkt.\n§ 3 Gerichtsstand\nMusterstadt';
const URTEIL = 'Kanzlei Beispiel\n\nSehr geehrte Frau Beispiel,\nder Schiedsspruch liegt nun vor.\nMit freundlichen Grüßen';

async function repo(pg: boolean): Promise<{ r: Repo; sql?: import('postgres').Sql }> {
  if (!pg) return { r: speicherRepo() };
  const { ausUrl, alsUrl, legeDatenbankAn } = await import('../src/datenbank/anbindung');
  const { verbinde, migriere } = await import('../src/datenbank/db');
  const { pgRepo } = await import('../src/repo/pg');
  const a = {
    ...ausUrl(process.env.TEST_DATABASE_URL)!,
    datenbank: `dms_beiblatt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  };
  await legeDatenbankAn(a);
  const sql = verbinde(alsUrl(a));
  offen.push(async () => {
    await sql.end();
    const admin = verbinde(alsUrl(a, 'postgres'));
    await admin.unsafe(`DROP DATABASE IF EXISTS "${a.datenbank}" WITH (FORCE)`).catch(() => {});
    await admin.end();
  });
  await migriere(sql, fileURLToPath(new URL('../migrations', import.meta.url)), () => {});
  await sql`INSERT INTO haushalte (id, name) VALUES (${HAUSHALT}, 'Test') ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle) VALUES (${ICH.id}, ${HAUSHALT}, 'lena@example.org', 'Lena', 'admin')`;
  return { r: pgRepo(sql, HAUSHALT) as never, sql };
}

function faelle(pg: boolean) {
  describe(
    `Beiblätter in der Suche (#2231)${pg ? ' – PostgreSQL' : ''}`,
    { skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
    () => {
      async function aufbau() {
        const { r, sql } = await repo(pg);
        const d = new Dienst(r, speicherDateien(), { einstellungen: speicherEinstellungen() });
        const typ = await d.mappentypen.legeTypAn({
          name: 'Brief',
          titelVorlage: '{titel}',
          felder: [{ key: 'titel', label: 'Titel', typ: 'text', pflicht: true }],
        });
        const mappe = (titel: string) => d.mappen.legeMappeAn({ typId: typ.id, werte: { titel } });
        const dok = async (mappeId: string, name: string, text: string) => {
          const { dokument } = await d.dokumente.ladeHoch(
            mappeId,
            { register: 'dokumente', name, typ: 'application/pdf' },
            pdfMitText([name]),
            null,
          );
          await d.volltexte.schreibeVolltext(dokument.id, { text }, { id: ICH.id, herkunft: 'Texterkennung 2.1.0', paket: true });
          return dokument;
        };
        const suche = (s: string) => d.sichten.seite(ICH, { sicht: `typ:${typ.id}`, suche: s, volltext: 'true' });
        return { d, r, sql, mappe, dok, suche };
      }

      it('ein Treffer nur auf dem Beiblatt steht hinter dem Treffer im Brief, auch wenn das Wort dort öfter vorkommt', async () => {
        const { r, mappe, dok, suche } = await aufbau();
        const m = await mappe('Post');
        const mitAgb = await dok(m.id, 'strom.pdf', `${BRIEF}\f${AGB}`);
        const urteil = await dok(m.id, 'urteil.pdf', URTEIL);
        const s = await suche('Schiedsspruch');
        assert.equal(s.gesamt, 1);
        assert.equal(s.ausschnitte?.[m.id]?.dokument, 'urteil.pdf', 'die Fundstelle kommt aus dem Brief');
        const f = await r.fragenFundstellen({ woerter: ['schiedsspruch'], lesen: null, dokumente: 5, mappen: 0 });
        assert.deepEqual(
          f.dokumente.map((x) => x.id),
          [urteil.id, mitAgb.id],
        );
      });

      it('das Beiblatt bleibt auffindbar', async () => {
        const { mappe, dok, suche } = await aufbau();
        const m = await mappe('Strom');
        await dok(m.id, 'strom.pdf', `${BRIEF}\f${AGB}`);
        const s = await suche('Gerichtsstand');
        assert.equal(s.gesamt, 1);
        assert.equal(s.ausschnitte?.[m.id]?.dokument, 'strom.pdf');
      });

      if (pg)
        it('nur Beiblattseiten bekommen das Gewicht C; ein neuer Text ohne Beiblatt nimmt es zurück', async () => {
          const { d, sql, mappe, dok } = await aufbau();
          const x = await dok((await mappe('Strom')).id, 'strom.pdf', `${BRIEF}\f${AGB}`);
          const lies = async () =>
            (
              await sql!`SELECT beiblaetter, ts_filter(suchindex, '{c}')::text AS c, ts_filter(suchindex, '{d}')::text AS d FROM dokumente WHERE id = ${x.id}`
            )[0];
          let z = await lies();
          assert.deepEqual(z.beiblaetter, [2]);
          assert.match(z.c, /schiedsspruch/);
          assert.doesNotMatch(z.d, /schiedsspruch/);
          assert.match(z.d, /jahresabrechn/);
          assert.doesNotMatch(z.c, /jahresabrechn/);
          await d.volltexte.schreibeVolltext(x.id, { text: BRIEF }, { id: ICH.id, herkunft: 'Test', paket: true });
          z = await lies();
          assert.equal(z.beiblaetter, null);
          assert.equal(z.c, '');
        });
    },
  );
}
faelle(false);
faelle(true);

describe('Beiblätter und Vektoren (#2231)', () => {
  it('der Text ohne Kopf enthält keine Beiblätter – auch nicht aus einem gespeicherten Volltext', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const text = seitenZusammensetzen([{ text: BRIEF }, { text: AGB }]).text;
    const ohne = await d.erkennung.textOhneKopf(text);
    assert.match(ohne, /Jahresabrechnung/);
    assert.doesNotMatch(ohne, /Schiedsspruch/);
  });
});
