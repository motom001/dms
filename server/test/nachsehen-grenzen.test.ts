import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { NACHSEHEN_SEITE, type NachsehenEintrag } from '../../shared/src/nachsehen';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import type { Mappentyp, MappenBezug } from '../../shared/src/model';
import { Nachsehen, NACHSEHEN_SEITEN, type NachsehenAnschluss } from '../src/nachsehen/nachsehen';
import { speicherNachsehen } from '../src/nachsehen/speicher';

/**
 * „Zum Nachsehen“ (#1784): Einträge gehen beim endgültigen Löschen mit, die Grenze gilt nach dem Rechtefilter, und
 * Aufgabe und Eintrag finden sich auch jenseits der neuesten 200.
 */

const TYP = { id: 't', name: 'Vertrag', felder: [] } as unknown as Mappentyp;

function aufbau(lesbar: (id: string) => boolean = () => true) {
  const speicher = speicherNachsehen();
  const anschluss = {
    holeTyp: async () => TYP,
    bezuege: async (ids: string[]) => new Map(ids.map((id) => [id, { typId: 't', titel: id } as MappenBezug])),
    lesbare: async (_z: unknown, ids: string[]) => new Set(ids.filter(lesbar)),
    pruefeRecht: async () => ({}) as never,
    texte: async () => ({}),
  } as unknown as NachsehenAnschluss;
  const n = new Nachsehen(anschluss, speicher);
  let uhr = Date.parse('2026-12-01T00:00:00Z');
  const lege = async (e: Partial<NachsehenEintrag> & { mappe: string }) => {
    uhr += 1000;
    const eintrag: NachsehenEintrag = {
      id: randomUUID(),
      zeit: new Date(uhr).toISOString(),
      art: 'zugeordnet',
      post: null,
      felder: [],
      grund: '',
      aufgabe: null,
      bewertung: null,
      rueckgaengig: null,
      ...e,
    };
    await speicher.lege(eintrag);
    return eintrag;
  };
  return { n, speicher, lege };
}

const W = { ich: { id: 'lena', rolle: 'benutzer' } };
const ereignis = (art: string, mappe: string) => ({ id: 'e1', art, daten: { mappe } }) as unknown as KatalogEreignis;

describe('Zum Nachsehen (#1784)', () => {
  it('endgültig gelöscht: Einträge zur Mappe und zur Post gehen mit, andere bleiben; Papierkorb lässt sie stehen', async () => {
    const { n, speicher, lege } = aufbau();
    await lege({ mappe: 'm1', art: 'ausgefuellt', felder: [{ key: 'iban', neu: 'DE00 0000' }] });
    await lege({ mappe: 'm2', post: 'p1' });
    await lege({ mappe: 'm3' });
    await n.nachEreignis(ereignis('mappe.geloescht', 'm1'));
    assert.equal((await speicher.liste({ grenze: 10 })).length, 3, 'im Papierkorb bleibt alles (Wiederherstellen)');
    await n.nachEreignis(ereignis('mappe.endgueltig_geloescht', 'm1'));
    await n.nachEreignis(ereignis('mappe.endgueltig_geloescht', 'p1'));
    assert.deepEqual(
      (await speicher.liste({ grenze: 10 })).map((e) => e.mappe),
      ['m3'],
    );
    // Wiederholte Zustellung (mindestens einmal) schadet nicht.
    await n.nachEreignis(ereignis('mappe.endgueltig_geloescht', 'm1'));
    assert.equal((await speicher.liste({ grenze: 10 })).length, 1);
  });

  it('Grenze nach dem Rechtefilter: eigene Einträge erscheinen, auch wenn viele fremde neuer sind', async () => {
    const { n, lege } = aufbau((id) => id.startsWith('eigen'));
    for (let i = 0; i < 3; i++) await lege({ mappe: `eigen-${i}` });
    for (let i = 0; i < NACHSEHEN_SEITE + 50; i++) await lege({ mappe: `fremd-${i}` });
    const liste = await n.liste(W);
    assert.deepEqual(
      liste.map((e) => e.mappe),
      ['eigen-2', 'eigen-1', 'eigen-0'],
    );
    assert.equal(await n.offene(W), 3);
  });

  it('höchstens eine Seite sichtbarer Einträge, neueste zuerst, ohne doppelte', async () => {
    const { n, lege } = aufbau((id) => !id.startsWith('fremd'));
    for (let i = 0; i < NACHSEHEN_SEITE + 20; i++) await lege({ mappe: `eigen-${i}` });
    for (let i = 0; i < 30; i++) await lege({ mappe: `fremd-${i}` });
    const liste = await n.liste(W);
    assert.equal(liste.length, NACHSEHEN_SEITE);
    assert.equal(new Set(liste.map((e) => e.id)).size, NACHSEHEN_SEITE);
    assert.equal(liste[0].mappe, `eigen-${NACHSEHEN_SEITE + 19}`);
    assert.ok(NACHSEHEN_SEITEN >= 2);
  });

  it('Aufgabe und Eintrag laufen nicht auseinander: „Passt“ aus der Aufgabe findet auch ältere Einträge', async () => {
    const { n, speicher, lege } = aufbau();
    const alt = await lege({ mappe: 'm-alt', aufgabe: 'a-alt' });
    for (let i = 0; i < NACHSEHEN_SEITE + 5; i++) await lege({ mappe: `neu-${i}` });
    await n.passtAusAufgabe('a-alt', 'lena');
    assert.equal((await speicher.hole(alt.id))!.bewertung?.wert, 'passt');
    const nochEiner = await lege({ mappe: 'm-zwei', aufgabe: 'a-zwei' });
    for (let i = 0; i < NACHSEHEN_SEITE + 5; i++) await lege({ mappe: `neu2-${i}` });
    await n.rueckgaengigAusAufgabe('a-zwei', W);
    assert.ok((await speicher.hole(nochEiner.id))!.rueckgaengig, 'Rückgängig aus der Aufgabe zieht den Eintrag mit');
  });
});
