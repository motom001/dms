/** Hat die KI geholfen, und „Erkennung melden“ (#2347): je Stand ein Satz, im Bericht nichts aus dem Brief. Alles erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { kiSaetze, meldeText } from '../src/erkennungsmeldung';
import type { Einschaetzung, Klassbeleg, Wegstand } from '../src/klassifizierung';

const paket = { id: 'ki_probe', name: 'KI-Probe' };
const ki = (stand: Wegstand['stand'], hinweis?: string): Wegstand => ({ weg: 'ki', stand, paket, ...(hinweis ? { hinweis } : {}) });
const typ = (typId: string, sicherheit: number, belege: Klassbeleg[]) => ({ typId, sicherheit, belege }) as Einschaetzung;

describe('kiSaetze (#2347)', () => {
  it('nennt den Vorschlag der KI, auch wenn ein anderer Typ vorn liegt', () => {
    const typen = [
      typ('rechnung', 0.8, [{ weg: 'kern', sicherheit: 0.6 }]),
      typ('vertrag', 0.5, [{ weg: 'ki', sicherheit: 0.5, paket }]),
      typ('bescheid', 0.3, [{ weg: 'ki', sicherheit: 0.3, paket }]),
    ];
    assert.deepEqual(kiSaetze({ typen, wege: [ki('ok')] }), [{ paket, art: 'vorschlag', typId: 'vertrag' }]);
  });
  it('sagt je Stand genau eins', () => {
    const art = (w: Wegstand) => kiSaetze({ typen: [], wege: [w] }).map((x) => x.art);
    assert.deepEqual(art(ki('ok')), ['gefragt']);
    assert.deepEqual(art(ki('leer')), ['nichts']);
    assert.deepEqual(art(ki('aus')), ['aus']);
  });
  it('schweigt, wo schon ein Hinweis steht, und ohne KI-Paket', () => {
    const wege = [
      ki('aus', 'nicht gefragt: sicher genug'),
      ki('gesperrt', 'gesperrt'),
      ki('fehler', 'keine Antwort'),
      ki('leer', 'nichts Brauchbares'),
      { weg: 'kern', stand: 'ok' } as Wegstand,
    ];
    assert.deepEqual(kiSaetze({ typen: [], wege }), []);
  });
});

describe('meldeText (#2347)', () => {
  const beste = typ('t1', 0.62, [
    { weg: 'ki', sicherheit: 0.6, paket, begruendung: 'GEHEIM-Begründung', zitat: 'GEHEIM-Zitat' },
    { weg: 'kern', sicherheit: 0.4, wort: 'GEHEIM-Wort', fundstelle: 'GEHEIM-Fundstelle' },
    { weg: 'abgleich', sicherheit: 0.2, mappeId: 'GEHEIM-Mappe', merkmal: 'GEHEIM-Merkmal', feld: 'GEHEIM-Feld' },
  ]);
  const text = meldeText({
    klass: { vorschlag: beste, typen: [beste, typ('GEHEIM-eigen', 0.2, [])], wege: [ki('ok', 'GEHEIM-Hinweis')] },
    gewaehlt: 'GEHEIM-eigen',
    typFalsch: true,
    engine: 'ki_probe',
    felder: [
      { schluessel: 'betrag', sicherheit: 'hoch', falsch: true },
      { schluessel: null, falsch: false },
    ],
    kennung: (id) => (id === 't1' ? 'rechnung' : null),
    version: '1.2.3',
  });
  it('enthält nichts aus dem Brief', () => assert.doesNotMatch(text, /GEHEIM/));
  it('nennt Typen, Wege und falsche Felder', () => {
    assert.match(text, /Vorgeschlagen: rechnung 62 %\nGewählt: eigener Typ 1\nMappentyp falsch erkannt: ja/);
    assert.match(text, /- rechnung 62 %: ki_probe 60 %, kern 40 %, abgleich 20 %/);
    assert.match(text, /Wege: ki_probe ok\nFelder ausgelesen mit: ki_probe/);
    assert.match(text, /- betrag: hoch · FALSCH\n- eigenes Feld 2: nichts gefunden$/);
  });
});
