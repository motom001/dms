/**
 * Erkennung im Kern (#336): Muster (reine Funktionen) und Vorschläge beim Zuordnen von Post – Absender,
 * Angaben, Zielmappe, nur lesbare Mappen. Alle Briefe, Namen, Nummern und Adressen sind erfunden.
 */
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { postFuerDich, wieImModus } from './hilfen';
import { describe, it } from 'node:test';
import {
  artVon,
  eindeutigerTreffer,
  findeAngaben,
  findeMappen,
  istAbsenderTyp,
  istIban,
  liesFeldErkennung,
  vorschlaegeAus,
} from '../../shared/src/erkennung';
import { NICHTS, type Regelwerk } from '../../shared/src/rechte';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { bereinigeFeld } from '../src/mappentypen';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen, type Anfrage } from '../src/http/routen';
import { eigeneDatenbank } from './hilfe-db';

export const BRIEF = `Stadtwerke Musterstadt GmbH · Hauptstraße 1 · 01067 Musterstadt
Anna Beispiel
Lindenweg 4
01234 Beispielort
                                          Musterstadt, 12.03.2026
Kundennummer: 100-4711
Rechnungs-Nr. R-2026-0042
Rechnung für Strom
Verbrauch 1.234 kWh vom 01.01.2026 bis 28.02.2026
Summe netto 70,76 €
MwSt 19 % 13,44 €
Gesamtbetrag 84,20 €
Der Betrag wird am 20.03.2026 von Ihrem Konto DE89 3704 0044 0532 0130 00 abgebucht.
Tel. 0351 123456-0 · service@stadtwerke-musterstadt.example · www.stadtwerke-musterstadt.example
USt-IdNr. DE123456789`;

export const KARTE = `Elektro Muster GmbH
Anna Beispiel
Elektromeisterin
Musterweg 12
01234 Musterstadt
Tel. 0351 7654321
Mobil 0171 1234567
anna.beispiel@elektro-muster.example
www.elektro-muster.example`;

describe('Erkennung: Muster (#336)', () => {
  it('liest aus einem erfundenen Brief Datum, Gesamtbetrag, Nummern, IBAN, USt-Id, Kontakt und Briefkopf', () => {
    const a = findeAngaben(BRIEF);
    assert.equal(a.datum?.wert, '2026-03-12');
    assert.equal(a.datum?.sicherheit, 'hoch');
    assert.deepEqual(a.betrag?.wert, { betrag: 84.2, waehrung: 'EUR' });
    assert.match(a.betrag!.fundstelle, /Gesamtbetrag/);
    assert.deepEqual(
      a.nummern.map((n) => [n.label, n.wert]),
      [
        ['Kundennummer', '100-4711'],
        ['Rechnungsnummer', 'R-2026-0042'],
      ],
    );
    assert.equal(a.ibans[0].wert, 'DE89 3704 0044 0532 0130 00');
    assert.equal(a.ustids[0].wert, 'DE123456789');
    assert.equal(a.emails[0].wert, 'service@stadtwerke-musterstadt.example');
    assert.equal(a.internet[0].wert, 'www.stadtwerke-musterstadt.example');
    assert.equal(a.telefon[0].wert, '0351 123456-0');
    // zeile (#1043): aus der Absenderzeile – hier steht sicher der Aussteller.
    assert.deepEqual(
      { ...a.briefkopf, fundstelle: undefined },
      {
        name: 'Stadtwerke Musterstadt GmbH',
        strasse: 'Hauptstraße',
        hausnummer: '1',
        plz: '01067',
        ort: 'Musterstadt',
        fundstelle: undefined,
        zeile: true,
      },
    );
  });

  it('nimmt beim Datum das Briefdatum, nicht Zeitraum oder Fälligkeit; ohne Gesamtbetrag den größten Betrag mit Währung', () => {
    assert.equal(findeAngaben('Leistungszeitraum vom 01.02.2026 bis 28.02.2026\nDatum: 03.03.2026').datum?.wert, '2026-03-03');
    assert.equal(findeAngaben('Dresden, den 5. März 2026\nzahlbar bis 19.03.2026').datum?.wert, '2026-03-05');
    assert.equal(findeAngaben('Kein Datum hier, nur 31.02.2026').datum, null);
    assert.equal(findeAngaben('Preisanpassung zum 1. Januar 2027').datum, null, 'ein Stichtag ist kein Briefdatum');
    assert.deepEqual(findeAngaben('Position 1: 12,00 EUR\nPosition 2: 30,50 EUR').betrag?.wert, { betrag: 30.5, waehrung: 'EUR' });
    assert.equal(findeAngaben('Am 12.03.2026 ohne Betrag').betrag, null);
  });

  it('prüft IBANs mit der Prüfziffer und erkennt Visitenkarte und vCard', () => {
    assert.ok(istIban('DE89 3704 0044 0532 0130 00'));
    assert.ok(!istIban('DE88 3704 0044 0532 0130 00'));
    const k = findeAngaben(KARTE);
    assert.deepEqual(
      [k.person?.vorname, k.person?.nachname, k.person?.funktion, k.person?.organisation],
      ['Anna', 'Beispiel', 'Elektromeisterin', 'Elektro Muster GmbH'],
    );
    assert.equal(k.mobil[0].wert, '0171 1234567');
    assert.equal(k.telefon[0].wert, '0351 7654321');
    assert.equal(k.briefkopf?.ort, 'Musterstadt');
    const v = findeAngaben(
      'BEGIN:VCARD\nVERSION:3.0\nN:Beispiel;Ben;;;\nORG:Beispiel AG\nTITLE:Kundenberater\nTEL;TYPE=CELL:0171 7777777\nEMAIL:ben@beispiel-ag.example\nADR;TYPE=WORK:;;Ringstraße 3;Musterstadt;;01234;Deutschland\nEND:VCARD',
    );
    assert.deepEqual(
      [
        v.person?.vorname,
        v.person?.nachname,
        v.person?.funktion,
        v.briefkopf?.name,
        v.briefkopf?.strasse,
        v.briefkopf?.hausnummer,
        v.mobil[0]?.wert,
      ],
      ['Ben', 'Beispiel', 'Kundenberater', 'Beispiel AG', 'Ringstraße', '3', '0171 7777777'],
    );
  });

  it('Feld-Eigenschaft: nur bei geeigneten Feldarten; Art aus Bezeichnung, wenn nicht eingestellt', () => {
    assert.equal(liesFeldErkennung(true, 'passwort'), null);
    assert.equal(liesFeldErkennung(true, 'janein'), null);
    assert.deepEqual(liesFeldErkennung({ art: 'iban', hinweis: '  oben rechts ' }, 'text'), { art: 'iban', hinweis: 'oben rechts' });
    assert.deepEqual(liesFeldErkennung({ art: 'iban' }, 'datum'), {}, 'unpassende Art fällt weg');
    assert.equal(bereinigeFeld({ key: 'pw', label: 'PW', typ: 'passwort', erkennung: {} }).erkennung, undefined);
    assert.deepEqual(bereinigeFeld({ key: 'kd', label: 'Kundennummer', typ: 'text', erkennung: { art: 'nummer' } }).erkennung, {
      art: 'nummer',
    });
    const art = (key: string, label: string, typ: 'text' | 'datum' = 'text') => artVon({ key, label, typ });
    assert.deepEqual(
      [
        art('email', 'E-Mail'),
        art('kundennummer', 'Kundennummer'),
        art('internet', 'Internetseite'),
        art('mobil', 'Mobil'),
        art('plz', 'PLZ'),
        art('ort', 'Ort'),
        art('name', 'Name'),
        art('x', 'Rechnungsdatum', 'datum'),
      ],
      ['email', 'nummer', 'internet', 'mobil', 'plz', 'ort', 'name', 'datum'],
    );
  });

  it('findet Mappen an markierten Feldern: stark (Kundennummer, IBAN, Domain), schwach (Name); eindeutig nur mit genau einem starken', () => {
    const org = {
      id: 't-org',
      felder: [
        { key: 'name', label: 'Name', typ: 'text' as const, erkennung: {}, wiederfinden: true },
        { key: 'kundennummer', label: 'Kundennummer', typ: 'text' as const, erkennung: {}, wiederfinden: true },
        { key: 'internet', label: 'Internetseite', typ: 'text' as const, erkennung: {}, wiederfinden: true },
        { key: 'notiz', label: 'Notiz', typ: 'text' as const },
      ],
    };
    const mappen = [
      { id: 'sw', typId: 't-org', werte: { name: 'Stadtwerke Musterstadt', kundennummer: '1004711' } },
      { id: 'bank', typId: 't-org', werte: { name: 'Beispielbank', internet: 'https://www.beispielbank.example' } },
      { id: 'notiz', typId: 't-org', werte: { name: 'Xy', notiz: 'Hauptstraße' } },
    ];
    const t = findeMappen(BRIEF, [org], mappen);
    assert.deepEqual(
      t.map((x) => x.mappeId),
      ['sw'],
    );
    assert.ok(t[0].stark);
    assert.deepEqual(
      t[0].gruende,
      ['Name Stadtwerke Musterstadt', 'Kundennummer 1004711'],
      'Kundennummer trotz anderer Schreibweise (100-4711)',
    );
    assert.equal(eindeutigerTreffer(t)?.mappeId, 'sw');
    assert.equal(findeMappen('Ihre Beispielbank, info@beispielbank.example', [org], mappen)[0].mappeId, 'bank');
    assert.ok(istAbsenderTyp({ felder: org.felder }));
    assert.ok(!istAbsenderTyp({ felder: [{ key: 'nr', label: 'Vertragsnummer', typ: 'text', erkennung: {}, wiederfinden: true }] }));
  });

  it('Vorschläge für die Felder einer Zielmappe: Datum, Betrag und Nummer passend zur Bezeichnung', () => {
    const v = vorschlaegeAus(
      {
        felder: [
          { key: 'rechnungsnummer', label: 'Rechnungsnummer', typ: 'text' },
          { key: 'datum', label: 'Rechnungsdatum', typ: 'datum' },
          { key: 'betrag', label: 'Betrag', typ: 'betrag' },
          { key: 'bemerkung', label: 'Bemerkung', typ: 'langtext' },
        ],
      },
      BRIEF,
    );
    assert.deepEqual(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.wert])), {
      rechnungsnummer: 'R-2026-0042',
      datum: '2026-03-12',
      betrag: { betrag: 84.2, waehrung: 'EUR' },
    });
  });
});

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: anna } = await konten.einrichten({ email: 'anna@example.org', name: 'Anna', passwort: 'ein-langes-passwort' });
  const { benutzer: ben } = await konten.legeBenutzerAn({ email: 'ben@example.org', name: 'Ben' }, anna.id);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const organisation = await d.mappentypen.legeTypAn({
    name: 'Organisation',
    schluessel: 'organisation',
    felder: [
      { key: 'name', label: 'Name', typ: 'text', pflicht: true, erkennung: {}, wiederfinden: true },
      { key: 'kundennummer', label: 'Kundennummer', typ: 'text', erkennung: { art: 'nummer' }, wiederfinden: true },
      { key: 'iban', label: 'IBAN', typ: 'text', erkennung: {}, wiederfinden: true },
      { key: 'strasse', label: 'Straße', typ: 'text', erkennung: {} },
      { key: 'hausnummer', label: 'Hausnummer', typ: 'text', erkennung: {} },
      { key: 'plz', label: 'PLZ', typ: 'text', erkennung: {} },
      { key: 'ort', label: 'Ort', typ: 'text', erkennung: {} },
    ],
    register: [
      { key: 'allgemein', name: 'Allgemein', art: 'felder' },
      { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
    ],
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    felder: [
      { key: 'titel', label: 'Titel', typ: 'text', pflicht: true },
      { key: 'partner', label: 'Vertragspartner', typ: 'referenz', zielTyp: organisation.id },
      { key: 'vertragsnummer', label: 'Vertragsnummer', typ: 'text', erkennung: {}, wiederfinden: true },
    ],
    register: [
      { key: 'allgemein', name: 'Allgemein', art: 'felder' },
      { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
    ],
  });
  const sw = await d.mappen.legeMappeAn(
    { typId: organisation.id, werte: { name: 'Stadtwerke Musterstadt', kundennummer: '100-4711' } },
    anna.id,
  );
  const bank = await d.mappen.legeMappeAn(
    { typId: organisation.id, werte: { name: 'Beispielbank', iban: 'DE02 1203 0000 0000 2020 51' } },
    anna.id,
  );
  const strom = await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { titel: 'Strom Haus', partner: sw.id } }, anna.id);
  const gas = await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { titel: 'Gas Haus', vertragsnummer: 'GV-998877' } }, anna.id);
  const tabelle = routen(d, konten, {});
  const rufe = async (b: { id: string }, m: string, p: string, x: Partial<Anfrage> = {}) =>
    tabelle
      .find((r) => r.methode === m && r.pfad === p)!
      .handler({
        body: {},
        params: {},
        query: {},
        ip: '1',
        ...x,
        benutzer: wieImModus((await konten.listeBenutzer()).find((u) => u.id === b.id)!),
      });
  const A = { id: anna.id, rolle: 'admin' };
  const B = { id: ben.id, rolle: 'mitglied' };
  /** Post mit einem Dokument und gegebenem Volltext (wie von einem Paket oder der API). */
  const post = async (text: string, betreff = 'Brief') => {
    const p = await d.post.legePostAn({ betreff }, { id: anna.id, name: 'Anna' }, await d.rechtepruefung.zugriff(A));
    const dok = (
      await d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'brief.pdf', typ: 'application/pdf' },
        Buffer.from(`%PDF-1.4 ${betreff}`),
        anna.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(dok.id, { text }, { id: anna.id, herkunft: 'Test', paket: false });
    return p;
  };
  return { d, konten, anna, ben, A, B, organisation, vertrag, sw, bank, strom, gas, rufe, post };
}

describe('Erkennung: Vorschläge beim Zuordnen (#336)', () => {
  it('rechnet nach „Volltext fertig“: Absender eindeutig über die Kundennummer, Angaben, Ziele mit Begründung', async () => {
    const { d, A, sw, strom, post } = await aufbau();
    const p = await post(BRIEF);
    const e = await d.erkennung.fuerBenutzer(p.id, await d.rechtepruefung.zugriff(A));
    assert.equal(e.eindeutig, sw.id);
    assert.equal(e.absender[0].titel, 'Stadtwerke Musterstadt');
    assert.ok(e.absender[0].gruende.includes('Kundennummer 100-4711'));
    assert.equal(e.angaben.datum?.wert, '2026-03-12');
    assert.deepEqual(e.angaben.betrag?.wert, { betrag: 84.2, waehrung: 'EUR' });
    assert.equal(e.neuerAbsender, null, 'Absender ist bekannt');
    assert.equal(e.ziele[0].mappeId, strom.id, 'der Vertrag, der auf den Absender verweist');
    assert.match(e.ziele[0].gruende[0], /Vertragspartner/);
    assert.ok(e.ziele.some((z) => z.mappeId === sw.id && z.gruende.includes('der Absender selbst')));
    assert.equal(e.dokumente, 1);
  });

  it('findet eine Zielmappe direkt über eine markierte Nummer und merkt sich frühere Post des Absenders', async () => {
    const { d, A, anna, gas, strom, sw, post } = await aufbau();
    const p1 = await post(`${BRIEF}\nVertragsnummer GV-998877`, 'Gas');
    const e1 = await d.erkennung.fuerBenutzer(p1.id, await d.rechtepruefung.zugriff(A));
    assert.equal(e1.ziele[0].mappeId, gas.id);
    assert.match(e1.ziele[0].gruende[0], /gefunden: Vertragsnummer GV-998877/);
    // Diese Post geht an den Strom-Vertrag; die nächste vom selben Absender bekommt das als Grund.
    await d.post.ordneZu(p1.id, { ziel: strom.id }, anna.id);
    const p2 = await post(BRIEF, 'Zweiter Brief');
    const e2 = await d.erkennung.fuerBenutzer(p2.id, await d.rechtepruefung.zugriff(A));
    const z = e2.ziele.find((x) => x.mappeId === strom.id)!;
    assert.ok(z.gruende.some((g) => g.startsWith('frühere Post dieses Absenders')));
    assert.equal(e2.eindeutig, sw.id);
  });

  it('merkt sich frühere Post des Absenders auch, wenn sie beim Übernehmen aufgelöst wird (#2013)', async () => {
    const { d, A, anna, strom, sw, post } = await aufbau();
    const p1 = await post(BRIEF, 'Erster Brief');
    assert.equal((await d.erkennung.fuerBenutzer(p1.id, await d.rechtepruefung.zugriff(A))).eindeutig, sw.id);
    const r = await d.post.ordneZu(p1.id, { ziel: strom.id, aufloesen: true }, anna.id);
    assert.equal(r.aufgeloest, true);
    const p2 = await post(BRIEF, 'Zweiter Brief');
    const e2 = await d.erkennung.fuerBenutzer(p2.id, await d.rechtepruefung.zugriff(A));
    const z = e2.ziele.find((x) => x.mappeId === strom.id)!;
    assert.ok(
      z.gruende.some((g) => g.startsWith('frühere Post dieses Absenders')),
      z.gruende.join('; '),
    );
  });

  it('unbekannter Absender: Vorschlag „neue Organisation“ mit Werten aus dem Briefkopf', async () => {
    const { d, A, organisation, post } = await aufbau();
    const p = await post(
      BRIEF.replace('Kundennummer: 100-4711', 'Kundennummer: 555').replace('Stadtwerke Musterstadt GmbH', 'Wasserwerk Beispiel GmbH'),
    );
    const e = await d.erkennung.fuerBenutzer(p.id, await d.rechtepruefung.zugriff(A));
    assert.equal(e.eindeutig, null);
    assert.deepEqual(e.neuerAbsender && { typId: e.neuerAbsender.typId, werte: e.neuerAbsender.werte }, {
      typId: organisation.id,
      werte: { name: 'Wasserwerk Beispiel GmbH', strasse: 'Hauptstraße', hausnummer: '1', plz: '01067', ort: 'Musterstadt' },
    });
  });

  it('zeigt nur Mappen, die der Benutzer lesen darf; neu rechnen über die API', async () => {
    const { d, A, B, ben, anna, organisation, sw, post, rufe } = await aufbau();
    const p = await post(BRIEF);
    await d.mappen.aendereMappe(p.id, { werte: { fuer: ben.id } }, anna.id);
    // Ben darf keine Organisationen lesen.
    const nichts: Regelwerk = { grund: { ...NICHTS }, regeln: [] };
    await d.berechtigungen.setzeBerechtigungen(organisation.id, nichts, true);
    const fuerBen = await d.erkennung.fuerBenutzer(p.id, await d.rechtepruefung.zugriff(B));
    assert.equal(fuerBen.absender.length, 0);
    assert.equal(fuerBen.eindeutig, null);
    assert.ok(!fuerBen.ziele.some((z) => z.mappeId === sw.id));
    assert.ok(!JSON.stringify(fuerBen).includes('Stadtwerke Musterstadt'));
    const r = (await rufe(A, 'POST', '/api/mappen/:id/erkennung', { params: { id: p.id } })) as {
      status: number;
      body: { eindeutig: string };
    };
    assert.equal(r.body.eindeutig, sw.id);
    const g = (await rufe(A, 'GET', '/api/mappen/:id/erkennung', { params: { id: p.id } })) as { body: { absender: unknown[] } };
    assert.equal(g.body.absender.length, 1);
  });

  it('ohne gespeichertes Ergebnis (z. B. E-Mail ohne Anhang) rechnet das Lesen einmal; Absender aus dem Feld zählt mit', async () => {
    const { d, A, anna, bank } = await aufbau();
    const p = await d.post.legePostAn(
      { betreff: 'Kontoauszug', nachricht: 'Ihre IBAN DE02120300000000202051 – Ihre Beispielbank' },
      { id: anna.id, name: 'Anna' },
      await d.rechtepruefung.zugriff(A),
    );
    const e = await d.erkennung.fuerBenutzer(p.id, await d.rechtepruefung.zugriff(A));
    assert.equal(e.eindeutig, bank.id);
    assert.ok(e.absender[0].gruende.includes('IBAN DE02 1203 0000 0000 2020 51'));
  });
});

describe('Erkennung: Ablage in PostgreSQL (#336, #337)', { skip: !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' }, () => {
  it('speichert je Post, ersetzt, findet frühere Post des Absenders und fällt mit der Post weg', async () => {
    const { migriere } = await import('../src/datenbank/db');
    const { pgRepo } = await import('../src/repo/pg');
    // Eigene Datenbank (#900), nach dem letzten Test der Datei gelöscht.
    const sql = (await eigeneDatenbank('g11_erk', { migrieren: false })).sql;
    try {
      await migriere(sql, fileURLToPath(new URL('../migrations', import.meta.url)), () => {});
      const haushalt = '00000000-0000-4000-8000-000000000001';
      await sql`INSERT INTO haushalte (id, name) VALUES (${haushalt}, 'Test') ON CONFLICT DO NOTHING`;
      const repo = pgRepo(sql, haushalt);
      const typ = await repo.legeTypAn('00000000-0000-4000-8000-0000000000aa', {
        name: 'T',
        beschreibung: '',
        titelVorlage: '',
        felder: [],
        register: [{ key: 'd', name: 'D', art: 'dokumente' }],
      });
      const p1 = await repo.legeMappeAn('00000000-0000-4000-8000-0000000000b1', typ.id, {}, [], null);
      const p2 = await repo.legeMappeAn('00000000-0000-4000-8000-0000000000b2', typ.id, {}, [], null);
      const abs = '00000000-0000-4000-8000-0000000000c1';
      await repo.erkennungSchreibe(p1.id, { x: 1 }, abs);
      await repo.erkennungSchreibe(p2.id, { x: 2 }, null);
      await repo.erkennungSchreibe(p2.id, { x: 3 }, abs);
      await repo.erkennungSchreibe('00000000-0000-4000-8000-0000000000ff', { x: 9 }, abs);
      assert.deepEqual((await repo.erkennungLies(p2.id))?.ergebnis, { x: 3 });
      assert.deepEqual((await repo.erkennungenMitAbsender(abs, 10)).sort(), [p1.id, p2.id].sort());
      await repo.loescheMappe(p1.id);
      assert.equal(await repo.erkennungLies(p1.id), undefined);
      assert.deepEqual(await repo.erkennungenMitAbsender(abs, 10), [p2.id]);
      // #2013: Wohin Post des Absenders ging – bleibt, wenn die Post wegfällt, geht mit Absender oder Zielmappe.
      const absM = await repo.legeMappeAn(abs, typ.id, {}, [], null);
      const z1 = await repo.legeMappeAn('00000000-0000-4000-8000-0000000000e1', typ.id, {}, [], null);
      const z2 = await repo.legeMappeAn('00000000-0000-4000-8000-0000000000e2', typ.id, {}, [], null);
      await repo.merkeAbsenderZiel(absM.id, p1.id, z1.id);
      await repo.merkeAbsenderZiel(absM.id, p1.id, z1.id);
      await repo.merkeAbsenderZiel(absM.id, p2.id, z1.id);
      await repo.merkeAbsenderZiel(absM.id, p2.id, z2.id, typ.id);
      await repo.merkeAbsenderZiel(absM.id, p2.id, '00000000-0000-4000-8000-0000000000ef');
      assert.deepEqual(await repo.absenderZiele(absM.id, 10), [
        { post: p2.id, ziele: [z1.id, z2.id], briefart: typ.id },
        { post: p1.id, ziele: [z1.id] },
      ]);
      assert.equal((await repo.absenderZiele(absM.id, 1)).length, 1);
      await repo.loescheMappe(z1.id);
      assert.deepEqual(await repo.absenderZiele(absM.id, 10), [{ post: p2.id, ziele: [z2.id], briefart: typ.id }]);
      await repo.loescheMappe(absM.id);
      assert.deepEqual(await repo.absenderZiele(absM.id, 10), []);
      // #337: Aufgabe der Art „zugeordnet“ (Migration 047).
      const a = await repo.legeAufgabeAn({
        id: '00000000-0000-4000-8000-0000000000d1',
        mappeId: p2.id,
        empfaengerId: null,
        art: 'zugeordnet',
        text: 'Automatisch zugeordnet – bitte prüfen',
        feldKey: 'auto:x',
        erstellt: new Date().toISOString(),
        erstelltVon: null,
        erledigt: null,
        erledigtVon: null,
      });
      assert.equal((await repo.holeAufgabe(a.id))?.art, 'zugeordnet');
    } finally {
      await sql.end();
    }
  });
});

describe('Aus Dokument ausfüllen (#391, Stufe 1)', () => {
  async function mitPerson() {
    const x = await aufbau();
    const person = await x.d.mappentypen.legeTypAn({
      name: 'Person',
      ausDokument: { beschriftung: 'Visitenkarte scannen' },
      felder: [
        { key: 'vorname', label: 'Vorname', typ: 'text', erkennung: {} },
        { key: 'nachname', label: 'Nachname', typ: 'text', pflicht: true, erkennung: {} },
        { key: 'funktion', label: 'Funktion', typ: 'text', erkennung: {} },
        { key: 'organisation', label: 'Organisation', typ: 'referenz', zielTyp: x.organisation.id, erkennung: {} },
        { key: 'telefon', label: 'Telefon', typ: 'text', erkennung: {}, wiederfinden: true },
        { key: 'mobil', label: 'Mobil', typ: 'text', erkennung: {}, wiederfinden: true },
        { key: 'email', label: 'E-Mail', typ: 'text', muster: '[^@\\s]+@[^@\\s]+\\.[^@\\s]+', erkennung: {}, wiederfinden: true },
        { key: 'plz', label: 'PLZ', typ: 'text', erkennung: {} },
        { key: 'ort', label: 'Ort', typ: 'text', erkennung: {} },
        { key: 'geheim', label: 'Kennwort', typ: 'passwort' },
        { key: 'notiz', label: 'Notiz', typ: 'langtext' },
      ],
      register: [
        { key: 'allgemein', name: 'Allgemein', art: 'felder' },
        { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
      ],
    });
    return { ...x, person };
  }

  it('Visitenkarte → Person: Felder, Organisation neu anlegen; Passwort und unmarkierte Felder nie', async () => {
    const { d, A, person, organisation } = await mitPerson();
    const r = await d.erkennung.fuerTyp(person.id, { text: KARTE }, await d.rechtepruefung.zugriff(A));
    const werte = Object.fromEntries(Object.entries(r.vorschlaege).map(([k, v]) => [k, v.wert]));
    assert.deepEqual(werte, {
      vorname: 'Anna',
      nachname: 'Beispiel',
      funktion: 'Elektromeisterin',
      telefon: '0351 7654321',
      mobil: '0171 1234567',
      email: 'anna.beispiel@elektro-muster.example',
      plz: '01234',
      ort: 'Musterstadt',
    });
    assert.equal(r.vorschlaege.email.sicherheit, 'hoch');
    assert.deepEqual(r.neu.organisation, {
      typId: organisation.id,
      werte: { name: 'Elektro Muster GmbH', strasse: 'Musterweg', hausnummer: '12', plz: '01234', ort: 'Musterstadt' },
      fundstelle: 'Elektro Muster GmbH · Musterweg 12 · 01234 Musterstadt',
    });
    assert.ok(r.zeichen > 50);
    // Gibt es die Organisation schon (hier am Namen), ist sie vorgeschlagen.
    const elektro = await d.mappen.legeMappeAn({ typId: organisation.id, werte: { name: 'Elektro Muster GmbH' } }, null);
    const r2 = await d.erkennung.fuerTyp(person.id, { text: KARTE }, await d.rechtepruefung.zugriff(A));
    assert.equal(r2.vorschlaege.organisation.wert, elektro.id);
    assert.equal(r2.bezuege[elektro.id].titel, 'Elektro Muster GmbH');
    assert.deepEqual(r2.neu, {});
  });

  it('Schema aus dem Mappentyp; die Prüfung verwirft falsche Werte, unbekannte Felder und Passwörter', async () => {
    const { d, A, person } = await mitPerson();
    const schema = (await d.erkennung.schema(person.id, await d.rechtepruefung.zugriff(A))) as {
      properties: Record<string, { 'x-dms-erkennung'?: string; properties: { wert: unknown } }>;
    };
    assert.ok(!('geheim' in schema.properties), 'kein Passwortfeld');
    assert.equal(schema.properties.email['x-dms-erkennung'], 'email');
    assert.deepEqual(schema.properties.organisation.properties.wert, { type: 'string', format: 'uuid' });
    const { pruefeVorschlaege } = await import('../../shared/src/erkennung');
    const p = pruefeVorschlaege(person, {
      email: { wert: 'kein-mail' },
      plz: '01234',
      geheim: { wert: 'x' },
      unbekannt: { wert: 1 },
      organisation: { wert: 'keine-id' },
      vorname: { wert: 'Anna', sicherheit: 'hoch', fundstelle: 'Karte' },
    });
    assert.deepEqual(Object.keys(p.vorschlaege).sort(), ['plz', 'vorname']);
    assert.deepEqual(p.vorschlaege.vorname, { wert: 'Anna', sicherheit: 'hoch', fundstelle: 'Karte' });
    assert.equal(p.verworfen.length, 4);
  });

  it('Rechte: neue Mappe braucht Anlegen, bestehende Bearbeiten; Dokumente nur lesbare; Systemtypen nie', async () => {
    const { d, A, B, person, anna } = await mitPerson();
    await d.berechtigungen.setzeBerechtigungen(person.id, { grund: { ...NICHTS, R: true }, regeln: [] }, true);
    await assert.rejects(
      d.erkennung.fuerTyp(person.id, { text: KARTE }, await d.rechtepruefung.zugriff(B)),
      (e: Error & { status?: number }) => e.status === 403,
    );
    const m = await d.mappen.legeMappeAn({ typId: person.id, werte: { nachname: 'Muster' } }, anna.id);
    await assert.rejects(
      d.erkennung.fuerTyp(person.id, { text: KARTE, mappe: m.id }, await d.rechtepruefung.zugriff(B)),
      (e: Error & { status?: number }) => e.status === 403,
    );
    const r = await d.erkennung.fuerTyp(person.id, { text: KARTE, mappe: m.id }, await d.rechtepruefung.zugriff(A));
    assert.equal(r.vorschlaege.nachname.wert, 'Beispiel', 'Vorschlag auch für gefüllte Felder – die Oberfläche zeigt ihn als Alternative');
    const post = (await d.mappentypen.listeTypen()).find((t) => t.system === 'post')!;
    await assert.rejects(
      d.erkennung.fuerTyp(post.id, { text: KARTE }, await d.rechtepruefung.zugriff(A)),
      (e: Error & { status?: number }) => e.status === 422,
    );
  });

  it('Dokumente der Mappe und Dateien über die API: vCard direkt, unbekannte Dateiarten 415; Beschriftung am Mappentyp', async () => {
    const { d, A, person, anna, rufe } = await mitPerson();
    const m = await d.mappen.legeMappeAn({ typId: person.id, werte: { nachname: 'Muster' } }, anna.id);
    const dok = (
      await d.dokumente.ladeHoch(
        m.id,
        { register: 'dokumente', name: 'karte.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 karte'),
        anna.id,
      )
    ).dokument;
    await assert.rejects(
      d.erkennung.fuerTyp(person.id, { dokumente: [dok.id], mappe: m.id }, await d.rechtepruefung.zugriff(A)),
      (e: Error & { status?: number }) => e.status === 409,
    );
    await d.volltexte.schreibeVolltext(dok.id, { text: KARTE }, { id: anna.id, herkunft: 'Test', paket: false });
    assert.equal(
      (await d.erkennung.fuerTyp(person.id, { dokumente: [dok.id], mappe: m.id }, await d.rechtepruefung.zugriff(A))).vorschlaege.mobil
        .wert,
      '0171 1234567',
    );
    const vcf = Buffer.from('BEGIN:VCARD\nVERSION:3.0\nN:Beispiel;Ben;;;\nTITLE:Kundenberater\nEMAIL:ben@beispiel-ag.example\nEND:VCARD\n');
    const r = (await rufe(A, 'POST', '/api/typen/:id/vorschlaege/datei', {
      params: { id: person.id },
      query: { name: 'ben.vcf', typ: 'text/vcard' },
      body: vcf,
    })) as { body: { vorschlaege: Record<string, { wert: unknown }>; text: string } };
    assert.deepEqual(
      [r.body.vorschlaege.vorname.wert, r.body.vorschlaege.nachname.wert, r.body.vorschlaege.funktion.wert, r.body.vorschlaege.email.wert],
      ['Ben', 'Beispiel', 'Kundenberater', 'ben@beispiel-ag.example'],
    );
    assert.match(r.body.text, /BEGIN:VCARD/);
    await assert.rejects(
      rufe(A, 'POST', '/api/typen/:id/vorschlaege/datei', {
        params: { id: person.id },
        query: { name: 'x.zip', typ: 'application/zip' },
        body: Buffer.from('PK\u0003\u0004'),
      }),
      (e: Error & { status?: number }) => e.status === 503 || e.status === 415,
    );
    const typ = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === person.id)!;
    assert.deepEqual(typ.ausDokument, { beschriftung: 'Visitenkarte scannen' });
    await d.mappentypen.aendereTyp(person.id, { ...typ, ausDokument: { aus: true } });
    assert.deepEqual((await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === person.id)!.ausDokument, {
      aus: true,
    });
  });
});

describe('Aus Dokument ausfüllen: Texterkennung sofort (#391)', () => {
  it('liest die Textebene eines PDFs ohne Warteschlange (nur mit pdftotext)', async (t) => {
    const { pruefeWerkzeuge, Texterkennung } = await import('../src/volltext/texterkennung');
    if (!(await pruefeWerkzeuge()).pdftotext) {
      t.skip('pdftotext fehlt');
      return;
    }
    const { pdfMitText } = await import('./hilfen');
    const ocr = new Texterkennung(speicherRepo(), speicherDateien());
    const r = await ocr.erkenneSofort(pdfMitText(['Elektro Muster GmbH', 'anna.beispiel@elektro-muster.example'], 12), 'application/pdf');
    assert.match(r.text, /anna\.beispiel@elektro-muster\.example/);
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    d.dokumente.verbindeTexterkennung(ocr);
    assert.match((await d.dokumente.textAusDatei(pdfMitText(['Mobil 0171 1234567']), 'karte.pdf', 'application/pdf')).text, /0171 1234567/);
    await assert.rejects(
      d.dokumente.textAusDatei(Buffer.from('PK\u0003\u0004'), 'x.zip', 'application/zip'),
      (e: Error & { status?: number }) => e.status === 415,
    );
  });
});

/** „Was Ablago darf“, Frage 2 (#1562): Seit #1639 entscheidet sie, ob Ablago Post von sich aus zuordnet. */
const selbst = (d: Dienst, wert: 'nichts' | 'vorschlag' | 'alles') =>
  d.kern.einstellungen!.schreibe('darf', { pakete: 'lokal', selbst: wert, hoechstens: {}, herkunft: 'neu' });

describe('Erkannte Post automatisch zuordnen (#337)', () => {
  it('Standard aus; an je Mappentyp: sicher = Absender eindeutig und genau eine Zielmappe; Aufgabe mit Rückgängig', async () => {
    const { d, konten, A, B, anna, ben, vertrag, strom, post } = await aufbau();
    const { verteile } = await postFuerDich(d, konten);
    // Bestehende Installation (#1639): Der Schalter je Mappentyp bleibt die Ausnahme; zugeordnet wird bei „Alles erledigen“.
    await selbst(d, 'alles');
    const aus = await post(BRIEF, 'Ohne Einstellung');
    assert.equal((await d.mappen.holeMappe(aus.id)).mappe.werte.stand, 'Neu', 'Standard: aus');
    const typ = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!;
    assert.equal(typ.autoZuordnen, false);
    await d.mappentypen.aendereTyp(vertrag.id, { ...typ, autoZuordnen: true });
    assert.equal((await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!.autoZuordnen, true);

    // Für Ben: er bekommt die Aufgabe; das Dokument wandert zum Strom-Vertrag (der einzige, der auf den Absender verweist).
    const p = await d.post.legePostAn(
      { betreff: 'Abschlag', fuer: ben.id },
      { id: anna.id, name: 'Anna' },
      await d.rechtepruefung.zugriff(A),
    );
    const dok = (
      await d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'abschlag.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 abschlag'),
        anna.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(dok.id, { text: BRIEF }, { id: anna.id, herkunft: 'Test', paket: false });
    const nachher = (await d.mappen.holeMappe(p.id)).mappe;
    assert.equal(nachher.werte.stand, 'Zugeordnet');
    assert.deepEqual(nachher.werte.bezug, [strom.id]);
    assert.equal((await d.dokumente.holeDokument(dok.id)).mappeId, strom.id);
    const aufgaben = (await d.mappen.holeMappe(p.id)).aufgaben.filter((a) => !a.erledigt);
    assert.deepEqual(
      aufgaben.map((a) => [a.art, a.empfaengerId, a.text]),
      [['zugeordnet', ben.id, 'Automatisch zugeordnet zu „Strom Haus“ – bitte prüfen']],
    );
    const hist = await d.mappenHistorie.historie(p.id);
    assert.ok(
      hist.some(
        (h) =>
          h.art === 'zugeordnet' &&
          /automatisch zugeordnet zu „Strom Haus“.*Absender „Stadtwerke Musterstadt“ eindeutig erkannt \(.*Kundennummer 100-4711.*\)/.test(
            String(h.daten.text),
          ),
      ),
      JSON.stringify(hist.map((h) => h.daten.text)),
    );
    assert.ok(
      (await d.mappenHistorie.historie(strom.id)).some(
        (h) => h.art === 'zugeordnet' && /automatisch zugeordnet/.test(String(h.daten.text)),
      ),
    );
    const e = await d.erkennung.fuerBenutzer(p.id, await d.rechtepruefung.zugriff(B));
    assert.equal(e.auto?.ziel, strom.id);

    // Rückgängig durch Ben: Dokument zurück, Stand neu, wieder „Post für dich“ (#1001: über die Automatisierung).
    const r = await d.post.automatikRueckgaengig(aufgaben[0].id, B);
    await verteile();
    assert.equal(r.dokumente, 1);
    const zurueck = (await d.mappen.holeMappe(p.id)).mappe;
    assert.equal(zurueck.werte.stand, 'Neu');
    assert.ok(!zurueck.werte.bezug || (zurueck.werte.bezug as string[]).length === 0);
    assert.equal((await d.dokumente.holeDokument(dok.id)).mappeId, p.id);
    const offen = (await d.mappen.holeMappe(p.id)).aufgaben.filter((a) => !a.erledigt);
    assert.deepEqual(
      offen.map((a) => a.art),
      ['post'],
    );
    await assert.rejects(d.post.automatikRueckgaengig(aufgaben[0].id, B), (x: Error & { status?: number }) => x.status === 409);
    // Neuer Volltext: nicht noch einmal automatisch.
    await d.volltexte.schreibeVolltext(dok.id, { text: BRIEF }, { id: anna.id, herkunft: 'Test', paket: false });
    assert.equal((await d.mappen.holeMappe(p.id)).mappe.werte.stand, 'Neu');
    void A;
  });

  it('nicht sicher → nicht automatisch; eine direkt gefundene Nummer gewinnt; Empfänger ohne Leserecht, Archivmodus nie', async () => {
    const { d, A, anna, ben, vertrag, gas, sw, post } = await aufbau();
    await selbst(d, 'alles');
    const typ = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!;
    await d.mappentypen.aendereTyp(vertrag.id, { ...typ, autoZuordnen: true });
    // Zweiter Vertrag mit dem Absender: zwei Kandidaten → nicht eindeutig.
    await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { titel: 'Fernwärme', partner: sw.id } }, anna.id);
    const p1 = await post(BRIEF, 'Zwei Kandidaten');
    assert.equal((await d.mappen.holeMappe(p1.id)).mappe.werte.stand, 'Neu');
    // Mit Vertragsnummer im Text: genau dieser Vertrag.
    const p2 = await post(`${BRIEF}\nVertragsnummer GV-998877`, 'Mit Nummer');
    assert.deepEqual((await d.mappen.holeMappe(p2.id)).mappe.werte.bezug, [gas.id]);
    assert.equal(
      (await d.mappen.holeMappe(p2.id)).aufgaben.find((a) => a.art === 'zugeordnet')?.empfaengerId,
      anna.id,
      'ohne „Für“: wer die Post in Ablago gebracht hat',
    );
    // Empfänger Ben darf Verträge nicht lesen → nicht automatisch.
    await d.berechtigungen.setzeBerechtigungen(vertrag.id, { grund: { ...NICHTS }, regeln: [] }, true);
    const p3 = await d.post.legePostAn(
      { betreff: 'Für Ben', fuer: ben.id },
      { id: anna.id, name: 'Anna' },
      await d.rechtepruefung.zugriff(A),
    );
    const dok3 = (
      await d.dokumente.ladeHoch(
        p3.id,
        { register: 'dokumente', name: 'b.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 ben'),
        anna.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(
      dok3.id,
      { text: `${BRIEF}\nVertragsnummer GV-998877` },
      { id: anna.id, herkunft: 'Test', paket: false },
    );
    assert.equal((await d.mappen.holeMappe(p3.id)).mappe.werte.stand, 'Neu');
    // Archivmodus: nie automatisch, auch wenn eingeschaltet.
    await d.berechtigungen.setzeBerechtigungen(
      vertrag.id,
      { grund: { ...NICHTS, C: true, R: true, U: true, D: true, P: true }, regeln: [] },
      true,
    );
    const t2 = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!;
    await d.mappentypen.aendereTyp(vertrag.id, { ...t2, archiv: { jahre: 10, stichtag: null } });
    const p4 = await post(`${BRIEF}\nVertragsnummer GV-998877`, 'Archiv');
    assert.equal((await d.mappen.holeMappe(p4.id)).mappe.werte.stand, 'Neu');
  });
});

describe('Post automatisch zuordnen: eine Entscheidung in „Was Ablago darf“ (#1639)', () => {
  const typVon = async (d: Dienst, A: { id: string; rolle: string }, id: string) =>
    (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === id)!;

  it('neue Installation: „Alles erledigen“ wirkt ohne Einschalten je Mappentyp; „Hier nie“ als Ausnahme', async () => {
    const { d, A, vertrag, strom, sw, post } = await aufbau();
    // Wie nach der Einrichtung: alle Mappentypen folgen „Was Ablago darf“.
    await d.kern.einstellungen!.schreibe('zuordnen_typen', { ausgenommen: [] });
    assert.equal((await typVon(d, A, vertrag.id)).autoZuordnen, true, 'Standard: wie in „Was Ablago darf“');
    await selbst(d, 'vorschlag');
    const p1 = await post(BRIEF, 'Erkennen und vorlegen');
    assert.equal((await d.mappen.holeMappe(p1.id)).mappe.werte.stand, 'Neu', 'nur Vorschlag');
    assert.deepEqual(await d.post.automatischZuordnen(p1.id, (await d.erkennung.ergebnis(p1.id))!), {
      nicht: '„Was Ablago darf“ steht nicht auf „Alles erledigen, ich prüfe danach“',
    });
    await selbst(d, 'nichts');
    assert.equal((await d.mappen.holeMappe((await post(BRIEF, 'Nichts')).id)).mappe.werte.stand, 'Neu');
    await selbst(d, 'alles');
    const p2 = await post(BRIEF, 'Alles erledigen');
    assert.deepEqual((await d.mappen.holeMappe(p2.id)).mappe.werte.bezug, [strom.id], 'ohne Einschalten am Mappentyp');
    // Ausnahme am Mappentyp: „Hier nie automatisch zuordnen“.
    await d.mappentypen.aendereTyp(vertrag.id, { ...(await typVon(d, A, vertrag.id)), autoZuordnen: false });
    assert.deepEqual(await d.kern.einstellungen!.lies('zuordnen_typen'), { ausgenommen: [vertrag.id] });
    assert.equal((await typVon(d, A, vertrag.id)).autoZuordnen, false);
    // Der Vertrag ist ausgenommen – übrig bleibt der Absender selbst (Organisation folgt „Was Ablago darf“).
    assert.deepEqual((await d.mappen.holeMappe((await post(BRIEF, 'Ausnahme')).id)).mappe.werte.bezug, [sw.id]);
    assert.deepEqual((await d.mappentypen.zuordnenAusnahmen()).nie, ['Vertrag']);
    assert.equal((await d.mappentypen.zuordnenAusnahmen()).hinweis, false, 'neue Form: kein Hinweis');
    // Zurück auf „Wie in ‚Was Ablago darf‘“.
    await d.mappentypen.aendereTyp(vertrag.id, { ...(await typVon(d, A, vertrag.id)), autoZuordnen: true });
    assert.deepEqual(await d.kern.einstellungen!.lies('zuordnen_typen'), { ausgenommen: [] });
  });

  it('bestehende Installation: ausgeschaltete Mappentypen werden nicht still automatisch; Hinweis, „Alle angleichen“, „Ausblenden“', async () => {
    const { d, A, vertrag, strom, post } = await aufbau();
    await selbst(d, 'alles');
    // Ohne Einstellung (bisherige Form): Schalter überall aus → überall „Hier nie“.
    assert.equal((await typVon(d, A, vertrag.id)).autoZuordnen, false);
    assert.equal((await d.mappen.holeMappe((await post(BRIEF, 'Bisher aus')).id)).mappe.werte.stand, 'Neu', 'nicht still automatisch');
    const z = await d.mappentypen.zuordnenAusnahmen();
    assert.deepEqual(z, { nie: ['Organisation', 'Vertrag'], bisherAn: [], hinweis: true });
    // „Ausblenden“: der Hinweis verschwindet, die Ausnahmen bleiben.
    await d.mappentypen.zuordnenHinweisGelesen();
    assert.deepEqual(await d.mappentypen.zuordnenAusnahmen(), { nie: ['Organisation', 'Vertrag'], bisherAn: [], hinweis: false });
    // Einzeln einschalten geht weiter über den bisherigen Schalter.
    await d.mappentypen.aendereTyp(vertrag.id, { ...(await typVon(d, A, vertrag.id)), autoZuordnen: true });
    assert.deepEqual((await d.mappentypen.zuordnenAusnahmen()).bisherAn, ['Vertrag']);
    // „Alle angleichen“: alle folgen „Was Ablago darf“, kein Hinweis mehr.
    assert.deepEqual(await d.mappentypen.zuordnenAngleichen('anna@example.org'), { nie: [], bisherAn: [], hinweis: false });
    assert.deepEqual(await d.kern.einstellungen!.lies('zuordnen_typen'), { ausgenommen: [] });
    assert.equal((await typVon(d, A, vertrag.id)).autoZuordnen, true);
    assert.deepEqual((await d.mappen.holeMappe((await post(BRIEF, 'Angeglichen')).id)).mappe.werte.bezug, [strom.id]);
  });
});

describe('„Zum Nachsehen“ (#1568) und „Nichts von sich aus“ (#1567)', () => {
  it('„Nichts von sich aus“: nach dem Volltext erkennt Ablago nichts – erst auf Wunsch', async () => {
    const { d, post } = await aufbau();
    await selbst(d, 'nichts');
    const p = await post(BRIEF);
    assert.equal(await d.kern.repo.erkennungLies(p.id), undefined, 'nichts im Hintergrund');
    assert.equal((await d.mappen.holeMappe(p.id)).mappe.werte.stand, 'Neu');
    // Auf ausdrücklichen Wunsch („Neu erkennen“) schon.
    assert.ok(await d.erkennung.fuerPost(p.id));
  });

  it('„Alles erledigen“: zugeordnet und leere Felder gefüllt; „falsch“ macht rückgängig, Rückgängig nimmt die Zuordnung zurück', async () => {
    const { d, A, anna, vertrag, strom, post } = await aufbau();
    await selbst(d, 'alles');
    const typ = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!;
    await d.mappentypen.aendereTyp(vertrag.id, { ...typ, autoZuordnen: true });
    const p = await post(`${BRIEF}\nVertragsnummer SV-445566`, 'Abschlag');
    assert.deepEqual((await d.mappen.holeMappe(p.id)).mappe.werte.bezug, [strom.id]);
    const nachher = (await d.mappen.holeMappe(strom.id)).mappe;
    assert.equal(nachher.werte.vertragsnummer, 'SV-445566', 'leeres Feld gefüllt');
    assert.equal(nachher.werte.titel, 'Strom Haus', 'nichts überschrieben');
    const z = await d.rechtepruefung.zugriff(A);
    assert.ok(d.ereignisse.namen.includes('nachsehen'), 'Abnehmer im Ereigniskatalog angemeldet (#1784)');
    const liste = await d.nachsehen.liste({ ich: A, z });
    assert.deepEqual(
      liste.map((e) => [e.art, e.mappe, e.post]),
      [
        ['ausgefuellt', strom.id, p.id],
        ['zugeordnet', strom.id, p.id],
      ],
    );
    assert.deepEqual(
      liste[0].felder.map((f) => f.key),
      ['vertragsnummer'],
    );
    assert.equal(liste[0].labels.vertragsnummer, 'Vertragsnummer');
    assert.equal(liste[0].darf, true);
    assert.ok((await d.mappenHistorie.historie(strom.id)).some((h) => h.daten.automatisch === true && h.art === 'geaendert'));

    // „Falsch“ am Ausfüllen: das Feld ist wieder leer, die Rückmeldung gespeichert.
    const f = await d.nachsehen.bewerte(liste[0].id, 'falsch', { ich: A, z });
    assert.equal(f.eintrag.bewertung?.wert, 'falsch');
    assert.ok(f.eintrag.rueckgaengig);
    assert.equal((await d.mappen.holeMappe(strom.id)).mappe.werte.vertragsnummer ?? null, null);
    await assert.rejects(d.nachsehen.rueckgaengig(liste[0].id, { ich: A, z }), (x: Error & { status?: number }) => x.status === 409);

    // Rückgängig der Zuordnung: Dokument zurück in der Post, Aufgabe „bitte prüfen“ erledigt.
    const r = await d.nachsehen.rueckgaengig(liste[1].id, { ich: A, z });
    assert.ok(r.eintrag.rueckgaengig);
    assert.equal((await d.mappen.holeMappe(p.id)).mappe.werte.stand, 'Neu');
    assert.ok(!(await d.mappen.holeMappe(p.id)).aufgaben.some((a) => a.art === 'zugeordnet' && !a.erledigt));
    assert.deepEqual(await d.nachsehen.liste({ ich: A, z }, { offen: true }), []);
    void anna;
  });

  it('Zuordnung rückgängig nimmt die daraus gefüllten Felder mit – hier und aus der Aufgabe; „Passt“ nur mit Bearbeiten', async () => {
    const { d, A, B, vertrag, strom, post, rufe } = await aufbau();
    await selbst(d, 'alles');
    const typ = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!;
    await d.mappentypen.aendereTyp(vertrag.id, { ...typ, autoZuordnen: true });
    const z = await d.rechtepruefung.zugriff(A);
    const w = { ich: A, z };

    // Über „Zum Nachsehen“: „Falsch“ an der Zuordnung – das Feld aus dieser Post wird wieder leer.
    await post(`${BRIEF}\nVertragsnummer SV-445566`, 'Erste');
    assert.equal((await d.mappen.holeMappe(strom.id)).mappe.werte.vertragsnummer, 'SV-445566');
    const [aus1, zu1] = await d.nachsehen.liste(w);
    assert.deepEqual([aus1.art, zu1.art], ['ausgefuellt', 'zugeordnet']);
    // Ben darf Verträge nur lesen: Er sieht die Einträge, bewerten darf er nicht.
    await d.berechtigungen.setzeBerechtigungen(vertrag.id, { grund: { ...NICHTS, R: true }, regeln: [] }, true);
    const wb = { ich: B, z: await d.rechtepruefung.zugriff(B) };
    const sichtBen = (await d.nachsehen.liste(wb)).find((e) => e.id === zu1.id);
    assert.equal(sichtBen?.darf, false);
    await assert.rejects(
      d.nachsehen.bewerte(zu1.id, 'passt', wb),
      (x: Error & { status?: number }) => x.status === 403 || x.status === 404,
    );
    assert.equal((await d.nachsehen.liste(w, { offen: true })).length, 2, 'nichts erledigt');
    const f = await d.nachsehen.bewerte(zu1.id, 'falsch', w);
    assert.equal(f.hinweis, undefined);
    assert.equal((await d.mappen.holeMappe(strom.id)).mappe.werte.vertragsnummer ?? null, null, 'Feld mit zurück');
    assert.deepEqual(await d.nachsehen.liste(w, { offen: true }), [], 'beide Einträge erledigt');

    // Aus der Aufgabe „Automatisch zugeordnet – bitte prüfen“: ebenso.
    const p2 = await post(`${BRIEF}\nVertragsnummer SV-778899`, 'Zweite');
    assert.equal((await d.mappen.holeMappe(strom.id)).mappe.werte.vertragsnummer, 'SV-778899');
    const aufgabe = (await d.mappen.holeMappe(p2.id)).aufgaben.find((a) => a.art === 'zugeordnet' && !a.erledigt)!;
    await rufe(A, 'POST', '/api/aufgaben/:id/rueckgaengig', { params: { id: aufgabe.id } });
    assert.equal((await d.mappen.holeMappe(p2.id)).mappe.werte.stand, 'Neu');
    assert.equal((await d.mappen.holeMappe(strom.id)).mappe.werte.vertragsnummer ?? null, null, 'Feld mit zurück');
    assert.deepEqual(await d.nachsehen.liste(w, { offen: true }), []);
  });

  it('Ausfüllen rückgängig: ein Feld, das seitdem jemand geändert hat, bleibt – mit Grund in Worten', async () => {
    const { d, A, anna, vertrag, strom, post } = await aufbau();
    await selbst(d, 'alles');
    const typ = (await d.mappentypen.typenFuer(await d.rechtepruefung.zugriff(A))).find((t) => t.id === vertrag.id)!;
    await d.mappentypen.aendereTyp(vertrag.id, { ...typ, autoZuordnen: true });
    await post(`${BRIEF}\nVertragsnummer SV-445566`, 'Abschlag');
    const z = await d.rechtepruefung.zugriff(A);
    await d.mappen.aendereMappe(strom.id, { werte: { vertragsnummer: 'SV-1' } }, anna.id, z);
    const [aus] = await d.nachsehen.liste({ ich: A, z });
    await assert.rejects(d.nachsehen.rueckgaengig(aus.id, { ich: A, z }), /„Vertragsnummer“ hat seitdem jemand geändert/);
    assert.equal((await d.mappen.holeMappe(strom.id)).mappe.werte.vertragsnummer, 'SV-1');
  });
});

describe('Geburtsdatum und eigene Nummern des Absenders (#2338)', () => {
  const datum = (t: string) => findeAngaben(t).datum?.wert ?? null;
  it('ein Geburtsdatum ist nie das Datum des Schreibens – deutsch und englisch, auch ohne ein anderes Datum', () => {
    for (const z of [
      'Lena Muster, geb. 14.03.1987',
      'Lena Muster geb 14.03.1987',
      'geboren am 14.03.1987',
      'geboren in Musterstadt am 14.03.1987',
      'Geburtsdatum des Kindes: 14.03.2017',
      'Geburtsdatum\n14.03.1987',
      'Lena Muster, born 1987-03-14',
      'born in Sampletown on 14.03.1987',
      'Date of birth: 14.03.1987',
      'DOB 1987-03-14',
    ])
      assert.equal(datum(`Praxis Beispiel\n${z}\nBericht`), null, z);
  });
  it('das Datum daneben zählt weiter', () => {
    assert.equal(datum('Lena Beispiel geb. Muster\nRechnung vom 05.01.2026'), '2026-01-05');
    assert.equal(datum('Patientin geboren 14.03.1987, Rechnung vom 05.01.2026'), '2026-01-05');
    assert.equal(datum('Musterstadt, 05.01.2026\nJonas, geboren am 02.01.2026'), '2026-01-05');
  });
  it('eigene Nummer des Absenders: Mitglied in einem Verband, Steuernummer auf der Rechnung – nie die des Empfängers', () => {
    const eigen = (t: string) => findeAngaben(t).nummern.map((n) => !!n.vomAbsender);
    assert.deepEqual(eigen('Mitglied im Berufsverband Beispiel e. V.\n(Mitgliedsnr.123456789)'), [true]);
    assert.deepEqual(eigen('Rechnung\nGesamt 10,00 €\nSteuernummer: 202/123/45678'), [true]);
    for (const t of [
      'Ihre Mitgliedsnummer: 4711-08',
      'Mitgliedsnummer: 4711-08',
      'Als Mitglied im Verein Beispiel (Mitgliedsnummer 4711-08) zahlen Sie weniger.',
      'Finanzamt Musterstadt\nEinkommensteuerbescheid\nSteuernummer: 202/123/45678',
      'Rechnung der Kanzlei\nIhre Steuernummer: 202/123/45678',
    ])
      assert.deepEqual(eigen(t), [false], t);
  });
});
