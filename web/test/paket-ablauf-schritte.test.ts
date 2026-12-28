/**
 * Paket installieren in Schritten (#1515): welche Schritte es gibt und was in jedem fehlt – nur aus dem Plan – und die
 * Kurzfassung der Rechte in festen Sätzen, Heikles getrennt (Prüfung Sicherheit, Punkte 1, 3 und 4).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PaketDienst, RechtePunkt } from '../../shared/src/pakete';
import {
  ablaufSchritte,
  dienstHeikel,
  dienstSaetze,
  kurzfassung,
  neueHeikle,
  nichtsZuEntscheiden,
  schritteMitUebersicht,
  uebersichtRechte,
  updateSchritte,
  type PlanFragen,
  type SchrittEingabe,
  type UpdateEingabe,
} from '../src/werkbank/paket-ablauf/schritte';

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

describe('Installieren ohne Umwege (#2646)', () => {
  const plan = (paket: Partial<PlanFragen['pakete'][number]['vorschau']> = {}, x: Partial<PlanFragen> = {}): PlanFragen => ({
    probleme: [],
    herkunftBestaetigen: false,
    rechte: { bestaetigen: false },
    pakete: [{ einstellungen: [], vorschau: { probleme: [], typen: [], sichten: [], ...paket } }],
    ...x,
  });

  it('ohne Rechte, Einstellungen und Namen gibt es nichts zu entscheiden', () => {
    assert.ok(nichtsZuEntscheiden(plan()));
    assert.ok(nichtsZuEntscheiden(plan({ laeufer: { bestaetigen: false }, typen: [{ konflikt: null }] })));
  });

  it('Rechte überspringt es nie – auch nicht, wenn nur eine der beiden Angaben sie nennt', () => {
    assert.ok(!nichtsZuEntscheiden(plan({}, { rechte: { bestaetigen: true } })));
    assert.ok(!nichtsZuEntscheiden(plan({ laeufer: { bestaetigen: true } })));
  });

  it('Namen, Einstellungen, Herkunft, Herausgeber, Probleme und Ausgelassenes zeigen die Übersicht', () => {
    for (const p of [
      plan({ typen: [{ konflikt: 'gibt es schon' }] }),
      plan({ sichten: [{ konflikt: 'gibt es schon' }] }),
      plan({ probleme: ['geht nicht'] }),
      plan({ herausgeberBestaetigen: 'org.example' }),
      plan({}, { herkunftBestaetigen: true }),
      plan({}, { probleme: ['geht nicht'] }),
      plan({}, { ausgelassen: [{}] }),
      plan({}, { pakete: [] }),
      plan({}, { pakete: [{ einstellungen: [{}], vorschau: plan().pakete[0].vorschau }] }),
    ])
      assert.ok(!nichtsZuEntscheiden(p));
  });

  it('eigene Schritte nur für Herkunft, Namen und Einstellungen; zuletzt die Übersicht, Heikles braucht den Haken', () => {
    const alles = {
      ...leer,
      herkunftBestaetigen: true,
      mitCode: 2,
      namenOffen: false,
      beispiele: 1,
      automatisierungen: 2,
      einstellungen: 1,
    };
    assert.deepEqual(
      schritteMitUebersicht(alles).map((x) => x.schluessel),
      ['herkunft', 'namen', 'einstellungen', 'uebersicht'],
    );
    assert.deepEqual(schritteMitUebersicht({ ...leer, mitCode: 1 })[0].offen, []);
    assert.equal(schritteMitUebersicht({ ...leer, mitCode: 1, heikel: 1 })[0].offen.length, 1);
    assert.deepEqual(schritteMitUebersicht({ ...leer, mitCode: 1, heikel: 1, heikelOk: true })[0].offen, []);
  });

  it('gleiche Rechte stehen einmal da, mit den Paketen; „kommt nicht ins Internet“ nur, wenn es für alle gilt', () => {
    const haus = [punkt('pakete.recht.netz', { ziele: [] })];
    const a = { name: 'A', rechte: [...haus, punkt('pakete.recht.lesen'), punkt('pakete.zeitplan')] };
    const b = { name: 'B', rechte: [...haus, punkt('pakete.recht.lesen'), punkt('pakete.recht.dokumente')] };
    const r = uebersichtRechte([a, b]);
    assert.deepEqual(
      r.inhalte.map((x) => x.namen),
      [['A', 'B'], ['B']],
    );
    assert.equal(r.sonst.length, 1);
    assert.ok(r.ohneNetz);
    const netz = { name: 'C', rechte: [punkt('pakete.recht.netz', { ziele: ['api.example.org'] })] };
    assert.ok(!uebersichtRechte([a, netz]).ohneNetz);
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

const ohneFragen: UpdateEingabe = {
  herkunft: false,
  herkunftOk: false,
  rechteGeaendert: false,
  heikelNeu: 0,
  heikelOk: false,
  umbau: false,
  umbauOk: false,
  namenOffen: null,
};

describe('Update in Schritten (#1817)', () => {
  it('ohne Fragen nur „Was sich ändert“ – ein Klick auf „Aktualisieren“', () => {
    assert.deepEqual(
      updateSchritte(ohneFragen).map((s) => [s.schluessel, s.offen.length]),
      [['aenderungen', 0]],
    );
  });

  it('Reihenfolge: Herkunft, Rechte, Umbau, Namen, Was sich ändert', () => {
    const s = updateSchritte({ ...ohneFragen, herkunft: true, rechteGeaendert: true, umbau: true, namenOffen: false });
    assert.deepEqual(
      s.map((x) => x.schluessel),
      ['herkunft', 'rechte', 'umbau', 'namen', 'aenderungen'],
    );
    assert.deepEqual(
      s.map((x) => x.offen.length),
      [1, 0, 1, 0, 0],
    );
  });

  it('Rechte: geändert, aber nichts Heikles neu – kein Haken offen; heikel neu erst mit Haken', () => {
    const rechte = (e: Partial<UpdateEingabe>) => updateSchritte({ ...ohneFragen, rechteGeaendert: true, ...e })[0];
    assert.deepEqual(rechte({}).offen, []);
    assert.equal(rechte({ heikelNeu: 1 }).offen.length, 1);
    assert.deepEqual(rechte({ heikelNeu: 1, heikelOk: true }).offen, []);
  });

  it('neue heikle Punkte: nur, was vorher nicht heikel war; ohne „vorher“ alle', () => {
    const netz = (ziele: string[]) => punkt('pakete.recht.netz', { ziele });
    const lesen = punkt('pakete.recht.lesen');
    assert.deepEqual(neueHeikle([lesen, netz(['a.example'])], [lesen, netz(['a.example'])]), []);
    assert.equal(neueHeikle([lesen, netz(['a.example', 'b.example'])], [lesen, netz(['a.example'])]).length, 1);
    assert.deepEqual(neueHeikle([lesen, punkt('pakete.recht.schreiben'), netz([])], [lesen, netz([])]), []);
    assert.equal(neueHeikle([punkt('pakete.recht.sicherung')], undefined).length, 1);
  });
});

describe('Anbieter und Kosten eines Dienstes (#2431)', () => {
  const dienst: PaketDienst = {
    anbieter: 'Beispiel GmbH',
    ort: 'Deutschland',
    kosten: ['freikontingent', 'abo'],
    kostenText: { de: '5 € im Monat', en: '€5 a month' },
    preise: 'https://example.org/preise',
    datenschutz: 'https://example.org/datenschutz',
  };
  const heikel = (d: PaketDienst | undefined, neu: boolean) =>
    dienstHeikel({
      paket: { dienst: d } as Parameters<typeof dienstHeikel>[0]['paket'],
      laeufer: { rechte: [], bestaetigen: true, ...(neu ? { dienstNeu: true as const } : {}) },
    });

  it('Kosten und ein neuer Anbieter sind heikel, wenn der Server nachfragt', () => {
    const [satz] = heikel(dienst, true);
    assert.match(satz, /Beispiel GmbH.*laufende Kosten \(Abo\) – 5 € im Monat/);
    assert.match(heikel({ ...dienst, kosten: ['kostenlos'] }, true)[0], /jetzt von Beispiel GmbH/);
    assert.deepEqual(heikel(dienst, false), []);
    assert.deepEqual(heikel(undefined, true), []);
  });

  it('Server und gesendete Daten (#2449); fehlen sie, steht nichts dazu da', () => {
    assert.equal(dienstSaetze(dienst).length, 2);
    const voll = { ...dienst, serverstandort: 'Irland', daten: { de: 'Nur die Kennung.', en: 'Only the id.' } };
    assert.deepEqual(dienstSaetze(voll).slice(1, 3), ['Server in: Irland', 'Gesendet wird: Nur die Kennung.']);
    assert.match(dienstSaetze({ ...voll, serverstandort: 'nicht_genannt' })[1], /vom Anbieter nicht genannt/);
  });
});
