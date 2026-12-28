/**
 * Schmale Trefferliste (#2648): Oben steht immer der Titel der Mappe, darunter die ersten zwei Spalten, die nicht schon
 * im Titel stehen. Beispiele erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Mappe, Mappentyp } from '../../shared/src/model';

// Die Oberfläche liest beim Laden `location` und den Speicher des Browsers (wie spalten-erwaehnung.test.ts).
const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: () => {} };
};
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher();
g.sessionStorage ??= speicher();
g.addEventListener ??= () => {};
g.window ??= globalThis;
const { kompakt } = await import('../src/ablage/liste/hilfen');

const namen = { person: () => '', personen: [] };
const typ = (titelVorlage: string, felder: Array<[string, string]>) =>
  ({ id: 't', name: 'Ausweis', titelVorlage, felder: felder.map(([key, art]) => ({ key, label: key, typ: art })) }) as unknown as Mappentyp;
const eintrag = (t: Mappentyp, titel: string, werte: Record<string, unknown>, liste: string[], einTyp = true) =>
  kompakt({ id: 'm', typId: 't', titel, werte } as unknown as Mappe, { liste, einTyp, typ: t, bezuege: {}, namen });

describe('Kompakter Eintrag der Trefferliste (#2648)', () => {
  const person = typ('{vorname} {nachname}', [
    ['nachname', 'text'],
    ['vorname', 'text'],
    ['geboren', 'datum'],
    ['ort', 'text'],
  ]);

  it('Personen: Titel statt Nachname, darunter nur Neues', () => {
    const e = eintrag(person, 'Lena Becker', { nachname: 'Becker', vorname: 'Lena', geboren: '1988-05-04', ort: 'Musterstadt' }, [
      'nachname',
      'vorname',
      'geboren',
      'ort',
    ]);
    assert.deepEqual(e, { titel: 'Lena Becker', unter: '04.05.1988 · Musterstadt' });
  });

  it('ein Wert zählt nur als ganzes Wort im Titel', () => {
    const t = typ('{name}', [
      ['name', 'text'],
      ['art', 'text'],
      ['nr', 'text'],
      ['ort', 'text'],
    ]);
    const e = (werte: Record<string, unknown>) => eintrag(t, 'Mietvertrag 2012, Musterstadt', werte, ['art', 'nr', 'ort']).unter;
    assert.equal(e({ art: 'Miet', nr: '12', ort: 'musterstadt' }), 'Miet · 12');
    assert.equal(e({ art: 'Mietvertrag', nr: '2012', ort: 'Beispielhausen' }), 'Beispielhausen');
  });

  it('ein Datum bleibt, wenn der Titel nur das Jahr nennt', () => {
    const t = typ('Rechnung {datum|jahr}', [['datum', 'datum']]);
    assert.equal(eintrag(t, 'Rechnung 2026', { datum: '2026-11-02' }, ['datum']).unter, '02.11.2026');
  });

  it('leere Werte, Ja/Nein und Passwörter fehlen, die nächste Spalte rückt nach', () => {
    const t = typ('{name}', [
      ['name', 'text'],
      ['leer', 'text'],
      ['bezahlt', 'janein'],
      ['pin', 'passwort'],
      ['ort', 'text'],
    ]);
    const werte = { name: 'Konto', bezahlt: true, pin: { gesetzt: true }, ort: 'Musterstadt' };
    assert.equal(eintrag(t, 'Konto', werte, ['leer', 'bezahlt', 'pin', 'ort']).unter, 'Musterstadt');
  });

  it('verschiedene Mappentypen: der Typ steht unter dem Titel', () => {
    assert.deepEqual(eintrag(person, 'Lena Becker', {}, ['_titel', '_typ'], false), { titel: 'Lena Becker', unter: 'Ausweis' });
  });
});
