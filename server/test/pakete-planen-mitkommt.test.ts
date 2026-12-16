/**
 * „Was mitkommt“ im selben Durchgang (#1998): Automatisierungen nennen Typen und Felder anderer Pakete mit ihrem Namen,
 * auch wenn diese erst mit demselben Durchgang kommen (Einrichtung, Sammeldatei, Abhängigkeiten) – wie Haushalt, das an
 * die Hauptfälligkeit eines Vertrags aus dem Paket Verträge erinnert. Gemeinsames in hilfe-pakete-planen.ts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dms, katalog, katalogVersion, lies, manifest, plane } from './hilfe-pakete-planen';

const VERTRAEGE = {
  'manifest.yaml': manifest('vertraege', 'Verträge', '1.0.0', 'inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n'),
  'inhalt/mappentypen.yaml': `- schluessel: vertrag
  name: Vertrag
  felder:
    - { key: hauptfaelligkeit, label: Hauptfälligkeit, typ: datum }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [hauptfaelligkeit] }
`,
};
const HAUSHALT = {
  'manifest.yaml': manifest(
    'haushalt',
    'Haushalt',
    '1.0.0',
    'inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  automatisierungen: inhalt/automatisierungen.yaml\n',
  ),
  'inhalt/mappentypen.yaml': `- schluessel: notiz
  name: Notiz
  felder:
    - { key: text, label: Text, typ: text }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [text] }
`,
  'inhalt/automatisierungen.yaml': `- schluessel: hauptfaelligkeit
  name: Hauptfälligkeit einer Versicherung
  wenn: { art: datum, typ: "vertraege:vertrag", feld: hauptfaelligkeit, vorlauf: 6, einheit: wochen, uhrzeit: "07:00" }
  dann:
    - { art: aufgabe, als: aufgabe, empfaenger: [{ art: ersteller }], text: "Hauptfälligkeit {datum}" }
`,
};

type Wenn = { typ?: string; feld?: string };
const wenn = (v: unknown) => (v as { mitkommt: { automatisierungen: Array<{ wenn: Wenn }> } }).mitkommt.automatisierungen[0]!.wenn;

describe('Was mitkommt im selben Durchgang (#1998)', () => {
  const x = dms();

  it('Haushalt mit Verträgen im selben Durchgang: Typ und Feld mit Namen', async () => {
    const v = await plane(x, HAUSHALT, undefined, undefined, {}, {}, { ablauf: true, mit: [lies(VERTRAEGE), lies(HAUSHALT)] });
    assert.deepEqual([wenn(v).typ, wenn(v).feld], ['Vertrag', 'Hauptfälligkeit']);
  });

  it('nur im Katalog: der Typname von dort, das Feld bleibt beim Schlüssel', async () => {
    const k = katalog([
      {
        id: 'vertraege',
        name: 'Verträge',
        versionen: [
          katalogVersion('1.0.0', { inhalt: { mappentypen: [{ schluessel: 'vertrag', name: 'Vertrag' }], sichten: [], beispiele: 0 } }),
        ],
      },
    ]);
    const v = await plane(x, HAUSHALT, undefined, k);
    assert.deepEqual([wenn(v).typ, wenn(v).feld], ['Vertrag', 'hauptfaelligkeit']);
  });

  it('weder da noch im Durchgang noch im Katalog: der Schlüssel wie bisher', async () => {
    const v = await plane(x, HAUSHALT);
    assert.deepEqual([wenn(v).typ, wenn(v).feld], ['vertrag', 'hauptfaelligkeit']);
  });
});
