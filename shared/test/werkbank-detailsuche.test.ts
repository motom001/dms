import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { markiere } from '../src/listensuche';
import { bereichVon, imBereich, verstehe, werkbankDetailsuche } from '../src/werkbank-detailsuche';
import type { SuchEintrag } from '../src/werkbank-suche';

const FUELL = ['kommen', 'nicht', 'an', 'wie', 'ich', 'die'];
const MAIL = '/werkbank/betrieb#mail';
const POSTFACH = '/werkbank/postfaecher/p1';

/** Erfundene Werkbank: E-Mail-Versand, ein Postfach, eine Person, ein Paket. */
const E: SuchEintrag[] = [
  { pfad: ['E-Mail und Adresse'], art: 'bereich', ziel: '/werkbank/betrieb', auch: ['Mailversand einrichten'] },
  { pfad: ['Postfächer'], art: 'bereich', ziel: '/werkbank/postfaecher' },
  {
    pfad: ['E-Mail und Adresse', 'E-Mail-Versand'],
    art: 'feld',
    wert: 'aus',
    ziel: MAIL,
    hilfe: 'Für Einladungen, „Passwort vergessen“ und die tägliche Zusammenfassung.',
  },
  { pfad: ['E-Mail und Adresse', 'E-Mail-Versand', 'Server'], art: 'feld', wert: '192.0.2.20', ziel: MAIL },
  { pfad: ['E-Mail und Adresse', 'E-Mail-Versand', 'Passwort'], art: 'feld', wert: 'gesetzt', geheim: true, ziel: MAIL },
  { pfad: ['Postfächer', 'Familie'], art: 'abschnitt', ziel: POSTFACH, eintrag: 'Postfach' },
  {
    pfad: ['Postfächer', 'Familie', 'Grunddaten', 'Automatischer Abruf'],
    art: 'feld',
    wert: 'an',
    ziel: `${POSTFACH}#grunddaten`,
    hilfe: 'Holt Mails aus diesem Postfach ab.',
  },
  { pfad: ['Benutzer', 'Lena Beispiel', 'Vertretung', 'Abwesenheit'], art: 'feld', wert: 'an', ziel: '/werkbank/benutzer/l#vertretung' },
  { pfad: ['Benutzer', 'Jonas Beispiel', 'Vertretung', 'Abwesenheit'], art: 'feld', wert: 'aus', ziel: '/werkbank/benutzer/j#vertretung' },
];
const suche = (s: string, eintraege = E) => werkbankDetailsuche(eintraege, verstehe(s, FUELL, 'de'), 'de');
const namen = (l: readonly SuchEintrag[]) => l.map((e) => e.pfad.join(' › '));

describe('Ausführliche Werkbank-Suche (#2409)', () => {
  it('findet in Name, Pfad, Wert und Erklärung – in dieser Reihenfolge', () => {
    assert.equal(suche('versand').einstellungen[0].pfad.at(-1), 'E-Mail-Versand', 'Name vor Pfad');
    assert.deepEqual(namen(suche('einladungen').einstellungen), ['E-Mail und Adresse › E-Mail-Versand'], 'nur in der Erklärung');
    assert.deepEqual(namen(suche('192.0.2.20').einstellungen), ['E-Mail und Adresse › E-Mail-Versand › Server'], 'im Wert');
    assert.deepEqual(suche('192.0.2.21').einstellungen, [], 'eine andere Adresse passt nicht');
    assert.deepEqual(namen(suche('familie').eintraege), ['Postfächer › Familie'], 'Angelegtes steht für sich');
  });

  it('Alltagssatz: Füllwörter fallen weg, die Mehrzahl zählt', () => {
    const a = verstehe('mails kommen nicht an', FUELL, 'de');
    assert.deepEqual(a.woerter, ['mails']);
    assert.equal(a.gedeutet, true);
    const r = suche('mails kommen nicht an');
    assert.ok(namen(r.einstellungen).includes('E-Mail und Adresse › E-Mail-Versand'));
    assert.ok(namen(r.einstellungen).includes('Postfächer › Familie › Grunddaten › Automatischer Abruf'));
  });

  it('„abwesenheit an“ sucht den Wert; nur Füllwörter zählen doch; Glossar', () => {
    assert.deepEqual(namen(suche('abwesenheit an').einstellungen), ['Benutzer › Lena Beispiel › Vertretung › Abwesenheit']);
    assert.deepEqual(verstehe('nicht', FUELL).woerter, ['nicht']);
    assert.equal(verstehe('versand', FUELL).gedeutet, false);
    assert.equal(suche('urlaub').einstellungen.length, 2);
    assert.deepEqual(suche('').einstellungen, []);
  });

  it('Geheimnisse: am Namen zu finden, nie am Wert', () => {
    assert.deepEqual(suche('gesetzt').einstellungen, []);
    assert.ok(suche('passwort').einstellungen.some((e) => e.geheim));
  });

  it('Bereiche: nur, was dort steht; „Meintest du“ ohne Treffer', () => {
    assert.equal(bereichVon('/werkbank'), 'uebersicht');
    assert.equal(bereichVon('/werkbank/pakete/ablago.text?reiter=einstellungen#x'), 'pakete');
    const hier = imBereich(E, 'betrieb');
    assert.equal(hier.length, 3, 'ohne den Bereich selbst');
    assert.deepEqual(suche('familie', hier).eintraege, []);
    assert.equal(suche('abwesenhiet').meintest, 'Abwesenheit');
  });
});

describe('markiere (#2409)', () => {
  const gelb = (text: string, w: string[], kurz = false) =>
    markiere(text, w, kurz)
      .filter((x) => x.treffer)
      .map((x) => x.text);
  it('kurze Wörter nur am Wortanfang, Überlappendes einmal', () => {
    assert.deepEqual(gelb('Einstellung an', ['an']), ['an']);
    assert.deepEqual(gelb('E-Mails abholen', ['mails', 'mail']), ['Mails']);
    assert.deepEqual(gelb('Kündigen', ['kuendigen']), ['Kündigen']);
  });
  it('als Ausschnitt um den ersten Treffer', () => {
    const lang = `${'Wort '.repeat(40)}Versand ${'Wort '.repeat(40)}`;
    const teile = markiere(lang, ['versand'], true);
    assert.equal(teile[0].text, '… ');
    assert.ok(teile.map((x) => x.text).join('').length < 100);
  });
});
