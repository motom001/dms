/**
 * Belege als ZIP (#2005, Kern-Dialog `dms:belege-zip`): Schreibweise im Manifest samt Übersetzungen, Angebot in der
 * Sprache der Person, ZIP mit Ordnern je Mappentyp, `uebersicht.csv` und `uebersicht.pdf` (Datum, Aussteller, Art,
 * Betrag), Archivfassung gewählt, Recht E an der Mappe und je Beleg (ausgelassen gezählt), Historie und Lauf zu Ende.
 * Wie das Paket Finanzen mit „Für die Steuer herunterladen“ am Steuerjahr. Namen und Beträge sind erfunden.
 */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { describe, it } from 'node:test';
import type { AktionsSchritt } from '../../shared/src/paketaktionen';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { Tresor } from '../src/geheimnisse/tresor';
import { Fachfehler } from '../src/grundlagen/fehler';
import { routen, type Anfrage, type Datei } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { liesZip, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { liesMappenaktionen } from '../src/paketaktionen';
import { speicherRepo } from '../src/repo/speicher';
import { mitSprache } from '../src/sprache/sprache';
import { pdfAus } from './hilfen-einfach-pdf';

const fehler = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;

const TYPEN = `- schluessel: organisation
  name: Organisation
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text, pflicht: true, maxLen: 80 }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }
- schluessel: steuerjahr
  name: Steuerjahr
  mehrzahl: Steuerjahre
  titelVorlage: "Steuerjahr {jahr}"
  felder:
    - { key: jahr, label: Jahr, typ: text, pflicht: true, maxLen: 4 }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [jahr] }
    - { key: belege, name: Belege, art: verknuepfungen }
    - { key: dokumente, name: Dokumente, art: dokumente }
- schluessel: steuernachweis
  name: Steuernachweis
  mehrzahl: Steuernachweise
  beschriftungen: { en: { name: "Tax certificate", mehrzahl: "Tax certificates" } }
  titelVorlage: "{art} {steuerjahr}"
  felder:
    - { key: art, label: Art, typ: auswahl, optionen: [Lohnsteuerbescheinigung, Spendenquittung] }
    - { key: steuerjahr, label: Steuerjahr, typ: referenz, ziel: steuerjahr }
    - { key: von, label: Ausgestellt von, typ: referenz, ziel: organisation }
    - { key: beginn, label: Zeitraum von, typ: datum }
    - { key: ausgestellt_am, label: Ausgestellt am, typ: datum }
    - { key: bruttolohn, label: Bruttoarbeitslohn, typ: betrag }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [art, steuerjahr, von, beginn, ausgestellt_am, bruttolohn] }
    - { key: dokumente, name: Dokumente, art: dokumente }
- schluessel: rechnung
  name: Rechnung
  mehrzahl: Rechnungen
  titelVorlage: "Rechnung {nummer}"
  felder:
    - { key: nummer, label: Nummer, typ: text, pflicht: true, maxLen: 20 }
    - { key: datum, label: Datum, typ: datum }
    - { key: von, label: Rechnungssteller, typ: referenz, ziel: organisation }
    - { key: betrag, label: Betrag, typ: betrag }
    - { key: steuerjahr, label: Steuerjahr, typ: referenz, ziel: steuerjahr }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [nummer, datum, von, betrag, steuerjahr] }
    - { key: dokumente, name: Dokumente, art: dokumente }
`;
const MANIFEST = `schema: 1
id: finanzen
name: Finanzen
version: 1.0.0
beschreibung: Test.
autor: { name: Test, github: test }
lizenz: MIT
dms: ">=0.242.0"
inhalt:
  mappentypen: inhalt/mappentypen.yaml
mappenaktionen:
  - schluessel: steuer_zip
    name: Für die Steuer herunterladen
    beschreibung: Alle Belege mit Übersicht als ZIP
    mappentypen: [steuerjahr]
    rechte: [herausgeben]
    dialog: dms:belege-zip
    beschriftungen: { en: { name: "Download for your taxes", beschreibung: "All receipts with an overview as a ZIP" } }
`;

async function aufbau() {
  const repo = speicherRepo();
  const tresor = new Tresor(speicherEinstellungen(), join(await mkdtemp(join(tmpdir(), 'dms-belege-')), 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen(), tresor });
  const konten = new Konten(speicherKontoRepo(), null, 'http://localhost', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' });
  const anna = (await konten.legeBenutzerAn({ email: 'anna@example.org', name: 'Anna' }, admin.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const p = new Paketverwaltung(d, {
    version: () => '0.242.0',
    abruf: async (u) => {
      throw new Error(`404 ${u}`);
    },
    katalogUrl: 'https://katalog.test/katalog.json',
  });
  const ICH = { id: admin.id, email: 'admin@example.org' };
  const archiv = zipPuffer([
    { name: 'manifest.yaml', daten: Buffer.from(MANIFEST) },
    { name: 'inhalt/mappentypen.yaml', daten: Buffer.from(TYPEN) },
  ]);
  const h = await p.hochladen(archiv, ICH);
  const v = await p.installiere({ upload: h.upload, bestaetigt: true, rechteBestaetigt: true }, ICH);
  const typ = v.typen as Record<string, string>;
  // Recht E über eine Ansicht je Typ (#723).
  for (const [k, id] of Object.entries(typ)) await d.sichtenVerwaltung.legeSichtAn({ name: k, typen: [id], bedingungen: [] });
  const neu = async (t: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId: typ[t], werte }, admin.id);
  const org = await neu('organisation', { name: 'Beispiel GmbH' });
  const verein = await neu('organisation', { name: 'Musterverein e. V.' });
  const jahr = await neu('steuerjahr', { jahr: '2025' });
  const anderes = await neu('steuerjahr', { jahr: '2024' });
  const lohn = await neu('steuernachweis', {
    art: 'Lohnsteuerbescheinigung',
    steuerjahr: jahr.id,
    von: org.id,
    beginn: '2025-01-01',
    ausgestellt_am: '2026-02-10',
    bruttolohn: { betrag: 42000, waehrung: 'EUR' },
  });
  const spende = await neu('steuernachweis', { art: 'Spendenquittung', steuerjahr: jahr.id, von: verein.id });
  const rechnung = await neu('rechnung', {
    nummer: 'R-17',
    datum: '2025-06-30',
    von: org.id,
    betrag: { betrag: 119.5, waehrung: 'EUR' },
    steuerjahr: jahr.id,
  });
  const alt = await neu('rechnung', { nummer: 'R-03', steuerjahr: anderes.id });
  const lade = (m: { id: string }, name: string) =>
    d.dokumente.ladeHoch(m.id, { register: 'dokumente', name, typ: 'application/pdf' }, pdfAus([{ text: name }]), admin.id);
  await lade(lohn, 'scan_0001.pdf');
  await lade(rechnung, 'rechnung.pdf');
  await lade(rechnung, 'zahlungsbeleg.pdf');
  await lade(alt, 'alt.pdf');
  const tabelle = routen(d, konten, { tresor });
  const ich = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
  const rufe = async (b: { id: string }, m: string, pfad: string, x: Partial<Anfrage> = {}) => {
    const r = tabelle.find((y) => y.methode === m && y.pfad === pfad);
    assert.ok(r, `${m} ${pfad}`);
    return r!.handler({ body: {}, params: {}, query: {}, ip: '1', ...x, benutzer: await ich(b.id) } as Anfrage);
  };
  const starte = async (b: { id: string }, mappeId: string) =>
    (
      await rufe(b, 'POST', '/api/mappen/:id/paketaktionen/:paket/:aktion', {
        params: { id: mappeId, paket: 'finanzen', aktion: 'steuer_zip' },
      })
    ).body as AktionsSchritt;
  const zip = async (b: { id: string }, lauf: string) => {
    const f = ((await rufe(b, 'POST', '/api/paketaktionen/laeufe/:lauf/belege-zip', { params: { lauf } })) as { datei: Datei }).datei;
    const inhalt = Buffer.isBuffer(f.inhalt) ? f.inhalt : Buffer.concat((await (f.inhalt as Readable).toArray()) as Buffer[]);
    assert.equal(inhalt.length, f.groesse, 'Content-Length stimmt');
    return { ...f, dateien: liesZip(inhalt) };
  };
  return { d, admin, anna, typ, jahr, anderes, lohn, spende, rechnung, alt, rufe, starte, zip };
}

describe('Belege als ZIP (#2005): Schreibweise im Manifest', () => {
  it('dms:belege-zip braucht herausgeben (dazu höchstens lesen); Übersetzungen werden gelesen', () => {
    const a = { schluessel: 'a', name: 'A', mappentypen: ['steuerjahr'], dialog: 'dms:belege-zip' };
    assert.deepEqual(liesMappenaktionen([{ ...a, rechte: ['lesen', 'herausgeben'] }], { hatCode: false }).fehler, []);
    for (const rechte of [['lesen'], ['herausgeben', 'aendern']])
      assert.match(
        liesMappenaktionen([{ ...a, rechte }], { hatCode: false }).fehler.join(),
        /dms:belege-zip braucht das Recht herausgeben/,
      );
    const b = liesMappenaktionen(
      [{ ...a, rechte: ['herausgeben'], beschriftungen: { en: { name: 'B', grund: ' ' }, x1: { name: 'C' } } }],
      {
        hatCode: false,
      },
    );
    assert.deepEqual(b.aktionen[0].beschriftungen, { en: { name: 'B' } });
    assert.match(b.fehler.join(), /„x1“ ist keine Sprache/);
  });
});

describe('Belege als ZIP (#2005): „Für die Steuer herunterladen“ am Steuerjahr', () => {
  it('Angebot in der Sprache der Person; ZIP mit Ordnern je Art, Übersicht als CSV und PDF; Historie; Lauf zu Ende', async () => {
    const t = await aufbau();
    const angebot = async () =>
      (
        (await t.rufe(t.admin, 'GET', '/api/mappen/:id/paketaktionen', { params: { id: t.jahr.id } })).body as {
          aktionen: Array<{ name: string }>;
        }
      ).aktionen;
    assert.deepEqual(
      (await angebot()).map((a) => a.name),
      ['Für die Steuer herunterladen'],
    );
    assert.deepEqual(
      (await mitSprache('en', angebot)).map((a) => a.name),
      ['Download for your taxes'],
    );
    // Nur am Steuerjahr, nicht an den Belegen.
    assert.deepEqual(
      ((await t.rufe(t.admin, 'GET', '/api/mappen/:id/paketaktionen', { params: { id: t.rechnung.id } })).body as { aktionen: unknown[] })
        .aktionen,
      [],
    );
    // Archivfassung, wo es eine gibt: der Export fragt nach „archiv“.
    const fassungen: unknown[] = [];
    const wahl = t.d.ausgang.archivWahl.bind(t.d.ausgang);
    t.d.ausgang.archivWahl = (f: unknown) => (fassungen.push(f), wahl(f));

    const s = await t.starte(t.admin, t.jahr.id);
    assert.ok('kern' in s && s.kern === 'dms:belege-zip');
    const z = await t.zip(t.admin, s.lauf);
    assert.deepEqual(fassungen, ['archiv']);
    assert.equal(z.name, 'Steuerjahr 2025.zip');
    assert.equal(z.anzeigen, false);
    assert.equal(z.koepfe?.['x-dms-ausgelassen'], '0');
    assert.deepEqual([...z.dateien.keys()].sort(), [
      'Rechnungen/Rechnung R-17 – rechnung.pdf',
      'Rechnungen/Rechnung R-17 – zahlungsbeleg.pdf',
      'Steuernachweise/Lohnsteuerbescheinigung Steuerjahr 2025.pdf',
      'uebersicht.csv',
      'uebersicht.pdf',
    ]);
    assert.equal(z.dateien.get('uebersicht.pdf')!.subarray(0, 5).toString(), '%PDF-');
    const [kopf, ...zeilen] = z.dateien.get('uebersicht.csv')!.toString('utf8').replace('﻿', '').trim().split('\r\n');
    assert.equal(kopf, 'Datum;Aussteller;Art;Betrag;Mappe;Dateien im ZIP');
    assert.equal(zeilen.length, 3);
    // Reihenfolge nach Ordner; Datum aus „datum“ bzw. „ausgestellt_am“ vor „beginn“, Betrag auch aus dem Bruttoarbeitslohn.
    assert.match(zeilen[0], /^30\.06\.2025;Beispiel GmbH;Rechnung;119,50\s€;Rechnung R-17;/);
    assert.match(zeilen[1], /^10\.02\.2026;Beispiel GmbH;Steuernachweis: Lohnsteuerbescheinigung;42\.000,00\s€;/);
    assert.match(zeilen[2], /^;Musterverein e\. V\.;Steuernachweis: Spendenquittung;;Spendenquittung Steuerjahr 2025;ohne Dokument$/);
    assert.doesNotMatch(zeilen.join('\n'), /R-03/);
    // Historie: am Steuerjahr die Aktion mit Person und Paket, an der Rechnung das Herunterladen.
    const e = (await t.d.mappenHistorie.historie(t.jahr.id)).find((x) => x.art === 'paketaktion');
    assert.equal(e?.benutzerId, t.admin.id);
    assert.equal(e?.daten.paket, 'finanzen');
    assert.equal(e?.daten.datei, 'Steuerjahr 2025.zip');
    assert.match(String(e?.daten.ergebnis), /3 Belege/);
    const abruf = (await t.d.mappenHistorie.historie(t.rechnung.id)).find((x) => (x.daten as { fassung?: string }).fassung === 'export');
    assert.ok(abruf);
    assert.deepEqual((abruf.daten as { dokumente?: string[] }).dokumente?.sort(), ['rechnung.pdf', 'zahlungsbeleg.pdf']);
    // Der Lauf ist zu Ende.
    await assert.rejects(t.zip(t.admin, s.lauf), fehler(404));
  });

  it('Recht E: Belege ohne Export fehlen und werden gezählt; ohne E an der Mappe keine Aktion; ohne Belege 422', async () => {
    const t = await aufbau();
    // Anna darf Rechnungen nicht exportieren: über keine Ansicht mit E.
    for (const s of await t.d.sichtenVerwaltung.listeSichten())
      if (s.typen.includes(t.typ.rechnung))
        await t.d.sichtenVerwaltung.aendereSicht(s.id, {
          ...s,
          berechtigungen: {
            grund: { R: true, C: true, E: true },
            regeln: [
              { id: 'e', name: 'kein Export', wenn: [{ art: 'benutzer', benutzer: [t.anna.id] }], dann: { E: 'entziehen' }, stopp: false },
            ],
          },
        });
    const s = await t.starte(t.anna, t.jahr.id);
    const z = await t.zip(t.anna, s.lauf);
    assert.equal(z.koepfe?.['x-dms-ausgelassen'], '1');
    assert.ok(![...z.dateien.keys()].some((n) => n.startsWith('Rechnungen/')));
    assert.doesNotMatch(z.dateien.get('uebersicht.csv')!.toString('utf8'), /R-17/);
    // Ein Lauf gehört nur der Person, die ihn gestartet hat.
    const fremd = await t.starte(t.admin, t.jahr.id);
    await assert.rejects(t.zip(t.anna, fremd.lauf), fehler(404));
    // Das Steuerjahr 2024 hat nur eine Rechnung – für Anna bleibt nichts.
    await assert.rejects(t.zip(t.anna, (await t.starte(t.anna, t.anderes.id)).lauf), fehler(422));
    // Ohne E am Steuerjahr selbst: keine Aktion im Menü, Start 403.
    for (const x of await t.d.sichtenVerwaltung.listeSichten())
      await t.d.sichtenVerwaltung.aendereSicht(x.id, {
        ...x,
        berechtigungen: {
          grund: { R: true, C: true, E: true },
          regeln: [
            { id: 'e', name: 'kein Export', wenn: [{ art: 'benutzer', benutzer: [t.anna.id] }], dann: { E: 'entziehen' }, stopp: false },
          ],
        },
      });
    const menue = (await t.rufe(t.anna, 'GET', '/api/mappen/:id/paketaktionen', { params: { id: t.jahr.id } })).body as {
      aktionen: unknown[];
    };
    assert.deepEqual(menue.aktionen, []);
    await assert.rejects(t.starte(t.anna, t.jahr.id), fehler(403));
  });
});
