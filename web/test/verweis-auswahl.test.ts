/**
 * Verweisfeld mit dem Auswahlfeld (#2192): oben „Vorschläge“ (zuletzt geöffnet), darunter „Alle“, als letzte Zeilen
 * „+ … anlegen“ je Typ; beim Tippen ohne Vorschläge und mit „… nicht gefunden“ über dem Anlegen. Das Suchfeld nennt sich
 * nach der Beschriftung des Felds (`beschriftungVon`). Gezeichnet mit react-dom/server wie baustein-feld.test.ts.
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
g.location = new URL('http://127.0.0.1/');
g.localStorage = speicher();
g.sessionStorage = speicher();
g.addEventListener = () => {};
g.removeEventListener = () => {};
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

const WEB = new URL('../../web/src/', import.meta.url).href;
const lade = (pfad: string): Promise<any> => import(WEB + pfad); // eslint-disable-line @typescript-eslint/no-explicit-any -- Module der Oberfläche, je Pfad ein anderes
const { VerweisAuswahl } = await lade('ablage/mappe-formular/VerweisAuswahl.tsx');
const { Feld, beschriftungVon } = await lade('bausteine/index.ts');

const partner = { id: 'vp', name: 'Vertragspartner', felder: [] };
const fahrzeug = { id: 'fz', name: 'Fahrzeug', felder: [] };
const mappe = (id: string, titel: string, typId = 'vp') => ({ id, titel, typId });
const auswahl = [mappe('a', 'Heizungsbau Beispiel GmbH'), mappe('b', 'Stadtwerke Musterstadt'), mappe('c', 'Vertragspartner Beispiel 1')];
const nichts = () => {};

function zeichne(p: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    h(VerweisAuswahl, {
      id: 'feld-aussteller',
      namen: 'Vertragspartner',
      platzhalter: 'Vertragspartner suchen …',
      eingabe: '',
      setEingabe: nichts,
      oeffne: nichts,
      auswahl,
      typen: null,
      zuletzt: new Map([
        ['c', 0],
        ['b', 1],
      ]),
      leerText: 'Noch keine Mappe in „Vertragspartner“.',
      anlegen: [{ typ: partner, text: '+ Vertragspartner anlegen …', gesperrt: false }],
      legeAn: nichts,
      waehle: nichts,
      ...p,
    }),
  );
}
/** Texte der Optionen in ihrer Reihenfolge. */
const optionen = (html: string) =>
  [...html.matchAll(/role="option"[^>]*>(.*?)<\/div>(?=<div|<\/div>)/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
const titel = (html: string) => [...html.matchAll(/class="ba-picker__title"[^>]*>([^<]*)</g)].map((m) => m[1]);

describe('Verweisfeld mit dem Auswahlfeld (#2192)', () => {
  it('oben die zuletzt geöffneten unter „Vorschläge“, darunter „Alle“, zuletzt „+ … anlegen“', () => {
    const html = zeichne();
    assert.deepEqual(titel(html), ['Vorschläge', 'Alle']);
    assert.deepEqual(optionen(html), [
      'Vertragspartner Beispiel 1',
      'Stadtwerke Musterstadt',
      'Heizungsbau Beispiel GmbH',
      'Stadtwerke Musterstadt',
      'Vertragspartner Beispiel 1',
      '+ Vertragspartner anlegen …',
    ]);
  });

  it('ohne zuletzt geöffnete keine Überschriften; beim Tippen keine Vorschläge', () => {
    assert.deepEqual(titel(zeichne({ zuletzt: new Map() })), []);
    const html = zeichne({ eingabe: 'Stadt', auswahl: [auswahl[1]] });
    assert.deepEqual(titel(html), []);
    assert.deepEqual(optionen(html), ['Stadtwerke Musterstadt', '+ Vertragspartner anlegen …']);
  });

  it('passt nichts, steht „… nicht gefunden“ über dem Anlegen; gesperrtes Anlegen ist nicht wählbar', () => {
    const html = zeichne({
      eingabe: 'xyz',
      auswahl: [],
      leerText: 'Vertragspartner „xyz“ nicht gefunden',
      anlegen: [{ typ: partner, text: 'Gesperrt: + Vertragspartner anlegen geht hier nicht mehr', gesperrt: true }],
    });
    assert.ok(html.indexOf('Vertragspartner „xyz“ nicht gefunden') < html.indexOf('role="listbox"'), 'Satz über der Liste');
    assert.match(html, /role="option"[^>]*aria-disabled="true"[^>]*>.*Gesperrt:/);
  });

  it('bei mehreren Zieltypen je Typ eine Gruppe', () => {
    const html = zeichne({ typen: [partner, fahrzeug], auswahl: [...auswahl, mappe('d', 'Golf', 'fz')], zuletzt: new Map() });
    assert.deepEqual(titel(html), ['Vertragspartner', 'Fahrzeug']);
  });

  it('nennt sich nach der Beschriftung des Felds, sonst nach eingabeLabel', () => {
    const html = renderToStaticMarkup(h(Feld, { beschriftung: 'Aussteller', id: 'feld-aussteller' }, () => h('span', {}, zeichne())));
    assert.match(html, new RegExp(`<label[^>]*id="${beschriftungVon('feld-aussteller')}"`));
    const input = /<input[^>]*>/.exec(zeichne())?.[0] ?? '';
    assert.match(input, new RegExp(`aria-labelledby="${beschriftungVon('feld-aussteller')}"`));
    assert.doesNotMatch(input, /aria-label=/);
    assert.match(/<input[^>]*>/.exec(zeichne({ eingabeLabel: 'Mappe suchen' }))?.[0] ?? '', /aria-label="Mappe suchen"/);
  });
});
