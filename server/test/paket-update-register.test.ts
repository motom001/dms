/** Neue Register beim Paket-Update an ihrer Stelle (#1719), nicht mehr am Ende. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { fuegeRegisterEin, Paketverwaltung } from '../src/pakete/verwaltung';
import { speicherRepo } from '../src/repo/speicher';

const r = (...keys: string[]) => keys.map((key) => ({ key }));
const keys = (x: { key: string }[]) => x.map((y) => y.key);

it('Fahrzeuge 2.9.0: „Technische Daten“ landet hinter „Allgemein“, nicht hinter „Historie“', () => {
  const paket = r('allgemein', 'technik', 'dokumente', 'verknuepfungen', 'historie');
  assert.deepEqual(keys(fuegeRegisterEin(r('allgemein', 'dokumente', 'verknuepfungen', 'historie'), paket, r('technik'))), keys(paket));
});

it('selbst umgestellte Reihenfolge bleibt; Vorgänger fehlt → weiter vorn suchen, sonst ans Ende', () => {
  const paket = r('a', 'b', 'neu1', 'c', 'neu2');
  // Verwaltung hat c vor a gestellt und b entfernt.
  assert.deepEqual(keys(fuegeRegisterEin(r('c', 'a', 'eigen'), paket, r('neu1', 'neu2'))), ['c', 'neu2', 'a', 'neu1', 'eigen']);
  assert.deepEqual(keys(fuegeRegisterEin(r('x'), r('neu', 'x'), r('neu'))), ['x', 'neu'], 'ohne Vorgänger im Paket ans Ende');
  assert.deepEqual(keys(fuegeRegisterEin(r('a'), r('a'), r('a'))), ['a'], 'vorhandenes nicht doppelt');
});

it('mehrere neue hintereinander behalten ihre Reihenfolge', () => {
  assert.deepEqual(keys(fuegeRegisterEin(r('a', 'z'), r('a', 'n1', 'n2', 'z'), r('n1', 'n2'))), ['a', 'n1', 'n2', 'z']);
});

/**
 * Register, die das Paket nicht mehr mitbringt (Folge #1719, Entscheidung 3.12.2026): Die Vorschau bietet sie zum
 * Entfernen an (Haken aus). Ohne Haken bleiben sie und gehören danach der Verwaltung; mit Haken gehen sie weg, ihre
 * übrigen Felder rücken ins erste Feldregister.
 */
describe('Paket-Update: weggefallene Register auf Wunsch entfernen (Folge #1719)', () => {
  const ICH = { id: '00000000-0000-4000-8000-0000000000ab', email: 'admin@example.org' };
  const manifest = (version: string) =>
    `schema: 1\nid: haushalt\nname: Haushalt\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Lena Beispiel, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.230.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n`;
  const paket = (version: string, typ: string[]) => ({
    'manifest.yaml': manifest(version),
    'inhalt/mappentypen.yaml': ['- schluessel: geraet', '  name: Gerät', '  titelVorlage: "{name}"', ...typ, ''].join('\n'),
  });
  /** 1.0.0: „Allgemein“ mit dem Namen, „Garantie“ mit Händler und Kaufbeleg. */
  const V1 = paket('1.0.0', [
    '  felder:',
    '    - { key: name, label: Name, typ: text }',
    '    - { key: haendler, label: Händler, typ: text }',
    '    - { key: beleg, label: Kaufbeleg, typ: text }',
    '  register:',
    '    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }',
    '    - { key: garantie, name: Garantie, art: felder, felder: [haendler, beleg] }',
  ]);
  /** 2.0.0: kein Register „Garantie“ mehr, „Kaufbeleg“ entfällt, „Händler“ bleibt als Feld. */
  const V2 = paket('2.0.0', [
    '  felder:',
    '    - { key: name, label: Name, typ: text }',
    '    - { key: haendler, label: Händler, typ: text }',
    '  register:',
    '    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }',
  ]);
  const zip = (d: Record<string, string>) =>
    zipPuffer(
      Object.entries(d).map(([name, inhalt]) => ({ name, daten: Buffer.from(inhalt) })),
      new Date('2026-01-01T12:00:00Z'),
    );

  async function aufbau() {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const p = new Paketverwaltung(d, {
      version: () => '0.330.0',
      katalogUrl: 'https://katalog.test/katalog.json',
      abruf: async () => {
        throw new Error('ohne Netz');
      },
      dienstkonto: async () => '00000000-0000-4000-8000-0000000000de',
    });
    const hoch = (dateien: Record<string, string>) => p.hochladen(zip(dateien), ICH);
    await p.installiere({ upload: (await hoch(V1)).upload, bestaetigt: true }, ICH);
    const typ = async () => (await d.mappentypen.listeTypen()).find((x) => x.schluessel === 'haushalt:geraet')!;
    const felderJeRegister = async () =>
      Object.fromEntries((await typ()).register.filter((r) => r.art === 'felder').map((r) => [r.key, r.felder]));
    return { p, hoch, typ, felderJeRegister };
  }

  it('Vorschau nennt das Register mit den Feldern, die umziehen; ohne Haken bleibt es und wird nicht wieder angeboten', async () => {
    const x = await aufbau();
    const { vorschau, upload } = await x.hoch(V2);
    assert.deepEqual(vorschau.typen[0].registerEntfaellt, [
      { teil: 'geraet/register:garantie', key: 'garantie', name: 'Garantie', felder: ['Händler'] },
    ]);
    await x.p.installiere({ upload, bestaetigt: true }, ICH);
    assert.deepEqual(await x.felderJeRegister(), { allgemein: ['name'], garantie: ['haendler'] }, 'Register bleibt, „Kaufbeleg“ ist weg');
    const nochmal = await x.hoch(V2);
    assert.equal(nochmal.vorschau.typen[0].registerEntfaellt, undefined, 'gehört jetzt der Verwaltung');
  });

  it('mit Haken: Register weg, „Händler“ rückt ans Ende von „Allgemein“', async () => {
    const x = await aufbau();
    const { upload } = await x.hoch(V2);
    await x.p.installiere({ upload, bestaetigt: true, typTeileErsetzen: ['geraet/register:garantie'] }, ICH);
    assert.deepEqual(await x.felderJeRegister(), { allgemein: ['name', 'haendler'] });
    assert.ok(!(await x.typ()).register.some((r) => r.key === 'garantie'));
  });
});
