/** Reiter „Aufträge“ beim Assistenten (#2507): was läuft, was zuletzt fertig wurde, und wohin ein Klick führt. */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import './dom-ersatz';
import type { Quellen } from '../src/begleiter/auftrag-eintraege';
import type { PaketRunde } from '../src/paket-runde';

const { alleAuftraege } = await import('../src/begleiter/auftrag-eintraege');
const { beendeteRunden, setzeRunde } = await import('../src/paket-runde');
const { auftragPfade, beobachte } = await import('../src/auftrag-fertig');

const LEER: Quellen = { runde: null, runden: [], auftraege: null, sicherung: null, pfade: {} };
const paket = (id: string, zustand: 'wartet' | 'laeuft' | 'fertig' | 'fehler' | 'ausgelassen') => ({
  id,
  name: id,
  von: '1.0.0',
  auf: '1.1.0',
  lauf: { zustand },
});
const runde = (mehr: Partial<PaketRunde> = {}): PaketRunde => ({
  pfad: '/werkbank/pakete/alle',
  phase: 'pakete',
  pakete: [paket('Haus', 'fertig'), paket('Fahrzeuge', 'laeuft')],
  nicht: [],
  danach: [],
  fenster: false,
  abbruch: false,
  ...mehr,
});
const sicherung = (status: 'laeuft' | 'fertig' | 'fehler', mehr = {}) => ({
  art: 'sicherung',
  titel: 'manuell',
  status,
  schritt: '',
  bytes: 1024 ** 3,
  gesamt: 2 * 1024 ** 3,
  gestartet: '2026-01-01T10:00:00Z',
  ...mehr,
});
const volltext = {
  id: 'v1',
  art: 'volltext-neu',
  titel: 'Volltext neu erzeugen',
  status: 'laeuft' as const,
  fertig: 5,
  gesamt: 20,
  phasen: [],
  gestartet: '2026-01-01T10:00:00Z',
};

afterEach(() => {
  setzeRunde(null);
  sessionStorage.clear();
});

describe('Aufträge beim Assistenten (#2507)', () => {
  it('Update-Runde, Sicherung und Texterkennung stehen nebeneinander, mit Fortschritt', () => {
    const { laeuft, zuletzt } = alleAuftraege({
      ...LEER,
      runde: runde(),
      sicherung: sicherung('laeuft'),
      auftraege: { laeuft: volltext, zuletzt: [] },
    });
    assert.deepEqual(
      laeuft.map((e) => [e.titel, e.fertig, e.gesamt]),
      [
        ['2 Pakete aktualisieren', 1, 2],
        ['Sicherung', 1024 ** 3, 2 * 1024 ** 3],
        ['Volltext neu erzeugen', 5, 20],
      ],
    );
    assert.equal(zuletzt.length, 0);
  });

  it('eine Runde, die auf die Person wartet, sagt das', () => {
    const [e] = alleAuftraege({ ...LEER, runde: runde({ phase: 'bestaetigen', bestaetigen: 'frisch' }) }).laeuft;
    assert.equal(e?.zustand, 'wartet');
    assert.match(e?.text ?? '', /Bestätigung/);
  });

  it('führt auf die Seite, von der aus der Auftrag angestoßen wurde, sonst auf die seiner Art', () => {
    beobachte({ quelle: 'auftrag', id: 'v1', titel: volltext.titel, pfad: '/werkbank/pakete/ablago.text?reiter=wartung' });
    const auftraege = { laeuft: volltext, zuletzt: [] };
    assert.equal(
      alleAuftraege({ ...LEER, auftraege, pfade: auftragPfade() }).laeuft[0]?.pfad,
      '/werkbank/pakete/ablago.text?reiter=wartung',
    );
    assert.equal(alleAuftraege({ ...LEER, auftraege }).laeuft[0]?.pfad, '/werkbank/wartung');
  });

  it('eine beendete Runde bleibt stehen, auch wenn ihr Fenster vergessen ist', () => {
    setzeRunde(runde({ pfad: '/werkbank/pakete/haus', pakete: [paket('Haus', 'laeuft')] }));
    setzeRunde(runde({ pfad: '/werkbank/pakete/haus', pakete: [paket('Haus', 'fertig')], phase: 'fertig' }));
    setzeRunde(null);
    const [e] = alleAuftraege({ ...LEER, runden: beendeteRunden() }).zuletzt;
    assert.deepEqual([e?.titel, e?.zustand, e?.pfad], ['Haus aktualisieren', 'fertig', '/werkbank/pakete/haus']);
  });

  it('zuletzt Beendetes: neuestes zuerst, mit Grund und Abbruch', () => {
    const kurz = { art: 'vollexport', titel: 'Vollexport', status: 'fehler' as const, gestartet: '2026-01-01T08:00:00Z' };
    const { zuletzt } = alleAuftraege({
      ...LEER,
      sicherung: sicherung('fertig', { beendet: '2026-01-01T11:00:00Z' }),
      auftraege: {
        laeuft: null,
        zuletzt: [
          { ...kurz, id: 'a', beendet: '2026-01-01T12:00:00Z', fehler: 'Platte voll' },
          { ...kurz, id: 'b', status: 'fertig', beendet: '2026-01-01T09:00:00Z', abgebrochen: true },
        ],
      },
    });
    assert.deepEqual(
      zuletzt.map((e) => [e.titel, e.zustand, e.text]),
      [
        ['Vollexport', 'fehler', 'Platte voll'],
        ['Sicherung', 'fertig', undefined],
        ['Vollexport', 'abgebrochen', undefined],
      ],
    );
  });
});
