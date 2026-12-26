/** Fehler melden (#70). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { pgKontoRepo, speicherKontoRepo } from '../src/konten/konto-repo';
import { Fehlermeldungen, pgFehlerRepo, speicherFehlerRepo, type FehlerRepo } from '../src/system/fehlermeldungen';
import { eigeneDatenbank, MIGRATIONEN, type EigeneDatenbank } from './hilfe-db';

const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;
// 1×1-PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('Fehlermeldungen (#70)', () => {
  it('nimmt Beschreibung, Bilder und Angaben an; Admin erledigt und löscht', async () => {
    const dateien = speicherDateien();
    const f = new Fehlermeldungen(speicherFehlerRepo(), dateien);
    await assert.rejects(f.melde('u1', { text: '' }), status(422));
    await assert.rejects(f.melde('u1', { text: 'x', bilder: [{ daten: Buffer.from('kein Bild').toString('base64') }] }), status(422));
    await assert.rejects(f.melde('u1', { text: 'x', bilder: [{ daten: PNG }, { daten: PNG }, { daten: PNG }] }), status(422));
    const { id } = await f.melde('u1', {
      text: 'Knopf geht nicht',
      bilder: [{ name: 'a.png', daten: `data:image/png;base64,${PNG}` }],
      angaben: { bildschirm: { breite: 402 }, riesig: 'x'.repeat(5000) },
    });
    assert.equal(await f.offen(), 1);
    const m = await f.hole(id);
    assert.equal(m.bilder[0].mime, 'image/png');
    assert.equal((m.angaben.riesig as string).length, 2000, 'Angaben werden begrenzt');
    assert.equal(dateien.anzahl(), 1);
    await f.erledigt(id, true, 'admin');
    assert.equal(await f.offen(), 0);
    assert.equal((await f.liste(true)).length, 1);
    await f.erledigt(id, false, 'admin');
    assert.equal((await f.liste(false)).length, 1);
    await f.loesche(id);
    assert.equal(dateien.anzahl(), 0, 'Bild mit gelöscht');
    await assert.rejects(f.hole(id), status(404));
  });

  /** Jonas und Lena als echte Konten (in Postgres verweist benutzer_id auf benutzer). */
  const offen: EigeneDatenbank[] = [];
  after(async () => {
    for (const d of offen) await d.ende();
  });
  async function aufbauMeine(pg: boolean) {
    const H = '00000000-0000-4000-8000-000000000001';
    let repo: FehlerRepo = speicherFehlerRepo();
    let konten = new Konten(speicherKontoRepo(), null, 'http://nas');
    if (pg) {
      const db = await eigeneDatenbank('fehler');
      offen.push(db);
      repo = pgFehlerRepo(db.sql, H);
      konten = new Konten(pgKontoRepo(db.sql, H), null, 'http://nas');
    }
    const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    const jonas = (await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id)).benutzer;
    const dateien = speicherDateien();
    const f = new Fehlermeldungen(repo, dateien);
    konten.verbindeLoeschen((id) => f.vergissPerson(id));
    return { f, dateien, lena: lena.id, jonas: jonas.id, konten, ich: lena, repo };
  }

  for (const pg of [false, true])
    it(
      `Meine Meldungen (#1331): nur die eigenen, neueste zuerst, gelöschte als erledigt ohne Inhalt${pg ? ' (Postgres)' : ''}`,
      {
        skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL',
      },
      async () => {
        const { f, dateien, lena, jonas } = await aufbauMeine(pg);
        const a = await f.melde(jonas, { text: 'Erste Meldung', bilder: [{ name: 'a.png', daten: PNG }] });
        // Neueste zuerst: in Postgres setzt die Datenbank die Zeit – die zweite Meldung kommt hörbar später.
        await new Promise((r) => setTimeout(r, 15));
        const lang = await f.melde(jonas, { text: `Zweite  Meldung\nmit ${'sehr '.repeat(60)}langem Text` });
        await f.melde(lena, { text: 'Fremde Meldung' });
        await f.melde(null, { text: 'Ohne Person' });
        const m = await f.meine(jonas);
        assert.deepEqual(
          m.map((x) => x.id),
          [lang.id, a.id],
        );
        assert.ok(m[0].anfang!.startsWith('Zweite Meldung mit sehr'), 'Leerraum zusammengefasst');
        assert.ok(m[0].anfang!.length <= 120 && m[0].anfang!.endsWith('…'), 'nur der Anfang');
        assert.equal(m[1].erledigt, null);
        assert.deepEqual(await f.meine(null), [], 'ohne Person keine Liste');
        assert.ok(!JSON.stringify(await f.meine(lena)).includes('Erste'), 'keine fremden');
        await f.erledigt(a.id, true, lena);
        assert.ok((await f.meine(jonas))[1].erledigt, 'erledigt mit Datum');
        // Löschen: wirklich weg (Text, Bild, Werkbank), für den Melder bleibt „erledigt“ mit Datum.
        await f.erledigt(lang.id, false, lena);
        await f.loesche(lang.id);
        await f.loesche(a.id);
        assert.equal(dateien.anzahl(), 0, 'Bild gelöscht');
        await assert.rejects(f.hole(lang.id), status(404));
        assert.equal([...(await f.liste(false)), ...(await f.liste(true))].filter((x) => x.benutzerId === jonas).length, 0);
        assert.equal(await f.offen(), 2, 'nur die Meldungen von Lena und ohne Person');
        const rest = await f.meine(jonas);
        assert.equal(rest.length, 2);
        for (const x of rest) {
          assert.equal(x.anfang, null);
          assert.ok(x.erledigt);
          assert.deepEqual([x.paket, x.ausgang, x.antwort], [null, null, null]);
          assert.deepEqual(Object.keys(x).sort(), ['anfang', 'anlass', 'antwort', 'ausgang', 'erledigt', 'erstellt', 'id', 'paket']);
        }
      },
    );

  for (const pg of [false, true])
    it(
      `Person gelöscht (Nachtrag zu #1331): Reste ihrer gelöschten Meldungen mit weg, fremde bleiben${pg ? ' (Postgres)' : ''}`,
      {
        skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL',
      },
      async () => {
        const { f, lena, jonas, konten, ich, repo } = await aufbauMeine(pg);
        const weg = await f.melde(jonas, { text: 'Wird gelöscht' });
        const bleibt = await f.melde(jonas, { text: 'Bleibt für die Verwaltung' });
        const fremd = await f.melde(lena, { text: 'Von Lena' });
        await f.loesche(weg.id);
        await f.loesche(fremd.id);
        assert.equal((await f.meine(jonas)).length, 2, 'vorher: Rest und offene Meldung');
        // Jonas hat sich nie angemeldet (Einladung) – nur so lässt sich eine Person löschen statt deaktivieren (#26).
        await konten.loescheBenutzer(ich, jonas);
        assert.deepEqual(await f.meine(jonas), [], 'kein Rest mehr für die gelöschte Person');
        assert.equal((await f.meine(lena)).length, 1, 'Rest von Lena bleibt');
        const da = await f.hole(bleibt.id);
        assert.equal(da.text, 'Bleibt für die Verwaltung', 'eine Meldung, die noch da ist, bleibt');
        assert.equal(da.benutzerId, null, 'ohne Melder');
        // Nichts mehr zum Aufräumen: auch ein zweiter Lauf entfernt nichts weiter.
        assert.equal(await repo.loescheResteVon(jonas), 0);
        if (pg) {
          const { sql } = offen.at(-1)!;
          const [r] = await sql`SELECT count(*)::int AS n FROM fehlermeldungen WHERE geloescht IS NOT NULL`;
          assert.equal(r.n, 1, 'in der Tabelle nur noch der Rest von Lena');
        }
      },
    );

  /** Katalog mit zwei Paketen; `installiert` wächst im Test. */
  const paketkenntnis = () => {
    const installiert = new Map<string, string>([['haus', '2026-01-01T00:00:00.000Z']]);
    const namen: Record<string, string> = { fahrzeuge: 'Fahrzeuge', haus: 'Haus' };
    const pakete = {
      installiertSeit: async () => installiert,
      meldePaket: async (id: string) => (namen[id] ? { id, name: namen[id], ...(installiert.has(id) ? { da: true } : {}) } : undefined),
    };
    return { installiert, namen, pakete };
  };

  for (const pg of [false, true])
    it(
      `Bitte um ein Paket und Wunsch (#2494): ohne Angaben, zusammen erledigt, mit Antwort${pg ? ' (Postgres)' : ''}`,
      { skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
      async () => {
        const { f, dateien, lena, jonas } = await aufbauMeine(pg);
        const k = paketkenntnis();
        f.pakete = k.pakete;
        const ereignisse: string[] = [];
        f.beimMelden = async (m) => void ereignisse.push(m.id);
        const mitAllem = { bilder: [{ name: 'a.png', daten: PNG }], angaben: { bildschirm: 'x' } };
        const bitte = await f.melde(jonas, { anlass: 'paket', text: 'Für das Auto', paket: 'fahrzeuge', ...mitAllem });
        const wunsch = await f.melde(jonas, { anlass: 'wunsch', text: 'Größere Schrift', ...mitAllem });
        assert.deepEqual(ereignisse, [], '„Fehler gemeldet“ nur bei Fehlern');
        assert.equal(dateien.anzahl(), 0, 'keine Screenshots');
        for (const { id } of [bitte, wunsch]) assert.deepEqual((await f.hole(id)).angaben, {}, 'keine technischen Angaben');

        // Ein Wunsch mit einem fehlenden Paket ist eine Bitte; eine Bitte ohne Paket oder um ein installiertes ein Wunsch.
        const anlass = async (e: object) => (await f.hole((await f.melde(lena, e)).id)).anlass;
        assert.equal(await anlass({ anlass: 'wunsch', text: '', paket: 'fahrzeuge' }), 'paket');
        assert.equal(await anlass({ anlass: 'paket', text: 'Etwas für Briefmarken' }), 'wunsch');
        assert.equal(await anlass({ anlass: 'paket', text: 'Mehr Felder', paket: 'haus' }), 'wunsch');
        await assert.rejects(f.melde(jonas, { anlass: 'paket', text: 'x', paket: 'fremd' }), status(422));
        await assert.rejects(f.melde(jonas, { anlass: 'wunsch', text: ' ' }), status(422));

        // Übersicht und Paketverwaltung: nur die Bitten; der Zähler der Meldungen ohne sie.
        assert.equal((await f.paketBitten()).length, 2);
        assert.ok((await f.liste(false, true)).every((m) => m.anlass === 'paket'));
        assert.equal(await f.offen(), 3);
        // Umbenannt: Der Verweis bleibt gültig und zeigt den neuen Namen.
        k.namen.fahrzeuge = 'Fahrzeuge und Räder';
        assert.equal((await f.hole(bitte.id)).paket?.name, 'Fahrzeuge und Räder');

        await assert.rejects(f.jetztNicht(wunsch.id, 'nein', lena), status(422));
        await assert.rejects(f.jetztNicht(bitte.id, 'x'.repeat(301), lena), status(422));
        await f.jetztNicht(bitte.id, ' Erst nach dem  Umzug. ', lena);
        assert.equal((await f.paketBitten()).length, 0, 'alle Bitten um dieses Paket');
        const meine = (await f.meine(jonas)).find((m) => m.id === bitte.id)!;
        assert.deepEqual([meine.ausgang, meine.antwort, meine.paket], ['nicht', 'Erst nach dem Umzug.', 'Fahrzeuge']);

        // Wieder geöffnet und dann installiert: von selbst erledigt, ohne die alte Antwort.
        await f.erledigt(bitte.id, false, lena);
        assert.equal((await f.hole(bitte.id)).antwort, null);
        k.installiert.set('fahrzeuge', '2099-01-01T00:00:00.000Z');
        const da = (await f.meine(jonas)).find((m) => m.id === bitte.id)!;
        assert.deepEqual([da.ausgang, da.erledigt], ['da', '2099-01-01T00:00:00.000Z']);
        assert.equal((await f.hole(bitte.id)).erledigtVon, null);
      },
    );

  it(
    'Bisherige Bitten aus der Einstellung werden Meldungen (#2494, Migration 145)',
    { skip: !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
    async () => {
      const { jonas } = await aufbauMeine(true);
      const { sql } = offen.at(-1)!;
      // Stand vor der Migration herstellen, dann sie noch einmal ausführen.
      await sql`ALTER TABLE fehlermeldungen DROP COLUMN anlass, DROP COLUMN paket, DROP COLUMN ausgang, DROP COLUMN antwort`;
      const [{ haushalt_id }] = await sql`SELECT haushalt_id FROM benutzer WHERE id = ${jonas}`;
      const am = '2026-12-01T08:00:00.000Z';
      const alt = [
        { paket: 'fahrzeuge', paketName: 'Fahrzeuge', typName: 'Hauptuntersuchung', post: 'p1', von: { id: jonas, name: 'Jonas' }, am },
        { paket: 'haus', paketName: 'Haus', von: { id: '00000000-0000-4000-8000-00000000dead', name: 'Weg' }, am },
      ];
      await sql`INSERT INTO einstellungen (haushalt_id, schluessel, wert) VALUES (${haushalt_id}, 'paket_bitten', ${sql.json(alt)})`;
      await sql.unsafe(readFileSync(`${MIGRATIONEN}/145_meldungen_anlass.sql`, 'utf8'));
      const f = new Fehlermeldungen(pgFehlerRepo(sql, haushalt_id), speicherDateien());
      const bitten = await f.paketBitten();
      assert.deepEqual(
        bitten.map(({ meldung: _, ...b }) => b),
        [{ paket: 'fahrzeuge', paketName: 'Fahrzeuge', typName: 'Hauptuntersuchung', von: jonas, am }],
      );
      assert.equal((await sql`SELECT 1 FROM einstellungen WHERE schluessel = 'paket_bitten'`).length, 0);
    },
  );
});
