/**
 * Paket installieren in Schritten (#1515): welche Schritte es gibt und was in jedem fehlt – nur aus dem Plan – und die
 * Kurzfassung der Rechte in festen Sätzen, Heikles getrennt (Prüfung Sicherheit, Punkte 1, 3 und 4).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RechtePunkt } from '../../shared/src/pakete';
import { ablaufSchritte, kurzfassung, type SchrittEingabe } from '../src/werkbank/paket-ablauf/schritte';

const leer: SchrittEingabe = {
  herkunftBestaetigen: false,
  herkunftOk: false,
  erstmals: 0,
  herausgeberOk: false,
  mitCode: 0,
  heikel: 0,
  heikelOk: false,
  namenOffen: null,
  beispiele: 0,
  automatisierungen: 0,
  einstellungen: 0,
  offenePflicht: [],
  adressen: 0,
  adresseOk: false,
};
const punkt = (hilfe: RechtePunkt['hilfe'], x: Partial<RechtePunkt> = {}): RechtePunkt => ({ text: `Technisch: ${hilfe}`, hilfe, ...x });

describe('Schritte des Ablaufs (#1515)', () => {
  it('ein Paket ohne Fragen hat keinen Schritt – nur „Installieren“', () => {
    assert.deepEqual(ablaufSchritte(leer), []);
  });

  it('Reihenfolge: Herkunft, Rechte, Namen, Beispiele, Automatisierungen, Einstellungen', () => {
    const s = ablaufSchritte({
      ...leer,
      herkunftBestaetigen: true,
      mitCode: 1,
      namenOffen: false,
      beispiele: 1,
      automatisierungen: 2,
      einstellungen: 1,
    });
    assert.deepEqual(
      s.map((x) => x.schluessel),
      ['herkunft', 'rechte', 'namen', 'beispiele', 'automatisierungen', 'einstellungen'],
    );
  });

  it('Herkunft: offen, bis bestätigt – auch für erstmals gesetzte Herausgeber', () => {
    assert.equal(ablaufSchritte({ ...leer, herkunftBestaetigen: true })[0].offen.length, 1);
    assert.equal(ablaufSchritte({ ...leer, herkunftBestaetigen: true, herkunftOk: true })[0].offen.length, 0);
    assert.equal(ablaufSchritte({ ...leer, erstmals: 1 })[0].offen.length, 1);
    assert.equal(ablaufSchritte({ ...leer, erstmals: 1, herausgeberOk: true })[0].offen.length, 0);
  });

  it('Rechte: harmlos ohne Haken, heikel erst mit Haken', () => {
    assert.deepEqual(ablaufSchritte({ ...leer, mitCode: 1 })[0].offen, []);
    assert.equal(ablaufSchritte({ ...leer, mitCode: 1, heikel: 1 })[0].offen.length, 1);
    assert.deepEqual(ablaufSchritte({ ...leer, mitCode: 1, heikel: 1, heikelOk: true })[0].offen, []);
  });

  it('Namen nur bei Konflikten; Einstellungen nennen offene Pakete und Adressen', () => {
    assert.deepEqual(ablaufSchritte({ ...leer, namenOffen: true })[0].offen.length, 1);
    const e = ablaufSchritte({ ...leer, einstellungen: 2, offenePflicht: ['Strom'], adressen: 1 })[0];
    assert.equal(e.offen.length, 2);
    assert.match(e.offen[0], /Strom/);
  });
});

describe('Kurzfassung der Rechte (#1515)', () => {
  it('feste Sätze statt Text des Pakets; „Kommt nicht ins Internet“ zuletzt', () => {
    const k = kurzfassung([punkt('pakete.recht.netz', { ziele: [] }), punkt('pakete.recht.lesen'), punkt('pakete.recht.dokumente')]);
    assert.deepEqual(k.heikel, []);
    assert.equal(k.saetze.length, 3);
    assert.ok(!k.saetze.some((x) => x.startsWith('Technisch')), 'nie der technische Text');
    assert.equal(k.saetze.at(-1), kurzfassung([punkt('pakete.recht.netz', { ziele: [] })]).saetze[0]);
  });

  it('Netz mit Zielen ist heikel und nennt die Ziele; „nicht ins Internet“ fehlt dann', () => {
    const k = kurzfassung([punkt('pakete.recht.netz', { ziele: ['api.example.org'] }), punkt('pakete.recht.lesen')]);
    assert.equal(k.heikel.length, 1);
    assert.match(k.heikel[0], /api\.example\.org/);
    assert.equal(k.saetze.length, 1);
  });

  it('ohne Angabe der Ziele (älterer Server) nicht raten: heikel mit vollem Text', () => {
    const k = kurzfassung([punkt('pakete.recht.netz')]);
    assert.deepEqual(k.heikel, ['Technisch: pakete.recht.netz']);
  });

  it('Inhalte an Dienste, Einrichtung, Nachweise und Sicherungen sind heikel; Schnittstellen werden ein Satz', () => {
    const k = kurzfassung([
      punkt('pakete.ki'),
      punkt('pakete.recht.einrichtung'),
      punkt('pakete.recht.nachweise'),
      punkt('pakete.recht.sicherung'),
      punkt('pakete.zeitplan'),
      punkt('pakete.recht.vektoren'),
      punkt('pakete.recht.codes'),
    ]);
    assert.equal(k.heikel.length, 4);
    assert.equal(k.saetze.length, 2, 'Zeitplan und einmal „weitere Funktionen“');
  });

  it('unbekanntes Recht (neuerer Server) ist nicht still harmlos: heikel mit vollem Text', () => {
    const k = kurzfassung([{ text: 'Darf etwas Neues', hilfe: 'pakete.recht.neu' as RechtePunkt['hilfe'] }]);
    assert.deepEqual(k, { saetze: [], heikel: ['Darf etwas Neues'] });
  });
});
