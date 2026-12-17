/**
 * Standard je Person und Haushalt (#1903): welches Konto „Standard für Überweisungen“ für einen Brief gilt und welche
 * Ja/Nein-Felder ein Standard sind. Alle Ids und Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gleichePersonen, personenFelder, standardFelder, standardPersonen, standardWahl } from '../../shared/src/erkennung';
import type { Feld, Mappentyp } from '../../shared/src/model';

const k = (name: string, personen: string[]) => ({ name, personen });

describe('standardWahl (#1903)', () => {
  const lena = 'p-lena';
  const jonas = 'p-jonas';

  it('ein Standard gilt für alle', () => {
    assert.equal(standardWahl([k('eins', [lena])], jonas)?.wahl.name, 'eins');
    assert.equal(standardWahl([k('eins', [])], null)?.wahl.name, 'eins');
    assert.equal(standardWahl([], lena), null);
  });

  it('Empfänger: sein eigenes vor dem gemeinsamen; ohne eigenes das des Haushalts', () => {
    const liste = [k('gemeinsam', [jonas, lena]), k('jonas', [jonas])];
    assert.deepEqual(standardWahl(liste, jonas), { wahl: liste[1], person: true });
    assert.deepEqual(standardWahl(liste, lena), { wahl: liste[0], person: true });
    assert.deepEqual(standardWahl(liste, null), { wahl: liste[0], person: false });
  });

  it('Haushalt: das ohne Personen, sonst das für die meisten; bei Gleichstand keins', () => {
    assert.equal(standardWahl([k('haushalt', []), k('jonas', [jonas])], null)?.wahl.name, 'haushalt');
    assert.equal(standardWahl([k('haushalt', []), k('jonas', [jonas])], lena)?.wahl.name, 'haushalt');
    assert.equal(standardWahl([k('lena', [lena]), k('jonas', [jonas])], null), null);
    assert.equal(standardWahl([k('a', []), k('b', [])], null), null);
  });
});

describe('Personen und Standard-Felder (#1903)', () => {
  const feld = (key: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label: key, typ, ...x });
  const person: Mappentyp = { id: 't-person', name: 'Person', felder: [feld('vorname', 'text'), feld('nachname', 'text')] } as Mappentyp;
  const org: Mappentyp = { id: 't-org', name: 'Organisation', felder: [feld('name', 'text')] } as Mappentyp;
  const konto: Mappentyp = {
    id: 't-konto',
    name: 'Konto',
    felder: [
      feld('bank', 'referenz', { zielTypen: [org.id] }),
      feld('inhaber', 'referenz', { zielTypen: [person.id, org.id], mehrfach: true }),
      feld('standard_ueberweisung', 'janein'),
      feld('gesperrt', 'janein'),
    ],
  } as Mappentyp;
  const rechnung: Mappentyp = {
    id: 't-rechnung',
    name: 'Rechnung',
    felder: [feld('konto', 'referenz', { zielTypen: [konto.id], erkennung: { standard: { feld: 'standard_ueberweisung' } } })],
  } as Mappentyp;
  const typen = new Map([person, org, konto, rechnung].map((t) => [t.id, t]));

  it('nur Verweise auf Personen zählen (Inhaber, nicht die Bank), sortiert und ohne Doppelte', () => {
    const pf = personenFelder(konto, (id) => typen.get(id));
    assert.deepEqual(
      pf.map((f) => f.key),
      ['inhaber'],
    );
    const p = standardPersonen({ werte: { bank: 'o-bank', inhaber: ['p-b', 'p-a', 'p-b'] } }, pf);
    assert.deepEqual(p, ['p-a', 'p-b']);
    assert.ok(gleichePersonen(p, standardPersonen({ werte: { inhaber: ['p-a', 'p-b'] } }, pf)));
    assert.ok(!gleichePersonen(p, ['p-a']));
  });

  it('ein Ja/Nein-Feld ist ein Standard, wenn ein Verweis mit erkennung.standard darauf zeigt', () => {
    assert.deepEqual(
      standardFelder(konto, [...typen.values()]).map((f) => f.key),
      ['standard_ueberweisung'],
    );
    assert.deepEqual(standardFelder(person, [...typen.values()]), []);
  });
});
