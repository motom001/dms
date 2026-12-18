/**
 * Fertige Aufträge ruhig melden (#2181): Wache für angestoßene Aufträge, Meldung nur nach längerer Dauer und nicht auf der
 * eigenen Seite, Zeile und Markierung am Bereich, Text der Browser-Benachrichtigung ohne Inhalt.
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

const g = globalThis as Record<string, unknown>;
g.location = new URL('http://127.0.0.1/');
const speicher = new Map<string, string>();
g.sessionStorage = {
  getItem: (k: string) => speicher.get(k) ?? null,
  setItem: (k: string, v: string) => void speicher.set(k, v),
  removeItem: (k: string) => void speicher.delete(k),
};
g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.window = globalThis;
g.document = {
  title: '',
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
};

const m = await import('../src/auftrag-fertig');
const { zeilentext } = await import('../src/AuftragFertig');

const export1 = { quelle: 'auftrag' as const, id: 'a1', titel: 'Vollexport', pfad: '/werkbank/export' };
const sicherung = { quelle: 'sicherung' as const, id: '2026-12-18T07:00:00.000Z', titel: 'manuell', pfad: '/werkbank/sicherung' };
const lang = { gut: true, dauerMs: 120_000 };

describe('Fertige Aufträge ruhig melden (#2181)', () => {
  beforeEach(() => {
    speicher.clear();
    m.auftragStandNeu();
  });

  it('erkennt einen gerade gestarteten Auftrag an der Antwort', () => {
    assert.equal(m.istNeuerAuftrag({ id: 'x', art: 'vollexport', titel: 'Vollexport', status: 'laeuft', phasen: [] }), true);
    assert.equal(m.istNeuerAuftrag({ id: 'x', art: 'vollexport', titel: 'Vollexport', status: 'fertig', phasen: [] }), false);
    assert.equal(m.istNeuerAuftrag({ id: 'x', status: 'laeuft' }), false, 'andere Antworten mit status');
    assert.equal(m.istNeuerAuftrag(null), false);
  });

  it('Bereich der Werkbank aus der Adresse', () => {
    assert.equal(m.bereichVon('/werkbank/sicherung'), 'sicherung');
    assert.equal(m.bereichVon('/werkbank/export/abc?x=1'), 'export');
    assert.equal(m.bereichVon('/werkbank/sicherung?verwalten'), 'sicherung');
    assert.equal(m.bereichVon('/werkbank'), 'uebersicht');
    assert.equal(m.bereichVon('/ablage/mappe/1'), null);
  });

  it('meldet einen langen Auftrag mit Zeile und Markierung am Bereich', () => {
    m.beobachte(export1);
    assert.equal(m.auftragStand().wachen.length, 1);
    const f = m.beende(export1, lang, false);
    assert.ok(f);
    assert.equal(f.bereich, 'export');
    assert.equal(f.zeile, true);
    assert.deepEqual(m.auftragStand().wachen, []);
    assert.equal(m.auftragStand().fertig.length, 1);
  });

  it('kurze Aufträge und solche auf der eigenen Seite bleiben still', () => {
    m.beobachte(export1);
    assert.equal(m.beende(export1, { gut: true, dauerMs: m.MELDEN_AB_MS - 1 }, false), null);
    m.beobachte(export1);
    assert.equal(m.beende(export1, lang, true), null, 'man sieht das Ende auf der Seite');
    assert.deepEqual(m.auftragStand(), { wachen: [], fertig: [] });
    assert.equal(m.beende(export1, lang, false), null, 'ohne Wache keine Meldung');
  });

  it('je Quelle eine Wache; ein neuer Auftrag ersetzt die vorige', () => {
    m.beobachte(export1);
    m.beobachte({ ...export1, id: 'a2' });
    m.beobachte(sicherung);
    assert.deepEqual(
      m.auftragStand().wachen.map((w) => w.id),
      ['a2', sicherung.id],
    );
    m.verwerfe({ quelle: 'auftrag', id: 'a2' });
    assert.deepEqual(
      m.auftragStand().wachen.map((w) => w.id),
      [sicherung.id],
    );
  });

  it('Schließen nimmt nur die Zeile weg; der Besuch des Bereichs alles', () => {
    m.beobachte(export1);
    const f = m.beende(export1, lang, false)!;
    m.schliesse(f);
    assert.equal(m.auftragStand().fertig[0]?.zeile, false, 'Markierung am Bereich bleibt');
    m.besucht('/werkbank/sicherung');
    assert.equal(m.auftragStand().fertig.length, 1, 'anderer Bereich');
    m.besucht('/werkbank/export');
    assert.equal(m.auftragStand().fertig.length, 0);
  });

  it('außerhalb der Werkbank angestoßen: Schließen räumt ganz auf', () => {
    const w = { quelle: 'auftrag' as const, id: 'k1', titel: 'Auskunft', pfad: '/profil/konto' };
    m.beobachte(w);
    const f = m.beende(w, lang, false)!;
    assert.equal(f.bereich, null);
    m.schliesse(f);
    assert.equal(m.auftragStand().fertig.length, 0);
  });

  it('übersteht ein Neuladen des Tabs (sessionStorage)', () => {
    m.beobachte(sicherung);
    m.auftragStandNeu();
    assert.equal(m.auftragStand().wachen[0]?.id, sicherung.id);
  });

  it('Dauer aus den Zeiten des Servers', () => {
    assert.equal(m.dauerMs('2026-12-18T07:00:00Z', '2026-12-18T07:01:00Z'), 60_000);
    assert.equal(m.dauerMs('2026-12-18T07:00:00Z', undefined, Date.parse('2026-12-18T07:00:10Z')), 10_000);
    assert.equal(m.dauerMs(undefined, undefined), 0);
  });

  it('Zeile: Titel des Auftrags, Fehlschlag mit Grund; Sicherung mit eigenem Wort', () => {
    assert.equal(zeilentext({ ...export1, gut: true, bereich: 'export', zeile: true }), 'Fertig: Vollexport');
    assert.equal(
      zeilentext({ ...export1, gut: false, fehler: 'Platte voll', bereich: 'export', zeile: true }),
      'Fehlgeschlagen: Vollexport – Platte voll',
    );
    assert.equal(zeilentext({ ...sicherung, gut: true, bereich: 'sicherung', zeile: true }), 'Fertig: Sicherung');
  });

  it('Benachrichtigung des Browsers ohne Inhalt: kein Titel, kein Name, kein Fehlertext', () => {
    const auskunft = { quelle: 'auftrag' as const, gut: true, titel: 'Auskunft für Erika Musterfrau' };
    const text = m.meldungstext(auskunft);
    assert.equal(text, 'Dein Auftrag in der Werkbank ist fertig.');
    assert.ok(!text.includes('Musterfrau'));
    assert.equal(m.meldungstext({ quelle: 'auftrag', gut: false }), 'Dein Auftrag in der Werkbank ist fehlgeschlagen.');
    assert.equal(m.meldungstext({ quelle: 'sicherung', gut: true }), 'Die Sicherung ist fertig.');
    assert.equal(m.meldungstext({ quelle: 'sicherung', gut: false }), 'Die Sicherung ist fehlgeschlagen.');
  });
});
