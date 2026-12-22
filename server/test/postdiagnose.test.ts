/**
 * „Warum liegt das in Neue Post?“ (#1879): reine Teile (Gründe, Hauptgrund, Zusammenfassung, Katalog, Bericht ohne
 * Inhalte) und im Kern (Auftrag nur lesend, Gründe je Post, Rechte, Routen nur mit Verwaltungsrecht). Firmen, Namen und
 * Nummern sind erfunden (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Auftrag } from '../../shared/src/auftrag';
import type { Katalog } from '../../shared/src/pakete';
import {
  berichtText,
  DIAGNOSE_EINSTELLUNG,
  fallAus,
  fasseDiagnoseZusammen,
  gruendeVon,
  katalogTypen,
  type DiagnoseRoh,
  type KatalogTyp,
} from '../../shared/src/postdiagnose';
import type { Register } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { katalogTreffer } from '../src/erkennung/postdiagnose';
import { kontext } from '../src/protokoll/protokoll';
import { routen } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const roh = (x: Partial<DiagnoseRoh> = {}): DiagnoseRoh => ({
  dokumente: 1,
  mitText: 1,
  schwelle: 0.3,
  sicherAb: 0.75,
  typen: [],
  katalog: [],
  nummern: [],
  direktesZiel: false,
  absender: 'bekannt',
  pflichtFehlt: 0,
  felderUnsicher: 0,
  ...x,
});

const ZAEHLER: KatalogTyp = {
  paket: 'haus',
  schluessel: 'zaehlerstand',
  name: 'Zählerstand',
  erkennbarAn: 'Zählerstand mit Zählernummer und Ablesung',
};

describe('Neue Post – Gründe (rein, #1879)', () => {
  it('ohne Dokument, ohne Text, kein Typ – und „bereit“, wenn nichts hindert', () => {
    assert.deepEqual(gruendeVon(roh({ dokumente: 0, mitText: 0 })), ['ohne-dokument']);
    assert.deepEqual(gruendeVon(roh({ mitText: 0 })), ['ohne-text']);
    assert.deepEqual(gruendeVon(roh({ typen: [{ typ: 'a', sicherheit: 0.2 }] })), ['kein-typ']);
    assert.deepEqual(gruendeVon(roh({ typen: [{ typ: 'a', sicherheit: 0.9 }] })), ['bereit']);
  });

  it('unsicher, knapp, neuer Typ, Pflichtfelder, Absender – Hauptgrund ist der erste in der festen Reihenfolge', () => {
    const g = gruendeVon(
      roh({
        typen: [
          { typ: 'a', sicherheit: 0.6, ohneBeispiele: true },
          { typ: 'b', sicherheit: 0.55 },
        ],
        pflichtFehlt: 2,
        absender: 'neu',
      }),
    );
    assert.deepEqual(g, ['typ-neu', 'typ-knapp', 'typ-unsicher', 'pflicht-fehlt', 'absender-neu']);
    assert.equal(
      fallAus('p', roh({ typen: [{ typ: 'a', sicherheit: 0.6, ohneBeispiele: true }] }), { jahr: 2024, kanal: 'Scan' }).haupt,
      'typ-neu',
    );
  });

  it('Paket passt nur, wenn Ablago keinen sicheren Typ hat oder der Katalog-Typ besser passt', () => {
    const k = [{ paket: 'haus', typ: 'zaehlerstand', name: 'Zählerstand', sicherheit: 0.6 }];
    assert.deepEqual(gruendeVon(roh({ katalog: k })), ['paket-passt', 'kein-typ']);
    assert.ok(!gruendeVon(roh({ katalog: k, typen: [{ typ: 'a', sicherheit: 0.9 }] })).includes('paket-passt'));
    assert.ok(gruendeVon(roh({ katalog: k, typen: [{ typ: 'a', sicherheit: 0.5 }] })).includes('paket-passt'));
  });

  it('Bezugsnummer ohne Mappe: nur Nummern, die auf eine andere Mappe zeigen, und nur ohne direkt gefundenes Ziel', () => {
    const sicher = { typen: [{ typ: 'a', sicherheit: 0.9 }] };
    assert.ok(gruendeVon(roh({ ...sicher, nummern: ['Versicherungsnummer'] })).includes('bezug-fehlt'));
    assert.ok(!gruendeVon(roh({ ...sicher, nummern: ['Versicherungsnummer'], direktesZiel: true })).includes('bezug-fehlt'));
    assert.ok(!gruendeVon(roh({ ...sicher, nummern: ['Rechnungsnummer'] })).includes('bezug-fehlt'), 'Nummer des Briefs selbst');
    const f = fallAus('p', roh({ ...sicher, nummern: ['Versicherungs-Nr.', 'Rechnungsnummer'] }), { jahr: null, kanal: null });
    assert.deepEqual(f.nummern, ['versicherungsnr'], 'nur die Art, nie die Nummer');
  });

  it('Katalog: nur nicht installierte Pakete; „Woran man ihn erkennt“, wenn der Katalog es hat', () => {
    const katalog = {
      pakete: [
        {
          id: 'haus',
          versionen: [{ inhalt: { mappentypen: [{ schluessel: 'zaehlerstand', name: 'Zählerstand', erkennbarAn: ZAEHLER.erkennbarAn }] } }],
        },
        { id: 'finanzen', versionen: [{ inhalt: { mappentypen: [{ schluessel: 'kontoauszug', name: 'Kontoauszug' }] } }] },
      ],
    } as unknown as Katalog;
    assert.deepEqual(katalogTypen(katalog, new Set(['finanzen'])), [ZAEHLER]);
    assert.deepEqual(
      katalogTypen(katalog, new Set()).map((x) => x.erkennbarAn ?? null),
      [ZAEHLER.erkennbarAn, null],
    );
  });

  it('Katalog-Treffer: Name als Überschrift oder genug Angaben aus „Woran man ihn erkennt“', () => {
    const brief =
      'Stadtwerke Beispielstadt\n\nZählerstand\n\nBitte teilen Sie uns bis 31.12. den Zählerstand mit. Zählernummer: 1APA0012345, Ablesung durch Sie.';
    const t = katalogTreffer(brief, [ZAEHLER], 0.3);
    assert.equal(t[0]?.typ, 'zaehlerstand');
    assert.deepEqual(katalogTreffer('Rechnung\nRechnungsnummer: R-1', [ZAEHLER], 0.3), []);
  });

  it('Zusammenfassung und Bericht: Anteile je Grund, je Jahr, Pakete – Kennung der Post zum Wiederfinden, eigene Typen nummeriert', () => {
    const faelle = [
      fallAus('post-1', roh({ katalog: [{ paket: 'haus', typ: 'zaehlerstand', name: 'Zählerstand', sicherheit: 0.6 }] }), {
        jahr: 2024,
        kanal: 'Scan',
      }),
      fallAus('post-2', roh({ typen: [{ typ: 'eigen-uuid', sicherheit: 0.9 }], nummern: ['Versicherungsnummer'] }), {
        jahr: 2024,
        kanal: 'Scan',
      }),
      fallAus('post-3', roh({ mitText: 0 }), { jahr: null, kanal: 'Ordner' }),
    ];
    const e = fasseDiagnoseZusammen(faelle, { am: '2026-12-03T00:00:00Z', von: 'u', dauerMs: 1, bestand: 3, katalog: 'ok', schwelle: 0.3 });
    assert.equal(e.geprueft, 3);
    assert.deepEqual(
      e.gruende.map((g) => [g.grund, g.haupt]),
      [
        ['ohne-text', 1],
        ['paket-passt', 1],
        ['bezug-fehlt', 1],
        ['kein-typ', 0],
      ],
    );
    assert.deepEqual(e.jePaket, [{ paket: 'haus', typ: 'zaehlerstand', name: 'Zählerstand', anzahl: 1 }]);
    assert.deepEqual(e.nummernArten, [{ art: 'versicherungsnummer', anzahl: 1, ohneMappe: 1 }]);
    assert.equal(e.jeJahr[0].jahr, 2024);
    const text = berichtText(e, () => null);
    assert.match(text, /haus:zaehlerstand/);
    assert.match(text, /eigener Typ 1/);
    assert.doesNotMatch(text, /eigen-uuid/, 'eigene Typen nur nummeriert');
    // Je Post Nummer und Kennung in der Reihenfolge der Liste „Einzelne Post“ (zum Wiederfinden, #1879).
    assert.match(text, new RegExp(`^1 · ${e.faelle[0].post} · `, 'm'));
    assert.match(text, new RegExp(`^3 · ${e.faelle[2].post} · `, 'm'));
  });
});

const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };
const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };

const ZAEHLERBRIEF = `Stadtwerke Beispielstadt · Postfach 9 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort

Zählerstand
Bitte teilen Sie uns bis 31.12.2025 Ihren Zählerstand mit. Zählernummer: 1APA0012345. Ablesung durch Sie.`;
const VERSICHERUNG = `Beispiel Versicherung AG · Musterweg 1 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort
Musterstadt, 15.11.2023

Beitragsanpassung zum 01.01.2024
Versicherungsnummer: LV-4711-0815
Sehr geehrte Frau Muster, Ihr Beitrag ändert sich.`;

/** Erfundene Rechnungen einer Praxis (#2338): Geburtsdatum der Patientin, Verbands- und Steuernummer der Praxis. */
const THERAPIE_DE = `Praxis Beispiel · Musterweg 1 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort

Rechnung
Musterstadt, 15.11.2026
Patientin geboren in Beispielort am 02.05.1984
Gesamtbetrag 180,00 €

Praxis Beispiel ist Mitglied im Berufsverband Beispieltherapie e. V.
(Mitgliedsnr.123456789), Steuernummer: 202/123/45678`;
const THERAPIE_EN = `Sample Practice · 1 Sample Street · Sampletown
Lena Muster, Lindenweg 4, 01234 Beispielort

Invoice
Date: 2026-11-15
Patient: Lena Muster, date of birth: 1984-05-02
Total 180.00 €

Member of the Sample Therapists Association (membership no. 123456789)`;
const VEREIN = `Sportverein Beispiel e. V. · Musterweg 2 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort
Musterstadt, 15.11.2026

Sie sind Mitglied im Sportverein Beispiel (Mitgliedsnr. 4711-08).`;

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    felder: [{ key: 'nr', label: 'Rechnungsnummer', typ: 'text', erkennung: {} }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const post = async (text: string | null) => {
    const p = await d.post.legePostAn({ betreff: 'Scan' }, { id: lena.id, name: 'Lena Muster' });
    const dok = (
      await d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'scan.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 x'),
        lena.id,
      )
    ).dokument;
    if (text) {
      await d.volltexte.schreibeVolltext(dok.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
      await d.erkennung.fuerPost(p.id);
    }
    return p;
  };
  return { d, konten, lena, A, rechnung, post };
}

async function fertig(a: Auftrag) {
  for (let i = 0; i < 500 && a.status === 'laeuft'; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(a.status, 'fertig', a.fehler);
}

describe('Neue Post – Diagnose im Kern (#1879)', () => {
  it('läuft als Auftrag, nur lesend; Gründe je Post; Ergebnis ohne Werte oder Inhalte', async () => {
    const x = await aufbau();
    const zaehler = await x.post(ZAEHLERBRIEF);
    const lv = await x.post(VERSICHERUNG);
    const leer = await x.post(null);
    const vorher = JSON.stringify(await x.d.kern.repo.listeMappen());
    const a = await x.d.erkennung.postdiagnose.starte(x.A, { id: x.lena.id, email: 'lena@example.org' }, [ZAEHLER]);
    assert.equal(a.abbrechbar, true);
    await fertig(a);
    assert.equal(JSON.stringify(await x.d.kern.repo.listeMappen()), vorher, 'nichts geändert');
    const gespeichert = JSON.stringify(await x.d.kern.einstellungen!.lies(DIAGNOSE_EINSTELLUNG));
    assert.doesNotMatch(gespeichert, /LV-4711|1APA|Stadtwerke|Versicherung AG|Muster/, 'keine Werte oder Inhalte im Ergebnis');
    const e = (await x.d.erkennung.postdiagnose.letztes(x.A))!;
    assert.equal(e.bestand, 3);
    assert.equal(e.katalog, 'ok');
    const fall = (id: string) => e.faelle.find((f) => f.post === id)!;
    assert.ok(fall(zaehler.id).gruende.includes('paket-passt'), JSON.stringify(fall(zaehler.id)));
    assert.equal(fall(zaehler.id).katalog[0]?.paket, 'haus');
    assert.ok(fall(lv.id).gruende.includes('bezug-fehlt'), JSON.stringify(fall(lv.id)));
    assert.deepEqual(fall(lv.id).nummern, ['versicherungsnummer']);
    assert.equal(fall(lv.id).jahr, 2023, 'Jahr aus dem Briefdatum');
    assert.equal(fall(leer.id).haupt, 'ohne-text');
    assert.ok(e.titel[lv.id] !== undefined, 'Titel erst beim Anzeigen');
    await x.d.erkennung.postdiagnose.loesche('lena@example.org');
    assert.equal(await x.d.erkennung.postdiagnose.letztes(x.A), null);
  });

  it('Geburtsjahr nie als Jahr des Briefs, auch bei alter Erkennung; Verbandsnummer des Absenders ist kein Grund (#2338)', async () => {
    const x = await aufbau();
    const personen = await x.d.mappentypen.legeTypAn({
      name: 'Person',
      felder: [
        { key: 'nachname', label: 'Nachname', typ: 'text', erkennung: { art: 'nachname' } },
        { key: 'geburtstag', label: 'Geburtstag', typ: 'datum' },
      ],
      register: [{ ...FELDER, felder: ['nachname', 'geburtstag'] }, DOKS],
    });
    const brief = await x.post('Praxis Beispiel · Musterweg 1 · 01067 Musterstadt\nLena Muster 14.03.1987\nTherapiebericht');
    const gespeichert = async () => (await x.d.erkennung.ergebnis(brief.id))!.angaben.datum?.wert ?? null;
    assert.equal(await gespeichert(), '1987-03-14', 'noch keine Mappe mit diesem Geburtstag');
    await x.d.mappen.legeMappeAn({ typId: personen.id, werte: { nachname: 'Muster', geburtstag: '1987-03-14' } }, x.lena.id);
    assert.equal(await gespeichert(), null, 'die alte Erkennung zählt nicht mehr');
    const rechnung = await x.post(THERAPIE_DE);
    const invoice = await x.post(THERAPIE_EN);
    const verein = await x.post(VEREIN);
    await fertig(await x.d.erkennung.postdiagnose.starte(x.A, { id: x.lena.id, email: 'lena@example.org' }, []));
    const e = (await x.d.erkennung.postdiagnose.letztes(x.A))!;
    const fall = (id: string) => e.faelle.find((f) => f.post === id)!;
    assert.equal(fall(brief.id).jahr, null);
    for (const p of [rechnung, invoice]) {
      assert.equal(fall(p.id).jahr, 2026);
      assert.ok(!fall(p.id).gruende.includes('bezug-fehlt'), JSON.stringify(fall(p.id)));
    }
    assert.ok(fall(verein.id).gruende.includes('bezug-fehlt'), 'die eigene Mitgliedsnummer zählt');
    assert.deepEqual(fall(verein.id).nummern, ['mitgliedsnummer']);
  });

  it('ändert keinen Stand: die Zahlen der Person bleiben gültig, keine Punkte während des Laufs (#1878)', async () => {
    const x = await aufbau();
    await x.post(ZAEHLERBRIEF);
    await x.post(VERSICHERUNG);
    const vorher = [x.d.stand.stand, x.d.mappenstand.stand];
    await kontext.run({ anfrage: 't', db: { anzahl: 0, ms: 0 }, benutzerId: x.lena.id }, async () =>
      fertig(await x.d.erkennung.postdiagnose.starte(x.A, { id: x.lena.id, email: 'lena@example.org' }, [ZAEHLER])),
    );
    assert.deepEqual([x.d.stand.stand, x.d.mappenstand.stand], vorher, 'Lesen der Codes zählt nicht als Änderung');
  });

  it('ohne Katalog: läuft trotzdem, sagt es, und nennt keinen Paketgrund', async () => {
    const x = await aufbau();
    await x.post(ZAEHLERBRIEF);
    await fertig(await x.d.erkennung.postdiagnose.starte(x.A, { id: x.lena.id, email: 'lena@example.org' }, null));
    const e = (await x.d.erkennung.postdiagnose.letztes(x.A))!;
    assert.equal(e.katalog, 'fehlt');
    assert.ok(!e.gruende.some((g) => g.grund === 'paket-passt'));
  });

  it('Rechte: nur Post, die die Person lesen darf; Fälle und Zahlen nur aus Post, die die anzeigende Person lesen darf', async () => {
    const x = await aufbau();
    const p = await x.post(VERSICHERUNG);
    const nichts = { ...x.A, admin: false, lesen: { offen: [x.rechnung.id], je: [] } };
    await fertig(await x.d.erkennung.postdiagnose.starte(nichts, { id: x.lena.id, email: 'lena@example.org' }, []));
    assert.equal((await x.d.erkennung.postdiagnose.letztes(x.A))!.bestand, 0, 'die nicht lesbare Post wird nicht gezogen');
    await fertig(await x.d.erkennung.postdiagnose.starte(x.A, { id: x.lena.id, email: 'lena@example.org' }, []));
    const voll = (await x.d.erkennung.postdiagnose.letztes(x.A))!;
    assert.equal(voll.geprueft, 1);
    assert.ok(voll.nummernArten.length > 0);
    // Eine zweite verwaltende Person, die die Post nicht lesen darf: weder Fall noch Zahlen daraus.
    const eng = (await x.d.erkennung.postdiagnose.letztes(nichts))!;
    assert.ok(!eng.faelle.some((f) => f.post === p.id), 'kein Fall ohne Leserecht');
    assert.equal(eng.titel[p.id], undefined);
    assert.deepEqual(
      [eng.bestand, eng.geprueft, eng.gruende, eng.nummernArten, eng.jeTyp, eng.jePaket, eng.jeJahr, eng.jeAbsender],
      [0, 0, [], [], [], [], [], []],
      'Zahlen nur aus sichtbarer Post',
    );
    assert.doesNotMatch(
      berichtText(eng, () => null),
      /versicherung/i,
      'auch nicht im Bericht',
    );
  });

  it('Routen nur mit Verwaltungsrecht', async () => {
    const x = await aufbau();
    const r = routen(x.d, x.konten, {}).filter((y) => y.pfad === '/api/werkbank/erkennung/neue-post');
    assert.equal(r.length, 3);
    assert.ok(r.every((y) => y.zugang === 'admin'));
  });
});
