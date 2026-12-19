/**
 * Notfall-Übersicht an der Person (#2279, dms-registry #372): `inhalt.notfall` lesen und streng prüfen (echter Installer
 * wie `pakete-pruefen`), am installierten Paket speichern; die Seite „Im Notfall“ sammelt, was auf die Person zeigt und
 * noch gilt – nur Lesbares, von den übrigen Mappen nur die Anzahl –, dazu Telefon und E-Mail unter „Wen anrufen“. Ein
 * Menüpunkt erscheint nur an Mappen, auf die ein Personenfeld zeigen kann. Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { ALLES } from '../../shared/src/rechte';
import { DMS_NOTFALL_AB, pruefeNotfall, zeigtNotfall } from '../../shared/src/notfalluebersicht';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { pruefePakete } from '../src/pakete/paketpruefung';
import { speicherRepo } from '../src/repo/speicher';
import { routen } from '../src/http/routen';
import { imModus } from './hilfen';

const tmp = mkdtempSync(join(tmpdir(), 'notfall-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

function ordner(name: string, dateien: Record<string, string>): string {
  const pfad = join(tmp, name);
  for (const [n, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(pfad, n)), { recursive: true });
    writeFileSync(join(pfad, n), inhalt);
  }
  return pfad;
}

const TYPEN = `- schluessel: kontakt
  name: Kontakt
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text, pflicht: true }
    - { key: telefon, label: Telefon, typ: text, format: telefon }
    - { key: email, label: E-Mail, typ: text, format: email }
    - { key: notiz, label: Notiz, typ: text }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name, telefon, email, notiz] }
- schluessel: ort
  name: Ort
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text, pflicht: true }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }
- schluessel: verfuegung
  name: Verfügung
  mehrzahl: Verfügungen
  titelVorlage: "{art} – {fuer}"
  felder:
    - { key: art, label: Art, typ: auswahl, pflicht: true, optionen: [Patientenverfügung, Testament, Sonstiges] }
    - { key: fuer, label: Für, typ: referenz, ziel: kontakt, mehrfach: true, pflicht: true }
    - { key: verbleib, label: Verbleib Original, typ: referenz, ziel: ort }
    - { key: kennt_ort, label: Kennt den Ort, typ: referenz, ziel: kontakt, mehrfach: true }
    - { key: aufgehoben_am, label: Aufgehoben am, typ: datum }
    - { key: privat, label: Privat, typ: janein }
    - { key: kennwort, label: Kennwort, typ: passwort }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [art, fuer, verbleib, kennt_ort, aufgehoben_am, privat, kennwort] }
`;
const NOTFALL = `- typ: verfuegung
  person: [fuer]
  felder: [art, verbleib, kennt_ort]
  kontakte: [kennt_ort]
  ohne: [aufgehoben_am]
  nur: { feld: art, werte: [Patientenverfügung, Testament] }
  hinweis: "Muster beim [Ministerium](https://www.example.org/muster). Keine Rechtsberatung."
  beschriftungen: { en: { hinweis: "Templates at the [ministry](https://www.example.org/muster). No legal advice." } }
`;
const manifest = (version: string, notfall: boolean) =>
  `schema: 1\nid: vorsorge\nname: Vorsorge\nversion: ${version}\nbeschreibung: Verfügungen.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=${DMS_NOTFALL_AB}"\n` +
  `inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n${notfall ? '  notfall: inhalt/notfall.yaml\n' : ''}`;

async function aufbau() {
  const repo = speicherRepo();
  const o = ordner('gut', { 'manifest.yaml': manifest('1.0.0', true), 'inhalt/mappentypen.yaml': TYPEN, 'inhalt/notfall.yaml': NOTFALL });
  const [erg] = await pruefePakete([o], { version: DMS_NOTFALL_AB, repo });
  assert.deepEqual([erg.ok, erg.gruende], [true, []]);
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' });
  const lena = (await konten.legeBenutzerAn({ email: 'lena@example.org', name: 'Lena' }, admin.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const ich = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
  const zg = async (b: { id: string }) => d.rechtepruefung.zugriff(b.id === admin.id ? imModus(await ich(b.id)) : await ich(b.id));
  const typen = await repo.listeTypen();
  const typ = (k: string) => typen.find((x) => x.schluessel === `vorsorge:${k}`)!;
  const tabelle = routen(d, konten, {});
  const rufe = async (b: { id: string }, p: string, params: Record<string, string>) =>
    tabelle
      .find((r) => r.methode === 'GET' && r.pfad === p)!
      .handler({ body: {}, params, query: {}, ip: '1', benutzer: b.id === admin.id ? imModus(await ich(b.id)) : await ich(b.id) });
  return { repo, d, admin, lena, zg, typ, rufe };
}

describe('Notfall-Übersicht: inhalt.notfall (#2279)', () => {
  it('liest die Datei mit dem echten Installer und speichert sie mit Kennungen am installierten Paket', async () => {
    const { repo } = await aufbau();
    const [p] = await repo.listePakete();
    assert.equal(p.notfall?.length, 1);
    assert.equal(p.notfall?.[0].typ, 'vorsorge:verfuegung');
    assert.deepEqual(p.notfall?.[0].felder, ['art', 'verbleib', 'kennt_ort']);
    assert.equal(p.notfall?.[0].beschriftungen?.en?.hinweis?.startsWith('Templates'), true);
  });

  it('lehnt fremde Typen, fehlende Felder, Passwörter, Nicht-Verweise, falsche Optionen und http-Links ab (de/en)', async () => {
    const kaputt = `- typ: verfuegung
  person: [art]
  felder: [art, gibtsnicht, kennwort]
  nur: { feld: art, werte: [Erbvertrag] }
  hinweis: "Siehe [hier](http://www.example.org)."
  farbe: rot
- typ: fremd
  person: [fuer]
  felder: [art]
`;
    const o = ordner('kaputt', {
      'manifest.yaml': manifest('1.0.0', true),
      'inhalt/mappentypen.yaml': TYPEN,
      'inhalt/notfall.yaml': kaputt,
    });
    const [de] = await pruefePakete([o], { version: DMS_NOTFALL_AB });
    assert.equal(de.ok, false);
    const erwartet = [
      'inhalt/notfall.yaml: [0]: unbekannte Angabe farbe.',
      'inhalt/notfall.yaml: [0]: person: „art“ ist kein Verweisfeld.',
      'inhalt/notfall.yaml: [0]: felder: Das Feld „gibtsnicht“ gibt es im Mappentyp „verfuegung“ nicht.',
      'inhalt/notfall.yaml: [0]: felder: „kennwort“ ist ein Passwort oder eine Tabelle – das zeigt die Notfall-Übersicht nicht.',
      'inhalt/notfall.yaml: [0]: nur.werte: Erbvertrag steht nicht unter den Optionen des Felds.',
      'inhalt/notfall.yaml: [0]: Links im Hinweis nur mit https – nicht „http://www.example.org“.',
      'inhalt/notfall.yaml: [1]: typ „fremd“ ist kein eigener Mappentyp des Pakets.',
    ];
    for (const e of erwartet) assert.ok(de.gruende.includes(e), `${e}\n---\n${de.gruende.join('\n')}`);
    const [en] = await pruefePakete([o], { version: DMS_NOTFALL_AB, sprache: 'en' });
    assert.ok(en.gruende.includes('inhalt/notfall.yaml: [0]: person: “art” is not a link field.'), en.gruende.join('\n'));
    // Ohne Liste: klare Meldung, nichts gespeichert.
    assert.deepEqual(pruefeNotfall({ typ: 'verfuegung' }, new Map()).fehler, ['erwartet eine Liste mit einer Angabe je Mappentyp.']);
  });

  it('„ohne“ und „nur“: Aufgehobenes und andere Arten fehlen', () => {
    const a = { ohne: ['aufgehoben_am'], nur: { feld: 'art', werte: ['Testament'] } };
    assert.equal(zeigtNotfall(a, { art: 'Testament' }), true);
    assert.equal(zeigtNotfall(a, { art: 'Testament', aufgehoben_am: '2026-01-01' }), false);
    assert.equal(zeigtNotfall(a, { art: 'Sonstiges' }), false);
    assert.equal(zeigtNotfall({}, { aufgehoben_am: '' }), true);
  });
});

describe('Seite „Im Notfall“ (#2279)', () => {
  it('sammelt Geltendes mit Feldern, Bezügen und Kontakten; Menüpunkt nur an Personen', async () => {
    const { d, admin, lena, zg, typ, rufe } = await aufbau();
    const tom = await d.mappen.legeMappeAn({ typId: typ('kontakt').id, werte: { name: 'Tom Muster' } }, admin.id);
    const lisa = await d.mappen.legeMappeAn(
      { typId: typ('kontakt').id, werte: { name: 'Lisa Muster', telefon: '0151 1234567', email: 'lisa@example.org', notiz: 'privat' } },
      admin.id,
    );
    const schrank = await d.mappen.legeMappeAn({ typId: typ('ort').id, werte: { name: 'Ordner Familie' } }, admin.id);
    const pv = await d.mappen.legeMappeAn(
      {
        typId: typ('verfuegung').id,
        werte: { art: 'Patientenverfügung', fuer: [tom.id], verbleib: schrank.id, kennt_ort: [lisa.id] },
      },
      admin.id,
    );
    await d.mappen.legeMappeAn(
      { typId: typ('verfuegung').id, werte: { art: 'Testament', fuer: [tom.id], aufgehoben_am: '2025-05-01' } },
      admin.id,
    );
    await d.mappen.legeMappeAn({ typId: typ('verfuegung').id, werte: { art: 'Sonstiges', fuer: [tom.id] } }, admin.id);
    await d.mappen.legeMappeAn({ typId: typ('verfuegung').id, werte: { art: 'Testament', fuer: [lisa.id] } }, admin.id);

    const u = await d.mappen.notfallUebersicht(tom.id, await zg(lena));
    assert.deepEqual(
      u.gruppen.map((g) => [g.typId, g.felder, g.mappen.map((m) => m.id)]),
      [[typ('verfuegung').id, ['art', 'verbleib', 'kennt_ort'], [pv.id]]],
      'nur die geltende Patientenverfügung von Tom',
    );
    assert.deepEqual(u.gruppen[0].mappen[0].werte, { art: 'Patientenverfügung', verbleib: schrank.id, kennt_ort: [lisa.id] });
    assert.equal(u.gruppen[0].hinweis?.startsWith('Muster beim'), true);
    assert.equal(u.bezuege[schrank.id]?.titel, 'Ordner Familie');
    assert.deepEqual(u.kontakte, [
      {
        id: lisa.id,
        titel: 'Lisa Muster',
        typId: typ('kontakt').id,
        werte: { telefon: '0151 1234567', email: 'lisa@example.org' },
        wegen: [{ mappeId: pv.id, typId: typ('verfuegung').id, feld: 'kennt_ort' }],
      },
    ]);
    assert.equal(u.verborgen, 0);

    // Menüpunkt: an der Person ja, an der Verfügung und am Ort nicht.
    const an = async (id: string) => ((await rufe(lena, '/api/mappen/:id', { id })).body as { notfall?: boolean }).notfall;
    assert.equal(await an(tom.id), true);
    assert.equal(await an(pv.id), undefined);
    assert.equal(await an(schrank.id), undefined);
    // Dieselbe Seite über die Route.
    const r = (await rufe(lena, '/api/mappen/:id/notfall', { id: tom.id })).body as typeof u;
    assert.equal(r.gruppen[0].mappen[0].id, pv.id);
    // Leer, wenn nichts auf die Person zeigt.
    assert.deepEqual((await d.mappen.notfallUebersicht(schrank.id, await zg(lena))).gruppen, []);
  });

  it('nicht Lesbares nur gezählt, nicht lesbare Kontakte und Orte ohne Angaben; ohne Leserecht an der Person 404', async () => {
    const { d, admin, lena, zg, typ } = await aufbau();
    const tom = await d.mappen.legeMappeAn({ typId: typ('kontakt').id, werte: { name: 'Tom Muster' } }, admin.id);
    const geheim = await d.mappen.legeMappeAn({ typId: typ('ort').id, werte: { name: 'Safe' } }, admin.id);
    await d.mappen.legeMappeAn({ typId: typ('verfuegung').id, werte: { art: 'Testament', fuer: [tom.id], privat: true } }, admin.id);
    const pv = await d.mappen.legeMappeAn(
      { typId: typ('verfuegung').id, werte: { art: 'Patientenverfügung', fuer: [tom.id], verbleib: geheim.id } },
      admin.id,
    );
    const privat = {
      id: 'privat',
      name: 'Privat',
      wenn: [{ art: 'feld' as const, bedingung: { art: 'feld' as const, feld: 'privat', op: 'ja' as const } }],
      dann: { R: 'entziehen' as const },
      stopp: true,
    };
    await d.berechtigungen.setzeBerechtigungen(typ('verfuegung').id, { grund: ALLES, regeln: [privat] }, true);
    await d.berechtigungen.setzeBerechtigungen(typ('ort').id, { grund: { ...ALLES, R: false }, regeln: [] }, true);
    const u = await d.mappen.notfallUebersicht(tom.id, await zg(lena));
    assert.deepEqual(
      u.gruppen.flatMap((g) => g.mappen.map((m) => m.id)),
      [pv.id],
    );
    assert.equal(u.verborgen, 1);
    assert.equal(u.bezuege[geheim.id]?.verborgen, true);
    assert.notEqual(u.bezuege[geheim.id]?.titel, 'Safe');
    await d.berechtigungen.setzeBerechtigungen(typ('kontakt').id, { grund: { ...ALLES, R: false }, regeln: [] }, true);
    await assert.rejects(d.mappen.notfallUebersicht(tom.id, await zg(lena)), (e: unknown) => e instanceof Fachfehler && e.status === 404);
  });
});
