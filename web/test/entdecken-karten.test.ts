/** Karteikasten „Ablago entdecken“ (#2405): Adressen, Reihenfolge, Schlagworte, Suche, Skizze und Symbole. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import type { EntdeckenStand, Rundgang, TippAnzeige } from '../../shared/src/entdecken';
import { ANSICHT_FORMEN } from '../src/ansichtsymbol-formen';
import {
  entdeckenOrt,
  entdeckenPfad,
  filterFuer,
  heuteFuerDich,
  mitSchlagwort,
  offeneZuerst,
  schlagworteVon,
  schlagwortText,
  stelleVon,
  sucheTipps,
} from '../src/entdecken/karten';
import { RUNDGANG_SYMBOLE, THEMA_SYMBOLE, TIPP_SYMBOLE } from '../src/entdecken/symbole';

const tipp = (schluessel: string, x: Partial<TippAnzeige> = {}): TippAnzeige => ({
  schluessel,
  herkunft: 'ablago',
  bereich: 'suche',
  text: `Satz zu ${schluessel}`,
  neu: false,
  ausgeblendet: false,
  clients: false,
  verwalten: false,
  handy: false,
  ...x,
});
const stand = (tipps: TippAnzeige[], x: Partial<EntdeckenStand> = {}): EntdeckenStand => ({
  rundgaenge: [],
  tipps,
  tipp: null,
  tippsAn: true,
  starten: null,
  beimBesuch: [],
  gesehen: [],
  ...x,
});
const namen = (l: readonly TippAnzeige[]) => l.map((x) => x.schluessel);

describe('Adressen des Karteikastens (#2405)', () => {
  it('Fach und Karte stehen in der Adresse, auch mit Doppelpunkt im Schlüssel', () => {
    assert.deepEqual(entdeckenOrt(['entdecken']), { fach: 'heute', ebene: 'bereiche' });
    assert.deepEqual(entdeckenOrt(['entdecken', 'post']), { fach: 'post', ebene: 'liste' });
    const pfad = entdeckenPfad('post', 'paket:vertraege');
    assert.equal(pfad, '/entdecken/post/paket%3Avertraege');
    assert.deepEqual(entdeckenOrt(pfad.split('/').filter(Boolean)), { fach: 'post', wahl: 'paket:vertraege', ebene: 'mappe' });
  });

  it('Unbekanntes führt zu „Heute für dich“, eine kaputte Adresse bricht nichts', () => {
    assert.deepEqual(entdeckenOrt(['entdecken', 'gibt-es-nicht', 'x']), { fach: 'heute', ebene: 'bereiche' });
    assert.equal(entdeckenOrt(['entdecken', 'post', '%']).wahl, '%');
  });
});

describe('Reihenfolge der Karten (#2405)', () => {
  it('bekannte Tipps stehen hinten', () => {
    assert.deepEqual(namen(offeneZuerst([tipp('a', { ausgeblendet: true }), tipp('b'), tipp('c')])), ['b', 'c', 'a']);
  });

  it('Heute: Tipp des Tages, dann Neues, dann je Thema einer – ohne die bekannten', () => {
    const s = stand(
      [
        tipp('a'),
        tipp('b'),
        tipp('c', { bereich: 'post' }),
        tipp('d', { bereich: 'konto', neu: true }),
        tipp('e', { bereich: 'fristen', ausgeblendet: true }),
        tipp('f', { bereich: 'mappen' }),
      ],
      {
        tipp: { schluessel: 'a', weitere: 0, gesehen: false },
        rundgaenge: [{ schluessel: 'r1' }, { schluessel: 'r2' }] as Rundgang[],
        gesehen: ['r1'],
      },
    );
    const h = heuteFuerDich(s);
    assert.equal(h.tipp?.schluessel, 'a');
    assert.deepEqual(namen(h.naechste), ['d', 'c', 'f']);
    assert.equal(h.rundgang?.schluessel, 'r2');
  });

  it('Heute: was gerade etwas zeigt, steht vorn; was noch wartet, fehlt (#2398)', () => {
    const h = heuteFuerDich(stand([tipp('a', { wartet: 'nachsehen' }), tipp('b', { neu: true }), tipp('c', { gilt: 'nachsehen' })]));
    assert.deepEqual(namen(h.naechste), ['c', 'b']);
  });

  it('Heute: kennt man alles, bleibt es leer', () => {
    const h = heuteFuerDich(stand([tipp('a', { ausgeblendet: true })]));
    assert.deepEqual([h.tipp, h.naechste, h.rundgang], [undefined, [], undefined]);
  });
});

describe('Schlagworte (#2405)', () => {
  it('kommen aus den Angaben des Tipps', () => {
    assert.deepEqual(schlagworteVon(tipp('a')), []);
    assert.deepEqual(schlagworteVon(tipp('a', { neu: true, handy: true, handbuch: 'benutzer/post/' })), ['neu', 'handy', 'handbuch']);
    assert.deepEqual(schlagworteVon(tipp('a', { verwalten: true, handy: true })), ['verwalten'], 'Verwalten geht am Rechner');
    assert.deepEqual(schlagworteVon(tipp('a', { verwalten: true, bereich: 'verwalten' })), [], 'im Thema „Verwalten“ trüge es jede Karte');
    assert.equal(schlagwortText('paket', tipp('a', { paket: 'Verträge' })), 'Verträge');
  });

  it('gefiltert wird nur nach Schlagworten, die es in der Liste gibt', () => {
    const liste = [tipp('a', { neu: true }), tipp('b', { rundgang: 'ablago' }), tipp('c', { neu: true })];
    assert.deepEqual(filterFuer(liste), [
      { wort: 'neu', anzahl: 2 },
      { wort: 'rundgang', anzahl: 1 },
    ]);
    assert.deepEqual(namen(mitSchlagwort(liste, 'neu')), ['a', 'c']);
    assert.equal(mitSchlagwort(liste, null).length, 3);
  });
});

it('Suche (#2405): jedes Wort zählt, auch aus Überschrift und Thema', () => {
  const liste = [tipp('a', { titel: 'Fristen im Kalender', bereich: 'fristen' }), tipp('b', { bereich: 'post' })];
  assert.deepEqual(namen(sucheTipps(liste, ' kalender  satz ')), ['a']);
  assert.deepEqual(namen(sucheTipps(liste, 'post')), ['b']);
  assert.deepEqual(sucheTipps(liste, 'gibtesnicht'), []);
});

it('Hier findest du es (#2405): der Anker sagt, wo die Stelle liegt; Handbuch und Rundgang haben keine', () => {
  const an = (anker: string) => stelleVon(tipp('a', { ziel: { anker, seite: '/ablage/start' } }));
  assert.equal(an('startseite.suche'), 'suche');
  assert.equal(an('startseite.fragen'), 'assistent');
  assert.equal(an('navigation.neue-post'), 'ansichten');
  assert.equal(an('mappe.feld:nummer'), 'mappe');
  assert.equal(an('konto.schrift'), 'konto');
  assert.equal(an('kopf.logo'), null);
  assert.equal(stelleVon(tipp('a', { handbuch: 'benutzer/post/' })), null);
});

describe('Symbole (#2405)', () => {
  const gibtEs = (n: string) => n === 'suche' || !!ANSICHT_FORMEN[n];
  const schluessel = (datei: string) =>
    [...readFileSync(new URL(`../../shared/entdecken/${datei}`, import.meta.url), 'utf8').matchAll(/^- schluessel: (\w+)/gm)].map(
      (m) => m[1],
    );

  it('jeder Tipp und jeder Rundgang von Ablago hat ein eigenes, das es gibt', () => {
    for (const k of schluessel('tipps.yaml')) assert.ok(gibtEs(TIPP_SYMBOLE[k] ?? ''), `Tipp ${k}`);
    for (const k of schluessel('rundgaenge.yaml')) assert.ok(gibtEs(RUNDGANG_SYMBOLE[k] ?? ''), `Rundgang ${k}`);
    for (const [k, n] of Object.entries(THEMA_SYMBOLE)) assert.ok(gibtEs(n), `Thema ${k}`);
  });
});
