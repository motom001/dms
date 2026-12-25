/**
 * Baustein Suche, Suchfeld in der Kopfzeile (#1218): Suchregion mit Namen, Taste „/“, Bereich als Chip mit „×“,
 * „Suchen in ▾“, Leeren nur mit Text. Dazu der gemeinsame Stand von Feld und Liste (web/src/ablage/kopfsuche.ts).
 * Gezeichnet mit react-dom/server wie baustein-umschalter.test.ts.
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
const { KopfSuche } = await import(WEB + 'bausteine/index.ts');
const { kopfsuche } = await import(WEB + 'ablage/kopfsuche.ts');
const fragen = await import('../src/ablage/fragbereich');
const { bereichOhneListe } = await import(WEB + 'ablage/seite/lage.ts');
const nichts = () => {};
const GRUND = { setze: nichts, beschriftung: 'In deiner Ablage suchen', platzhalter: 'Suchen in deiner Ablage …' };

describe('Baustein KopfSuche (#1218)', () => {
  it('leer: Suchregion mit Namen, Lupe für das Handy, Hinweis „/“, kein Chip und kein Leeren', () => {
    const html = renderToStaticMarkup(h(KopfSuche, { ...GRUND, wert: '', anker: 'startseite.suche' }));
    assert.match(html, /^<div class="[^"]*" role="search" aria-label="In deiner Ablage suchen" data-anker="startseite.suche">/);
    assert.match(html, /<input [^>]*type="search"[^>]*placeholder="Suchen in deiner Ablage …"[^>]*aria-keyshortcuts="\/"/);
    assert.match(html, /<kbd [^>]*aria-hidden="true">\/<\/kbd>/);
    assert.match(
      html,
      /aria-label="Suchen"[^>]*aria-expanded="false"|aria-expanded="false"[^>]*aria-label="Suchen"/,
      'Lupe (am Handy) mit Zustand',
    );
    assert.doesNotMatch(html, /Bereich entfernen/);
    assert.doesNotMatch(html, /Suche leeren/);
  });

  it('mit Fenster darunter (#2409): Combobox mit Liste und gewähltem Treffer', () => {
    const html = renderToStaticMarkup(
      h(KopfSuche, { ...GRUND, wert: 'mail', darunter: h('p', null, 'Treffer'), kombi: { liste: 'l1', offen: true, aktiv: 'l1-0' } }),
    );
    assert.match(html, /role="combobox"[^>]*aria-expanded="true"[^>]*aria-controls="l1"[^>]*aria-activedescendant="l1-0"/);
    assert.match(html, /<p>Treffer<\/p>/);
    assert.doesNotMatch(renderToStaticMarkup(h(KopfSuche, { ...GRUND, wert: '' })), /combobox/);
  });

  it('in einer Ansicht: Chip mit „×“, „Suchen in ▾“ zu; mit Text das Leeren statt „/“', () => {
    const html = renderToStaticMarkup(
      h(KopfSuche, {
        ...GRUND,
        wert: 'Haus',
        bereich: { text: 'in: Verträge', weg: nichts },
        suchenIn: { text: 'Suchen in', inhalt: 'x' },
        tastenkuerzel: false,
      }),
    );
    assert.match(html, />in: Verträge<\/span>/);
    assert.match(html, /aria-label="Bereich entfernen, in allem suchen"/);
    assert.match(html, /aria-label="Suche leeren"/);
    assert.match(
      html,
      /<button aria-expanded="false" [^>]*suchenIn[^>]*><span class="ba-action__stack"><span class="ba-action__label">Suchen in /,
    );
    assert.doesNotMatch(html, /<kbd/);
    assert.doesNotMatch(html, /aria-keyshortcuts/);
  });
});

describe('Suchfeld oben und Liste teilen einen Stand (#1218)', () => {
  it('Liste meldet sich an: Text beginnt leer; Bereich weg: Text bleibt, Liste ungefiltert; Abmelden leert', () => {
    const jetzt = () => kopfsuche.jetzt();
    kopfsuche.setzeText('alt');
    kopfsuche.anmelden({ schluessel: 'vertraege?', name: 'Verträge' });
    assert.deepEqual(jetzt(), { text: '', bereich: { schluessel: 'vertraege?', name: 'Verträge' }, aufgehoben: null });
    kopfsuche.setzeText('Haus');
    // Gleiche Liste mit neuem Namen (nachgeladen): Text bleibt.
    kopfsuche.anmelden({ schluessel: 'vertraege?', name: 'Verträge (alle)' });
    assert.equal(jetzt().text, 'Haus');
    kopfsuche.bereichWeg();
    assert.deepEqual(jetzt(), { text: 'Haus', bereich: null, aufgehoben: 'vertraege?' });
    // Dieselbe Liste meldet sich erneut (z. B. neuer Name): Der weggenommene Bereich kommt nicht wieder.
    kopfsuche.anmelden({ schluessel: 'vertraege?', name: 'Verträge' });
    assert.equal(jetzt().bereich, null);
    kopfsuche.abmelden('vertraege?');
    assert.deepEqual(jetzt(), { text: '', bereich: null, aufgehoben: null });
    // Eine andere Liste: neuer Bereich, leeres Feld; Abmelden einer fremden Liste ändert nichts.
    kopfsuche.anmelden({ schluessel: 'eingang?', name: 'Zu erledigen' });
    kopfsuche.setzeText('x');
    kopfsuche.abmelden('vertraege?');
    assert.equal(jetzt().text, 'x');
    kopfsuche.abmelden('eingang?');
  });
});

describe('„Dokument übernehmen“: Suche und Fragen kennen das Offene (#2404)', () => {
  it('Suche: Enter nimmt den Text in die Liste desselben Bereichs mit – nur einmal, nicht in eine andere', () => {
    const np = { schluessel: 'np?', name: 'Neue Post' };
    const seite = () => {
      kopfsuche.anmelden({ ...np, liste: '/ablage/np' });
      kopfsuche.setzeText('Haus');
      kopfsuche.mitnehmen();
      kopfsuche.abmelden('np?');
      assert.equal(kopfsuche.jetzt().text, '');
    };
    seite();
    kopfsuche.anmelden(np);
    assert.deepEqual(kopfsuche.jetzt(), { text: 'Haus', bereich: np, aufgehoben: null });
    kopfsuche.abmelden('np?');
    kopfsuche.anmelden(np);
    assert.equal(kopfsuche.jetzt().text, '', 'beim nächsten Mal beginnt das Feld leer');
    kopfsuche.abmelden('np?');
    seite();
    kopfsuche.anmelden({ schluessel: 'vertraege?', name: 'Verträge' });
    assert.equal(kopfsuche.jetzt().text, '');
    kopfsuche.abmelden('vertraege?');
  });

  it('Bereich je Ansicht mit ihrer Liste; Start und Suche haben keinen', () => {
    const l = { verwaltet: undefined, typ: undefined };
    assert.deepEqual(bereichOhneListe('eingang', l), { schluessel: 'eingang?', name: 'Zu erledigen', liste: '/ablage/eingang' });
    const typ = { id: 't1', schluessel: 'rechnung', name: 'Rechnung' };
    assert.deepEqual(bereichOhneListe('t1', { ...l, typ }), { schluessel: 't1?', name: 'Rechnung', typ: 'rechnung', liste: '/ablage/t1' });
    assert.equal(bereichOhneListe('start', l), null);
    assert.equal(bereichOhneListe('suche', l), null);
  });

  it('Fragen: das Genaueste gilt, bei zwei Dokumenten das neueste; geschlossen gilt wieder das andere', () => {
    const an = (art: 'sicht' | 'mappe' | 'dokument', id: string, post = false) => fragen.meldeFragbereich({ art, id, name: id, post });
    const jetzt = () => fragen.genauesterBereich()?.id;
    const weg = [an('sicht', 'np'), an('mappe', 'brief', true)];
    assert.equal(jetzt(), 'brief');
    assert.equal(fragen.nurHierText(fragen.genauesterBereich()!), 'Nur in dieser Post');
    weg.push(an('dokument', 'links'));
    const rechts = an('dokument', 'rechts');
    assert.equal(jetzt(), 'rechts');
    rechts();
    assert.equal(jetzt(), 'links');
    for (const w of weg) w();
    assert.equal(fragen.genauesterBereich(), null);
  });
});
