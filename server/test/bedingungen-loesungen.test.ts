/**
 * Bedingungen, die nicht passen (#2386): Lösungsweg je Ursache, eindeutige Fälle umschreiben – im Editor per Knopf, bei
 * Paketen und beim Start von selbst; eine sonst unveränderte Paketansicht gilt danach weiter als unverändert.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bedingungsLoesung, berichtigteBedingung, type Bedingung } from '../../shared/src/sichten';
import type { Feld, Mappentyp } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { berichtigeSichtBedingungen, sichtPruefwert, sichtZustand } from '../src/pakete/index';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';

const typ = (id: string, name: string, felder: Array<Partial<Feld>>) => ({ id, name, felder, register: [] }) as unknown as Mappentyp;
const befund = typ('b', 'Befund', [
  { key: 'wichtig', label: 'Wichtig', typ: 'janein' },
  { key: 'status', label: 'Status', typ: 'auswahl', optionen: ['aktuell', 'abgelöst'] },
  { key: 'name', label: 'Name', typ: 'text' },
  { key: 'pin', label: 'PIN', typ: 'passwort' },
]);
const therapie = typ('t', 'Therapie', [{ key: 'name', label: 'Name', typ: 'text' }]);
const feld = (key: string, op: string, wert?: unknown) =>
  ({ art: 'feld', feld: key, op, ...(wert === undefined ? {} : { wert: { art: 'fest', wert } }) }) as Bedingung;

describe('Bedingungen mit Lösungsweg (#2386)', () => {
  it('schreibt nur um, was eindeutig ist', () => {
    const neu = (b: Bedingung) => berichtigteBedingung(b, [befund]);
    assert.deepEqual(neu(feld('wichtig', 'gleich', true)), feld('wichtig', 'ja'));
    assert.deepEqual(neu(feld('wichtig', 'gleich', 'false')), feld('wichtig', 'nein'));
    assert.deepEqual(neu(feld('status', 'gleich', 'aktuell')), feld('status', 'einerVon', ['aktuell']));
    assert.deepEqual(neu(feld('name', 'einerVon', ['Strom'])), feld('name', 'gleich', 'Strom'));
    assert.equal(neu(feld('wichtig', 'gleich', 'vielleicht')), null);
    assert.equal(neu(feld('status', 'gleich', 'gibt es nicht')), null);
    assert.equal(neu(feld('name', 'einerVon', ['Strom', 'Gas'])), null);
    assert.equal(neu(feld('weg', 'gleich', true)), null);
    assert.equal(neu(feld('wichtig', 'ja')), null, 'passt schon');
  });

  it('nennt je Ursache Grund und Lösungsweg', () => {
    const weg = (b: Bedingung, typen = [befund]) => bedingungsLoesung(b, typen) ?? '';
    assert.equal(bedingungsLoesung(feld('wichtig', 'ja'), [befund]), null);
    assert.match(weg(feld('wichtig', 'gleich', true)), /Art „Ja\/Nein“.*„ja“, „nein“/);
    assert.match(weg(feld('weg', 'ja')), /gelöscht oder umbenannt/);
    assert.match(weg(feld('wichtig', 'ja'), [befund, therapie]), /Bei „Therapie“ fehlt es/);
    assert.match(weg(feld('pin', 'gleich', '1')), /Art „Passwort“ lassen sich in Ansichten nicht abfragen/);
    assert.match(weg(feld('name', 'gleich')), /Trag den Wert ein/);
    assert.match(weg({ art: 'dokumente', register: 'weg', vergleich: 'gleich', anzahl: 0 }), /Register wurde gelöscht/);
    assert.match(weg({ art: 'frist', feld: null, tage: 30 }), /Erinnerung ein/);
  });
});

const ICH = { id: '00000000-0000-4000-8000-0000000000ab', email: 'admin@example.org' };
const paket = (version: string, bedingung: string) =>
  zipPuffer(
    Object.entries({
      'manifest.yaml': `schema: 1\nid: befunde\nname: Befunde\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Lena Beispiel, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.230.0"\nherausgeber: org.example\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n`,
      'inhalt/mappentypen.yaml':
        '- schluessel: befund\n  name: Befund\n  titelVorlage: "{name}"\n  felder:\n    - { key: name, label: Name, typ: text }\n    - { key: wichtig, label: Wichtig, typ: janein }\n  register:\n    - { key: allgemein, name: Allgemein, art: felder, felder: [name, wichtig] }\n',
      'inhalt/sichten.yaml': `- { schluessel: wichtige, name: Wichtige, typen: [befund], bedingungen: [${bedingung}] }\n`,
    }).map(([name, inhalt]) => ({ name, daten: Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );
const FALSCH = '{ feld: wichtig, operator: gleich, wert: true }';
const RICHTIG = '{ feld: wichtig, operator: ja }';

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const p = new Paketverwaltung(d, {
    version: () => '0.356.0',
    katalogUrl: 'https://katalog.test/katalog.json',
    abruf: async () => {
      throw new Error('ohne Netz');
    },
    dienstkonto: async () => '00000000-0000-4000-8000-0000000000de',
  });
  const hoch = (version: string, bedingung: string) => p.hochladen(paket(version, bedingung), ICH);
  const installiere = async (version: string, bedingung: string) =>
    p.installiere({ upload: (await hoch(version, bedingung)).upload, bestaetigt: true }, ICH);
  const sicht = async () => (await d.sichtenVerwaltung.listeSichten()).find((x) => x.name === 'Wichtige')!;
  const eintrag = async () => (await p.installierte()).find((x) => x.id === 'befunde')!;
  return { d, hoch, installiere, sicht, eintrag };
}

describe('Eindeutig falsche Bedingungen aus Paketen (#2386)', () => {
  it('die Installation legt die Ansicht berichtigt an, und sie filtert', async () => {
    const x = await aufbau();
    await x.installiere('1.0.0', FALSCH);
    const s = await x.sicht();
    assert.deepEqual(s.bedingungen, [feld('wichtig', 'ja')]);
    await x.d.mappen.legeMappeAn({ typId: s.typen[0], werte: { name: 'A', wichtig: true } });
    await x.d.mappen.legeMappeAn({ typId: s.typen[0], werte: { name: 'B', wichtig: false } });
    const seite = await x.d.sichten.seite({ id: ICH.id, rolle: 'admin' } as never, { sicht: s.id, anzahl: 50 });
    assert.deepEqual(
      seite.mappen.map((m) => m.titel),
      ['A'],
    );
  });

  /** Stand vor #2386: Ansicht und Prüfwert mit der falschen Bedingung. */
  async function altbestand() {
    const x = await aufbau();
    await x.installiere('1.0.0', FALSCH);
    const s = await x.sicht();
    const alt = await x.d.kern.repo.aendereSicht(s.id, { ...s, bedingungen: [feld('wichtig', 'gleich', true)] });
    const p = structuredClone(await x.eintrag());
    p.sichtStand!.wichtige.stand = sichtPruefwert(alt);
    await x.d.kern.repo.speicherePaket(p);
    return x;
  }

  it('beim Start berichtigt, einmal; danach gilt die Ansicht weiter als unverändert', async () => {
    const x = await altbestand();
    assert.deepEqual(await berichtigeSichtBedingungen(x.d.kern), ['Wichtige']);
    const s = await x.sicht();
    assert.deepEqual(s.bedingungen, [feld('wichtig', 'ja')]);
    const stand = (await x.eintrag()).sichtStand!.wichtige;
    assert.equal(sichtZustand({ stand, fassung: 'neu', jetzt: s }), 'aktualisiert');
    assert.deepEqual(await berichtigeSichtBedingungen(x.d.kern), []);
  });

  it('von Hand so berichtigt wie im neuen Paket: kein Hinweis „geändert“; anders geändert: bleibt', async () => {
    const x = await altbestand();
    const s = await x.sicht();
    await x.d.sichtenVerwaltung.aendereSicht(s.id, { ...s, bedingungen: [feld('wichtig', 'ja')] });
    assert.equal((await x.hoch('1.0.1', RICHTIG)).vorschau.sichten[0].zustand, 'aktualisiert');
    await x.d.sichtenVerwaltung.aendereSicht(s.id, { ...s, bedingungen: [feld('wichtig', 'nein')] });
    assert.equal((await x.hoch('1.0.1', RICHTIG)).vorschau.sichten[0].zustand, 'geaendert');
  });
});
