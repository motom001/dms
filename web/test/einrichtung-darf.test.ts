/**
 * „Was darf Ablago?“ im Einrichtungsassistenten (#2618): „Alles erledigen“ gilt erst mit Bestätigung, und wer beim „Ändern“
 * die Pakete-Frage umstellt, wählt die Pakete neu, statt sie still zu verlieren. Die ganze Einrichtung im Browser mit jeder
 * Antwort prüft web/rauchtest/einrichtung-antworten.mjs.
 */
import './dom-ersatz';
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Einrichtungsplan } from '../../shared/src/einrichtungsplan';
import { weiterVon, zurueckVon } from '../src/assistent/ablauf';
import { ausfuehren, neuerLauf } from '../src/assistent/ausfuehren';
import { darfUnbestaetigt, holeStand, leereSammlung, sammlungAus, setzeStand, STUFEN, vergiss } from '../src/assistent/stand';

const plan = (selbst: 'alles' | 'vorschlag'): Einrichtungsplan => ({
  datenbank: null,
  ablage: 'Familie Becker',
  konto: { name: 'Lena Becker', email: 'lena@example.org' },
  pakete: null,
  optional: { adresse: null, bundesland: null, beispiele: false, mail: null },
  nutzung: 'privat',
  darf: { pakete: 'lokal', selbst },
});

beforeEach(() => vergiss());

describe('„Alles erledigen“ braucht eine Bestätigung (#2618)', () => {
  it('gilt für die Antwort auf Frage 1, mit der sie gegeben wurde', () => {
    assert.equal(darfUnbestaetigt({}), false);
    assert.equal(darfUnbestaetigt({ darf: { pakete: 'netz', selbst: 'vorschlag' } }), false);
    assert.equal(darfUnbestaetigt({ darf: { pakete: 'netz', selbst: 'alles' } }), true);
    assert.equal(darfUnbestaetigt({ darf: { pakete: 'netz', selbst: 'alles' }, darfBestaetigt: 'netz' }), false);
    assert.equal(darfUnbestaetigt({ darf: { pakete: 'netz', selbst: 'alles' }, darfBestaetigt: 'lokal' }), true, 'andere Pakete');
    assert.equal(darfUnbestaetigt({ darf: { selbst: 'alles' }, darfBestaetigt: 'lokal' }), false, 'ohne Angabe gilt die Vorgabe');
  });

  it('eine Konfigurationsdatei bestätigt nicht: Der Schritt bleibt offen', () => {
    assert.ok(!sammlungAus(plan('alles'), []).besucht.includes('darf'));
    assert.ok(sammlungAus(plan('vorschlag'), []).besucht.includes('darf'));
  });

  it('ohne Bestätigung hält der Lauf vor dem Server an und sagt, was fehlt', async () => {
    const lauf = neuerLauf();
    for (const s of STUFEN) lauf.stufen[s] = { zustand: s === 'darf' ? 'wartet' : 'fertig' };
    setzeStand((x) => ({ ...x, lauf, sammlung: { ...leereSammlung(), darf: { pakete: 'lokal', selbst: 'alles' } } }));
    await ausfuehren();
    const { zustand, meldung } = holeStand().lauf!.stufen.darf;
    assert.equal(zustand, 'fehler');
    assert.match(meldung ?? '', /fehlt noch dein Einverständnis/);
  });
});

describe('„Ändern“ mit anderer Antwort zu den Paketen (#2618)', () => {
  it('führt erst zur neuen Auswahl der Pakete, „Zurück“ von dort wieder zur Frage', () => {
    setzeStand((x) => ({
      ...x,
      lauf: neuerLauf(),
      aendern: 'darf',
      // So hinterlässt es der Schritt, wenn sich die Antwort auf Frage 1 geändert hat.
      sammlung: { ...leereSammlung(), pakete: null, besucht: ['ablage', 'konto', 'nutzung', 'optional'] },
    }));
    weiterVon('darf');
    assert.equal(holeStand().aendern, 'pakete');
    assert.equal(holeStand().lauf!.laeuft, false, 'noch nichts weiter eingerichtet');
    zurueckVon('pakete', () => {});
    assert.equal(holeStand().aendern, 'darf');
  });
});
