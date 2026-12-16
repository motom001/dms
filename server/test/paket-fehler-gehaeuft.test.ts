/**
 * Hinweis bei gehäuften Fehlern eines Pakets (#1314): Schwelle (mindestens 5 und mehr als die Hälfte der Aufrufe in
 * 24 Stunden), Art der meisten Fehlschläge, ein Hinweis je Paket in Übersicht und Betriebszustand, „Zur Kenntnis
 * nehmen“ bis zur nächsten Häufung. Der Kern läuft im Arbeitsspeicher und – mit TEST_DATABASE_URL – gegen PostgreSQL.
 */
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { fehlerGehaeuft, type VerlaufNeu } from '../../shared/src/paketreiter';
import { ordneMeldungen } from '../../shared/src/meldungen';
import { gehaeufteFehler } from '../src/pakete/fehlerhaeufung';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank, type EigeneDatenbank } from './hilfe-db';

const url = process.env.TEST_DATABASE_URL;
const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const offen: EigeneDatenbank[] = [];
after(async () => {
  for (const d of offen.splice(0)) await d.ende();
});

const aufrufe = (paket: string, ergebnisse: Array<VerlaufNeu['ergebnis']>): VerlaufNeu[] =>
  ergebnisse.map((ergebnis) => ({ paket, art: 'ereignis', was: 'post.angelegt', ergebnis, ms: 10, speicherMB: 1 }));
const mal = <T>(n: number, x: T): T[] => Array.from({ length: n }, () => x);

describe('Gehäufte Fehler (#1314): Schwelle', () => {
  it('mindestens 5 Fehler und mehr als die Hälfte der Aufrufe', () => {
    assert.equal(fehlerGehaeuft({ aufrufe: 6, fehler: 4, zeit: 0, speicher: 0 }), null, 'unter 5');
    assert.equal(fehlerGehaeuft({ aufrufe: 10, fehler: 5, zeit: 0, speicher: 0 }), null, 'genau die Hälfte reicht nicht');
    assert.deepEqual(fehlerGehaeuft({ aufrufe: 9, fehler: 5, zeit: 0, speicher: 0 }), { art: 'fehler', fehler: 5, aufrufe: 9 });
  });
  it('nennt die Art der meisten Fehlschläge', () => {
    assert.equal(fehlerGehaeuft({ aufrufe: 6, fehler: 6, zeit: 4, speicher: 1 })?.art, 'zeit');
    assert.equal(fehlerGehaeuft({ aufrufe: 6, fehler: 6, zeit: 1, speicher: 4 })?.art, 'speicher');
    assert.equal(fehlerGehaeuft({ aufrufe: 6, fehler: 6, zeit: 2, speicher: 1 })?.art, 'fehler');
  });
  it('„Zur Kenntnis nehmen“ blendet aus, bis sich die Fehler erneut häufen', () => {
    const m = { schluessel: 'paket-fehler:trennblatt', art: 'warn' as const };
    const akzeptiert = { [m.schluessel]: { art: 'warn' as const, von: 'Markus', am: '2026-12-01T00:00:00Z' } };
    const r = ordneMeldungen([m], akzeptiert);
    assert.deepEqual(r.offen, []);
    assert.equal(r.akzeptiert.length, 1);
    // Häufen sie sich nicht mehr, ist die Akzeptanz aufgehoben; beim nächsten Mal steht der Hinweis wieder oben.
    assert.deepEqual(ordneMeldungen([], akzeptiert).aufheben, [{ schluessel: m.schluessel, anlass: 'erledigt' }]);
    assert.deepEqual(ordneMeldungen([m], {}).offen, [m]);
  });
});

for (const pg of [false, ...(url ? [true] : [])])
  describe(`Gehäufte Fehler (#1314): je Paket aus dem Verlauf${pg ? ' (PostgreSQL)' : ''}`, () => {
    it('zählt nur Ereignisse und Aufrufe der letzten 24 Stunden, ein Eintrag je Paket', async () => {
      let repo: Repo;
      if (pg) {
        const { pgRepo } = await import('../src/repo/pg');
        const db = await eigeneDatenbank('paket_fehler_gehaeuft');
        offen.push(db);
        repo = pgRepo(db.sql, HAUSHALT);
      } else repo = speicherRepo();
      await repo.notiereVerlauf([
        ...aufrufe('trennblatt', [...mal(5, 'fehler' as const), ...mal(2, 'zeit' as const), ...mal(3, 'ok' as const)]),
        ...aufrufe('archiv', [...mal(5, 'fehler' as const), ...mal(5, 'ok' as const)]),
        ...aufrufe('ruhig', mal(3, 'ok' as const)),
        // Protokoll und Ausprobieren zählen nicht mit.
        ...mal(10, { paket: 'ruhig', art: 'protokoll' as const, ergebnis: 'warnung' as const }),
        ...mal(10, { paket: 'ruhig', art: 'ausprobiert' as const, ergebnis: 'fehler' as const }),
      ]);
      const g = await gehaeufteFehler(repo);
      assert.deepEqual([...g.keys()], ['trennblatt']);
      assert.deepEqual(g.get('trennblatt'), { art: 'fehler', fehler: 7, aufrufe: 10 });
      // Einen Tag später ist alles älter als 24 Stunden.
      assert.equal((await gehaeufteFehler(repo, Date.now() + 25 * 3_600_000)).size, 0);
    });
  });
