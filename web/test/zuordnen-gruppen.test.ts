/**
 * Zuordnen: Treffer nach Art gruppieren, Stammdaten zuerst (#1690). Baustein Mehrfachauswahl mit `jeGruppe` und
 * `gruppenAnzahl` (je Gruppe drei Treffer, darunter „Weitere anzeigen (…)“, Überschrift und Ansage mit Anzahl) und die
 * Reihenfolge der Typen (`stammdatenZuerst`). Gezeichnet mit react-dom/server wie baustein-umschalter.test.ts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React, { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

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
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher();
g.sessionStorage ??= speicher();
g.addEventListener ??= () => {};
g.removeEventListener ??= () => {};
g.window ??= globalThis;
g.document ??= {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};
g.React = React;
const WEB = new URL('../../web/src/', import.meta.url).href;
const { Mehrfachauswahl } = await import(WEB + 'bausteine/index.ts');
const { stammdatenZuerst } = await import(WEB + 'ablage/stammdaten.ts');
const nichts = () => {};

const auszuege = Array.from({ length: 10 }, (_, i) => ({ id: `k${i}`, text: `Kontoauszug ${i + 1}`, gruppe: 'Kontoauszug' }));
const vorschlaege = [{ id: 'o1', text: 'Musterbank', gruppe: 'Organisation' }, ...auszuege];

const zeichne = (extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    h(Mehrfachauswahl, {
      name: 'Gewählte Mappen',
      platzhalter: 'Mappe suchen …',
      eingabe: 'Musterbank',
      setEingabe: nichts,
      offen: true,
      setOffen: nichts,
      vorschlaege,
      leerText: 'nichts',
      waehle: nichts,
      gewaehlt: [],
      entferne: nichts,
      imFluss: true,
      ...extra,
    }),
  );
const optionen = (html: string) => [...html.matchAll(/role="option"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

describe('Zuordnen: Treffer nach Art gruppieren (#1690)', () => {
  it('je Gruppe höchstens drei Treffer, darunter „Weitere anzeigen (Anzahl)“ als Option', () => {
    const html = zeichne({ jeGruppe: 3, gruppenAnzahl: { Organisation: 1, Kontoauszug: 209 } });
    // Die Zahl nennt, was beim Aufklappen wirklich dazukommt (7 von 10 geladenen), nicht alle 209.
    assert.deepEqual(optionen(html), ['Musterbank', 'Kontoauszug 1', 'Kontoauszug 2', 'Kontoauszug 3', 'Weitere anzeigen (7)']);
    assert.doesNotMatch(html, /insgesamt/);
  });

  it('aufgeklappt mit mehr Treffern als geladen: darunter „… insgesamt – tippe, um einzugrenzen.“', () => {
    // Ohne Zustand von außen: jeGruppe größer als die Gruppe wirkt wie aufgeklappt.
    const html = zeichne({ jeGruppe: 20, gruppenAnzahl: { Organisation: 1, Kontoauszug: 209 } });
    assert.equal(optionen(html).length, 11);
    assert.match(html, /aria-label="Kontoauszug \(209\)"[\s\S]*209 insgesamt – tippe, um einzugrenzen\./);
    assert.equal(html.match(/insgesamt/g)?.length, 1, 'Nur unter der Gruppe mit mehr Treffern');
  });

  it('Überschrift und Gruppe nennen Typ und Anzahl (Bildschirmleser sagen beides an)', () => {
    const html = zeichne({ jeGruppe: 3, gruppenAnzahl: { Organisation: 1, Kontoauszug: 209 } });
    assert.match(html, /role="group" aria-label="Organisation \(1\)"/);
    assert.match(html, /role="group" aria-label="Kontoauszug \(209\)"/);
    assert.match(html, /<p class="wahlgruppe-titel" aria-hidden="true">Kontoauszug \(209\)<\/p>/);
  });

  it('ohne Anzahl je Gruppe zählt „Weitere“ die geladenen; ohne `jeGruppe` alles wie bisher, ohne Anzahl', () => {
    assert.ok(optionen(zeichne({ jeGruppe: 3 })).includes('Weitere anzeigen (7)'));
    const html = zeichne();
    assert.equal(optionen(html).length, 11);
    assert.match(html, /aria-label="Kontoauszug"/);
  });
});

describe('Zuordnen: Stammdaten zuerst (#1690)', () => {
  const typ = (id: string, verweise: string[] = [], teilVon?: string) => ({
    id,
    name: id,
    felder: verweise.map((z, i) => ({ key: `v${i}`, label: z, typ: 'referenz', zielTypen: [z] })),
    register: [],
    ...(teilVon ? { teilVon } : {}),
  });
  const alle = [
    typ('kontoauszug', ['konto', 'steuerjahr']),
    typ('rechnung', ['organisation', 'konto']),
    typ('befund', ['person', 'organisation']),
    typ('konto', ['organisation', 'person']),
    typ('organisation'),
    typ('person'),
    typ('buchung', ['kontoauszug', 'kontoauszug2'], 'v0'),
    typ('steuerjahr'),
  ];
  it('Typen, auf die mindestens zwei andere zeigen, stehen vorn – die meistverwiesenen zuerst; Teile zählen nicht', () => {
    const ziele = ['kontoauszug', 'rechnung', 'befund', 'konto', 'organisation', 'person', 'steuerjahr'].map((id) => ({ id }));
    assert.deepEqual(
      stammdatenZuerst(ziele, alle as never).map((x: { id: string }) => x.id),
      ['organisation', 'konto', 'person', 'kontoauszug', 'rechnung', 'befund', 'steuerjahr'],
    );
  });
});

describe('Zuordnen: Was hängt daran? (#1691)', async () => {
  const { nachbarnVon } = await import(WEB + 'ablage/WasHaengtDaran.tsx');
  const typ = (id: string, verweise: string[] = []) => ({
    id,
    name: id,
    felder: verweise.map((z) => ({ key: z, label: z, typ: 'referenz', zielTypen: [z] })),
    register: [],
  });
  const alle = [
    typ('organisation'),
    typ('konto', ['organisation']),
    typ('vertrag', ['organisation']),
    typ('kontoauszug', ['konto']),
    typ('ort'),
  ];
  const ziele = alle.filter((x) => x.id !== 'ort');
  const konto = {
    mappe: { id: 'k1', typId: 'konto', werte: { organisation: 'o1' } },
    bezuege: { o1: { titel: 'Musterbank', typId: 'organisation' } },
    rueckverweise: [
      { quelleId: 'a1', quelleTypId: 'kontoauszug', feldKey: 'konto', titel: 'Auszug 1' },
      { quelleId: 'a2', quelleTypId: 'kontoauszug', feldKey: 'konto', titel: 'Auszug 2' },
      { quelleId: 'x', quelleTypId: 'kontoauszug', feldKey: 'konto', titel: '', verborgen: true },
      { quelleId: 'k1', quelleTypId: 'konto', feldKey: 'selbst', titel: 'selbst' },
      { quelleId: 'p1', quelleTypId: 'ort', feldKey: 'konto', titel: 'Schrank' },
    ],
  };
  it('Verweise und Rückverweise, ohne sich selbst, ohne nicht lesbare und nur Typen für Dokumente; Stammdaten zuerst, neueste Belege vorn', () => {
    assert.deepEqual(
      nachbarnVon(konto as never, alle[1] as never, ziele as never, alle as never).map((x: { id: string }) => x.id),
      ['o1', 'a2', 'a1'],
    );
  });
  it('ohne die Ebene darüber (zweite Ebene)', () => {
    assert.deepEqual(
      nachbarnVon(konto as never, alle[1] as never, ziele as never, alle as never, ['o1']).map((x: { id: string }) => x.id),
      ['a2', 'a1'],
    );
  });
});
