/**
 * Sicherungen auswählen und löschen (#1169, #1310): Keine Sicherung hat einen Sonderschutz – „Alle auswählen“ wählt
 * alle, und gelöscht werden genau die gewählten (nach Namen; eine später hinzugekommene ist nie dabei). Die Rückfrage
 * nennt Anzahl, Zeitraum und Platz; sind alle gewählt, sagt sie, dass danach lokal keine Sicherung mehr da ist.
 * Ohne Browser; das Löschen selbst prüft der Rauchtest „Sicherungen auswählen und gemeinsam löschen“.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React from 'react';

const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
};
g.location = new URL('http://127.0.0.1/werkbank/sicherung');
g.localStorage = speicher();
g.sessionStorage = speicher();
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.dispatchEvent = () => true;
g.window = globalThis;
g.document = {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};
g.React = React;

const { backupDeleteQuestion } = await import('@basis-app/workbench');
const { alsAntwort, sicherungApi, ausPlan } = await import('../src/werkbank/sicherung/antwort');
const { sicherungsTexte } = await import('../src/werkbank/sicherung/texte');
type Stand = Parameters<typeof alsAntwort>[0];

const sicherung = (name: string, art: 'manuell' | 'automatisch', beginn: string, geprueft = false) => ({
  name,
  bytes: 1024 * 1024,
  meta: {
    datei: `${name}.dms-sicherung`,
    umgebung: { dms: '0.358.0' },
    art,
    ausgeloestVon: 'Lena',
    beginn,
    ende: beginn,
    dauerSekunden: 3,
    groessen: { datenbankBytes: 1, dateienBytes: 2, sicherungBytes: 3 },
    verschluesselung: { verfahren: 'aes', fingerabdruck: 'f1' },
    sha256: 'a',
    ...(art === 'manuell' ? { wozu: 'Vor dem Umzug' } : { nachgeholt: true }),
  },
  ...(geprueft ? { pruefung: { am: beginn, ok: true } } : {}),
});
// Neueste zuerst, die neueste geprüft – früher war sie geschützt (#1169).
const stand = {
  lauf: null,
  liste: [
    sicherung('2026-11-03_0200-automatisch', 'automatisch', '2026-11-03T01:00:00Z', true),
    sicherung('2026-11-02_0200-automatisch', 'automatisch', '2026-11-02T01:00:00Z'),
    sicherung('2026-11-01_0900-manuell', 'manuell', '2026-11-01T08:00:00Z'),
  ],
  plan: {
    aktiv: true,
    uhrzeit: '02:00',
    haeufigkeit: 'woechentlich',
    wochentag: 3,
    aufbewahrung: { taeglich: 7, woechentlich: 4, monatlich: 6 },
    mindestFreiGB: 5,
    aktivSeit: null,
    nurNeueste: true,
  },
  zustand: {
    letzte: null,
    fehler: { am: '2026-11-03T01:00:00Z', art: 'automatisch', grund: 'Platte voll' },
    zuAlt: false,
    planAktiv: true,
    notfallblatt: { aktuell: true },
    schluessel: true,
    fingerabdruck: 'f1',
    ort: { ordner: '/sicherung', volume: true, gleichePlatte: false },
    probe: { ampel: 'gelb', letzte: null, plan: { aktiv: true, wochentag: 7, uhrzeit: '04:00' } },
    nurNeueste: { gesetzt: true, moeglich: false, wirksam: false },
  },
  speicher: { dateienBytes: 5, dateien: 2, datenbankBytes: 7, hochrechnung: { stueck: 14, bytes: 99 }, mindestBytes: 1 },
} as unknown as Stand;
const { list, plan, status, storage } = alsAntwort(stand);
const texte = sicherungsTexte();
const ALLE = 'Damit sind alle gewählt: Danach ist lokal keine Sicherung mehr da.';

describe('Sicherungen: alle auswählen, alle löschen – ohne Sonderschutz (#1310)', () => {
  it('jede Sicherung der Liste steht zur Auswahl, auch die neueste geprüfte', () => {
    assert.deepEqual(
      list.map((x) => x.name),
      stand.liste.map((x) => x.name),
    );
    assert.equal(list[0].check?.ok, true);
  });

  it('gelöscht werden genau die genannten, nacheinander; was scheitert, kommt mit Grund zurück', async () => {
    const gerufen: string[] = [];
    g.fetch = async (url: string, init: { method: string }) => {
      gerufen.push(`${init.method} ${url}`);
      return url.includes('manuell')
        ? new Response(JSON.stringify({ fehler: 'Datei gesperrt' }), { status: 409, headers: { 'content-type': 'application/json' } })
        : new Response(null, { status: 204 });
    };
    const ergebnis = await sicherungApi.remove([list[1].name, list[2].name]);
    assert.deepEqual(gerufen, [
      'DELETE /api/werkbank/sicherung/2026-11-02_0200-automatisch',
      'DELETE /api/werkbank/sicherung/2026-11-01_0900-manuell',
    ]);
    assert.deepEqual(ergebnis.deleted, [list[1].name]);
    assert.deepEqual(
      ergebnis.failed.map((x) => x.name),
      [list[2].name],
    );
    assert.ok(ergebnis.failed[0].error.text);
  });

  it('Rückfrage: Anzahl, Zeitraum, Platz; sind alle gewählt, dazu „lokal keine Sicherung mehr“', () => {
    const alle = backupDeleteQuestion(list, true, texte).split('\n\n');
    assert.equal(alle[0], '3 Sicherungen löschen?');
    assert.match(alle[1], /^Vom .+ bis .+\. Frei werden etwa 3(,0)? MB\. Sie sind danach endgültig weg\.$/);
    assert.equal(alle[2], ALLE);
    const teil = backupDeleteQuestion(list.slice(1), false, texte);
    assert.ok(teil.startsWith('2 Sicherungen löschen?'));
    assert.ok(!teil.includes(ALLE), teil);
  });
});

describe('Seite „Sicherung“ aus basis-app: Ablagos Antworten übersetzt (#2565)', () => {
  it('Art, Wozu?, nachgeholt und Schlüssel je Sicherung', () => {
    assert.equal(list[2].metadata?.kind, 'manual');
    assert.equal(list[2].metadata?.reason, 'Vor dem Umzug');
    assert.equal(list[0].metadata?.caughtUp, true);
    assert.equal(list[0].fingerprint, 'f1');
  });

  it('der Zeitplan geht unverändert hin und zurück', () => {
    assert.equal(plan.frequency, 'weekly');
    assert.deepEqual(ausPlan(plan), stand.plan);
  });

  it('Zustand und Speicher', () => {
    assert.equal(status.failure?.reason.text, 'Platte voll');
    assert.equal(status.test.light, 'yellow');
    assert.deepEqual(status.keepOnlyNewest, { set: true, possible: false, effective: false });
    assert.equal(storage.sourcesBytes, 12);
  });
});
