/**
 * Dokumente in der Mappe groß ansehen (#2207): Rechtsklick öffnet das Menü „⋯“ (mit Umschalt das des Browsers), die
 * Vorschau beim Darüberfahren zeigt, was „Ansehen“ zeigt, und liegt im Fenster.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Dokument } from '../../shared/src/model';
import {
  blaettern,
  fensterReihe,
  GROSS_BREITE,
  grossesVorschaubild,
  grossLage,
  rechtsklickOeffnetMenue,
  schliesstFenster,
} from '../src/ablage/dokumente/gross';

const ziel = (treffer: string | null) =>
  ({ closest: (s: string) => (treffer && s.split(', ').includes(treffer) ? {} : null) }) as unknown as EventTarget;
const seite = (archiv: boolean) => `/seiten/1${archiv ? '?fassung=archiv' : ''}`;

describe('Rechtsklick auf die Dokumentzeile (#2207)', () => {
  it('öffnet das Menü von Ablago', () => {
    assert.equal(rechtsklickOeffnetMenue({ shiftKey: false, target: ziel(null) }, false), true);
  });
  it('auch innerhalb des Formulars der Mappe', () => {
    assert.equal(rechtsklickOeffnetMenue({ shiftKey: false, target: ziel('form') }, false), true);
  });
  it('mit Umschalt bleibt das Menü des Browsers', () => {
    assert.equal(rechtsklickOeffnetMenue({ shiftKey: true, target: ziel(null) }, false), false);
  });
  it('am Handy bleibt langes Tippen beim Browser', () => {
    assert.equal(rechtsklickOeffnetMenue({ shiftKey: false, target: ziel(null) }, true), false);
  });
  it('über Links, Eingaben, Text und der offenen Anzeige bleibt das Menü des Browsers', () => {
    for (const s of ['a', 'input', 'pre', '.dokansicht', '[role="menu"]'])
      assert.equal(rechtsklickOeffnetMenue({ shiftKey: false, target: ziel(s) }, false), false, s);
  });
});

describe('Vorschau beim Darüberfahren (#2207)', () => {
  it('Archivfassung: erste Seite der Archivfassung', () => {
    assert.match(grossesVorschaubild({ art: 'archiv', url: '/a', pdf: true }, seite) ?? '', /\/seiten\/1\?fassung=archiv/);
  });
  it('PDF im Original: erste Seite des Originals', () => {
    const u = grossesVorschaubild({ art: 'original', url: '/o', pdf: true }, seite) ?? '';
    assert.equal(u, '/seiten/1');
    assert.doesNotMatch(u, /fassung=archiv/);
  });
  it('Bild: das Bild selbst', () => {
    assert.equal(grossesVorschaubild({ art: 'original', url: '/bild', pdf: false }, seite), '/bild');
  });
  it('Lesefassung, entsperrt oder nicht anzeigbar: keine', () => {
    assert.equal(grossesVorschaubild({ art: 'lesefassung', url: '/l', pdf: true }, seite), null);
    assert.equal(grossesVorschaubild({ art: 'entsperrt', url: '/e', pdf: true }, seite), null);
    assert.equal(grossesVorschaubild(null, seite), null);
  });
  it('liegt rechts neben dem Bild, wenn dort Platz ist, sonst links', () => {
    const fenster = { breite: 1366, hoehe: 900 };
    assert.deepEqual(grossLage({ top: 100, left: 300, right: 340 }, fenster, 450), { top: 100, left: 348 });
    assert.equal(grossLage({ top: 100, left: 1200, right: 1240 }, fenster, 450).left, 1200 - 8 - GROSS_BREITE);
  });
  it('wird senkrecht ins Fenster geschoben', () => {
    assert.equal(grossLage({ top: 800, left: 300, right: 340 }, { breite: 1366, hoehe: 900 }, 450).top, 900 - 8 - 450);
  });
});

describe('Großes Fenster (#2207)', () => {
  const d = (id: string) => ({ id }) as Dokument;
  it('blättert durch die ansehbaren Dokumente in der Reihenfolge der Liste, ohne Entfernte', () => {
    const reihe = fensterReihe([d('a'), d('b'), d('c'), d('d')], ['b'], (x) => x.id !== 'd');
    assert.deepEqual(
      reihe.map((x) => x.id),
      ['a', 'c'],
    );
  });
  it('vor und zurück, am Rand nicht weiter', () => {
    const r = ['a', 'b', 'c'];
    assert.equal(blaettern(r, 1, 1), 'c');
    assert.equal(blaettern(r, 1, -1), 'a');
    assert.equal(blaettern(r, 0, -1), undefined);
    assert.equal(blaettern(r, 2, 1), undefined);
    assert.equal(blaettern(r, -1, 1), undefined);
  });
  it('neuer Tab und Herunterladen bleiben im Fenster, alles andere schließt es zuerst', () => {
    for (const k of ['tab', 'laden', 'pdfa', 'original', 'anlagen']) assert.equal(schliesstFenster(k), false, k);
    for (const k of ['text', 'seiten', 'schwarz', 'umbenennen', 'asn']) assert.equal(schliesstFenster(k), true, k);
  });
});
