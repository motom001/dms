/**
 * Register „Verknüpfungen“ (#2653): Die Seite „Mappe“ bekommt je Gruppe nur die neuesten Verknüpfungen und ihre Zahl,
 * weitere kommen seitenweise (neueste zuerst). Die Schnittstelle liefert weiter alle; die Löschsperre nennt die ersten
 * acht. Arbeitsspeicher und – mit TEST_DATABASE_URL – PostgreSQL.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NICHTS } from '../../shared/src/rechte';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { routen, type Anfrage } from '../src/http/routen';
import { Konten } from '../src/konten';
import { pgKontoRepo, speicherKontoRepo } from '../src/konten/konto-repo';
import { pgRepo } from '../src/repo/pg';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const H = '00000000-0000-4000-8000-000000000001';
type Antwort = {
  rueckverweise: Array<{ titel: string; feldKey: string }>;
  verweiszahlen?: Array<{ typId: string; feldKey: string; anzahl: number }>;
  loeschbar: { ok: boolean; rueckverweise?: unknown[]; weitereVerweise?: number };
};

async function aufbau(pg: boolean) {
  let repo = speicherRepo();
  let kontoRepo = speicherKontoRepo();
  if (pg) {
    const db = await eigeneDatenbank('verknuepfungen');
    repo = pgRepo(db.sql, H) as never;
    kontoRepo = pgKontoRepo(db.sql, H) as never;
  }
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(kontoRepo, null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
  const { benutzer: jonas } = await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const rad = await d.mappentypen.legeTypAn({ name: 'Fahrzeug', felder: [{ key: 'name', label: 'Name', typ: 'text' }] });
  const typ = (name: string) =>
    d.mappentypen.legeTypAn({
      name,
      titelVorlage: '{nr}',
      felder: [
        { key: 'nr', label: 'Nummer', typ: 'text' },
        { key: 'fuer', label: 'Für', typ: 'referenz', zielTyp: rad.id },
      ],
    });
  const beleg = await typ('Beleg');
  const vertrag = await typ('Vertrag');
  const m = await d.mappen.legeMappeAn({ typId: rad.id, werte: { name: 'Testrad' } }, lena.id);
  const lege = async (typId: string, nr: string) => {
    await d.mappen.legeMappeAn({ typId, werte: { nr, fuer: m.id } }, lena.id);
    // Verschiedene Zeitpunkte: „neueste zuerst“ soll eindeutig sein.
    await new Promise((r) => setTimeout(r, 2));
  };
  for (let i = 1; i <= 13; i++) await lege(beleg.id, `B${String(i).padStart(2, '0')}`);
  await lege(vertrag.id, 'V1');
  const alle = routen(d, konten, {});
  const rufe = async (id: string, pfad: string, x: Partial<Anfrage>) =>
    (
      await alle
        .find((r) => r.methode === 'GET' && r.pfad === pfad)!
        .handler({
          body: {},
          query: {},
          ip: '1',
          params: { id: m.id },
          ...x,
          benutzer: (await konten.listeBenutzer()).find((b) => b.id === id)!,
        })
    ).body;
  return { d, lena, jonas, beleg, vertrag, m, rufe };
}

for (const pg of process.env.TEST_DATABASE_URL ? [false, true] : [false])
  describe(`Register „Verknüpfungen“ (#2653), ${pg ? 'PostgreSQL' : 'Arbeitsspeicher'}`, () => {
    it('kürzt nur für die Seite „Mappe“ und zählt trotzdem alle', async () => {
      const { lena, beleg, vertrag, rufe } = await aufbau(pg);
      const kurz = (await rufe(lena.id, '/api/mappen/:id', { query: { verknuepft: 'neueste' } })) as Antwort;
      assert.deepEqual(
        kurz.rueckverweise.map((r) => r.titel),
        ['V1', 'B13', 'B12', 'B11', 'B10', 'B09', 'B08', 'B07', 'B06', 'B05', 'B04'],
      );
      assert.deepEqual(kurz.verweiszahlen, [
        { typId: vertrag.id, feldKey: 'fuer', anzahl: 1 },
        { typId: beleg.id, feldKey: 'fuer', anzahl: 13 },
      ]);
      assert.equal(kurz.loeschbar.ok, false);
      assert.equal(kurz.loeschbar.rueckverweise?.length, 8);
      assert.equal(kurz.loeschbar.weitereVerweise, 6);
      const voll = (await rufe(lena.id, '/api/mappen/:id', {})) as Antwort;
      assert.equal(voll.rueckverweise.length, 14);
      assert.equal(voll.verweiszahlen, undefined);
      const api = (await rufe(lena.id, '/api/mappen/:id', { query: { verknuepft: 'neueste' }, apiSchluessel: {} as never })) as Antwort;
      assert.equal(api.rueckverweise.length, 14, 'Schnittstelle: immer vollständig');
    });

    it('weitere kommen seitenweise, neueste zuerst – nur lesbare, auch in der Zahl', async () => {
      const { d, lena, jonas, beleg, rufe } = await aufbau(pg);
      const seite = async (id: string, q: Record<string, string>) =>
        (await rufe(id, '/api/mappen/:id/verweisende', { query: { typ: beleg.id, feld: 'fuer', ...q } })) as {
          gesamt: number;
          mappen: Array<{ titel: string }>;
        };
      const erste = await seite(lena.id, { anzahl: '3' });
      assert.equal(erste.gesamt, 13);
      assert.deepEqual(
        erste.mappen.map((x) => x.titel),
        ['B13', 'B12', 'B11'],
      );
      assert.deepEqual(
        (await seite(lena.id, { von: '12', anzahl: '5' })).mappen.map((x) => x.titel),
        ['B01'],
      );
      await d.berechtigungen.setzeBerechtigungen(beleg.id, { grund: NICHTS, regeln: [] }, true);
      assert.deepEqual(await seite(jonas.id, {}), { gesamt: 0, mappen: [], bezuege: {} });
      const kurz = (await rufe(jonas.id, '/api/mappen/:id', { query: { verknuepft: 'neueste' } })) as Antwort;
      assert.deepEqual(
        kurz.verweiszahlen?.map((x) => x.anzahl),
        [1],
        'nicht lesbare Mappen zählen nicht mit',
      );
    });
  });
