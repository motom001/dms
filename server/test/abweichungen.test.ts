/**
 * Felder je nach Mappe anders (#2655) am Server: Speichern des Mappentyps, Pflicht beim Speichern der Mappe, Export mit dem
 * allgemeinen Namen, Paket mit Vorgabe in der Bedingung, Update und „Paket erstellen“. Beispiele erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { typBeiWerten } from '../../shared/src/anzeige';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { exportSpalten, spaltenKopf } from '../src/export/export';
import { zipPuffer } from '../src/formate/zip';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Paketverwaltung } from '../src/pakete/verwaltung';
import { speicherRepo } from '../src/repo/speicher';

const manifest = (version: string) =>
  `schema: 1\nid: vertraege\nname: Verträge\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.230.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  vorgaben: inhalt/vorgaben.yaml\n`;
const typen = (abweichungen: string) => `- schluessel: art
  name: Vertragsart
  titelVorlage: "{name}"
  felder: [{ key: name, label: Name, typ: text }]
  register: [{ key: a, name: A, art: felder, felder: [name] }]
- schluessel: vertrag
  name: Vertrag
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text }
    - { key: art, label: Art, typ: referenz, ziel: art }
    - key: kunde
      label: Kunde
      typ: text${abweichungen}
  register: [{ key: a, name: A, art: felder, felder: [name, art, kunde] }]
`;
const MIETE = `
      abweichungen:
        - wenn: { modus: alle, bedingungen: [{ art: vorgabe, feld: art, vorgabe: miete }] }
          label: Mieter
          oben: 1
          pflicht: true
          beschriftungen: { en: { label: Tenant } }`;
const VORGABEN = `- { kennung: miete, typ: art, werte: { name: Miete } }\n`;
const zip = (version: string, inhalt: string) =>
  zipPuffer(
    [
      { name: 'manifest.yaml', daten: Buffer.from(manifest(version)) },
      { name: 'inhalt/mappentypen.yaml', daten: Buffer.from(inhalt) },
      { name: 'inhalt/vorgaben.yaml', daten: Buffer.from(VORGABEN) },
    ],
    new Date('2026-01-01T12:00:00Z'),
  );

async function aufbau() {
  const repo = speicherRepo();
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(
    speicherKontoRepo(),
    () => null,
    () => 'http://localhost',
    d.systemtypen.benutzerspiegel(),
  );
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  const p = new Paketverwaltung(d, {
    version: () => '0.400.0',
    katalogUrl: 'https://katalog.test/katalog.json',
    abruf: async () => {
      throw new Error('ohne Netz');
    },
  });
  const installiere = async (version: string, inhalt: string) =>
    p.installiere({ upload: (await p.hochladen(zip(version, inhalt), lena)).upload, bestaetigt: true, rechteBestaetigt: true }, lena);
  return { d, p, repo, lena, installiere };
}

const details = (e: unknown) => JSON.stringify((e as { details?: unknown }).details ?? '') + String(e);

describe('Felder je nach Mappe anders (#2655)', () => {
  it('Paket: Vorgabe in der Bedingung wird zur Id; Pflicht und Name nur dort, Export mit dem allgemeinen Namen', async () => {
    const { d, repo, lena, installiere } = await aufbau();
    const { typen: ids } = await installiere('1.0.0', typen(MIETE));
    const typ = (await repo.holeTyp(ids.vertrag))!;
    const miete = (await d.mappen.listeMappen(ids.art))[0];
    const kunde = typ.felder.find((f) => f.key === 'kunde')!;
    assert.match(JSON.stringify(kunde.abweichungen![0].wenn), new RegExp(miete.id));
    const hier = typBeiWerten(typ, { art: miete.id });
    assert.deepEqual([hier.felder[0].key, hier.felder[0].label, hier.felder[0].pflicht], ['kunde', 'Mieter', true]);
    await d.mappen.legeMappeAn({ typId: ids.vertrag, werte: { name: 'Strom' } }, lena.id);
    await assert.rejects(d.mappen.legeMappeAn({ typId: ids.vertrag, werte: { name: 'Wohnung', art: miete.id } }, lena.id), /Mieter/);
    await d.mappen.legeMappeAn({ typId: ids.vertrag, werte: { name: 'Wohnung', art: miete.id, kunde: 'Muster' } }, lena.id);
    assert.ok(
      exportSpalten([typ], 'alle')
        .map((k) => spaltenKopf(k, [typ]))
        .includes('Kunde'),
    );
  });

  it('Update ergänzt sie an einem Feld ohne eigene; Speichern ohne die Angabe behält sie, null entfernt sie', async () => {
    const { d, repo, installiere } = await aufbau();
    const { typen: ids } = await installiere('1.0.0', typen(''));
    await installiere('1.1.0', typen(MIETE));
    const typ = (await repo.holeTyp(ids.vertrag))!;
    const kunde = (x = typ) => x.felder.find((f) => f.key === 'kunde')!;
    assert.equal(kunde().abweichungen?.[0].label, 'Mieter');
    assert.equal(kunde().label, 'Kunde');
    const ohne = (abweichungen?: null) => ({
      ...typ,
      felder: typ.felder.map(({ abweichungen: _a, ...f }) => ({ ...f, ...(abweichungen === null ? { abweichungen } : {}) })),
    });
    await d.mappentypen.aendereTyp(ids.vertrag, ohne());
    assert.equal(kunde((await repo.holeTyp(ids.vertrag))!).abweichungen?.length, 1);
    await d.mappentypen.aendereTyp(ids.vertrag, ohne(null));
    assert.equal(kunde((await repo.holeTyp(ids.vertrag))!).abweichungen, undefined);
  });

  it('Paket: falsch Geschriebenes ist ein Fehler', async () => {
    const { installiere } = await aufbau();
    await assert.rejects(installiere('1.0.0', typen('\n      abweichungen: [{ label: Mieter }]')), (e) =>
      /abweichungen, Eintrag 1/.test(details(e)),
    );
    await assert.rejects(installiere('1.0.0', typen(MIETE.replace('vorgabe: miete', 'vorgabe: pacht'))), (e) => /pacht/.test(details(e)));
  });
});
