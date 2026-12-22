/**
 * Steckbriefe (#2331): Ein Paket beschreibt einen Standardbrief; Ablago erkennt ihn in einer leeren Ablage sicher, mit Art
 * und Feldern. Echter Installer wie `pakete-pruefen`. Briefe, Namen und Nummern sind erfunden.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { SICHER_AB } from '../../shared/src/klassifizierung';
import type { Steckbrief } from '../../shared/src/steckbrief';
import { DMS_STECKBRIEFE_AB, pruefeSteckbriefe, steckbriefFund } from '../../shared/src/steckbriefe';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { pruefePakete } from '../src/pakete/paketpruefung';
import { speicherRepo } from '../src/repo/speicher';
import { pdfMitText } from './hilfen';

const tmp = mkdtempSync(join(tmpdir(), 'steckbriefe-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

const TYPEN = `- schluessel: bescheid
  name: Bescheid
  titelVorlage: "{art} – {bescheid_vom}"
  felder:
    - { key: art, label: Art, typ: auswahl, pflicht: true, optionen: [Steuer, Rente, Sonstiges] }
    - { key: aktenzeichen, label: Aktenzeichen, typ: text, erkennung: { art: nummer } }
    - { key: bescheid_vom, label: Bescheid vom, typ: datum, erkennung: { art: datum } }
    - { key: gilt_ab, label: Gilt ab, typ: datum, erkennung: { art: datum } }
    - { key: betrag, label: Betrag, typ: betrag, waehrung: EUR, erkennung: { art: betrag } }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [art, aktenzeichen, bescheid_vom, gilt_ab, betrag] }
    - { key: dokumente, name: Dokumente, art: dokumente }
- schluessel: vorsorge
  name: Vorsorge
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text, pflicht: true }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }
`;
const STECKBRIEFE = `- schluessel: rentenbescheid
  name: Rentenbescheid
  typ: bescheid
  titel: [Rentenbescheid, Bescheid über Altersrente]
  aussteller: [Deutsche Rentenversicherung]
  merkmale: [Entgeltpunkte, Rentenbeginn, Monatlicher Zahlbetrag, Versicherungsverlauf]
  mindestens: 3
  ohne: [Dies ist keine Entscheidung]
  werte: { art: Rente }
  woerter: { betrag: [Monatlicher Zahlbetrag], gilt_ab: [Rentenbeginn], aktenzeichen: [Versicherungsnummer] }
`;
const BRIEF = `Deutsche Rentenversicherung Musterland
Postfach 1234, 01067 Musterstadt

Frau
Gertrud Muster
Lindenweg 4                                         Musterstadt, 12.03.2026
01234 Beispielort

Rentenbescheid

Versicherungsnummer: 99 140244 M 999

Sehr geehrte Frau Muster,
auf Ihren Antrag erhalten Sie Altersrente.

Rentenbeginn: 01.05.2026
Bruttorente: 1.420,10 €
Beitrag zur Krankenversicherung: 121,42 €
Monatlicher Zahlbetrag: 1.262,48 €

Der Berechnung liegen 36,1200 Entgeltpunkte zugrunde. Einzelheiten stehen in der Anlage.
Gegen diesen Bescheid können Sie innerhalb eines Monats Widerspruch erheben.`;

const manifest = (steckbriefe: boolean) =>
  `schema: 1\nid: aemter\nname: Ämter\nversion: 1.0.0\nbeschreibung: Post vom Amt.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.355.0"\n` +
  `inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n${steckbriefe ? '  steckbriefe: inhalt/steckbriefe.yaml\n' : ''}`;

async function installiere(steckbriefe: string | null) {
  const repo = speicherRepo();
  const o = mkdtempSync(join(tmp, 'p-'));
  const dateien = {
    'manifest.yaml': manifest(steckbriefe !== null),
    'inhalt/mappentypen.yaml': TYPEN,
    ...(steckbriefe === null ? {} : { 'inhalt/steckbriefe.yaml': steckbriefe }),
  };
  for (const [n, x] of Object.entries(dateien)) {
    mkdirSync(dirname(join(o, n)), { recursive: true });
    writeFileSync(join(o, n), x);
  }
  const [erg] = await pruefePakete([o], { version: DMS_STECKBRIEFE_AB, repo });
  return { repo, erg };
}

async function aufbau(steckbriefe: string | null = STECKBRIEFE) {
  const { repo, erg } = await installiere(steckbriefe);
  assert.deepEqual([erg.ok, erg.gruende], [true, []]);
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const bescheid = (await repo.listeTypen()).find((x) => x.schluessel === 'aemter:bescheid')!;
  const post = await d.post.legePostAn({ betreff: 'Scan' }, { id: 'p', name: 'Lena Muster' });
  const dok = (
    await d.dokumente.ladeHoch(post.id, { register: 'dokumente', name: 'scan.pdf', typ: 'application/pdf' }, pdfMitText(['Scan']), null)
  ).dokument.id;
  await d.volltexte.schreibeVolltext(dok, { text: BRIEF }, { id: 'p', herkunft: 'Test', paket: false });
  return { d, repo, bescheid, dok };
}

describe('Steckbriefe (#2331)', () => {
  it('Rentenbescheid: sicher in einer leeren Ablage, mit Art, Beginn, Zahlbetrag und Nummer', async () => {
    const { d, bescheid, dok } = await aufbau();
    const k = await d.erkennung.klassifizierung.klassifiziere({ dokumente: [dok] });
    assert.equal(k.vorschlag?.typId, bescheid.id);
    assert.ok(k.vorschlag!.sicherheit >= SICHER_AB, String(k.vorschlag!.sicherheit));
    const b = k.vorschlag!.belege.find((x) => x.weg === 'steckbrief');
    assert.equal(b?.wort, 'Rentenbescheid');
    assert.ok(!k.gruende?.[bescheid.id].some((g) => g.art === 'ohne-beispiele'), 'widerspricht nicht mehr');
    const v = (await d.erkennung.fuerTyp(bescheid.id, { dokumente: [dok] })).vorschlaege;
    assert.deepEqual([v.art?.wert, v.art?.sicherheit], ['Rente', 'hoch']);
    assert.deepEqual(v.betrag?.wert, { betrag: 1262.48, waehrung: 'EUR' });
    assert.equal(v.gilt_ab?.wert, '2026-05-01');
    assert.equal(v.aktenzeichen?.wert, '99 140244 M 999');
  });

  it('„offen“ lässt ein Feld leer, statt den falschen Betrag vorzuschlagen', async () => {
    const zeile = STECKBRIEFE.split('\n').find((z) => z.includes('woerter:') && z.includes('betrag'))!;
    const { d, bescheid, dok } = await aufbau(STECKBRIEFE.replace(zeile, '  offen: [betrag]'));
    const v = (await d.erkennung.fuerTyp(bescheid.id, { dokumente: [dok] })).vorschlaege;
    assert.equal(v.betrag, undefined);
    assert.equal(v.art?.wert, 'Rente');
  });

  it('ohne Steckbrief bleibt es bei „wahrscheinlich“', async () => {
    const { d, dok } = await aufbau(null);
    const k = await d.erkennung.klassifizierung.klassifiziere({ dokumente: [dok] });
    assert.ok((k.vorschlag?.sicherheit ?? 0) < SICHER_AB);
  });

  it('im Zweifel keiner: kein Titel, fremder Absender, zu wenige Merkmale, Ausschluss, nur im Satz genannt', async () => {
    const { repo } = await aufbau();
    const pakete = await repo.listePakete();
    const fund = (text: string) => steckbriefFund(text, pakete)?.steckbrief.schluessel ?? null;
    assert.equal(fund(BRIEF), 'rentenbescheid');
    assert.equal(fund(BRIEF.replace('Rentenbescheid\n', 'Mitteilung\n')), null);
    assert.equal(fund(BRIEF.replace('Deutsche Rentenversicherung', 'Beispielversicherung')), null);
    assert.equal(fund(BRIEF.replace('Rentenbeginn', 'Beginn').replace('Entgeltpunkte', 'Punkte')), null);
    assert.equal(fund(`${BRIEF}\nDies ist keine Entscheidung.`), null);
    assert.equal(fund(BRIEF.replace('Rentenbescheid\n', 'Sie fragten nach dem Stand. Ihr Rentenbescheid folgt.\n')), null);
    assert.equal(fund(BRIEF.replace('Entgeltpunkte', 'Entgelt-\npunkte')), 'rentenbescheid', 'Trennung am Zeilenende');
  });

  it('Steckbriefe verschiedener Mappentypen für denselben Brief: keiner', () => {
    const s = (schluessel: string, typ: string): Steckbrief => ({
      schluessel,
      name: schluessel,
      typ,
      titel: ['Rentenbescheid'],
      merkmale: ['Entgeltpunkte', 'Rentenbeginn', 'Zahlbetrag'],
      mindestens: 3,
    });
    const paket = (...steckbriefe: Steckbrief[]) => [{ typen: { a: '1', b: '2' }, steckbriefe }];
    assert.equal(steckbriefFund(BRIEF, paket(s('x', 'a'), s('y', 'b'))), null);
    assert.equal(steckbriefFund(BRIEF, paket(s('x', 'a'), s('y', 'a')))?.typId, '1');
    assert.equal(steckbriefFund(BRIEF, paket(s('x', 'fehlt'))), null, 'Mappentyp gibt es nicht mehr');
  });

  it('lehnt beim Installieren ab, was nicht passt, mit Stelle und Grund', async () => {
    const kaputt = `- schluessel: a
  name: A
  typ: fremd
  titel: [Ab]
  merkmale: [Entgeltpunkte, entgeltpunkte]
- schluessel: b
  name: B
  typ: bescheid
  titel: [Bescheid B]
  aussteller: [Amt Muster]
  merkmale: [Eins zwei, Drei vier]
  mindestens: 1
  farbe: rot
  werte: { art: Pflege, betrag: "1" }
  woerter: { gibtsnicht: [Wort] }
  offen: [art]
`;
    const { erg } = await installiere(kaputt);
    assert.equal(erg.ok, false);
    const text = erg.gruende.join('\n');
    for (const e of [
      '[1]: „fremd“ ist kein Mappentyp',
      '[1].titel: 1 bis',
      '[1].merkmale: Ein Eintrag steht doppelt',
      '[2]: „mindestens“ zwischen 2 und 2',
      '[2]: unbekannte Angabe „farbe“',
      '[2].werte: „Pflege“ ist keine Option von „art“',
      '[2].werte: „betrag“ ist kein Auswahlfeld',
      '[2].woerter: „gibtsnicht“ ist kein Feld',
      '[2].offen: „art“ ist kein Feld',
    ])
      assert.ok(text.includes(e), `${e}\n---\n${text}`);
    assert.deepEqual(pruefeSteckbriefe([], new Map()), { steckbriefe: [], fehler: [] });
  });
});
