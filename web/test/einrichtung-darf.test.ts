/**
 * „Was darf Ablago?“ im Einrichtungsassistenten (#2618): „Alles erledigen“ gilt erst mit Bestätigung, und wer beim „Ändern“
 * die Pakete-Frage umstellt, wählt die Pakete neu, statt sie still zu verlieren. Die ganze Einrichtung im Browser mit jeder
 * Antwort prüft web/rauchtest/einrichtung-antworten.mjs.
 */
import './dom-ersatz';
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Einrichtungsplan } from '../../shared/src/einrichtungsplan';
import { besuchtAus, darfUnbestaetigt } from '../src/assistent/sammlung';
import { ablauf, setzeSammlung } from '../src/assistent/stand';

const plan = (selbst: 'alles' | 'vorschlag'): Einrichtungsplan => ({
  datenbank: null,
  ablage: 'Familie Becker',
  konto: { name: 'Lena Becker', email: 'lena@example.org' },
  pakete: null,
  optional: { adresse: null, bundesland: null, beispiele: false, mail: null },
  nutzung: 'privat',
  darf: { pakete: 'lokal', selbst },
});

/** „Jetzt einrichten“ ist vor „darf“ stecken geblieben; davor ist alles erledigt. */
async function steckengeblieben(darf: { pakete: 'lokal'; selbst: 'alles' }) {
  for (const s of ['ablage', 'konto', 'nutzung', 'darf', 'pakete', 'optional'] as const) ablauf.next(s);
  setzeSammlung((s) => ({ ...s, darf }));
  const { stages } = (ablauf as unknown as { options: { stages: { id: string; run(): Promise<string | void> }[] } }).options;
  const vorher = stages.map((s) => s.run);
  const bis = stages.findIndex((s) => s.id === 'darf');
  stages.slice(0, bis).forEach((s) => (s.run = async () => {}));
  await ablauf.run();
  stages.forEach((s, i) => (s.run = vorher[i]!));
}

beforeEach(() => ablauf.clear());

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
    assert.ok(!besuchtAus(plan('alles')).includes('darf'));
    assert.ok(besuchtAus(plan('vorschlag')).includes('darf'));
  });

  it('ohne Bestätigung hält der Lauf vor dem Server an und sagt, was fehlt', async () => {
    await steckengeblieben({ pakete: 'lokal', selbst: 'alles' });
    const { state, message } = ablauf.get().run!.stages.darf;
    assert.equal(state, 'failed');
    assert.match(message ?? '', /fehlt noch dein Einverständnis/);
  });
});

describe('„Ändern“ mit anderer Antwort zu den Paketen (#2618)', () => {
  it('führt erst zur neuen Auswahl der Pakete, „Zurück“ von dort wieder zur Frage', async () => {
    await steckengeblieben({ pakete: 'lokal', selbst: 'alles' });
    ablauf.changeStage('darf');
    assert.equal(ablauf.get().changing, 'darf');
    // So hinterlässt es der Schritt, wenn sich die Antwort auf Frage 1 geändert hat.
    ablauf.reopen('pakete');
    ablauf.next('darf');
    assert.equal(ablauf.get().changing, 'pakete');
    assert.equal(ablauf.get().run!.running, false, 'noch nichts weiter eingerichtet');
    ablauf.back('pakete');
    assert.equal(ablauf.get().changing, 'darf');
  });
});
