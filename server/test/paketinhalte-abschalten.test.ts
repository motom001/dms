/**
 * Inhalte aus Paketen abschalten (#2314): Wortgruppen und Ansichten. Abgeschaltet wirken sie nicht, bleiben aber in der
 * Werkbank stehen, und der Schalter bleibt über Updates. Mit dem Speicher im Arbeitsspeicher und mit PostgreSQL.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sichtRechte } from '../../shared/src/sichtrechte';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;
const H = '00000000-0000-4000-8000-000000000001';
const KFZ = ['Kfz', 'Auto', 'Fahrzeug'];
const ARZT = ['Arzt', 'Praxis'];

for (const pg of [false, true])
  describe(`Paketinhalte abschalten (#2314)${pg ? ' – PostgreSQL' : ''}`, { skip: pg && !process.env.TEST_DATABASE_URL }, () => {
    const dienst = async () => {
      let repo: Repo = speicherRepo();
      if (pg) {
        const { pgRepo } = await import('../src/repo/pg');
        repo = pgRepo((await eigeneDatenbank('abschalten', { jeTest: true })).sql, H);
      }
      return new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
    };
    const gruppen = async (d: Dienst) => (await d.suche.sucheStand()).synonyme;
    const gruppe = async (d: Dienst, wort: string, quelle = 'haushalt') =>
      (await gruppen(d)).find((g) => g.quelle === quelle && g.woerter.includes(wort))!;

    it('aus: ohne Wirkung in der Suche, in der Werkbank noch da; an: wirkt wieder', async () => {
      const d = await dienst();
      await d.suche.setzePaketSynonyme('haushalt', [KFZ, ARZT]);
      const wirkt = async () => (await d.suche.gleichbedeutendeWoerter()).some((g) => g.includes('Kfz'));
      const gefunden = async () =>
        JSON.stringify(await d.suche.suchVarianten(['Kfz']))
          .toLowerCase()
          .includes('fahrzeug');
      assert.equal(await wirkt(), true);
      assert.equal(await gefunden(), true);
      const { id } = await gruppe(d, 'Kfz');
      await d.suche.schalteSynonym(id, { aktiv: false }, 'Admin');
      assert.equal((await gruppe(d, 'Kfz')).aktiv, false);
      assert.equal(await wirkt(), false);
      assert.equal(await gefunden(), false);
      assert.equal((await gruppe(d, 'Arzt')).aktiv, true);
      await d.suche.schalteSynonym(id, { aktiv: true }, 'Admin');
      assert.equal(await wirkt(), true);
      assert.equal(await gefunden(), true);
    });

    it('bleibt über ein Update des Pakets aus', async () => {
      const d = await dienst();
      await d.suche.setzePaketSynonyme('haushalt', [KFZ, ARZT]);
      await d.suche.schalteSynonym((await gruppe(d, 'Kfz')).id, { aktiv: false }, 'Admin');
      await d.suche.setzePaketSynonyme('haushalt', [['Rechnung', 'Faktura'], ARZT, [...KFZ, 'Pkw']]);
      assert.deepEqual((await d.suche.paketSynonyme('haushalt')).map((g) => [g.woerter[0], g.aktiv]).sort(), [
        ['Arzt', true],
        ['Kfz', false],
        ['Rechnung', true],
      ]);
    });

    it('„Als eigene Gruppe übernehmen“ schaltet die Gruppe des Pakets ab; eigene Gruppen haben keinen Schalter', async () => {
      const d = await dienst();
      await d.suche.setzePaketSynonyme('haushalt', [KFZ]);
      const { id } = await d.suche.legeSynonymAn({ woerter: KFZ, kopieVon: (await gruppe(d, 'Kfz')).id }, 'Admin');
      assert.equal((await gruppe(d, 'Kfz')).aktiv, false);
      assert.equal((await gruppe(d, 'Kfz', 'werkbank')).aktiv, true);
      // Eine eigene Gruppe lässt sich auch über `kopieVon` nicht abschalten.
      await d.suche.legeSynonymAn({ woerter: ['Haus', 'Gebäude'], kopieVon: id }, 'Admin');
      assert.equal((await gruppe(d, 'Kfz', 'werkbank')).aktiv, true);
      await assert.rejects(d.suche.schalteSynonym(id, { aktiv: false }, 'Admin'), status(404));
      await assert.rejects(d.suche.schalteSynonym(id, { aktiv: 'nein' }, 'Admin'), status(422));
    });

    it('Ansicht: aus nimmt sie samt Unteransichten aus der Ablage; ihr Stand bleibt', async () => {
      const d = await dienst();
      const oben = await d.sichtenVerwaltung.legeSichtAn({ name: 'Haus', typen: [] });
      const unten = await d.sichtenVerwaltung.legeSichtAn({ name: 'Garten', typen: [], elternId: oben.id });
      const lies = async (id: string) => (await d.sichtenVerwaltung.listeSichten()).find((s) => s.id === id)!;
      const vorher = await lies(oben.id);
      const darf = async () => sichtRechte(await d.sichtenVerwaltung.listeSichten(), unten.id, { id: 'u1', rollen: [] }).R;
      assert.equal(await darf(), true);
      await d.sichtenVerwaltung.schalteSicht(oben.id, false);
      assert.equal((await lies(oben.id)).aus, true);
      assert.equal((await lies(oben.id)).geaendert, vorher.geaendert);
      assert.equal(await darf(), false);
      // Speichern der Ansicht (auch durch ein Update des Pakets) lässt den Schalter.
      await d.sichtenVerwaltung.aendereSicht(oben.id, { ...(await lies(oben.id)), name: 'Haus und Hof' });
      assert.equal((await lies(oben.id)).aus, true);
      await d.sichtenVerwaltung.schalteSicht(oben.id, true);
      assert.equal((await lies(oben.id)).aus, undefined);
      assert.equal(await darf(), true);
      await assert.rejects(d.sichtenVerwaltung.schalteSicht(oben.id, 'aus'), status(422));
      await assert.rejects(d.sichtenVerwaltung.schalteSicht('00000000-0000-4000-8000-00000000ffff', false), status(404));
    });
  });
