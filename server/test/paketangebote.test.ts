/**
 * Ergänzungen dort anbieten, wo sie fehlen (#2403): Verglichen wird mit dem gemerkten Katalog, ohne Abruf. Namen und
 * Rechner sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG, type Darf } from '../../shared/src/darf';
import { type InstalliertesPaket, type PaketCode } from '../../shared/src/pakete';
import { liesKatalog } from '../src/pakete/verwaltung/index';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { FehlendePakete } from '../src/erkennung/fehlendes-paket';
import { merkeEntferntesPaket } from '../src/pakete/index';
import { Bedarfspakete, Paketangebote } from '../src/pakete/verwaltung/index';

const version = (mehr: object) => ({
  ...{ version: '1.0.0', dms: '>=0.1.0', abhaengigkeiten: {}, archiv: 'a.zip', sha256: 'a'.repeat(64) },
  ...{ inhalt: { mappentypen: [], sichten: [] }, code: true, ...mehr },
});
const darf = (schnittstellen: string[], netz: string[] = []) => ({ netz, adressen: [], schnittstellen, herausgeber: 'app.ablago' });
const KATALOG = liesKatalog({
  format: 1,
  pakete: [
    {
      id: 'fahrzeuge.abruf',
      name: 'Fahrzeuge – Abruf',
      versionen: [
        version({
          darf: darf([], ['https://dienst.example.org']),
          bedarf: { mappentypen: [{ typ: 'fahrzeuge:fahrzeug', name: 'Daten abrufen', felder: ['fin'] }, { typ: 7 }] },
        }),
      ],
    },
    { id: 'codes', name: 'Codes', versionen: [version({ darf: darf(['dms:codes']) })] },
    {
      id: 'bilder',
      name: 'Bilder',
      versionen: [version({ darf: darf(['dms:umwandeln']), bedarf: { umwandeln: ['image/tiff', 'image/png'] } })],
    },
    {
      id: 'office',
      name: 'Office',
      versionen: [version({ darf: darf(['dms:volltext']), bedarf: { volltext: ['message/rfc822', 'application/octet-stream'] } })],
    },
    { id: 'still', name: 'Hilft nirgends', versionen: [version({ darf: darf([]) })] },
  ],
});
const installiertes = (id: string, mehr: Partial<InstalliertesPaket> = {}) =>
  ({ id, name: id, version: '1.0.0', typen: {}, code: false, ...mehr }) as InstalliertesPaket;
const FAHRZEUGE = installiertes('fahrzeuge', { typen: { fahrzeug: 't1' } });
const mitCode = (id: string, schnittstellen: string[], mehr = {}) =>
  installiertes(id, {
    code: true,
    laeufer: { rechte: { lesen: [], schreiben: [], dokumente: 'keine', schnittstellen }, netz: [], ...mehr } as unknown as PaketCode,
  });

async function aufbau(d: Darf = { pakete: 'netz', selbst: 'vorschlag' }, installiert = [FAHRZEUGE]) {
  const einst = speicherEinstellungen();
  await einst.schreibe(DARF_EINSTELLUNG, { ...d, hoechstens: {}, herkunft: 'neu' });
  const liste = async () => installiert;
  const fehlende = new FehlendePakete(
    () => ({ listePakete: liste }) as never,
    () => einst,
  );
  await fehlende.merkeKatalog(KATALOG);
  const angebote = new Paketangebote({
    einstellungen: () => einst,
    installiert: liste,
    an: () => fehlende.an(),
    helfer: async () => (await fehlende.katalogWissen()).helfer,
  });
  const ids = async () => (await angebote.liste()).map((a) => a.paket);
  return { einst, fehlende, angebote, ids };
}

describe('Ergänzungen anbieten, wo sie fehlen (#2403)', () => {
  it('nennt Stelle, Felder und Rechner; Dateitypen, die Ablago selbst liest, zählen nicht', async () => {
    const x = await aufbau();
    assert.deepEqual(await x.angebote.liste(), [
      { paket: 'bilder', name: 'Bilder', netz: [], umwandeln: ['image/tiff'] },
      { paket: 'codes', name: 'Codes', netz: [], codes: true },
      {
        paket: 'fahrzeuge.abruf',
        name: 'Fahrzeuge – Abruf',
        netz: ['dienst.example.org'],
        typen: [{ typId: 't1', aktion: 'Daten abrufen', felder: ['fin'] }],
      },
      { paket: 'office', name: 'Office', netz: [], volltext: ['message/rfc822'] },
    ]);
  });

  it('bietet nichts an, was über der Grenze liegt oder ohne sein Hauptpaket nichts nützt', async () => {
    assert.ok(!(await (await aufbau({ pakete: 'lokal', selbst: 'vorschlag' })).ids()).includes('fahrzeuge.abruf'));
    // Eingebaute Helfer (Dateien umwandeln, Volltext) laufen auf jeder Antwort.
    assert.deepEqual(await (await aufbau({ pakete: 'vorlagen', selbst: 'vorschlag' })).ids(), ['bilder', 'office']);
    assert.ok(!(await (await aufbau(undefined, [])).ids()).includes('fahrzeuge.abruf'));
  });

  it('bietet bei „Nichts von sich aus“ nichts an', async () => {
    assert.deepEqual(await (await aufbau({ pakete: 'netz', selbst: 'nichts' })).ids(), []);
  });

  it('hört auf, sobald ein Paket die Aufgabe übernimmt oder jemand es entfernt hat', async () => {
    const andere = [FAHRZEUGE, mitCode('leser', ['dms:codes']), mitCode('sicht', ['dms:umwandeln'], { umwandeln: ['image/tiff'] })];
    const x = await aufbau(undefined, andere);
    assert.deepEqual(await x.ids(), ['fahrzeuge.abruf', 'office']);
    await merkeEntferntesPaket(x.einst, 'office');
    assert.deepEqual(await x.ids(), ['fahrzeuge.abruf']);
  });

  it('„Nicht mehr anbieten“ gilt für alle und lässt sich zurücknehmen', async () => {
    const x = await aufbau();
    assert.deepEqual(await x.angebote.setzeNichtMehr('codes', true, 'admin@example.org'), [{ id: 'codes', name: 'Codes' }]);
    assert.ok(!(await x.ids()).includes('codes'));
    assert.deepEqual(await x.angebote.setzeNichtMehr('codes', false, 'admin@example.org'), []);
    assert.ok((await x.ids()).includes('codes'));
    await assert.rejects(x.angebote.setzeNichtMehr('gibtsnicht', true, 'admin@example.org'), { status: 422 });
  });

  it('bitten geht nur um etwas, das gerade angeboten wird', async () => {
    const x = await aufbau();
    const lena = { id: 'u1', name: 'Lena Muster' };
    const b = await x.fehlende.bitteUmErgaenzung('codes', await x.angebote.liste(), lena);
    assert.equal(b.paketName, 'Codes');
    assert.equal(b.typName, undefined);
    assert.deepEqual(
      (await x.fehlende.bitten()).map((y) => y.paket),
      ['codes'],
    );
    await assert.rejects(x.fehlende.bitteUmErgaenzung('still', await x.angebote.liste(), lena), { status: 422 });
  });

  for (const [selbst, erwartet] of [
    ['alles', ['bilder']],
    ['vorschlag', []],
  ] as Array<[Darf['selbst'], string[]]>)
    it(`Datei ohne passendes Paket bei „${selbst}“: ${erwartet.length ? 'Ablago holt es selbst' : 'es bleibt beim Angebot'}`, async () => {
      const x = await aufbau({ pakete: 'netz', selbst });
      await x.einst.schreibe('pakete_bei_bedarf', { von: 'admin@example.org' });
      const geholt: string[] = [];
      const b = new Bedarfspakete({
        einstellungen: () => x.einst,
        installiert: async () => [],
        ergaenzungen: async () => [],
        codeLeser: async () => [],
        mitCodeFeld: async () => false,
        typName: async () => undefined,
        fuerDateityp: async (mime) => (await x.angebote.liste()).filter((a) => a.umwandeln?.includes(mime)).map((a) => a.paket),
        plane: async (id) => ({
          paket: { manifest: { id, name: id, version: '1.0.0' }, automatisierungen: [] } as never,
          offiziell: true,
          plan: { abhaengigkeiten: [], typen: [], sichten: [], probleme: [], herausgeberBestaetigen: undefined } as never,
        }),
        installiere: async (l) => void geholt.push(...l.map((y) => y.id)),
        notiere: async () => undefined,
      });
      await b.fuerDatei('m1', 'image/tiff');
      assert.deepEqual(geholt, erwartet);
    });
});
