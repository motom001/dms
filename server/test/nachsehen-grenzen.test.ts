import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { NACHSEHEN_SEITE, NACHSEHEN_TAGE, type NachsehenEintrag } from '../../shared/src/nachsehen';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import type { Mappentyp, MappenBezug } from '../../shared/src/model';
import { quelleText } from '../src/erkennung/erledigen';
import { Nachsehen, NACHSEHEN_SEITEN, speicherNachsehen, type NachsehenAnschluss } from '../src/nachsehen';

/**
 * „Zum Nachsehen“ (#1784): Einträge gehen beim endgültigen Löschen mit, die Grenze gilt nach dem Rechtefilter, und
 * Aufgabe und Eintrag finden sich auch jenseits der neuesten 200.
 */

const TYP = { id: 't', name: 'Vertrag', felder: [] } as unknown as Mappentyp;

function aufbau(
  lesbar: (id: string) => boolean = () => true,
  vorhanden: (id: string) => boolean = () => true,
  darf: (id: string) => boolean = () => true,
) {
  const speicher = speicherNachsehen();
  const anschluss = {
    holeTyp: async () => TYP,
    bezuege: async (ids: string[]) => new Map(ids.map((id) => [id, { typId: 't', titel: id } as MappenBezug])),
    lesbare: async (_z: unknown, ids: string[]) => new Set(ids.filter(lesbar)),
    pruefeRecht: async (_z: unknown, id: string) => {
      if (!darf(id)) throw new Error('kein Recht');
      return {} as never;
    },
    texte: async () => ({}),
    vorhanden: async (ids: string[]) => new Set(ids.filter(vorhanden)),
  } as unknown as NachsehenAnschluss;
  const n = new Nachsehen(anschluss, speicher);
  let uhr = Date.now() - 3_600_000;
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

describe('Zum Nachsehen: woher die Angaben kommen (#2392)', () => {
  it('Dokument, Paket oder Dienst im Netz mit Namen', () => {
    assert.equal(quelleText({ art: 'eingebaut' }), 'Angaben aus dem Dokument gelesen');
    assert.equal(quelleText({ art: 'paket', id: 'x', name: 'Beispiel' }), 'Angaben aus „Beispiel“');
    assert.equal(quelleText({ art: 'paket', id: 'x', name: 'KI-Beispiel', netz: true }), 'Angaben aus „KI-Beispiel“ (Dienst im Netz)');
  });
});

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

  it('nächtliches Aufräumen (#1854): verwaist geht, Papierkorb und Ablage bleiben – auch über Mappe oder Post', async () => {
    // Ablage: m-da, p-da; Papierkorb: m-korb, p-korb; weg: m-weg, p-weg.
    const gibt = new Set(['m-da', 'p-da', 'm-korb', 'p-korb']);
    const { n, speicher, lege } = aufbau(undefined, (id) => gibt.has(id));
    await lege({ mappe: 'm-da' });
    await lege({ mappe: 'm-korb' });
    await lege({ mappe: 'm-da', post: 'p-korb' });
    await lege({ mappe: 'm-weg' });
    await lege({ mappe: 'm-da', post: 'p-weg' });
    await lege({ mappe: 'm-weg', post: 'p-da' });
    assert.equal(await n.raeumeVerwaisteAuf(), 3);
    assert.deepEqual((await speicher.liste({ grenze: 10 })).map((e) => `${e.mappe}/${e.post ?? ''}`).sort(), [
      'm-da/',
      'm-da/p-korb',
      'm-korb/',
    ]);
    assert.equal(await n.raeumeVerwaisteAuf(), 0, 'ein zweiter Lauf findet nichts mehr');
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

  it('Angaben nur am Brief (#2392): ohne sie zählt und listet Ablago nur Wichtiges, auch hinter vielen; mit Quelle statt Einstellung', async () => {
    const { n, lege } = aufbau();
    await lege({ mappe: 'm1', post: 'p1', art: 'angelegt' });
    await lege({ mappe: 'm1', post: 'p1', art: 'ausgefuellt', grund: 'Aus dem Dokument' });
    for (let i = 0; i < NACHSEHEN_SEITE + 5; i++)
      await lege({ mappe: `p${i}`, post: `p${i}`, art: 'ausgefuellt', grund: 'Erkannt bei „Alles erledigen, ich prüfe danach“' });
    assert.deepEqual(
      (await n.liste(W, { aktuell: true })).map((e) => [e.art, e.grund]),
      [
        ['ausgefuellt', 'Aus dem Dokument'],
        ['angelegt', ''],
      ],
    );
    assert.equal(await n.offene(W), 2);
    assert.equal((await n.liste(W))[0].grund, 'Aus dem Brief gelesen');
  });

  it('Älteres verschwindet von selbst (#2392), „alles“ zeigt es weiter; „Alles passt“ trifft nur die genannten und lässt sich zurücknehmen', async () => {
    const { n, speicher, lege } = aufbau();
    const alt = await lege({ mappe: 'm-alt', zeit: new Date(Date.now() - (NACHSEHEN_TAGE + 1) * 86_400_000).toISOString() });
    const [a, b, c] = [await lege({ mappe: 'a' }), await lege({ mappe: 'b' }), await lege({ mappe: 'c' })];
    assert.equal(await n.offene(W), 3);
    assert.equal((await n.liste(W)).length, 4);
    assert.deepEqual(await n.allesPasst([a.id, b.id, a.id, 'gibt-es-nicht', 7], W), { ids: [a.id, b.id] });
    assert.deepEqual(
      (await n.liste(W, { aktuell: true })).map((e) => e.id),
      [c.id],
    );
    assert.deepEqual(await n.wiederOffen([a.id, b.id], { ich: { id: 'ben', rolle: 'benutzer' } }), { ids: [] }, 'nur die eigene');
    assert.deepEqual(await n.wiederOffen([a.id, b.id, c.id], W), { ids: [a.id, b.id] });
    assert.equal(await n.offene(W), 3);
    assert.equal((await speicher.hole(alt.id))!.bewertung, null, 'nur ausgeblendet');
  });

  it('„Alles passt“ ohne Bearbeiten an der Mappe lässt den Eintrag offen (#2392)', async () => {
    const { n, lege } = aufbau(undefined, undefined, (id) => id !== 'nur-lesen');
    const e = await lege({ mappe: 'nur-lesen' });
    assert.deepEqual(await n.allesPasst([e.id], W), { ids: [] });
    assert.equal(await n.offene(W), 1);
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

const url = process.env.TEST_DATABASE_URL;
describe('Zum Nachsehen in PostgreSQL (#1784)', { skip: !url && 'TEST_DATABASE_URL fehlt' }, () => {
  it('seitenweise mit „vor“, Filter „aufgabe“, endgültig gelöscht zu Mappe und Post – nur im eigenen Haushalt', async () => {
    const { eigeneDatenbank } = await import('./hilfe-db');
    const { pgNachsehen } = await import('../src/nachsehen');
    const db = await eigeneDatenbank('nachsehen', { jeTest: true });
    const [H, ANDERER] = [randomUUID(), randomUUID()];
    await db.sql`INSERT INTO haushalte (id, name) VALUES (${H}, 'Test'), (${ANDERER}, 'Anderer')`;
    const s = pgNachsehen(db.sql, H);
    const fremd = pgNachsehen(db.sql, ANDERER);
    const [m1, m2, p1, a1] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const basis = Date.parse('2026-12-01T00:00:00Z');
    const neu = (i: number, e: Partial<NachsehenEintrag> = {}): NachsehenEintrag => ({
      id: randomUUID(),
      zeit: new Date(basis + i * 1000).toISOString(),
      art: 'zugeordnet',
      mappe: m2,
      post: null,
      felder: [],
      grund: '',
      aufgabe: null,
      bewertung: null,
      rueckgaengig: null,
      ...e,
    });
    await s.lege(neu(0, { mappe: m1, art: 'ausgefuellt', felder: [{ key: 'iban', neu: 'DE00 0000' }], aufgabe: a1 }));
    await s.lege(neu(1, { post: p1 }));
    for (let i = 2; i < 7; i++) await s.lege(neu(i));
    await fremd.lege(neu(8, { mappe: m1 }));

    const erste = await s.liste({ grenze: 3 });
    const zweite = await s.liste({ grenze: 3, vor: erste.at(-1) });
    const dritte = await s.liste({ grenze: 3, vor: zweite.at(-1) });
    const alle = [...erste, ...zweite, ...dritte];
    assert.equal(alle.length, 7);
    assert.equal(new Set(alle.map((e) => e.id)).size, 7, 'keine doppelte, keine fehlt');
    assert.deepEqual(
      (await s.liste({ grenze: 10, offen: true, aufgabe: a1 })).map((e) => e.mappe),
      [m1],
    );
    assert.deepEqual(await s.liste({ grenze: 10, aufgabe: 'keine-uuid' }), []);

    // Nur, was zählt (#2392): ohne Angaben am Brief selbst und erst ab einem Zeitpunkt.
    const brief = neu(9, { mappe: p1, post: p1, art: 'ausgefuellt' });
    await s.lege(brief);
    assert.equal((await s.liste({ grenze: 20 })).length, 8);
    assert.equal((await s.liste({ grenze: 20, ohneBrief: true })).length, 7, 'Einträge ohne Post bleiben');
    assert.equal((await s.liste({ grenze: 20, seit: new Date(basis + 6000).toISOString() })).length, 2);
    await s.setze(brief.id, { bewertung: { wert: 'passt', von: 'x', zeit: brief.zeit } });
    await s.setze(brief.id, { bewertung: null });
    assert.equal((await s.liste({ grenze: 20, offen: true })).length, 8, 'wieder offen');

    // Jede Art lässt sich speichern (#2608: `benannt`, #2389: `paket`).
    for (const art of ['benannt', 'paket'] as const) {
      const e = neu(10, { art, mappe: randomUUID() });
      await s.lege(e);
      assert.equal((await s.hole(e.id))?.art, art);
      await s.loescheZu(e.mappe);
    }

    assert.deepEqual((await s.bezogene()).sort(), [m1, m2, p1].sort(), 'Mappen und Post, je einmal, nur eigener Haushalt');
    assert.equal(await s.loescheZu(m1), 1);
    assert.equal(await s.loescheZu(p1), 2);
    assert.equal(await s.loescheZu('keine-uuid'), 0);
    assert.equal((await s.liste({ grenze: 10 })).length, 5);
    assert.equal((await fremd.liste({ grenze: 10 })).length, 1, 'anderer Haushalt unberührt');
  });
});
