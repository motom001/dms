/**
 * „Region Deutschland“ liegt Ablago bei (#2333): je nach „Was Ablago darf“ anbieten, von selbst installieren oder nichts
 * tun. Belegt: ohne Internet, nur bei deutscher Sprache, höchstens eine Frage (abgelehnt, entfernt
 * oder bei der Einrichtung entschieden), und Bundesland, Feiertage und Fristen sind vorher und nachher gleich.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG, PAKETE_GRENZEN, SELBST_STUFEN, type PaketeGrenze, type SelbstStufe } from '../../shared/src/darf';
import { BUNDESLAENDER, type Bundesland } from '../../shared/src/feiertage';
import { feiertagsquelle } from '../../shared/src/feiertagsquelle';
import { werbungAusPaketen } from '../../shared/src/regionspaket';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { RegionDienst } from '../src/einstellungen/region';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { beigelegtesRegionspaket, merkeRegionspaket, REGIONSPAKET, regionspaketLage } from '../src/pakete/index';
import { liesPaket, liesZip, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const ABLAGO = { id: null, email: null };

/** Eine bestehende Installation nach dem Update; jeder Abruf im Netz schlägt fehl. */
async function installation(selbst: SelbstStufe = 'vorschlag', pakete: PaketeGrenze = 'lokal') {
  const repo = speicherRepo();
  const einst = speicherEinstellungen();
  await einst.schreibe(DARF_EINSTELLUNG, { pakete, selbst, hoechstens: {}, herkunft: 'update' });
  const dienst = new Dienst(repo, speicherDateien(), { einstellungen: einst });
  let abrufe = 0;
  const verwaltung = new Paketverwaltung(dienst, {
    version: () => '0.400.0',
    katalogUrl: 'https://katalog.test/katalog.json',
    abruf: async () => {
      abrufe++;
      throw new Error('kein Internet');
    },
  });
  const lage = () => regionspaketLage(einst, () => repo.listePakete());
  return { repo, einst, dienst, verwaltung, lage, abrufe: () => abrufe };
}

describe('Beigelegtes „Region Deutschland“ (#2333)', () => {
  it('das Archiv passt zu Version und Prüfsumme und ist ein Regionspaket für Deutschland', () => {
    const p = liesPaket(liesZip(beigelegtesRegionspaket()));
    assert.equal(p.manifest.id, REGIONSPAKET.id);
    assert.equal(p.manifest.version, REGIONSPAKET.version);
    assert.equal(p.code, null, 'ohne eigenen Code');
  });

  it('folgt den beiden Antworten: nichts, anbieten oder installieren', async () => {
    for (const pakete of PAKETE_GRENZEN)
      for (const selbst of SELBST_STUFEN) {
        const soll = pakete === 'keine' || selbst === 'nichts' ? null : selbst === 'alles' ? 'installieren' : 'anbieten';
        const { lage, verwaltung, repo } = await installation(selbst, pakete);
        assert.equal(await lage(), soll, `${pakete} × ${selbst}`);
        await verwaltung.installiereRegionspaket(ABLAGO, true);
        assert.equal((await repo.listePakete()).length, soll === 'installieren' ? 1 : 0, `${pakete} × ${selbst}: von selbst`);
      }
  });

  it('nur bei deutscher Sprache; ohne gespeicherte Antworten gelten die Werte für das Update: anbieten', async () => {
    const en = await installation();
    await en.einst.schreibe('sprachen', { standard: 'en', erlaubt: ['de', 'en'] });
    assert.equal(await en.lage(), null);
    const einst = speicherEinstellungen();
    assert.equal(await regionspaketLage(einst, async () => []), 'anbieten');
  });

  it('ein Klick installiert ohne Internet; Herkunft ist der Katalog, danach gibt es keinen Hinweis mehr', async () => {
    const { verwaltung, repo, lage, abrufe } = await installation();
    await verwaltung.installiereRegionspaket(ICH);
    const [p] = await repo.listePakete();
    assert.equal(p.id, 'region_de');
    assert.equal(p.version, REGIONSPAKET.version);
    assert.deepEqual(p.herkunft, { art: 'katalog', url: 'https://katalog.test/katalog.json' });
    assert.equal(p.installiertVon, ICH.email);
    assert.ok(werbungAusPaketen([p]).length > 0, 'bringt Hinweise auf Werbung mit');
    assert.equal(abrufe(), 0);
    assert.equal(await lage(), null);
    assert.equal(await verwaltung.installiereRegionspaket(ICH), null, 'ein zweiter Klick ändert nichts');
  });

  it('von selbst installiert: Die Übersicht sagt es, bis es gelesen ist', async () => {
    const { verwaltung, einst, lage } = await installation('alles');
    await verwaltung.installiereRegionspaket(ABLAGO, true);
    assert.equal(await lage(), 'installiert');
    await merkeRegionspaket(einst, 'installiert');
    assert.equal(await lage(), null);
  });

  it('wer ablehnt, entfernt oder bei der Einrichtung entschieden hat, wird nicht wieder gefragt', async () => {
    for (const entschieden of ['abgelehnt', 'einrichtung'] as const) {
      const { einst, lage, verwaltung, repo } = await installation('alles');
      await merkeRegionspaket(einst, entschieden);
      assert.equal(await lage(), null, entschieden);
      await verwaltung.installiereRegionspaket(ABLAGO, true);
      assert.deepEqual(await repo.listePakete(), []);
    }
    const { verwaltung, repo, lage } = await installation('alles');
    await verwaltung.installiereRegionspaket(ABLAGO, true);
    await verwaltung.entferne('region_de', ICH);
    assert.deepEqual(await repo.listePakete(), []);
    assert.equal(await lage(), null, 'entfernt');
    assert.equal(await verwaltung.installiereRegionspaket(ABLAGO, true), null);
  });

  it('Bundesland, Feiertage und Fälligkeiten sind vorher und nachher gleich, in allen Bundesländern', async () => {
    const { verwaltung, repo, einst, dienst } = await installation('alles');
    const region = new RegionDienst(einst);
    await region.speichere({ bundesland: 'SN' });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', dienst.systemtypen.benutzerspiegel());
    const { benutzer: admin } = await konten.einrichten({ email: ICH.email, name: 'Lena Muster', passwort: 'ein-langes-passwort' });
    const frist = { vorlauf: 2, einheit: 'wochen', text: '{feld} {datum}', wiederholung: 12 } as const;
    const vertrag = await dienst.mappentypen.legeTypAn({
      name: 'Vertrag',
      felder: [
        { key: 'name', label: 'Name', typ: 'text', pflicht: true },
        { key: 'kuendigung', label: 'Kündigung bis', typ: 'datum', frist },
      ],
    });
    // Ab dem nächsten Jahr: Vergangene Fristen rücken auf ihre nächste Wiederholung vor (wie regionspaket.test.ts).
    const j = new Date().getFullYear() + 1;
    for (const [name, kuendigung] of [
      ['Strom', `${j}-10-31`],
      ['Gas', `${j}-12-25`],
      ['Wasser', `${j + 1}-11-17`],
    ])
      await dienst.mappen.legeMappeAn({ typId: vertrag.id, werte: { name, kuendigung } }, admin.id);
    const zugriff = await dienst.rechtepruefung.zugriff({ id: admin.id, rolle: 'admin' });
    const stand = async () => {
      const pakete = await repo.listePakete();
      const erg = [];
      for (const bundesland of Object.keys(BUNDESLAENDER) as Bundesland[])
        for (const jahr of [j, j + 1, j + 2])
          erg.push(
            await dienst.fristen.termine(
              zugriff,
              { von: `${jahr}-01-01`, bis: `${jahr}-12-31` },
              feiertagsquelle(pakete, { land: 'DE', bundesland }),
            ),
          );
      return erg;
    };
    const vorher = await stand();
    assert.ok(vorher.every((x) => x.eintraege.length > 0 && Object.keys(x.feiertage).length >= 9));
    await verwaltung.installiereRegionspaket(ABLAGO, true);
    assert.equal(feiertagsquelle(await repo.listePakete(), await region.lies()).paket?.id, 'region_de', 'jetzt rechnet das Paket');
    assert.deepEqual(await stand(), vorher);
    assert.equal((await region.lies()).bundesland, 'SN');
  });
});
