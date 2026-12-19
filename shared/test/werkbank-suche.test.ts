import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { suchstamm, TREFFER_MAX, werkbankSuche, type SuchEintrag } from '../src/werkbank-suche';

/** Erfundene Werkbank: zwei Benutzer, Sicherung, Papierkorb, ein Mappentyp. */
const E: SuchEintrag[] = [
  { pfad: ['Benutzer'], art: 'bereich', ziel: '/werkbank/benutzer', auch: ['Personen anlegen'] },
  { pfad: ['Sicherung'], art: 'bereich', ziel: '/werkbank/sicherung' },
  { pfad: ['Papierkorb'], art: 'bereich', ziel: '/werkbank/papierkorb' },
  { pfad: ['Benutzer', 'Jonas Beispiel'], art: 'abschnitt', ziel: '/werkbank/benutzer/j', felder: ['Grunddaten', 'Vertretung'] },
  {
    pfad: ['Benutzer', 'Jonas Beispiel', 'Vertretung'],
    art: 'abschnitt',
    ziel: '/werkbank/benutzer/j#vertretung',
    felder: ['Abwesenheit', 'Vertreter'],
  },
  {
    pfad: ['Benutzer', 'Jonas Beispiel', 'Vertretung', 'Abwesenheit'],
    art: 'feld',
    artText: 'Schalter',
    wert: 'an',
    ziel: '/werkbank/benutzer/j#vertretung',
  },
  {
    pfad: ['Benutzer', 'Jonas Beispiel', 'Vertretung', 'Vertreter'],
    art: 'feld',
    wert: 'Lena Beispiel',
    ziel: '/werkbank/benutzer/j#vertretung',
  },
  {
    pfad: ['Benutzer', 'Lena Beispiel', 'Vertretung', 'Abwesenheit'],
    art: 'feld',
    artText: 'Schalter',
    wert: 'aus',
    ziel: '/werkbank/benutzer/l#vertretung',
  },
  { pfad: ['Sicherung', 'Automatische Sicherung', 'Uhrzeit'], art: 'feld', wert: '03:00', ziel: '/werkbank/sicherung' },
  { pfad: ['Papierkorb', 'Aufbewahrung', 'Tage im Papierkorb'], art: 'feld', wert: '30', ziel: '/werkbank/papierkorb' },
  { pfad: ['Mappentypen', 'Vertrag', 'Felder', 'Kündigungsfrist'], art: 'feld', artText: 'Zahl', ziel: '/werkbank/typen/v#felder' },
];

const pfade = (suche: string) => werkbankSuche(E, suche, 'de').treffer.map((e) => e.pfad.join(' › '));

describe('Werkbank-Suche (#2204)', () => {
  it('leere Suche findet nichts', () => {
    assert.deepEqual(werkbankSuche(E, '   ', 'de'), { treffer: [], mehr: 0, meintest: null, ergaenzung: null });
  });

  it('mehrere Wörter gelten mit UND über Pfad, Name und Wert', () => {
    assert.deepEqual(pfade('abwesenheit jonas'), [
      'Benutzer › Jonas Beispiel › Vertretung › Abwesenheit',
      'Benutzer › Jonas Beispiel › Vertretung',
    ]);
    assert.deepEqual(pfade('abwesenheit aus'), ['Benutzer › Lena Beispiel › Vertretung › Abwesenheit']);
    assert.deepEqual(pfade('uhrzeit 03'), ['Sicherung › Automatische Sicherung › Uhrzeit']);
  });

  it('Wortanfang reicht, Groß/klein und Umlaute egal, andere Wortformen auch', () => {
    assert.ok(pfade('kündi').includes('Mappentypen › Vertrag › Felder › Kündigungsfrist'));
    assert.ok(pfade('KUNDIGUNG').includes('Mappentypen › Vertrag › Felder › Kündigungsfrist'));
    assert.ok(pfade('abwesend jonas').includes('Benutzer › Jonas Beispiel › Vertretung › Abwesenheit'));
    assert.equal(suchstamm('abwesend'), 'abwes');
  });

  it('ab vier Zeichen auch mitten im Wort (zusammengesetzte Wörter)', () => {
    assert.ok(pfade('korb').includes('Papierkorb'));
    assert.deepEqual(pfade('kor'), []);
  });

  it('Wörter aus dem Glossar: „Urlaub“ findet die Abwesenheit, „Backup“ die Sicherung', () => {
    assert.ok(pfade('urlaub').includes('Benutzer › Jonas Beispiel › Vertretung › Abwesenheit'));
    assert.ok(pfade('backup').includes('Sicherung'));
    assert.ok(pfade('mülleimer').includes('Papierkorb'));
  });

  it('tiefster Treffer zuerst, bei Gleichstand der mit dem letzten Wort im Namen; Elternebenen darunter', () => {
    const p = pfade('jonas vertret');
    assert.deepEqual(p, [
      'Benutzer › Jonas Beispiel › Vertretung › Vertreter',
      'Benutzer › Jonas Beispiel › Vertretung › Abwesenheit',
      'Benutzer › Jonas Beispiel › Vertretung',
      'Benutzer › Jonas Beispiel',
    ]);
  });

  it('„Meintest du“ nur ohne Treffer, mit einem ähnlichen Wort, das etwas findet', () => {
    const r = werkbankSuche(E, 'papierkrob', 'de');
    assert.equal(r.treffer.length, 0);
    assert.equal(r.meintest, 'Papierkorb');
    assert.equal(werkbankSuche(E, 'papierkorb', 'de').meintest, null);
    assert.equal(werkbankSuche(E, 'xyzxyz', 'de').meintest, null);
  });

  it('vervollständigt das letzte Wort aus den Treffern, die vorderen bleiben', () => {
    assert.equal(werkbankSuche(E, 'jonas abwes', 'de').ergaenzung, 'jonas Abwesenheit');
    assert.equal(werkbankSuche(E, 'Kündi', 'de').ergaenzung, 'Kündigungsfrist');
    assert.equal(werkbankSuche(E, 'jonas ', 'de').ergaenzung, null, 'nach einem Leerzeichen nichts');
  });

  it('höchstens TREFFER_MAX Treffer, der Rest als Zahl', () => {
    const viele: SuchEintrag[] = Array.from({ length: TREFFER_MAX + 5 }, (_, i) => ({
      pfad: ['Mappentypen', `Typ ${i}`],
      art: 'abschnitt',
      ziel: `/t/${i}`,
    }));
    const r = werkbankSuche(viele, 'typ', 'de');
    assert.equal(r.treffer.length, TREFFER_MAX);
    assert.equal(r.mehr, 5);
  });
});
