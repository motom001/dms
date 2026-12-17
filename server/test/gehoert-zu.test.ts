/**
 * „Gehört zu“ über den Aussteller (#1902): Eine Arztrechnung bekommt den passenden Behandlungsfall bei dieser Praxis
 * vorgeschlagen – offen, für die genannte Person, bei Altakten über den Zeitraum. Alle Namen und Praxen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Feld, Mappe } from '../../shared/src/model';
import { fallfelder, imFall } from '../src/erkennung/gehoert-zu';
import { personenZone, nameIn } from '../../shared/src/erkennung';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { type Zugriff } from '../src/kern';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const feld = (key: string, label: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label, typ, ...x });
const R = (key: string, name: string) => ({ key, name, art: 'felder' as const });

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien());
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  const org = await d.mappentypen.legeTypAn({
    name: 'Organisation',
    felder: [feld('name', 'Name', 'text', { pflicht: true, erkennung: { art: 'name' }, wiederfinden: true })],
    register: [R('allgemein', 'Allgemein')],
  });
  const person = await d.mappentypen.legeTypAn({
    name: 'Person',
    titelVorlage: '{vorname} {nachname}',
    felder: [feld('vorname', 'Vorname', 'text', { erkennung: {} }), feld('nachname', 'Nachname', 'text', { pflicht: true, erkennung: {} })],
    register: [R('allgemein', 'Allgemein')],
  });
  const fall = await d.mappentypen.legeTypAn({
    name: 'Behandlungsfall',
    felder: [
      feld('person_verweis', 'Person', 'referenz', { zielTypen: [person.id] }),
      feld('bezeichnung', 'Bezeichnung', 'text'),
      feld('praxis', 'Praxis', 'referenz', { zielTypen: [org.id, person.id] }),
      feld('festgestellt_am', 'Festgestellt am', 'datum'),
      feld('status', 'Status', 'auswahl', { optionen: ['in Abklärung', 'in Behandlung', 'chronisch', 'abgeschlossen'] }),
      feld('abgeschlossen_am', 'Abgeschlossen am', 'datum'),
    ],
    register: [R('fall', 'Fall')],
  });
  const therapie = await d.mappentypen.legeTypAn({
    name: 'Therapie',
    felder: [
      feld('behandlungsfall', 'Behandlungsfall', 'referenz', { zielTypen: [fall.id] }),
      feld('therapienummer', 'Therapienummer', 'text', {
        wiederfinden: true,
        erkennung: { art: 'nummer', woerter: { vor: ['Therapienummer'] } },
      }),
      feld('verordnet_von', 'Verordnet von', 'referenz', { zielTypen: [org.id, person.id] }),
      feld('beginn', 'Beginn', 'datum'),
      feld('ende', 'Ende', 'datum'),
      feld('status', 'Status', 'auswahl', { optionen: ['geplant', 'läuft', 'abgeschlossen', 'abgebrochen'] }),
    ],
    register: [R('therapie', 'Therapie')],
  });
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    felder: [
      feld('von', 'Rechnungssteller', 'referenz', { zielTypen: [org.id, person.id], erkennung: { art: 'verweis' } }),
      feld('datum', 'Rechnungsdatum', 'datum', { erkennung: { art: 'datum' } }),
      feld('an', 'Rechnungsempfänger', 'referenz', { zielTypen: [org.id, person.id] }),
      feld('gehoert_zu', 'Gehört zu', 'referenz', { zielTypen: [fall.id, therapie.id], mehrfach: true, verweisart: 'zugehoerigkeit' }),
    ],
    register: [R('rechnung', 'Rechnung')],
  });
  const neu = (typId: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId, werte }, lena.id);
  const praxis = await neu(org.id, { name: 'Hausarztpraxis Lindenhof' });
  const andere = await neu(org.id, { name: 'Zahnarztpraxis Am Markt' });
  const lenaP = await neu(person.id, { vorname: 'Lena', nachname: 'Muster' });
  const jonasP = await neu(person.id, { vorname: 'Jonas', nachname: 'Muster' });
  const z = async (): Promise<Zugriff> => d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  return { d, fall, therapie, rechnung, praxis, andere, lenaP, jonasP, neu, z };
}

const BRIEF = (zeilen: string[] = []) =>
  [
    'Hausarztpraxis Lindenhof · Lindenhof 2 · 01234 Beispielort',
    'Lena Muster',
    'Lindenweg 4',
    '01234 Beispielort',
    '',
    'Rechnung vom 02.11.2026',
    ...zeilen,
    'Gesamtbetrag 84,20 €',
  ].join('\n');

describe('Gehört zu über den Aussteller (#1902)', () => {
  it('Fallfelder: Status mit Abschluss, Beginn und Ende; ohne Status kein Fall', () => {
    const ff = fallfelder({
      felder: [
        feld('festgestellt_am', 'Festgestellt am', 'datum'),
        feld('status', 'Status', 'auswahl', { optionen: ['in Behandlung', 'abgeschlossen'] }),
        feld('abgeschlossen_am', 'Abgeschlossen am', 'datum'),
      ],
    });
    assert.equal(ff?.beginn?.key, 'festgestellt_am');
    assert.equal(ff?.ende?.key, 'abgeschlossen_am');
    assert.equal(fallfelder({ felder: [feld('status', 'Status', 'auswahl', { optionen: ['offen', 'neu'] })] }), null);
    const m = (werte: Mappe['werte']): Mappe => ({
      id: 'm',
      typId: 't',
      titel: '',
      werte,
      erstellt: '',
      geaendert: '',
      erstelltVon: '',
      geaendertVon: '',
    });
    assert.deepEqual(imFall(m({ status: 'in Behandlung' }), ff!, null), { imZeitraum: false, beginn: '' });
    const alt = m({ status: 'abgeschlossen', festgestellt_am: '2025-01-10', abgeschlossen_am: '2025-03-01' });
    assert.equal(imFall(alt, ff!, '2026-11-02'), null, 'abgeschlossen, Datum außerhalb');
    assert.equal(imFall(alt, ff!, null), null, 'abgeschlossen, ohne Datum');
    assert.deepEqual(imFall(alt, ff!, '2025-02-01'), { imZeitraum: true, beginn: '2025-01-10' });
  });

  it('Patientenzeile geht vor dem Anschriftfeld', () => {
    const zone = personenZone(BRIEF(['Patient: Jonas Muster, geb. 03.04.2018']));
    assert.ok(nameIn(zone, 'Jonas Muster'));
    assert.ok(!nameIn(zone, 'Lena Muster'));
    assert.ok(nameIn(personenZone(BRIEF()), 'Lena Muster'));
  });

  it('offener Fall dieser Praxis → Vorschlag niedrig mit Fundstelle; andere Praxis und abgeschlossene zählen nicht', async () => {
    const x = await aufbau();
    const offen = await x.neu(x.fall.id, {
      person_verweis: x.lenaP.id,
      bezeichnung: 'Rückenschmerzen',
      praxis: x.praxis.id,
      festgestellt_am: '2026-10-01',
      status: 'in Behandlung',
    });
    await x.neu(x.fall.id, { person_verweis: x.lenaP.id, praxis: x.andere.id, festgestellt_am: '2026-10-20', status: 'in Behandlung' });
    await x.neu(x.fall.id, {
      person_verweis: x.lenaP.id,
      praxis: x.praxis.id,
      festgestellt_am: '2024-01-10',
      status: 'abgeschlossen',
      abgeschlossen_am: '2024-02-01',
    });
    const r = await x.d.erkennung.fuerTyp(x.rechnung.id, { text: BRIEF() }, await x.z());
    assert.equal(r.vorschlaege.von?.wert, x.praxis.id);
    assert.deepEqual(r.vorschlaege.gehoert_zu?.wert, [offen.id]);
    assert.equal(r.vorschlaege.gehoert_zu?.sicherheit, 'niedrig');
    assert.match(r.vorschlaege.gehoert_zu!.fundstelle, /Hausarztpraxis Lindenhof/);
    assert.ok(r.bezuege[offen.id]);
  });

  it('Patient: nur die Fälle dieser Person; mehrere → der jüngste, mit Anzahl', async () => {
    const x = await aufbau();
    const lenas = await x.neu(x.fall.id, {
      person_verweis: x.lenaP.id,
      praxis: x.praxis.id,
      festgestellt_am: '2026-09-01',
      status: 'chronisch',
    });
    const jonas1 = await x.neu(x.fall.id, {
      person_verweis: x.jonasP.id,
      praxis: x.praxis.id,
      festgestellt_am: '2026-06-01',
      status: 'in Behandlung',
    });
    const jonas2 = await x.neu(x.fall.id, {
      person_verweis: x.jonasP.id,
      praxis: x.praxis.id,
      festgestellt_am: '2026-10-15',
      status: 'in Abklärung',
    });
    const r = await x.d.erkennung.fuerTyp(x.rechnung.id, { text: BRIEF(['Patient: Jonas Muster']) }, await x.z());
    assert.deepEqual(r.vorschlaege.gehoert_zu?.wert, [jonas2.id], 'der jüngere Fall von Jonas');
    assert.match(r.vorschlaege.gehoert_zu!.fundstelle, /2/);
    assert.notDeepEqual(r.vorschlaege.gehoert_zu?.wert, [jonas1.id]);
    const r2 = await x.d.erkennung.fuerTyp(x.rechnung.id, { text: BRIEF() }, await x.z());
    assert.deepEqual(r2.vorschlaege.gehoert_zu?.wert, [lenas.id], 'ohne Patientenzeile: Lena im Anschriftfeld');
  });

  it('Altakte: abgeschlossener Fall, wenn das Rechnungsdatum in seinen Zeitraum fällt', async () => {
    const x = await aufbau();
    const alt = await x.neu(x.fall.id, {
      person_verweis: x.lenaP.id,
      praxis: x.praxis.id,
      festgestellt_am: '2026-10-01',
      status: 'abgeschlossen',
      abgeschlossen_am: '2026-11-30',
    });
    const r = await x.d.erkennung.fuerTyp(x.rechnung.id, { text: BRIEF() }, await x.z());
    assert.deepEqual(r.vorschlaege.gehoert_zu?.wert, [alt.id]);
    const spaet = BRIEF().replace('02.11.2026', '15.12.2026');
    const r2 = await x.d.erkennung.fuerTyp(x.rechnung.id, { text: spaet }, await x.z());
    assert.equal(r2.vorschlaege.gehoert_zu, undefined, 'nach dem Abschluss: kein Vorschlag');
  });

  it('Therapienummer im Brief → diese Therapie, vor dem Fall', async () => {
    const x = await aufbau();
    const fall = await x.neu(x.fall.id, {
      person_verweis: x.lenaP.id,
      praxis: x.praxis.id,
      festgestellt_am: '2026-10-01',
      status: 'in Behandlung',
    });
    const th = await x.neu(x.therapie.id, {
      behandlungsfall: fall.id,
      therapienummer: 'TH-4711',
      verordnet_von: x.andere.id,
      beginn: '2026-10-05',
      status: 'läuft',
    });
    const r = await x.d.erkennung.fuerTyp(x.rechnung.id, { text: BRIEF(['Therapienummer TH-4711']) }, await x.z());
    assert.deepEqual(r.vorschlaege.gehoert_zu?.wert, [th.id]);
    assert.match(r.vorschlaege.gehoert_zu!.fundstelle, /TH-4711/);
  });

  it('ohne erkannten Aussteller kein Vorschlag', async () => {
    const x = await aufbau();
    await x.neu(x.fall.id, { person_verweis: x.lenaP.id, praxis: x.praxis.id, status: 'in Behandlung' });
    const text = BRIEF().replace('Hausarztpraxis Lindenhof', 'Unbekannte Praxis');
    const r = await x.d.erkennung.fuerTyp(x.rechnung.id, { text }, await x.z());
    assert.equal(r.vorschlaege.gehoert_zu, undefined);
  });
});
