/**
 * Symbole in den Leisten (#2198): jeder Bereich der Werkbank und jede Gruppe von Mein Konto hat ein Symbol aus der
 * Auswahl der Ansichtssymbole.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LEISTEN_BEREICHE } from '../../shared/src/werkbankansicht';
import { ANSICHT_FORMEN } from '../src/ansichtsymbol-formen';
import { KONTO_SYMBOLE, WERKBANK_SYMBOLE } from '../src/werkbank/bereichsymbole';

describe('Symbole in den Leisten (#2198)', () => {
  it('jeder Bereich der Werkbank hat ein Symbol, das es gibt', () => {
    for (const b of LEISTEN_BEREICHE) assert.ok(WERKBANK_SYMBOLE[b.pfad], `Symbol fehlt: ${b.pfad}`);
    for (const [k, n] of Object.entries(WERKBANK_SYMBOLE)) assert.ok(ANSICHT_FORMEN[n], `${k}: ${n} gibt es nicht`);
  });

  it('jede Gruppe von Mein Konto hat ein Symbol, das es gibt', () => {
    for (const k of [
      'konto',
      'sicherheit',
      'darstellung',
      'benachrichtigungen',
      'abwesenheit',
      'meine-geraete',
      'schnittstellen',
      'meine-daten',
      'fehler-melden',
    ])
      assert.ok(ANSICHT_FORMEN[KONTO_SYMBOLE[k]], k);
  });
});
