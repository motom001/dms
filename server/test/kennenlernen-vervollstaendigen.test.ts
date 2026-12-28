/**
 * Was nach dem Kennenlernen fehlt, steht je Mappe als „Bitte vervollständigen“ bei der Person, die sich kümmert (#2657) –
 * mit echter Ablage und der Vorlage aus dem Fragen-Paket. Pakete und Personen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Zeile } from '../../shared/src/kennenlernen';
import type { Benutzer } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { zipPuffer } from '../src/formate/zip';
import { kontextTeile } from '../src/http/routen-kontext-teile';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { imModus } from './hilfen';

const PW = 'ein-langes-passwort';
const paket = (id: string, version: string, inhalt: Record<string, string>) => {
  const kopf = `schema: 1\nid: ${id}\nname: ${id}\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.285.0"\ninhalt:\n`;
  const manifest =
    kopf +
    Object.keys(inhalt)
      .map((x) => `  ${x}: inhalt/${x}.yaml\n`)
      .join('');
  const dateien = Object.entries({
    'manifest.yaml': manifest,
    ...Object.fromEntries(Object.entries(inhalt).map(([k, x]) => [`inhalt/${k}.yaml`, x])),
  });
  return zipPuffer(
    dateien.map(([name, x]) => ({ name, daten: Buffer.from(x) })),
    new Date('2026-01-01T12:00:00Z'),
  );
};
const MAPPENTYPEN = `- schluessel: vertrag
  name: Vertrag
  felder:
    - { key: name, label: Name, typ: text }
    - { key: anbieter, label: Anbieter, typ: text }
    - { key: iban, label: IBAN, typ: text, format: iban }
    - { key: zustaendig, label: Zuständig, typ: referenz, ziel: "dms:benutzer" }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name, anbieter, iban, zustaendig] }
`;
const VORLAGE = `- schluessel: vervollstaendigen
  name: Bitte vervollständigen
  wann: { art: sofort }
  fragen: [empfaenger, text]
  karten:
    - { art: aufgabe, als: benachrichtigung, empfaenger: [{ art: frage }], text: "Bitte vervollständigen: {eingabe}" }
`;
const FRAGEN = `fuer: privat
vorstellung: { titel: Hallo, text: Ich bin Ablago., bitte: Hast du Zeit? }
dank: { titel: Danke, text: Bis bald. }
seiten:
  - schluessel: leute
    titel: Wer?
    wozu: Darum.
    fragen: [{ schluessel: leute, art: haushalt }]
  - schluessel: konto
    titel: Konto?
    wozu: Darum.
    fragen:
      - schluessel: iban
        art: eingabe
        text: IBAN
        folgt:
          - { mappe: { typ: "vertraege:vertrag", kennung: konto, name: Konto, werte: { name: Konto, iban: "{iban}" } } }
          - { fehlt: Kontovertrag }
      - schluessel: lose
        art: eingabe
        text: Was noch?
        folgt: [{ fehlt: "{lose}" }, { fehlt: Kontokarte, zu: konto }]
  - schluessel: vertraege
    titel: Welche Verträge?
    wozu: Für Fristen.
    fragen:
      - { schluessel: namen, art: liste, text: Verträge }
      - schluessel: vertrag
        text: Details
        art: zeilen
        aus: [namen]
        folgt:
          - { mappe: { typ: "vertraege:vertrag", kennung: vertrag, name: "{wert}", werte: { name: "{wert}", anbieter: "{anbieter}", zustaendig: { konto: wer } } } }
          - { fehlt: "Vertrag {wert}" }
`;

async function aufbau({ vorlage = true } = {}) {
  const d = new Dienst(speicherRepo(), speicherDateien());
  const konten = new Konten(
    speicherKontoRepo(),
    () => null,
    () => 'http://localhost',
    d.systemtypen.benutzerspiegel(),
  );
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: PW });
  const { benutzer: jonas } = await konten.legeBenutzerAn(
    { email: 'jonas@example.org', name: 'Jonas Muster', rolle: 'mitglied', passwort: PW } as never,
    lena.id,
  );
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const p = new Paketverwaltung(d, { version: () => '0.360.0', benutzer: async () => [] });
  const installiere = async (x: Buffer) => {
    const { upload } = await p.hochladen(x, lena);
    await p.installiere({ upload, bestaetigt: true, rechteBestaetigt: true }, lena);
  };
  await installiere(paket('vertraege', '1.0.0', { mappentypen: MAPPENTYPEN }));
  await installiere(paket('zuhause', '1.0.0', { kennenlernen: FRAGEN, ...(vorlage ? { ablaufvorlagen: VORLAGE } : {}) }));
  const { kennenlernen } = kontextTeile(d, konten, {});
  const wer = imModus(lena);
  const LEUTE = [
    { name: 'Jonas', art: 'erwachsen', nachname: 'Muster' },
    { name: 'Mia', art: 'erwachsen', nachname: 'Muster' },
  ];
  return {
    d,
    lena,
    jonas,
    einrichten: async (namen: string[], vertrag: Zeile[], mehr = {}) => {
      await kennenlernen.merke(wer, 'zuhause', { zustand: 'pause', antworten: { leute: LEUTE, namen, vertrag, ...mehr } });
      return kennenlernen.einrichten(wer, 'zuhause');
    },
    offen: async (b: Benutzer) => {
      const l = await d.kern.repo.offeneAufgaben({ benutzerId: b.id });
      return Promise.all(
        l.map(async (a) => ({
          ...a,
          mappe: String((await d.kern.repo.holeMappe(a.mappeId))!.werte.name),
          zustaendig: (await d.kern.repo.holeMappe(a.mappeId))!.werte.zustaendig,
        })),
      );
    },
  };
}
const kurz = (l: Array<{ mappe: string; text: string }>) => l.map((a) => `${a.mappe} – ${a.text}`).sort();

describe('Kennenlernen: „Bitte vervollständigen“ statt einer Liste (#2657)', () => {
  it('jede Person bekommt ihre Mappen, wer keinen Zugang hat, steht im Text', async () => {
    const x = await aufbau();
    const e = await x.einrichten(
      ['Strom', 'Handy', 'Gas'],
      [
        { zeile: 'Strom', wer: 'Lena', anbieter: 'Ahorn' },
        { zeile: 'Handy', wer: 'Jonas' },
        { zeile: 'Gas', wer: 'Mia', anbieter: 'Ahorn', nummer: '7' },
      ],
    );
    assert.deepEqual([e.offen, e.ergebnis.liste], [[], []]);
    const lena = await x.offen(x.lena);
    assert.deepEqual(kurz(lena), [
      'Gas – Bitte vervollständigen: für Mia: Vertrag Gas',
      'Strom – Bitte vervollständigen: Vertrag Strom, Vertragsnummer',
    ]);
    const jonas = await x.offen(x.jonas);
    assert.deepEqual(kurz(jonas), ['Handy – Bitte vervollständigen: Vertrag Handy, Anbieter und Vertragsnummer']);
    assert.deepEqual([jonas[0].zustaendig, jonas[0].datum ?? null], [x.jonas.id, null]);
    assert.equal(lena.find((a) => a.mappe === 'Gas')!.zustaendig ?? null, null);
  });

  it('viele Mappen auf einmal gehen durch und zählen als eine Anwendung', async () => {
    const x = await aufbau();
    const namen = Array.from({ length: 30 }, (_, i) => `Vertrag ${i}`);
    const alle = [...namen, ...namen.map((n) => `${n} b`)];
    for (const teil of [alle.slice(0, 30), alle.slice(30)]) await x.einrichten(teil, []);
    assert.equal((await x.offen(x.lena)).length, 60);
    const verlauf = await x.d.kern.repo.zaehleAblaufVerlauf(x.lena.id, new Date(Date.now() - 60_000).toISOString(), ['angewendet']);
    assert.equal(verlauf, 2);
  });

  it('noch einmal: kein zweiter Eintrag, Neues kommt dazu, Abgehaktes nicht wieder', async () => {
    const x = await aufbau();
    const strom = (mehr = {}): Zeile[] => [{ zeile: 'Strom', wer: 'Lena', anbieter: 'Ahorn', nummer: '7', ...mehr }];
    await x.einrichten(['Strom'], strom());
    await x.einrichten(['Strom'], strom());
    assert.deepEqual(kurz(await x.offen(x.lena)), ['Strom – Bitte vervollständigen: Vertrag Strom']);
    await x.einrichten(['Strom'], strom({ nummer: '' }));
    const [offen, ...mehr] = await x.offen(x.lena);
    assert.deepEqual([offen.text, mehr], ['Bitte vervollständigen: Vertrag Strom, Vertragsnummer', []]);
    await x.d.vertretung.erledigeAufgabe(offen.id, x.lena);
    const e = await x.einrichten(['Strom'], strom({ nummer: '' }));
    assert.deepEqual([await x.offen(x.lena), e.ergebnis.liste], [[], []]);
    await x.einrichten(['Strom'], strom({ nummer: '', anbieter: '' }));
    assert.deepEqual(kurz(await x.offen(x.lena)), ['Strom – Bitte vervollständigen: Anbieter und Vertragsnummer']);
  });

  it('eine vertippte IBAN und `zu` hängen an ihrer Mappe; was keine hat, bleibt auf der Startseite', async () => {
    const x = await aufbau();
    const e = await x.einrichten([], [], { iban: 'DE00 1234', lose: 'Zeugnis' });
    assert.deepEqual(kurz(await x.offen(x.lena)), ['Konto – Bitte vervollständigen: Kontovertrag, Kontokarte, IBAN']);
    assert.deepEqual(
      e.ergebnis.liste.map((y) => y.text),
      ['Zeugnis'],
    );
  });

  it('ohne die Vorlage und mit abgeschalteter bleibt die Liste; danach geht nichts verloren', async () => {
    const ohne = await aufbau({ vorlage: false });
    const e = await ohne.einrichten(['Strom'], [{ zeile: 'Strom', wer: 'Lena', anbieter: 'A', nummer: '7' }]);
    assert.deepEqual([e.ergebnis.liste.map((y) => y.text), await ohne.offen(ohne.lena)], [['Vertrag Strom'], []]);

    const x = await aufbau();
    const v = await x.d.ablaeufe.vorlage('zuhause:vervollstaendigen');
    await x.d.kern.repo.speichereAblaufvorlage({ ...v, aktiv: false }, null, v.version);
    const zeile: Zeile[] = [{ zeile: 'Strom', wer: 'Lena', anbieter: 'A', nummer: '7' }];
    assert.equal((await x.einrichten(['Strom'], zeile)).ergebnis.liste.length, 1);
    const aus = await x.d.ablaeufe.vorlage('zuhause:vervollstaendigen');
    await x.d.kern.repo.speichereAblaufvorlage({ ...aus, aktiv: true }, null, aus.version);
    assert.equal((await x.einrichten(['Strom'], zeile)).ergebnis.liste.length, 0);
    assert.deepEqual(kurz(await x.offen(x.lena)), ['Strom – Bitte vervollständigen: Vertrag Strom']);
  });
});
