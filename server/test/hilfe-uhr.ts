/**
 * Feste Uhr in Tests (#1778): Tests mit Kalenderlogik (Fristen, „in drei Monaten“, Monatsende, Zeitumstellung) hängen
 * sonst vom Tag ab, an dem sie laufen – so scheiterte am 30.11.2026 ein Test in jedem Lauf (#1742). Die Hilfe stellt
 * `Date` auf einen festen Zeitpunkt; Timer (setTimeout, setInterval) laufen normal weiter.
 *
 *   it('Frist drei Monate vorher', (t) => {
 *     festeUhr(t, '2026-11-30T10:00:00+01:00');
 *     …
 *   });
 *
 * `TEST_JETZT` (ISO-Zeitpunkt) ersetzt den Zeitpunkt aller Tests, die die Hilfe nutzen – damit prüft der Workflow
 * „Tests mit verstellter Uhr“ dieselben Tests am Monatsende, am 29.02., zum Jahreswechsel und zur Zeitumstellung.
 */
import type { TestContext } from 'node:test';

/** Stellt `Date` für diesen Test auf `zeitpunkt` (oder `TEST_JETZT`); nach dem Test gilt wieder die echte Zeit. */
export function festeUhr(t: TestContext, zeitpunkt: string): Date {
  const jetzt = new Date(process.env.TEST_JETZT || zeitpunkt);
  if (Number.isNaN(jetzt.getTime())) throw new Error(`festeUhr: ungültiger Zeitpunkt „${process.env.TEST_JETZT || zeitpunkt}“`);
  t.mock.timers.enable({ apis: ['Date'], now: jetzt });
  return jetzt;
}
