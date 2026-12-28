/**
 * Kennenlernen aus einem Paket (#2519): `inhalt.kennenlernen` lesen und streng prüfen (echter Installer wie
 * `pakete-pruefen`), am installierten Paket speichern und in „Was mitkommt“ nennen; dazu die reinen Regeln, welche
 * Seiten dran sind und was aus den Antworten folgt. Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { parse } from 'yaml';
import { DMS_KENNENLERNEN_AB, kennenlernText, type GespraechStand } from '../../shared/src/kennenlernen';
import { seitenJetzt } from '../../shared/src/kennenlernen-ablauf';
import { folgenAus, wohin, type FolgeMappe } from '../../shared/src/kennenlernen-folgen';
import { pruefeKennenlernen } from '../../shared/src/kennenlernen-pruefen';
import { mitkommtKurz } from '../../shared/src/mitkommt';
import { pruefePakete } from '../src/pakete/paketpruefung';
import { speicherRepo } from '../src/repo/speicher';

const tmp = mkdtempSync(join(tmpdir(), 'kennenlernen-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

const FRAGEN = `fuer: privat
vorstellung:
  titel: Hallo, ich bin Ablago!
  text: Ich würde dich gern ein bisschen kennenlernen.
  bitte: Hast du drei Minuten?
  beschriftungen: { en: { titel: "Hello, I am Ablago!" } }
dank: { titel: "Danke, {name}!", text: Jetzt habe ich einen ersten Eindruck. }
seiten:
  - schluessel: haushalt
    titel: Wer gehört zu deinem Haushalt?
    wozu: Dann weiß ich, wem ein Brief gehört.
    fragen:
      - schluessel: leute
        art: haushalt
        folgt: [{ mappe: { typ: "basis:person", name: "{wert}", werte: { name: "{wert}" } } }]
  - schluessel: wohnen
    titel: Wie wohnst du?
    titel_mehrere: Wie wohnt ihr?
    wozu: Davon hängt ab, welche Papiere ankommen.
    fragen:
      - schluessel: wohnen
        art: auswahl
        antworten:
          - schluessel: miete
            text: Zur Miete
            sagt: Zur Miete, gemerkt.
            bild: schluessel
            folgt:
              - paket: vertraege
              - fehlt: Mietvertrag
                beschriftungen: { en: { fehlt: Rental agreement } }
          - schluessel: haus
            text: Im eigenen Haus
            folgt:
              - mappe: { typ: "haus:immobilie", name: Unser Haus, werte: { bezeichnung: Unser Haus, selbst_genutzt: true } }
                wenn: { frage: leute, ab: 1 }
              - mappe: { typ: "haus:immobilie", name: Mein Haus, werte: { bezeichnung: Mein Haus } }
                wenn: { frage: vermieter, keine_von: [ja] }
              - naechstes: Grundsteuerbescheid ablegen
              - { naechstes: Postfach verbinden, wohin: postfaecher, beschriftungen: { en: { naechstes: Connect the mailbox } } }
      - schluessel: vermieter
        art: auswahl
        text: Kennst du deinen Vermieter?
        wenn: { frage: wohnen, eine_von: [miete] }
        antworten: [{ schluessel: ja, text: Ja }, { schluessel: nein, text: Nein, allein: true }]
      - schluessel: vermietername
        art: eingabe
        text: Name
        beispiel: z. B. Genossenschaft Ahornfeld
        wenn: [{ frage: vermieter, eine_von: [ja] }]
        folgt:
          - mappe: { typ: "basis:organisation", name: "{wert}", werte: { name: "{wert}", ort: "{vermieterort}" } }
          - notiz: "{wert} in {vermieterort}"
      - schluessel: vermieterort
        art: eingabe
        text: Ort
        wenn: { frage: vermietername, gefuellt: true }
  - schluessel: arbeit
    titel: "Was machst du beruflich, {name}?"
    wozu: Daraus sehe ich, ob Gehaltszettel kommen.
    teil: ich
    andere: { titel: "Was macht {person} beruflich?" }
    fragen:
      - schluessel: beruf
        art: auswahl
        mehrere: true
        antworten:
          - { schluessel: angestellt, text: Angestellt, folgt: [{ paket: finanzen }, { fehlt: "Arbeitsvertrag von {person}" }] }
          - { schluessel: rente, text: In Rente, folgt: [{ paket: finanzen }] }
  - schluessel: kinder
    titel: Bekommt ihr Kindergeld?
    wozu: Dann erkenne ich den Bescheid.
    wenn: { frage: leute, ab: 1, art: kind }
    fragen: [{ schluessel: kindergeld, art: auswahl, antworten: [{ schluessel: ja, text: Ja }] }]
`;
const manifest = (mit: boolean) =>
  `schema: 1\nid: kennenlernen_probe\nname: Kennenlernen Probe\nversion: 1.0.0\nbeschreibung: Fragen.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=${DMS_KENNENLERNEN_AB}"\n${mit ? 'inhalt:\n  kennenlernen: inhalt/kennenlernen.yaml\n' : ''}`;

let nr = 0;
async function installiere(fragen: string | null, sprache?: 'en') {
  const pfad = join(tmp, `p${nr++}`);
  const dateien = { 'manifest.yaml': manifest(fragen !== null), ...(fragen === null ? {} : { 'inhalt/kennenlernen.yaml': fragen }) };
  for (const [n, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(pfad, n)), { recursive: true });
    writeFileSync(join(pfad, n), inhalt);
  }
  const repo = speicherRepo();
  const [erg] = await pruefePakete([pfad], { version: DMS_KENNENLERNEN_AB, repo, ...(sprache ? { sprache } : {}) });
  return { erg, paket: (await repo.listePakete())[0] };
}
const gespraech = () => {
  const { gespraech: g, fehler } = pruefeKennenlernen(parse(FRAGEN) as Record<string, unknown>);
  assert.deepEqual(fehler, []);
  return g!;
};
const stand = (antworten: GespraechStand['antworten'], andere?: GespraechStand['andere']): GespraechStand => ({
  ich: 'Lena',
  antworten,
  andere,
});
const TOM = { name: 'Tom', art: 'erwachsen' as const };
const MIA = { name: 'Mia', art: 'kind' as const };
const ohneSchluessel = (l: FolgeMappe[]) => l.map(({ schluessel: _s, ...rest }) => rest);
const dran = (s: GespraechStand) => seitenJetzt(gespraech(), s).map((x) => [x.seite.schluessel, x.person, x.fragen.length]);

describe('Kennenlernen im Paket: inhalt.kennenlernen (#2519)', () => {
  it('installiert das Paket, speichert die Fragen und nennt sie unter „Was mitkommt“', async () => {
    const { erg, paket } = await installiere(FRAGEN);
    assert.deepEqual([erg.ok, erg.gruende], [true, []]);
    assert.equal(paket.kennenlernen?.fuer, 'privat');
    assert.equal(paket.kennenlernen?.seiten.length, 4);
    // Eine einzelne Bedingung steht gespeichert als Liste, `teil` hat seine Vorgabe.
    assert.deepEqual(paket.kennenlernen?.seiten[3].wenn, [{ frage: 'leute', ab: 1, art: 'kind' }]);
    assert.deepEqual(
      paket.kennenlernen?.seiten.map((s) => s.teil),
      ['alle', 'alle', 'ich', 'alle'],
    );
    assert.deepEqual(paket.mitkommt?.kennenlernen, { fuer: 'privat', seiten: 4 });
    assert.match(mitkommtKurz(paket.mitkommt!), /Kennenlernen mit Fragen/);
  });

  it('lässt Pakete ohne Kennenlernen, wie sie sind', async () => {
    const { erg, paket } = await installiere(null);
    assert.equal(erg.ok, true);
    assert.equal(paket.kennenlernen, undefined);
    assert.equal(paket.mitkommt?.kennenlernen, undefined);
  });

  it('nennt beim Ablehnen Datei und Stelle, auf Deutsch und Englisch', async () => {
    const falsch = FRAGEN.replace('sagt: Zur Miete, gemerkt.', 'sage: Hm');
    const de = await installiere(falsch);
    assert.equal(de.erg.ok, false);
    assert.deepEqual(de.erg.gruende.slice(1), ['inhalt/kennenlernen.yaml: seiten[1].fragen[0].antworten[0]: unbekannte Angabe sage.']);
    const en = await installiere(falsch, 'en');
    assert.match(en.erg.gruende[1], /antworten\[0\]: unknown entry sage\./);
  });

  const FEHLER: Array<[string, string, string, RegExp]> = [
    ['doppelte Frage', 'schluessel: vermieterort', 'schluessel: vermieter', /Schlüssel „vermieter“ gibt es schon/],
    ['Bedingung auf unbekannte Frage', 'frage: wohnen, eine', 'frage: wohnort, eine', /„wohnort“ ist keine frühere Frage/],
    ['Bedingung auf spätere Frage', 'frage: wohnen, eine_von: [miete]', 'frage: beruf, eine_von: [rente]', /„beruf“ ist keine frühere/],
    ['Bedingung auf sich selbst', 'frage: leute, ab: 1, art: kind', 'frage: kindergeld, gefuellt: true', /„kindergeld“ ist keine frühere/],
    ['unbekannte Antwort', 'eine_von: [miete]', 'eine_von: [pacht]', /hat keine Antwort pacht/],
    ['Prüfung passt nicht zur Art', 'leute, ab: 1, art: kind', 'leute, eine_von: [kind]', /genau eine Prüfung/],
    ['zu langer Text', 'Wie wohnst du?', 'W'.repeat(121), /titel erwartet einen Text mit höchstens 120 Zeichen/],
    ['unbekannter Platzhalter', '{wert} in {vermieterort}', '{wert} in {stadt}', /Platzhalter „stadt“ gibt es hier nicht/],
    ['Mappe ohne Paket', 'basis:organisation', 'organisation', /typ „organisation“ muss paket:mappentyp heißen/],
    ['Mappe ohne Namen', 'name: Unser Haus, ', '', /mappe.name/],
    ['falsche Paket-Id', 'paket: vertraege', 'paket: Verträge!', /keine gültige Paket-Id/],
    ['unbekanntes Bild', 'bild: schluessel', 'bild: rakete', /Das bild „rakete“ gibt es nicht/],
    ['unbekannte Art', 'art: haushalt', 'art: familie', /Die Art „familie“ gibt es nicht/],
    ['zwei Folgen in einem Eintrag', '- paket: vertraege', '- { paket: vertraege, notiz: x }', /genau eines von/],
    ['unbekannter Weg', 'wohin: postfaecher', 'wohin: https://example.org', /unbekannte Angabe wohin: https/],
    ['Weg ohne nächsten Schritt', '- paket: vertraege', '- { paket: vertraege, wohin: postfaecher }', /unbekannte Angabe wohin/],
    ['für wen fehlt', 'fuer: privat', 'fuer: alle', /fuer erwartet privat oder beruflich/],
    ['reservierter Schlüssel', 'schluessel: beruf\n', 'schluessel: name\n', /ungültiger Schlüssel „name“/],
    ['andere ohne teil: ich', '    teil: ich\n', '', /geht nur mit teil: ich/],
    ['Übersetzung ohne deutschen Text', '{ en: { fehlt: Rental agreement } }', '{ en: { notiz: x } }', /unbekannte Angabe notiz/],
  ];
  for (const [name, alt, neu, muster] of FEHLER)
    it(`lehnt ab: ${name}`, () => {
      assert.ok(FRAGEN.includes(alt));
      const { gespraech: g, fehler } = pruefeKennenlernen(parse(FRAGEN.replace(alt, neu)) as Record<string, unknown>);
      assert.equal(g, undefined);
      assert.match(fehler.join('\n'), muster);
    });

  it('lehnt eine leere oder verformte Datei ab, statt abzustürzen', () => {
    for (const roh of [{}, { seiten: 'x' }, { fuer: 'privat', vorstellung: 1, dank: [], seiten: [{ fragen: [{ antworten: [null] }] }] }])
      assert.ok(pruefeKennenlernen(roh).fehler.length > 0);
  });
});

describe('Kennenlernen: welche Seiten dran sind (#2519)', () => {
  it('zeigt Fragen erst, wenn frühere Antworten dazu passen', () => {
    assert.deepEqual(dran(stand({})), [
      ['haushalt', undefined, 1],
      ['wohnen', undefined, 1],
      ['arbeit', undefined, 1],
    ]);
    assert.deepEqual(dran(stand({ wohnen: ['miete'], vermieter: ['ja'], vermietername: 'Ahorn' }))[1], ['wohnen', undefined, 4]);
    assert.deepEqual(dran(stand({ leute: [TOM] })).length, 3);
    assert.deepEqual(dran(stand({ leute: [TOM, MIA] })).at(-1), ['kinder', undefined, 1]);
  });

  it('zählt Antworten auf Fragen nicht, die nicht mehr dran sind', () => {
    // Erst Miete mit Vermieter, dann doch das eigene Haus: die alte Antwort „vermieter: ja“ bleibt gespeichert.
    const s = stand({ wohnen: ['haus'], vermieter: ['ja'], vermietername: 'Ahorn' });
    assert.deepEqual(dran(s)[1], ['wohnen', undefined, 1]);
    assert.deepEqual(ohneSchluessel(folgenAus(gespraech(), s).mappen), [
      { typ: 'haus:immobilie', name: 'Mein Haus', werte: { bezeichnung: 'Mein Haus' } },
    ]);
  });

  it('stellt eine Seite auch für andere Erwachsene, nicht für Kinder oder Fremde', () => {
    const s = stand({ leute: [TOM, MIA] }, { arbeit: ['Tom', 'Mia', 'Jonas'], wohnen: ['Tom'] });
    assert.deepEqual(
      dran(s).filter(([, p]) => p),
      [['arbeit', 'Tom', 1]],
    );
  });
});

describe('Kennenlernen: was aus den Antworten folgt (#2519)', () => {
  it('sammelt ohne Doppelte und nennt das Paket jeder Mappe', () => {
    const s = stand({ leute: [TOM], wohnen: ['haus'], beruf: ['angestellt', 'rente'], 'beruf@Tom': ['angestellt'] }, { arbeit: ['Tom'] });
    const f = folgenAus(gespraech(), s);
    assert.deepEqual(f.pakete, ['basis', 'haus', 'finanzen']);
    assert.deepEqual(ohneSchluessel(f.mappen)[0], { typ: 'basis:person', name: 'Tom', werte: { name: 'Tom' } });
    assert.deepEqual(ohneSchluessel(f.mappen)[1], {
      typ: 'haus:immobilie',
      name: 'Unser Haus',
      werte: { bezeichnung: 'Unser Haus', selbst_genutzt: true },
    });
    assert.deepEqual(f.fehlt, ['Arbeitsvertrag von Lena', 'Arbeitsvertrag von Tom']);
    assert.deepEqual(f.naechstes, ['Grundsteuerbescheid ablegen', 'Postfach verbinden']);
  });

  it('weiß zu einem nächsten Schritt den Weg, in jeder Sprache (#2589)', () => {
    const g = gespraech();
    assert.equal(wohin(g, 'Postfach verbinden'), 'postfaecher');
    assert.equal(wohin(g, 'Connect the mailbox'), 'postfaecher');
    assert.equal(wohin(g, 'Grundsteuerbescheid ablegen'), undefined);
  });

  it('lässt Werte und Sätze weg, zu denen eine Angabe fehlt', () => {
    const s = { wohnen: ['miete'], vermieter: ['ja'], vermietername: ' Genossenschaft Ahornfeld ' };
    const ohne = folgenAus(gespraech(), stand(s));
    assert.deepEqual(ohneSchluessel(ohne.mappen), [
      { typ: 'basis:organisation', name: 'Genossenschaft Ahornfeld', werte: { name: 'Genossenschaft Ahornfeld' } },
    ]);
    assert.deepEqual(ohne.notizen, []);
    const mit = folgenAus(gespraech(), stand({ ...s, vermieterort: 'Ahornfeld' }));
    assert.deepEqual(mit.notizen, ['Genossenschaft Ahornfeld in Ahornfeld']);
  });

  it('nimmt Texte in der Sprache der Person, sonst Deutsch', () => {
    const g = gespraech();
    assert.deepEqual(folgenAus(g, stand({ wohnen: ['miete'] }), 'en').fehlt, ['Rental agreement']);
    assert.deepEqual(folgenAus(g, stand({ wohnen: ['miete'] }), 'fr').fehlt, ['Mietvertrag']);
    assert.equal(kennenlernText(g.vorstellung, 'titel', 'en-GB'), 'Hello, I am Ablago!');
    assert.equal(kennenlernText(g.vorstellung, 'bitte', 'en'), 'Hast du drei Minuten?');
  });
});
