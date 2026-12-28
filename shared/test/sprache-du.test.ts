/**
 * Ablago spricht mit einer Person (#2640): Die deutschen Texte sagen „du“, nicht „ihr“ und „euch“. Neue Texte mit der
 * Mehrzahl fallen hier auf. Ausgenommen sind nur Stellen, die bewusst den ganzen Betrieb oder Haushalt meinen – mit Grund.
 * „ihr“ als Fürwort für etwas anderes („die Mappe und ihr Inhalt“) erkennt der Test an der Verbform und lässt es durch.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sprachstand } from './sprachdateien-lesen';

/** Texte, die bewusst mehrere ansprechen: Schlüssel (oder Anfang mit `*`) → Grund. */
const AUSNAHMEN: Record<string, string> = {
  'entdecken.kennenlernen.*.beruflich': 'Das Gespräch im Betrieb stellt sich dem ganzen Betrieb vor.',
  'entdecken.kennenlernen.teil.alle': 'Name des gemeinsamen Teils: der Haushalt, nicht die Person.',
  'entdecken.kennenlernen.wechsel.text': 'Grenzt das Gemeinsame von dem ab, was nur die Person betrifft.',
  'entdecken.kennenlernen.themen.alle': 'Grenzt das Gemeinsame von dem ab, was nur die Person betrifft.',
};

const MEHRZAHL = /(?<![\p{L}])(?:euch|euer|eure[mnrs]?|eurem)(?![\p{L}])/iu;
/** „ihr“ mit einem Tätigkeitswort der 2. Person Mehrzahl davor oder dahinter: „habt ihr“, „wenn ihr … wollt“. */
const IHR_MIT_VERB =
  /(?<![\p{L}])(?:habt|seid|wollt|könnt|dürft|müsst|sollt|möchtet|mögt|werdet|wart|hattet|legt|seht|richtet|tragt|wählt|nutzt|ordnet) ihr(?![\p{L}])|(?<![\p{L}])ihr(?= [^.!?]*(?<![\p{L}])(?:habt|seid|wollt|könnt|dürft|müsst|sollt|möchtet|werdet)(?![\p{L}]))|(?<![\p{L}])(?:wenn|bis|was|wofür|die|wo|wie) ihr (?:es|sie|sie hier|hier|selbst|bei|euch) |(?:^|[.!?–] )ihr (?:prüft|seht|richtet|legt|tragt|ordnet|wählt|nutzt|sucht)(?![\p{L}])/iu;

const sprichtMehrere = (text: string) => MEHRZAHL.test(text) || IHR_MIT_VERB.test(text);

function ausgenommen(schluessel: string): boolean {
  return Object.keys(AUSNAHMEN).some((a) => {
    const [vorn, hinten] = a.split('*');
    return hinten === undefined ? a === schluessel : schluessel.startsWith(vorn) && schluessel.endsWith(hinten);
  });
}

const texte = Object.entries(sprachstand().de).flatMap(([bereich, t]) =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === 'string' ? [[`${bereich}.${k}`, v] as const] : [])),
);

describe('Ablago sagt „du“ (#2640)', () => {
  it('kein deutscher Text spricht mehrere Personen an', () => {
    const maengel = texte.filter(([k, v]) => sprichtMehrere(v) && !ausgenommen(k)).map(([k, v]) => `${k}: ${v}`);
    assert.deepEqual(maengel, [], 'Mit „du“ schreiben – oder mit Grund in AUSNAHMEN eintragen');
  });

  it('jede Ausnahme wird noch gebraucht', () => {
    for (const a of Object.keys(AUSNAHMEN)) {
      const [vorn, hinten] = a.split('*');
      const passt = (k: string) => (hinten === undefined ? k === a : k.startsWith(vorn) && k.endsWith(hinten));
      assert.ok(
        texte.some(([k, v]) => passt(k) && sprichtMehrere(v)),
        `${a} nimmt keinen Text mehr aus`,
      );
    }
  });

  it('erkennt die Anrede und lässt „ihr“ als Fürwort durch', () => {
    for (const x of [
      'Das habt ihr nicht erlaubt.',
      'Eure Fristen laufen weiter.',
      'Er legt es euch vor.',
      'Neue erst, wenn ihr sie erlaubt.',
      'Ihr prüft danach.',
    ])
      assert.ok(sprichtMehrere(x), x);
    for (const x of [
      'Die Automatisierung und ihr Verlauf verschwinden.',
      'Alle Mappen, die zu ihr gehören.',
      'Ihr Ersteller bekommt eine Aufgabe.',
      'Benutzer dürfen ihr Bild selbst ändern',
    ])
      assert.ok(!sprichtMehrere(x), x);
  });
});
