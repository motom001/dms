/** Sortierung einer Liste (#2649): eigene Sortierung vor der Voreinstellung der Trefferliste. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Sortierung } from '../../shared/src/model';
import type { ListeProps } from '../src/ablage/liste/liste-hooks';

// Die Oberfläche liest beim Laden `location` und den Speicher des Browsers (wie spalten-erwaehnung.test.ts).
const g = globalThis as Record<string, unknown>;
const speicher = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher;
g.sessionStorage ??= speicher;
g.addEventListener ??= () => {};
g.window ??= globalThis;
const { sortierungVon } = await import('../src/ablage/liste/liste-hooks');
type Daten = Parameters<typeof sortierungVon>[1];

const VORGABE: Sortierung[] = [
  { spalte: 'beginn', absteigend: true },
  { spalte: 'name', absteigend: false },
];

function liste(vorgabe?: Sortierung[], eigene?: Sortierung) {
  const einstellungen: Record<string, unknown> = eigene ? { 'sortierung:s1': eigene } : {};
  const d = { einstellungen, setzeEinstellung: (k: string, w: unknown) => (einstellungen[k] = w) } as unknown as Daten;
  const jetzt = () => sortierungVon({ sicht: 's1', vorgabe } as ListeProps, d);
  return { jetzt, klick: (spalte: string) => (jetzt().sortiere(spalte), jetzt()) };
}

describe('Sortierung einer Liste (#2649)', () => {
  it('ohne eigene gilt die Voreinstellung, sonst der Titel', () => {
    assert.deepEqual([liste(VORGABE).jetzt().sortierung, liste(VORGABE).jetzt().aktiv], [null, VORGABE[0]]);
    assert.deepEqual(liste().jetzt().aktiv, { spalte: '_titel', absteigend: false });
  });
  it('ein Klick auf die voreingestellte Spalte dreht um, der zweite führt zur Voreinstellung zurück', () => {
    const l = liste(VORGABE);
    assert.deepEqual(l.klick('beginn').sortierung, { spalte: 'beginn', absteigend: false });
    assert.equal(l.klick('beginn').sortierung, null);
  });
  it('„nach Titel“ ist bei einer Voreinstellung eine eigene Sortierung, sonst keine', () => {
    assert.deepEqual(liste(VORGABE).klick('_titel').sortierung, { spalte: '_titel', absteigend: false });
    assert.equal(liste(undefined, { spalte: '_titel', absteigend: true }).klick('_titel').sortierung, null);
  });
});
