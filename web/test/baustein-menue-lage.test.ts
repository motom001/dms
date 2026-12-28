/**
 * Baustein Menü, Lage der offenen Liste (#1488): unten, wenn dort Platz ist – der Platz des Assistenten unten rechts zählt
 * nicht mit –, sonst oben; passt sie nirgends, auf der Seite mit mehr Platz und mit eigener Höchsthöhe.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aufklapplage, naechsterMitAnfang } from '../src/bausteine/menue/lage';

const fenster = { breite: 1366, hoehe: 900 };
const knopf = (top: number, right = 1300) => ({ top, bottom: top + 28, left: right - 28, right });

describe('Menü: Lage der Liste (#1488)', () => {
  it('Platz unten: klappt nach unten, rechtsbündig mit dem Knopf', () => {
    const l = aufklapplage(knopf(100), 300, fenster, { frei: 96 });
    assert.equal(l.oben, false);
    assert.equal(l.top, 132);
    assert.equal(l.right, 66);
    assert.equal(l.maxHoehe, 900 - 128 - 4 - 8 - 96);
  });

  it('der Platz des Assistenten zählt nicht: knapp unten, aber im Bereich des Assistenten → nach oben', () => {
    const k = knopf(500);
    assert.equal(aufklapplage(k, 300, fenster).oben, false, 'ohne Assistent passt es nach unten');
    const l = aufklapplage(k, 300, fenster, { frei: 96 });
    assert.equal(l.oben, true);
    assert.equal(l.bottom, 900 - 500 + 4);
    assert.equal(l.maxHoehe, 500 - 4 - 8);
  });

  it('passt nirgends ganz: die größere Seite, die Liste rollt in sich', () => {
    const l = aufklapplage(knopf(300), 1200, fenster, { frei: 96 });
    assert.equal(l.oben, false, 'unten ist mehr Platz');
    assert.ok(l.maxHoehe < 1200);
  });

  it('linksbündig für Menüs links („+ Neu“)', () => {
    const l = aufklapplage({ top: 10, bottom: 40, left: 200, right: 280 }, 200, fenster, { links: true });
    assert.equal(l.left, 200);
    assert.equal(l.right, undefined);
  });

  // #1556: Datumsfeld ganz rechts – der Kalender (linksbündig bevorzugt) ist breiter als der Platz bis zum Rand.
  it('Feld am rechten Rand: linksbündig passt nicht, also rechtsbündig mit dem Feld', () => {
    const feld = { top: 300, bottom: 336, left: 1150, right: 1340 };
    const l = aufklapplage(feld, 330, fenster, { links: true, breite: 320 });
    assert.equal(l.left, undefined);
    assert.equal(l.right, 1366 - 1340, 'rechte Kante des Kalenders an der rechten Kante des Felds');
  });

  it('Feld links: linksbündig, wenn der Kalender dort ganz ins Fenster passt', () => {
    const l = aufklapplage({ top: 300, bottom: 336, left: 240, right: 520 }, 330, fenster, { links: true, breite: 320 });
    assert.equal(l.left, 240);
    assert.equal(l.right, undefined);
  });

  it('passt an keiner Kante des Felds: 8 px Abstand zum Fensterrand', () => {
    const schmal = { breite: 400, hoehe: 800 };
    const l = aufklapplage({ top: 100, bottom: 136, left: 150, right: 250 }, 330, schmal, { links: true, breite: 320 });
    assert.equal(l.left, 400 - 8 - 320);
    assert.equal(l.right, undefined);
  });

  it('Menü rechtsbündig, links zu wenig Platz: linksbündig mit dem Knopf', () => {
    const l = aufklapplage({ top: 100, bottom: 128, left: 20, right: 48 }, 200, fenster, { breite: 240 });
    assert.equal(l.left, 20);
    assert.equal(l.right, undefined);
  });
});

describe('Menü: mit Buchstaben springen (#2638)', () => {
  const punkte = ['Post hinzufügen', 'Notiz', 'Auto', 'Vertrag', 'Verkehrsunfall', 'Versicherung'];

  it('ein Buchstabe springt zum nächsten Punkt damit und wandert weiter, am Ende von vorn', () => {
    assert.equal(naechsterMitAnfang(punkte, 0, 'v'), 3);
    assert.equal(naechsterMitAnfang(punkte, 3, 'vv'), 4);
    assert.equal(naechsterMitAnfang(punkte, 5, 'v'), 3);
  });

  it('mehrere Buchstaben zusammen: der Punkt mit diesem Anfang, auch der, auf dem der Fokus schon steht', () => {
    assert.equal(naechsterMitAnfang(punkte, 3, 'vers'), 5);
    assert.equal(naechsterMitAnfang(punkte, 3, 've'), 3);
  });

  it('ohne Treffer bleibt der Fokus, wo er ist', () => {
    assert.equal(naechsterMitAnfang(punkte, 2, 'x'), -1);
    assert.equal(naechsterMitAnfang([], -1, 'a'), -1);
  });
});
