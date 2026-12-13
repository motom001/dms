/**
 * Erkennung (KW49): Verweisfeld aus einem Datum ableiten (#1648) und „Wie sicher ist Ablago?“ (#1645, #1713).
 * Kontoauszüge von Lena Muster bei einer erfundenen Bank; Nummern, IBAN und Daten sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SCHWELLE_STANDARD, erkennbarImText } from '../../shared/src/klassifizierung';
import type { Register } from '../../shared/src/model';
import { bereinigeAusDatum, datumFelderVon, erstesDatum, jahrPasst } from '../../shared/src/ausdatum';
import { TYP_FUND_ZEICHEN } from '../../shared/src/erkennung';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { Fachfehler } from '../src/grundlagen/fehler';

const meldet = (re: RegExp) => (e: unknown) => e instanceof Fachfehler && re.test(JSON.stringify(e.details ?? {}) + e.message);

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };
const AUSZUG = (von: string, bis: string) => `Sparkasse Musterstadt · Am Markt 1 · 01067 Musterstadt
F I N A N Z S T A T U S vom ${von} -
${bis}
Kontoinhaber Lena Muster
IBAN DE89 3704 0044 0532 0130 00
Kontostand 1.234,56 EUR`;

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const steuerjahr = await d.mappentypen.legeTypAn({
    name: 'Steuerjahr',
    titelVorlage: 'Steuerjahr {jahr}',
    felder: [{ key: 'jahr', label: 'Jahr', typ: 'text', pflicht: true }],
    register: [{ ...FELDER, felder: ['jahr'] }, DOKS],
  });
  const konto = await d.mappentypen.legeTypAn({
    name: 'Konto',
    felder: [{ key: 'iban', label: 'IBAN', typ: 'text', format: 'iban', wiederfinden: true }],
    register: [{ ...FELDER, felder: ['iban'] }, DOKS],
  });
  const kontoauszug = await d.mappentypen.legeTypAn({
    name: 'Kontoauszug',
    erkennbarAn: 'Kontoauszug einer Bank: Kontostand, Buchungen, Zeitraum, IBAN oder Kontonummer',
    felder: [
      { key: 'konto', label: 'Konto', typ: 'referenz', zielTyp: konto.id },
      { key: 'beginn', label: 'Von', typ: 'datum', erkennung: { art: 'datum' } },
      { key: 'ende', label: 'Bis', typ: 'datum', erkennung: { art: 'datum' } },
      {
        key: 'steuerjahr',
        label: 'Steuerjahr',
        typ: 'referenz',
        zielTyp: steuerjahr.id,
        ausDatum: { datumFeld: 'ende', zielFeld: 'jahr' },
      },
    ],
    register: [{ ...FELDER, felder: ['konto', 'beginn', 'ende', 'steuerjahr'] }, DOKS],
  });
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    erkennbarAn: 'Enthält Rechnungsnummer, Betrag und Zahlungsziel',
    felder: [{ key: 'nr', label: 'Rechnungsnummer', typ: 'text', erkennung: {} }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  // Zugriff erst nach den Mappentypen – er kennt die Typen beim Erzeugen.
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const j2012 = await d.mappen.legeMappeAn({ typId: steuerjahr.id, werte: { jahr: '2012' } }, lena.id);
  const post = async (text: string) => {
    const p = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const x = (
      await d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'auszug.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 a'),
        lena.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(x.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
    return x.id;
  };
  return { d, lena, A, steuerjahr, konto, kontoauszug, rechnung, j2012, post };
}

describe('Verweisfeld aus einem Datum ableiten (#1648)', () => {
  it('am Mappentyp gespeichert und geprüft', async () => {
    const x = await aufbau();
    assert.deepEqual(x.kontoauszug.felder.find((f) => f.key === 'steuerjahr')?.ausDatum, { datumFeld: 'ende', zielFeld: 'jahr' });
    await assert.rejects(
      x.d.mappentypen.legeTypAn({
        name: 'Nebenkosten',
        felder: [
          { key: 'titel', label: 'Titel', typ: 'text' },
          {
            key: 'steuerjahr',
            label: 'Steuerjahr',
            typ: 'referenz',
            zielTyp: x.steuerjahr.id,
            ausDatum: { datumFeld: 'titel', zielFeld: 'jahr' },
          },
        ],
        register: [{ ...FELDER, felder: ['titel', 'steuerjahr'] }],
      }),
      meldet(/kein Datumsfeld/),
    );
    await assert.rejects(
      x.d.mappentypen.legeTypAn({
        name: 'Nebenkosten',
        felder: [
          { key: 'ende', label: 'Ende', typ: 'datum' },
          {
            key: 'steuerjahr',
            label: 'Steuerjahr',
            typ: 'referenz',
            zielTyp: x.steuerjahr.id,
            ausDatum: { datumFeld: 'ende', zielFeld: 'gibtsnicht' },
          },
        ],
        register: [{ ...FELDER, felder: ['ende', 'steuerjahr'] }],
      }),
      meldet(/kein Feld „gibtsnicht“/),
    );
  });

  it('Aus Dokument ausfüllen: Von/Bis als Zeitraum, Steuerjahr als Vorschlag', async () => {
    const x = await aufbau();
    const r = await x.d.erkennung.fuerTyp(x.kontoauszug.id, { dokumente: [await x.post(AUSZUG('01.07.2012', '31.07.2012'))] }, x.A);
    assert.equal(r.vorschlaege.beginn?.wert, '2012-07-01');
    assert.equal(r.vorschlaege.ende?.wert, '2012-07-31');
    assert.equal(r.vorschlaege.steuerjahr?.wert, x.j2012.id);
    assert.match(r.vorschlaege.steuerjahr!.fundstelle, /„Bis“: Jahr 2012/);
    assert.equal(r.bezuege[x.j2012.id]?.titel, 'Steuerjahr 2012');
    assert.equal(r.neu.steuerjahr, undefined);
  });

  it('kein passendes Steuerjahr: „anlegen“ mit dem Jahr – angelegt wird nichts', async () => {
    const x = await aufbau();
    const vorher = (await x.d.kern.repo.listeMappen(x.steuerjahr.id)).length;
    const r = await x.d.erkennung.fuerTyp(x.kontoauszug.id, { dokumente: [await x.post(AUSZUG('01.07.2013', '31.07.2013'))] }, x.A);
    assert.equal(r.vorschlaege.steuerjahr, undefined);
    assert.deepEqual(r.neu.steuerjahr && { typId: r.neu.steuerjahr.typId, werte: r.neu.steuerjahr.werte }, {
      typId: x.steuerjahr.id,
      werte: { jahr: '2013' },
    });
    assert.equal((await x.d.kern.repo.listeMappen(x.steuerjahr.id)).length, vorher);
  });

  it('beim Ändern des Datums (Oberfläche): passende Mappe, sonst „anlegen“; mehrere passende: keine', async () => {
    const x = await aufbau();
    const f = (ende: string) => x.d.mappenEingaben.folgen({ typId: x.kontoauszug.id, werte: { ende } }, x.A);
    assert.deepEqual((await f('2012-12-31')).felder.steuerjahr, {
      quelle: 'ende',
      wert: x.j2012.id,
      titel: 'Steuerjahr 2012',
      typId: x.steuerjahr.id,
    });
    assert.deepEqual((await f('2014-01-31')).felder.steuerjahr, {
      quelle: 'ende',
      wert: null,
      neu: { typId: x.steuerjahr.id, werte: { jahr: '2014' } },
    });
    assert.deepEqual((await f('kein Datum')).felder.steuerjahr, { quelle: 'ende', wert: null });
    await x.d.mappen.legeMappeAn({ typId: x.steuerjahr.id, werte: { jahr: '2012' } }, x.lena.id);
    assert.deepEqual((await f('2012-07-31')).felder.steuerjahr, { quelle: 'ende', wert: null });
  });

  it('„Bis“ von Hand bei vorhandenem Steuerjahr (#1678): Vorschlag, auch wenn das Jahr als Zahl gespeichert ist', async () => {
    const x = await aufbau();
    const f = (ende: string, z = x.A) => x.d.mappenEingaben.folgen({ typId: x.kontoauszug.id, werte: { ende } }, z);
    // Wie von Hand: nur das Datum, nichts sonst (die Oberfläche fragt nach jeder Eingabe in „Bis“).
    assert.equal((await f('2012-05-20')).felder.steuerjahr.wert, x.j2012.id);
    // Ein Jahr, das eine Schnittstelle als Zahl in das Textfeld geschrieben hat, passt ebenso.
    const j2026 = await x.d.mappen.legeMappeAn({ typId: x.steuerjahr.id, werte: { jahr: '2026' } }, x.lena.id);
    const roh = await x.d.kern.repo.holeMappe(j2026.id);
    await x.d.kern.repo.aendereMappe(j2026.id, { ...roh!.werte, jahr: 2026 }, [], null);
    assert.equal((await f('2026-05-20')).felder.steuerjahr.wert, j2026.id);
    assert.ok(jahrPasst({ typ: 'text' }, 2026, '2026') && !jahrPasst({ typ: 'text' }, 2025, '2026'));
  });
});

describe('Mehrere Datumsfelder, das erste gefüllte zählt (#1730)', () => {
  /** Rechnung: steuerlich „Bezahlt am“, solange das leer ist, das Rechnungsdatum. */
  async function mitRechnung() {
    const x = await aufbau();
    const typ = await x.d.mappentypen.legeTypAn({
      name: 'Beleg',
      felder: [
        { key: 'datum', label: 'Rechnungsdatum', typ: 'datum', erkennung: { art: 'datum' } },
        { key: 'bezahlt_am', label: 'Bezahlt am', typ: 'datum' },
        {
          key: 'steuerjahr',
          label: 'Steuerjahr',
          typ: 'referenz',
          zielTyp: x.steuerjahr.id,
          ausDatum: { datumFeld: ['bezahlt_am', 'datum'], zielFeld: 'jahr' },
        },
      ],
      register: [{ ...FELDER, felder: ['datum', 'bezahlt_am', 'steuerjahr'] }, DOKS],
    });
    return { ...x, beleg: typ };
  }

  it('Einzelwert und Liste: bereinigt, Liste mit einem Feld wird zum Schlüssel, ungültige fallen weg', () => {
    assert.deepEqual(bereinigeAusDatum({ datumFeld: 'ende', zielFeld: 'jahr' }), { datumFeld: 'ende', zielFeld: 'jahr' });
    assert.deepEqual(bereinigeAusDatum({ datumFeld: [' bezahlt_am', 'datum', 'datum'], zielFeld: 'jahr' }), {
      datumFeld: ['bezahlt_am', 'datum'],
      zielFeld: 'jahr',
    });
    assert.deepEqual(bereinigeAusDatum({ datumFeld: ['ende'], zielFeld: 'jahr' }), { datumFeld: 'ende', zielFeld: 'jahr' });
    assert.equal(bereinigeAusDatum({ datumFeld: [], zielFeld: 'jahr' }), undefined);
    assert.equal(bereinigeAusDatum({ datumFeld: ['ende', 3], zielFeld: 'jahr' }), undefined);
    assert.equal(bereinigeAusDatum({ datumFeld: ['a', 'b', 'c', 'd', 'e', 'f'], zielFeld: 'jahr' }), undefined);
    assert.deepEqual(datumFelderVon({ datumFeld: 'ende' }), ['ende']);
    const a = { datumFeld: ['bezahlt_am', 'datum'] };
    assert.deepEqual(erstesDatum(a, { bezahlt_am: '', datum: '2025-12-01' }), { feld: 'datum', wert: '2025-12-01' });
    assert.deepEqual(erstesDatum(a, { bezahlt_am: '2026-01-10', datum: '2025-12-01' }), { feld: 'bezahlt_am', wert: '2026-01-10' });
    assert.equal(erstesDatum(a, { bezahlt_am: null }), null);
  });

  it('am Mappentyp gespeichert; jedes Feld der Liste muss ein Datumsfeld sein', async () => {
    const x = await mitRechnung();
    assert.deepEqual(x.beleg.felder.find((f) => f.key === 'steuerjahr')?.ausDatum, {
      datumFeld: ['bezahlt_am', 'datum'],
      zielFeld: 'jahr',
    });
    await assert.rejects(
      x.d.mappentypen.legeTypAn({
        name: 'Beleg2',
        felder: [
          { key: 'datum', label: 'Datum', typ: 'datum' },
          { key: 'titel', label: 'Titel', typ: 'text' },
          {
            key: 'steuerjahr',
            label: 'Steuerjahr',
            typ: 'referenz',
            zielTyp: x.steuerjahr.id,
            ausDatum: { datumFeld: ['datum', 'titel'], zielFeld: 'jahr' },
          },
        ],
        register: [{ ...FELDER, felder: ['datum', 'titel', 'steuerjahr'] }],
      }),
      meldet(/„titel“ ist kein Datumsfeld/),
    );
  });

  it('Oberfläche: das erste gefüllte Feld zählt; später gefülltes „Bezahlt am“ ergibt das neue Jahr', async () => {
    const x = await mitRechnung();
    const j2013 = await x.d.mappen.legeMappeAn({ typId: x.steuerjahr.id, werte: { jahr: '2013' } }, x.lena.id);
    const f = (werte: Record<string, string>) => x.d.mappenEingaben.folgen({ typId: x.beleg.id, werte }, x.A);
    // Beim Ablegen ist „Bezahlt am“ leer: das Rechnungsdatum.
    assert.deepEqual((await f({ bezahlt_am: '', datum: '2012-12-20' })).felder.steuerjahr, {
      quelle: 'datum',
      wert: x.j2012.id,
      titel: 'Steuerjahr 2012',
      typId: x.steuerjahr.id,
    });
    // Später bezahlt, im neuen Jahr: das neue Steuerjahr.
    assert.equal((await f({ bezahlt_am: '2013-01-08', datum: '2012-12-20' })).felder.steuerjahr.wert, j2013.id);
    assert.equal((await f({ bezahlt_am: '2013-01-08', datum: '2012-12-20' })).felder.steuerjahr.quelle, 'bezahlt_am');
    // Nur ein Feld der Liste genannt (wie bisher): es zählt.
    assert.equal((await f({ datum: '2012-03-01' })).felder.steuerjahr.wert, x.j2012.id);
    // Kein Jahr dazu: „anlegen“ mit dem Jahr aus „Bezahlt am“.
    assert.deepEqual((await f({ bezahlt_am: '2014-02-01', datum: '2012-12-20' })).felder.steuerjahr, {
      quelle: 'bezahlt_am',
      wert: null,
      neu: { typId: x.steuerjahr.id, werte: { jahr: '2014' } },
    });
    // Alle leer: nichts.
    assert.deepEqual((await f({ bezahlt_am: '', datum: '' })).felder.steuerjahr, { quelle: 'bezahlt_am', wert: null });
    // Keins der Felder genannt: kein Eintrag.
    assert.equal((await f({})).felder.steuerjahr, undefined);
  });

  it('Aus Dokument ausfüllen: Vorschlag aus dem ersten Feld der Liste, das einen Vorschlag hat', async () => {
    const x = await mitRechnung();
    const typ = (await x.d.kern.repo.holeTyp(x.beleg.id))!;
    type V = Parameters<typeof x.d.mappenEingaben.ausDatumVorschlaege>[1]['vorschlaege'];
    const vorher: V = { datum: { wert: '2012-11-02', sicherheit: 'hoch', fundstelle: 'Seite 1' } };
    const v = { vorschlaege: vorher, bezuege: {}, neu: {} };
    await x.d.mappenEingaben.ausDatumVorschlaege(typ, v, () => true, x.A);
    assert.equal(v.vorschlaege.steuerjahr?.wert, x.j2012.id);
    assert.match(v.vorschlaege.steuerjahr!.fundstelle, /„Rechnungsdatum“: Jahr 2012/);
    // Hat auch „Bezahlt am“ einen Vorschlag, zählt es (es steht in der Liste vorn).
    const j2013 = await x.d.mappen.legeMappeAn({ typId: x.steuerjahr.id, werte: { jahr: '2013' } }, x.lena.id);
    const vorschlaege: V = { ...v.vorschlaege, bezahlt_am: { wert: '2013-01-04', sicherheit: 'mittel', fundstelle: 'Seite 2' } };
    const w = { ...v, vorschlaege };
    await x.d.mappenEingaben.ausDatumVorschlaege(typ, w, () => true, x.A);
    assert.equal(w.vorschlaege.steuerjahr?.wert, x.j2012.id, 'ein schon vorhandener Vorschlag bleibt');
    delete w.vorschlaege.steuerjahr;
    await x.d.mappenEingaben.ausDatumVorschlaege(typ, w, () => true, x.A);
    assert.equal(w.vorschlaege.steuerjahr?.wert, j2013.id);
    assert.equal(w.vorschlaege.steuerjahr?.sicherheit, 'mittel');
  });
});

describe('Wie sicher ist Ablago? (#1645)', () => {
  it('je Typ, was fehlte: Überschrift, bekanntes Konto, „Woran man ihn erkennt“', async () => {
    const x = await aufbau();
    const r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [await x.post(AUSZUG('01.07.2012', '31.07.2012'))] }, x.A);
    assert.equal(r.schwelle, SCHWELLE_STANDARD);
    const g = r.gruende![x.kontoauszug.id];
    assert.deepEqual(
      g.find((y) => y.art === 'ueberschrift-fehlt'),
      { art: 'ueberschrift-fehlt' },
    );
    assert.deepEqual(
      g.find((y) => y.art === 'merkmal-fehlt'),
      { art: 'merkmal-fehlt', feld: 'konto', typId: x.konto.id },
    );
    const e = g.find((y) => y.art === 'erkennbar') as { gefunden: number; von: number };
    assert.ok(e.von >= 6 && e.gefunden >= 2 && e.gefunden < e.von, JSON.stringify(e));
    // Nur Kennungen und Zahlen – kein Text aus dem Dokument.
    assert.doesNotMatch(JSON.stringify(r.gruende), /Lena|DE89|1\.234/);
    // Steuerjahr verweist auf nichts mit Merkmalen; „Woran man ihn erkennt“ ist leer.
    assert.deepEqual(r.gruende![x.steuerjahr.id], [{ art: 'ueberschrift-fehlt' }, { art: 'erkennbar-leer' }]);
  });

  it('mit bekanntem Konto fehlt es nicht mehr – und der Typ steht unter den besten', async () => {
    const x = await aufbau();
    await x.d.mappen.legeMappeAn({ typId: x.konto.id, werte: { iban: 'DE89 3704 0044 0532 0130 00' } }, x.lena.id);
    const r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [await x.post(AUSZUG('01.07.2012', '31.07.2012'))] }, x.A);
    assert.equal(
      r.gruende![x.kontoauszug.id].find((y) => y.art === 'merkmal-fehlt'),
      undefined,
    );
    assert.equal(r.typen[0]?.typId, x.kontoauszug.id);
  });

  it('Überschrift weiter unten auf Seite 1 (#1713): Wasserzeichen und zweispaltiger Kopf, kein Gegenanzeichen', async () => {
    const x = await aufbau();
    const hu = await x.d.mappentypen.legeTypAn({
      name: 'Hauptuntersuchung',
      erkennbarAn: 'Prüfbericht mit Kennzeichen, Ergebnis und Prüfplakette',
      felder: [{ key: 'km', label: 'km-Stand', typ: 'text' }],
      register: [{ ...FELDER, felder: ['km'] }, DOKS],
    });
    // Erfundene Prüforganisation; das Wasserzeichen liest die Texterkennung in jeder Zeile mit (wie pdftotext -layout).
    const z = (links: string, rechts = '') => `${links.padEnd(48)}BEISPIELPRÜF   BEISPIELPRÜF${' '.repeat(14)}${rechts}`.trimEnd();
    const kopf = ['Beispielprüf GmbH · Prüfstraße 1', 'Lena Muster', 'Musterweg 2', '01069 Musterstadt'].map((l) => z(l));
    const daten = ['Kennzeichen: MU-LM 123', 'Prüfort: Musterstadt', 'km-Stand: 91.870', 'Hersteller: Beispielwerke'];
    const text = [
      ...kopf,
      ...[...daten, ...daten, ...daten].map((r) => z('', r)),
      z('Hauptuntersuchung gemäß § 29 StVZO', 'Ergebnis: ohne festgestellte Mängel'),
      z('Prüfplakette zugeteilt, nächste Untersuchung 05/2027'),
    ].join('\n');
    assert.ok(text.indexOf('Hauptuntersuchung') > TYP_FUND_ZEICHEN);
    const A = await x.d.rechtepruefung.zugriff({ id: x.lena.id, rolle: 'admin' });
    const r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [await x.post(text)] }, A);
    assert.equal(r.typen[0]?.typId, hu.id);
    assert.ok(r.typen[0].belege.some((b) => b.weg === 'kern'));
    const g = r.gruende![hu.id];
    assert.equal(
      g.find((y) => y.art === 'ueberschrift-fehlt' || y.art === 'gesenkt'),
      undefined,
      JSON.stringify(g),
    );
    assert.deepEqual(r.gruende![x.rechnung.id][0], { art: 'ueberschrift-fehlt' });
  });

  it('Schwelle im Expertenmodus: einstellbar, geprüft, ohne die Wahl der Erkennung zu ändern', async () => {
    const x = await aufbau();
    assert.equal((await x.d.erkennung.engineStand()).schwelle, SCHWELLE_STANDARD);
    const s = await x.d.erkennung.setzeStandard({ schwelle: 0.6 });
    assert.equal(s.schwelle, 0.6);
    assert.deepEqual(s.standard, { paket: null });
    await assert.rejects(x.d.erkennung.setzeStandard({ schwelle: 2 }), /zwischen 5 und 95 Prozent/);
    const brief = await x.post('Rechnung\nRechnungsnummer R-2026-117\nGesamtbetrag 184,20 EUR');
    let r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [brief] }, x.A);
    assert.equal(r.typen[0]?.typId, x.rechnung.id);
    assert.equal(r.schwelle, 0.6);
    // Überschrift und „Woran man ihn erkennt“ (#1673) zählen als Textwege zusammen wie einer (0,64, vorher 0,74);
    // ohne abgelegte Rechnung höchstens „wahrscheinlich“.
    const s0 = r.typen[0].sicherheit;
    assert.equal(s0, 0.64);
    await x.d.erkennung.setzeStandard({ schwelle: s0 });
    r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [brief] }, x.A);
    assert.equal(r.vorschlag?.typId, x.rechnung.id, 'genau an der Schwelle reicht es');
    await x.d.erkennung.setzeStandard({ schwelle: s0 + 0.01 });
    assert.equal((await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [brief] }, x.A)).vorschlag, null, 'darüber nicht mehr');
    await x.d.erkennung.setzeStandard({ schwelle: null });
    const v = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [brief] }, x.A);
    assert.equal(v.vorschlag?.typId, x.rechnung.id);
    assert.equal(v.schwelle, SCHWELLE_STANDARD);
  });

  it('Wörter aus „Woran man ihn erkennt“: ohne Füllwörter, nur Zahlen', () => {
    assert.deepEqual(erkennbarImText('Enthält Rechnungsnummer, Betrag und Zahlungsziel', 'Rechnungsnummer R-1, Betrag 12,00 EUR'), {
      gefunden: 2,
      von: 3,
    });
    assert.deepEqual(erkennbarImText('', 'irgendwas'), { gefunden: 0, von: 0 });
  });
});
