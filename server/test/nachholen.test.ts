/**
 * Nachholen nach dem Lockern von „Was Ablago darf“ (#2487): was neu möglich ist, was ansteht und dass nur läuft, was die
 * geltende Antwort erlaubt. Pakete, Texte und Firmen sind erfunden (example.org).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG, type Darf } from '../../shared/src/darf';
import { neuMoeglich } from '../../shared/src/nachholen';
import { darfAusCode } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { merkeBedarfBekannt, merkeRegionspaket } from '../src/pakete/index';
import { liesPaket, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { holeNach, nachholbar, type NachholKontext } from '../src/werkbank/index';
import { TEST_PROJEKT, testSigniert } from './katalogschluessel';

const KATALOG = 'https://katalog.test/katalog.json';
const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const NETZ = 'code:\n  sprache: c\n  ereignisse: []\n  rechte: { dokumente: keine }\n  netz: [https://dienst.example.org]\n';
const LOKAL = NETZ.replace('[https://dienst.example.org]', '[]');
const TYP = `- schluessel: vertrag
  name: Beispielvertrag
  felder: [{ key: nr, label: Nummer, typ: text }]
  register: [{ key: allgemein, name: Allgemein, art: felder, felder: [nr] }]
`;

function eintrag(id: string, daten: Map<string, Buffer>, code = '', typ = false) {
  const dateien = Object.entries({
    'manifest.yaml': `schema: 1\nid: ${id}\nname: ${id}\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\nherausgeber: app.ablago\ndms: ">=0.133.0"\ninhalt: ${typ ? '\n  mappentypen: inhalt/mappentypen.yaml' : '{}'}\n${code}`,
    ...(typ ? { 'inhalt/mappentypen.yaml': TYP } : {}),
    ...(code ? { 'code/modul.wasm': '\0asm\u0001\0\0\0' } : {}),
  }).map(([name, x]) => ({ name, daten: Buffer.from(x) }));
  const p = liesPaket(new Map(dateien.map((x) => [x.name, x.daten])));
  const m = p.manifest;
  const zip = zipPuffer(dateien);
  daten.set(`https://katalog.test/${id}.zip`, zip);
  return {
    ...{ id, name: m.name, beschreibung: m.beschreibung, autor: m.autor, lizenz: m.lizenz, aktuell: m.version, herausgeber: 'app.ablago' },
    versionen: [
      {
        ...{ version: m.version, dms: m.dms, abhaengigkeiten: m.abhaengigkeiten, archiv: `${id}.zip` },
        ...(p.code ? { code: true, darf: darfAusCode(p.code.info, 'app.ablago') } : {}),
        inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
        sha256: createHash('sha256').update(zip).digest('hex'),
        groesse: zip.length,
        ...{ veroeffentlicht: '2026-12-01T00:00:00Z', quelle: '', readme: '', changelog: '' },
      },
    ],
  };
}

async function aufbau(darf: Darf, o: { bekannt?: boolean; ocrFehler?: number } = {}) {
  const daten = new Map<string, Buffer>();
  const pakete = [
    eintrag('dienst', daten, NETZ),
    eintrag('helfer', daten, LOKAL),
    eintrag('vertraege', daten, '', true),
    eintrag('benachrichtigungen', daten, LOKAL),
  ];
  daten.set(KATALOG, Buffer.from(JSON.stringify({ format: 1, erstellt: '2026-12-01T00:00:00Z', quelle: '', pakete })));
  const einst = speicherEinstellungen();
  const setze = (d: Darf) => einst.schreibe(DARF_EINSTELLUNG, { ...d, hoechstens: {}, herkunft: 'neu' });
  await setze(darf);
  if (o.bekannt !== false) await merkeBedarfBekannt(einst, ICH.email);
  await merkeRegionspaket(einst, 'abgelehnt');
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst });
  const p = new Paketverwaltung(d, {
    version: () => '0.400.0',
    katalogUrl: KATALOG,
    projektSchluessel: TEST_PROJEKT,
    benutzer: async () => [],
    abruf: testSigniert(KATALOG, async (url) => {
      const b = daten.get(url);
      if (!b) throw new Error(`404 ${url}`);
      return b;
    }),
  });
  let fehler = o.ocrFehler ?? 0;
  const texterkennung = {
    zaehler: async () => ({ fehler }),
    fehlerNeuStarten: async () => {
      const eingereiht = fehler;
      fehler = 0;
      return { eingereiht };
    },
  };
  const k: NachholKontext = { dienst: d, pakete: p, texterkennung };
  const da = async () => (await d.kern.repo.listePakete()).map((x) => x.id).sort();
  return { d, p, einst, setze, k, da };
}
const arten = async (k: NachholKontext) => (await nachholbar(k)).map((x) => x.art);

describe('Nachholen (#2487): was neu möglich ist', () => {
  it('nennt nur, was dazukam', () => {
    const vorgabe: Darf = { pakete: 'lokal', selbst: 'vorschlag' };
    assert.deepEqual(neuMoeglich(vorgabe, { pakete: 'netz', selbst: 'alles' }), ['netz', 'erledigen', 'holen', 'abrufen']);
    assert.deepEqual(neuMoeglich(vorgabe, { pakete: 'netz', selbst: 'vorschlag' }), ['netz']);
    assert.deepEqual(neuMoeglich({ pakete: 'keine', selbst: 'nichts' }, vorgabe), ['vorlagen', 'lokal', 'vorlegen']);
    assert.deepEqual(neuMoeglich({ pakete: 'keine', selbst: 'vorschlag' }, { pakete: 'keine', selbst: 'alles' }), ['erledigen']);
  });
  it('beim Senken und ohne Änderung nichts', () => {
    const alles: Darf = { pakete: 'netz', selbst: 'alles' };
    assert.deepEqual(neuMoeglich(alles, { pakete: 'lokal', selbst: 'vorschlag' }), []);
    assert.deepEqual(neuMoeglich(alles, alles), []);
  });
});

describe('Nachholen (#2487): was ansteht', () => {
  it('setzt fort, was wegen „Was Ablago darf“ angehalten war – nicht, was jemand von Hand angehalten hat', async () => {
    const x = await aufbau({ pakete: 'netz', selbst: 'vorschlag' });
    for (const id of ['dienst', 'helfer']) await x.p.installiere({ id, rechteBestaetigt: true }, ICH);
    await x.p.halteAn('dienst', ICH, 'darf', 'netz');
    await x.p.halteAn('helfer', ICH);
    await x.setze({ pakete: 'lokal', selbst: 'vorschlag' });
    assert.deepEqual(await nachholbar(x.k), [], 'noch nicht erlaubt');
    await x.setze({ pakete: 'netz', selbst: 'vorschlag' });
    assert.deepEqual(await nachholbar(x.k), [{ art: 'fortsetzen', anzahl: 1, namen: ['dienst'] }]);
    assert.deepEqual(await holeNach(x.k, 'fortsetzen', ICH), { anzahl: 1, nicht: [] });
    const angehalten = (await x.d.kern.repo.listePakete()).filter((p) => p.angehalten).map((p) => p.id);
    assert.deepEqual(angehalten, ['helfer']);
    assert.deepEqual(await nachholbar(x.k), []);
  });

  it('repariert ein Paket, dem ein Mappentyp fehlt', async () => {
    const x = await aufbau({ pakete: 'lokal', selbst: 'vorschlag' });
    const { typen } = await x.p.installiere({ id: 'vertraege' }, ICH);
    await x.d.kern.repo.loescheTyp(typen.vertrag);
    assert.deepEqual(await nachholbar(x.k), [{ art: 'reparieren', anzahl: 1, namen: ['vertraege'] }]);
    assert.deepEqual(await holeNach(x.k, 'reparieren', ICH), { anzahl: 1, nicht: [] });
    assert.deepEqual(await arten(x.k), []);
  });

  it('installiert empfohlene Pakete; was nicht geht, steht mit Grund da und hält die übrigen nicht auf', async () => {
    const x = await aufbau({ pakete: 'lokal', selbst: 'alles' });
    assert.deepEqual(await nachholbar(x.k), [{ art: 'pakete', anzahl: 2, namen: ['Texterkennung', 'Benachrichtigungen'] }]);
    // Die Texterkennung steht nicht in diesem Katalog.
    const erg = await holeNach(x.k, 'pakete', ICH);
    assert.equal(erg.anzahl, 1);
    assert.deepEqual(
      erg.nicht.map((n) => n.name),
      ['Texterkennung'],
    );
    assert.ok(erg.nicht[0].grund);
    assert.deepEqual(await x.da(), ['benachrichtigungen']);
  });

  it('installiert nichts, was jemand entfernt hat oder was Ablago nicht selbst holen darf', async () => {
    const x = await aufbau({ pakete: 'lokal', selbst: 'alles' });
    await x.p.installiere({ id: 'benachrichtigungen', rechteBestaetigt: true }, ICH);
    await x.p.entferne('benachrichtigungen', ICH);
    assert.deepEqual((await nachholbar(x.k))[0].namen, ['Texterkennung']);
    for (const [darf, bekannt] of [
      [{ pakete: 'lokal', selbst: 'vorschlag' }, true],
      [{ pakete: 'keine', selbst: 'alles' }, true],
      [{ pakete: 'lokal', selbst: 'alles' }, false],
    ] as Array<[Darf, boolean]>) {
      const y = await aufbau(darf, { bekannt });
      assert.deepEqual(await arten(y.k), []);
      assert.deepEqual(await holeNach(y.k, 'pakete', ICH), { anzahl: 0, nicht: [] });
      assert.deepEqual(await y.da(), []);
    }
  });

  it('startet gescheiterte Texterkennung neu', async () => {
    const x = await aufbau({ pakete: 'lokal', selbst: 'vorschlag' }, { ocrFehler: 3 });
    assert.deepEqual(await nachholbar(x.k), [{ art: 'texterkennung', anzahl: 3 }]);
    assert.deepEqual(await holeNach(x.k, 'texterkennung', ICH), { anzahl: 3, nicht: [] });
    assert.deepEqual(await nachholbar(x.k), []);
  });

  it('geht Neue Post durch – bei „Nichts von sich aus“ nicht', async () => {
    const x = await aufbau({ pakete: 'lokal', selbst: 'vorschlag' });
    await x.d.post.legePostAn({ betreff: 'Brief' }, { id: ICH.id, name: 'Lena Muster' });
    assert.deepEqual(await nachholbar(x.k), [{ art: 'post', anzahl: 1 }]);
    assert.deepEqual(await holeNach(x.k, 'post', ICH), { anzahl: 1, nicht: [] });
    await x.setze({ pakete: 'lokal', selbst: 'nichts' });
    assert.deepEqual(await nachholbar(x.k), []);
    assert.deepEqual(await holeNach(x.k, 'post', ICH), { anzahl: 0, nicht: [] });
  });
});
