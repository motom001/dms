/**
 * Externe Dienste (#2205): Fehler nachvollziehbar machen. Bei einem Fehler werden Meldung (ohne E-Mail-Adressen und
 * URLs), Bezug (Dokument, Mappe, Postfach) und eine Kennung gespeichert; dieselbe Kennung steht im Protokoll. Die
 * Übersicht liefert die Fehler des Zeitraums, das Postfach seinen letzten Fehler, die Route den Weg zum Dokument.
 * Arbeitsspeicher und – mit TEST_DATABASE_URL – PostgreSQL.
 */
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import type postgres from 'postgres';
import { externMeldung, MELDUNG_MAX } from '../../shared/src/extern';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { bezugAus } from '../src/laeufer/verwaltung-hilfen';
import type { ImapSitzung } from '../src/post/postfach-typen';
import { protokoll } from '../src/protokoll/protokoll';
import { speicherRepo } from '../src/repo/speicher';
import { mitZielen } from '../src/system/extern-ziele';
import {
  Externmessung,
  imapGemessen,
  extern,
  pgExternSpeicher,
  speicherExternSpeicher,
  type ExternSpeicher,
} from '../src/system/externmessung';
import { eigeneDatenbank } from './hilfe-db';

const ZUGANG = { server: 'imap.example.org', port: 993, verschluesselung: 'ssl' as const, benutzer: 'lena@example.org', passwort: 'p' };

describe('Externe Dienste: Meldung eines Fehlers (#2205)', () => {
  it('ohne E-Mail-Adressen und URLs, Leerraum zusammengezogen, gekürzt', () => {
    assert.equal(
      externMeldung(new Error('Login failed for lena@example.org at  https://imap.example.org/x?token=geheim\n(code 535)')),
      'Login failed for <E-Mail> at <URL> (code 535)',
    );
    assert.equal(externMeldung('kurz'), 'kurz');
    assert.equal(externMeldung(null), null);
    assert.equal(externMeldung(new Error('   ')), null);
    const lang = externMeldung(new Error('x'.repeat(1000)))!;
    assert.equal(lang.length, MELDUNG_MAX);
    assert.ok(lang.endsWith('…'));
  });

  it('Bezug aus den Daten eines Aufrufs: Dokument vor Mappe, sonst nichts', () => {
    assert.equal(bezugAus({ art: 'volltext.fertig', daten: { dokument: 'd1', mappe: 'm1' } }), 'dokument:d1');
    assert.equal(bezugAus({ daten: { mappe: { id: 'm2' } } }), 'mappe:m2');
    assert.equal(bezugAus({ mappeId: 'm3' }), 'mappe:m3');
    assert.equal(bezugAus({ frage: 'Was steht drin?' }), null);
    assert.equal(bezugAus(undefined), null);
  });
});

const offen: postgres.Sql[] = [];
async function speicher(pg: boolean): Promise<ExternSpeicher> {
  if (!pg) return speicherExternSpeicher();
  const sql = (await eigeneDatenbank('extern_fehler', { max: 3 })).sql;
  offen.push(sql);
  return pgExternSpeicher(sql);
}

for (const pg of [false, ...(process.env.TEST_DATABASE_URL ? [true] : [])]) {
  describe(`Externe Dienste: Fehler speichern und zeigen (#2205, ${pg ? 'PostgreSQL' : 'Arbeitsspeicher'})`, () => {
    after(async () => {
      for (const s of offen.splice(0)) await s.end();
    });

    it('Meldung, Bezug und Kennung bei Fehlern, nicht bei Erfolg; Kennung im Protokoll; Liste je Zeitraum und Paket', async () => {
      const m = new Externmessung();
      m.setze({ speicher: await speicher(pg), einstellungen: speicherEinstellungen() });
      await m.messe({ dienst: 'smtp', funktion: 'versand' }, async () => 1);
      await assert.rejects(
        m.messe({ dienst: 'ki', paket: 'ki_cloud', funktion: 'antworten', bezug: 'dokument:d1' }, async () => {
          throw new Error('401 Unauthorized: key for lena@example.org');
        }),
      );
      await assert.rejects(
        m.messe({ dienst: 'netz', paket: 'kalender', funktion: 'abgleich' }, async () => {
          throw Object.assign(new Error('timed out'), { name: 'TimeoutError' });
        }),
      );
      const u = await m.uebersicht(1);
      assert.deepEqual(
        u.fehler.map((z) => [z.dienst, z.ergebnis, z.meldung, z.bezug]),
        [
          ['netz', 'zeit', 'timed out', null],
          ['ki', 'fehler', '401 Unauthorized: key for <E-Mail>', 'dokument:d1'],
        ],
      );
      assert.ok(!u.letzte.find((z) => z.dienst === 'smtp')?.meldung, 'Erfolg ohne Meldung');
      const kennung = u.fehler[1].kennung!;
      assert.match(kennung, /^[0-9a-f]{8}$/);
      const zeile = protokoll.eintraege({ suche: kennung });
      assert.equal(zeile.length, 1);
      assert.equal(zeile[0].text, 'Externer Dienst: Aufruf fehlgeschlagen');
      assert.equal((zeile[0].daten as { bezug?: string }).bezug, 'dokument:d1');
      // Paketansicht: nur die Fehler dieses Pakets.
      assert.deepEqual(
        (await m.uebersicht(1, 'kalender')).fehler.map((z) => z.dienst),
        ['netz'],
      );
    });

    it('Postfach: Fehler beim Verbinden und in der Sitzung mit Bezug und Meldung; letzter Fehler je Postfach', async () => {
      const s = await speicher(pg);
      extern.setze({ speicher: s, einstellungen: speicherEinstellungen() });
      try {
        const kaputt = imapGemessen(async () => {
          throw new Error('Invalid credentials (Failure) for lena@example.org');
        });
        await assert.rejects(kaputt(ZUGANG, 'INBOX', 'postfach:p1'));
        const sitzung = {
          uidValidity: '1',
          anzahl: 1,
          neue: async () => [1],
          quelle: async () => {
            throw new Error('Connection reset');
          },
          verschiebe: async () => {},
          gelesen: async () => {},
          loesche: async () => {},
          ordnerListe: async () => [],
          schliessen: async () => {},
        } as unknown as ImapSitzung;
        const x = await imapGemessen(async () => sitzung)(ZUGANG, 'INBOX', 'postfach:p2');
        await assert.rejects(x.quelle(1));
        await x.schliessen();
        const p1 = await extern.letzterFehler('postfach:p1');
        assert.equal(p1?.meldung, 'Invalid credentials (Failure) for <E-Mail>');
        assert.equal((await extern.letzterFehler('postfach:p2'))?.meldung, 'Connection reset');
        assert.equal(await extern.letzterFehler('postfach:p3'), null);
      } finally {
        extern.setze({ speicher: speicherExternSpeicher(), einstellungen: null });
      }
    });
  });
}

describe('Externe Dienste: Weg zum Bezug (#2205)', () => {
  it('Dokument in seiner Mappe, Mappe, Postfach; Gelöschtes ohne Weg', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const typ = await d.mappentypen.legeTypAn({
      name: 'Beleg',
      titelVorlage: '{nr}',
      felder: [{ key: 'nr', label: 'Nr', typ: 'text' }],
      register: [
        { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr'] },
        { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
      ],
    });
    const ich = '00000000-0000-4000-8000-0000000000aa';
    const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: 'Rechnung' } }, ich);
    const dok = (await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name: 'a.pdf' }, Buffer.from('%PDF-1.4 a'), ich)).dokument;
    const zeile = (bezug: string) => ({
      dienst: 'ki' as const,
      paket: 'ki_cloud',
      funktion: 'antworten',
      ersteMs: null,
      ms: 1,
      hin: 0,
      zurueck: 0,
      ergebnis: 'fehler' as const,
      tokenEin: 0,
      tokenAus: 0,
      zeit: new Date().toISOString(),
      benutzerId: null,
      kosten: 0,
      bezug,
    });
    const r = await mitZielen(d, [
      zeile(`dokument:${dok.id}`),
      zeile(`mappe:${m.id}`),
      zeile('postfach:p1'),
      zeile('dokument:00000000-0000-4000-8000-00000000dead'),
    ]);
    assert.deepEqual(r[0].ziel, { art: 'dokument', pfad: `/ablage/${typ.id}/${m.id}?register=dokumente&dokument=${dok.id}` });
    assert.deepEqual(r[1].ziel, { art: 'mappe', pfad: `/ablage/${typ.id}/${m.id}` });
    assert.deepEqual(r[2].ziel, { art: 'postfach', pfad: '/werkbank/postfaecher/p1' });
    assert.equal(r[3].ziel, undefined);
  });
});
