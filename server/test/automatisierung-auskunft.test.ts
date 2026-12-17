/**
 * Dann-Karte „Auskunftsanfrage melden“ (#669): Frist für die Administratoren an der Person (einmal je Mappe), Liste der
 * Auskünfte, Zustände als Ereignis `auskunft.zustand` zurück an die Mappe ({auskunft_zustand}), Zurückziehen nur vor
 * der Auskunft, Prüfung im Editor.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import { automatisierungsProbleme } from '../../shared/src/automatisierung';
import { FRIST_SCHLUESSEL, FRIST_VERLAENGERT, fristBis, zustandAusHistorie } from '../../shared/src/auskunft';
import { Automatisierungen, speicherAutomatisierungRepo } from '../src/automatisierung';
import '../src/automatisierung/automatisierung-karten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({ email: 'markus@example.org', name: 'Markus', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  await konten.systemkonto('automatisierung');
  d.systemkonten = (k) => konten.systemkonto(k);
  const person = await d.mappentypen.legeTypAn({
    name: 'Person',
    felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }],
    titelVorlage: '{name}',
  });
  const ersuchen = await d.mappentypen.legeTypAn({
    name: 'Auskunftsersuchen',
    felder: [
      { key: 'person', label: 'Person', typ: 'referenz', zielTyp: person.id },
      { key: 'eingang', label: 'Eingang', typ: 'datum' },
      { key: 'kanal', label: 'Kanal', typ: 'auswahl', optionen: ['Telefon', 'E-Mail', 'Brief'] },
      // Auswahl (#669): Der Platzhalter füllt die Option, deren Wert oder Beschriftung passt.
      {
        key: 'zustand',
        label: 'Zustand',
        typ: 'auswahl',
        optionen: [
          'angefragt',
          'Frist verlängert',
          'Auskunft erstellt',
          'zugestellt',
          'abgerufen',
          'Auskunft gelöscht',
          'erledigt',
          'zurückgezogen',
        ],
        beschriftungen: { en: { optionen: { 'Auskunft erstellt': 'access report created' } } },
      },
    ],
  });
  const motor = new Automatisierungen({ dienst: d, repo: speicherAutomatisierungRepo() });
  const ereignis = (art: string, daten: Record<string, unknown>): KatalogEreignis => ({
    id: crypto.randomUUID(),
    art: art as KatalogEreignis['art'],
    daten,
    ausloeser: { art: 'benutzer', id: admin.id, konto: admin.id },
    erstellt: new Date().toISOString(),
  });
  const melden = await motor.lege(
    {
      name: 'Auskunftsanfrage melden',
      aktiv: true,
      wenn: { art: 'mappe.angelegt', typ: ersuchen.id },
      dann: [{ art: 'auskunft', was: 'melden', person: 'person', eingang: 'eingang', kanal: 'kanal' }],
    },
    admin.id,
  );
  const zustand = await motor.lege(
    {
      name: 'Zustand übernehmen',
      aktiv: true,
      wenn: { art: 'auskunft.zustand', typ: ersuchen.id },
      dann: [{ art: 'feld', werte: { zustand: '{auskunft_zustand}' } }],
    },
    admin.id,
  );
  const zurueck = await motor.lege(
    {
      name: 'Anfrage zurückziehen',
      aktiv: true,
      wenn: { art: 'mappe.geloescht', typ: ersuchen.id },
      dann: [{ art: 'auskunft', was: 'zurueckziehen', person: 'person' }],
    },
    admin.id,
  );
  /** Gemeldete Zustände an die Automatisierungen geben (im Test als eigener Abnehmer, ohne Zeitplan). */
  const gemeldet: KatalogEreignis[] = [];
  d.ereignisse.abonniere('test', async (e) => {
    if (e.art === 'auskunft.zustand') gemeldet.push(e);
  });
  const verteile = async () => {
    await d.ereignisse.verteile();
    const neu = gemeldet.splice(0);
    for (const e of neu) await motor.ereignis(ereignis(e.art, e.daten));
    await d.ereignisse.verteile();
    gemeldet.splice(0);
    return neu.map((e) => e.daten.zustand);
  };
  const lena = await d.mappen.legeMappeAn({ typId: person.id, werte: { name: 'Lena Berger' } }, admin.id);
  return { d, admin, person, ersuchen, motor, ereignis, melden, zustand, zurueck, verteile, lena };
}

describe('Dann-Karte „Auskunftsanfrage melden“ (#669)', () => {
  it('legt die Antwortfrist für die Administratoren an – einmal je Mappe, in der Liste der Auskünfte; Zustand kommt zurück', async () => {
    const { d, admin, ersuchen, motor, ereignis, melden, verteile, lena } = await aufbau();
    const m = await d.mappen.legeMappeAn(
      { typId: ersuchen.id, werte: { person: lena.id, eingang: '2026-01-31', kanal: 'Telefon' } },
      admin.id,
    );
    const trocken = await motor.wiedergeben(melden.id, m.id, true);
    assert.match(trocken.schritte.at(-1)!.text!, /Würde die Anfrage für „Lena Berger“ melden: Antwortfrist bis 28\.02\.2026/);
    assert.equal((await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] })).length, 0, 'Trockenlauf legt nichts an');
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m.id, typ: ersuchen.id }));
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m.id, typ: ersuchen.id }));
    const offen = await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] });
    assert.equal(offen.length, 1, 'eine Frist, auch wenn die Karte zweimal läuft');
    const [a] = offen;
    assert.equal(a.empfaengerId, null, 'für die Administratoren');
    assert.equal(a.feldKey, FRIST_SCHLUESSEL);
    assert.equal(a.datum, fristBis('2026-01-31'));
    assert.deepEqual(a.anlass, { art: 'auskunft', anfrage: m.id, automatisierung: melden.id });
    assert.match(a.text, /eingegangen über: Telefon/);
    const liste = await d.datenschutzDienst.auskunftVerzeichnis([]);
    assert.equal(liste.find((e) => e.mappeId === lena.id)?.zustand, 'angefragt');
    assert.deepEqual(await verteile(), ['angefragt']);
    assert.equal((await d.mappen.holeMappe(m.id)).mappe.werte.zustand, 'angefragt');
  });

  it('Auskunft erstellt, zugestellt, Frist erledigt → Zustände an die Mappe; ein gescheiterter Abruf zählt nicht', async () => {
    const { d, admin, ersuchen, motor, ereignis, verteile, lena } = await aufbau();
    const m = await d.mappen.legeMappeAn({ typId: ersuchen.id, werte: { person: lena.id } }, admin.id);
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m.id, typ: ersuchen.id }));
    await verteile();
    await d.mappenHistorie.notiere(lena.id, admin.id, 'auskunft', { auskunft: 'a1', mappen: 2, dokumente: 1 });
    assert.deepEqual(await verteile(), ['bereit']);
    assert.equal((await d.mappen.holeMappe(m.id)).mappe.werte.zustand, 'Auskunft erstellt');
    await d.mappenHistorie.notiere(lena.id, null, 'auskunft', { auskunft: 'a1', zustellung: 'abruf', erfolg: false });
    assert.deepEqual(await verteile(), []);
    await d.mappenHistorie.notiere(lena.id, admin.id, 'auskunft', { auskunft: 'a1', zustellung: 'download' });
    assert.deepEqual(await verteile(), ['zugestellt']);
    const [a] = await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] });
    await d.vertretung.erledigeAufgabe(a.id, { id: admin.id, rolle: 'admin' });
    assert.deepEqual(await verteile(), ['erledigt']);
    // Nach dem Erledigen kommt der Abruf noch an.
    await d.mappenHistorie.notiere(lena.id, null, 'auskunft', { auskunft: 'a1', zustellung: 'abruf', erfolg: true });
    assert.deepEqual(await verteile(), ['abgerufen']);
    assert.equal((await d.mappen.holeMappe(m.id)).mappe.werte.zustand, 'abgerufen');
  });

  it('Zurückziehen erledigt die Frist nur, solange es keine Auskunft gibt', async () => {
    const { d, admin, ersuchen, motor, ereignis, zurueck, verteile, lena } = await aufbau();
    const m1 = await d.mappen.legeMappeAn({ typId: ersuchen.id, werte: { person: lena.id } }, admin.id);
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m1.id, typ: ersuchen.id }));
    await d.loeschen.loescheMappe(m1.id, admin.id);
    await motor.ereignis(ereignis('mappe.geloescht', { mappe: m1.id, typ: ersuchen.id }));
    assert.equal((await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] })).length, 0);
    assert.ok((await verteile()).includes('zurueckgezogen'));
    // Mit Auskunft bleibt die Frist stehen – das entscheidet die Werkbank.
    const m2 = await d.mappen.legeMappeAn({ typId: ersuchen.id, werte: { person: lena.id } }, admin.id);
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m2.id, typ: ersuchen.id }));
    await d.mappenHistorie.notiere(lena.id, admin.id, 'auskunft', { auskunft: 'a2', mappen: 1, dokumente: 0 });
    await motor.ereignis(ereignis('mappe.geloescht', { mappe: m2.id, typ: ersuchen.id }));
    assert.equal((await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] })).length, 1);
    const [l] = await motor.laeufe(zurueck.id);
    assert.match(l.schritte.at(-1)!.text!, /Nicht zurückgezogen \(1\): Es gibt schon eine Auskunft/);
  });

  it('Frist verlängern (Art. 12 Abs. 3 S. 2 DSGVO): einmal, um zwei Monate, nur mit Begründung und vor Ablauf', async () => {
    const { d, admin, ersuchen, motor, ereignis, verteile, lena } = await aufbau();
    const heute = new Date().toISOString().slice(0, 10);
    const m = await d.mappen.legeMappeAn({ typId: ersuchen.id, werte: { person: lena.id, eingang: heute } }, admin.id);
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m.id, typ: ersuchen.id }));
    await verteile();
    const [a] = await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] });
    const z = await d.rechtepruefung.zugriff({ id: admin.id, rolle: 'admin' });
    await assert.rejects(d.datenschutzDienst.auskunftVerlaengern(a.id, { begruendung: '  ' }, z, admin.id), { status: 400 });
    const neu = await d.datenschutzDienst.auskunftVerlaengern(a.id, { begruendung: 'Viele Unterlagen im Keller' }, z, admin.id);
    assert.equal(neu.datum, fristBis(a.datum!, 2));
    const [b] = await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] });
    assert.equal(b.feldKey, FRIST_VERLAENGERT);
    assert.equal(b.datum, neu.datum);
    assert.match(b.text, /Viele Unterlagen im Keller/);
    await assert.rejects(d.datenschutzDienst.auskunftVerlaengern(a.id, { begruendung: 'noch mal' }, z, admin.id), { status: 409 });
    assert.deepEqual(await verteile(), ['verlaengert']);
    assert.equal((await d.mappen.holeMappe(m.id)).mappe.werte.zustand, 'Frist verlängert');
    const liste = await d.datenschutzDienst.auskunftVerzeichnis([]);
    const e = liste.find((x) => x.mappeId === lena.id);
    assert.equal(e?.verlaengert, true);
    assert.equal(e?.frist, neu.datum);
  });

  it('abgelaufene Frist lässt sich nicht mehr verlängern', async () => {
    const { d, admin, ersuchen, motor, ereignis, lena } = await aufbau();
    const m = await d.mappen.legeMappeAn({ typId: ersuchen.id, werte: { person: lena.id, eingang: '2020-01-15' } }, admin.id);
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m.id, typ: ersuchen.id }));
    const [a] = await d.kern.repo.offeneAufgaben({ mappeIds: [lena.id] });
    const z = await d.rechtepruefung.zugriff({ id: admin.id, rolle: 'admin' });
    await assert.rejects(d.datenschutzDienst.auskunftVerlaengern(a.id, { begruendung: 'zu spät' }, z, admin.id), { status: 409 });
  });

  it('leeres Personenfeld: übersprungen, kein Fehler', async () => {
    const { d, admin, ersuchen, motor, ereignis, melden } = await aufbau();
    const m = await d.mappen.legeMappeAn({ typId: ersuchen.id, werte: {} }, admin.id);
    await motor.ereignis(ereignis('mappe.angelegt', { mappe: m.id, typ: ersuchen.id }));
    const [l] = await motor.laeufe(melden.id);
    assert.notEqual(l.zustand, 'fehlgeschlagen');
    assert.equal(l.schritte.at(-1)!.zustand, 'uebersprungen');
  });

  it('Prüfung: Verweisfeld, Datumsfeld, Mappentyp', async () => {
    const { d, ersuchen } = await aufbau();
    const typen = await d.mappentypen.listeTypen();
    const k = { typen, rollen: [], benutzer: [], sichten: [], pakete: [], ziele: [] } as never;
    const mit = (dann: Record<string, unknown>, typ: string | null = ersuchen.id) =>
      automatisierungsProbleme(
        {
          name: 'x',
          beschreibung: '',
          reihenfolge: 50,
          wenn: { art: 'mappe.angelegt', typ },
          und: { modus: 'alle', karten: [] },
          dann: [{ id: 'k1', art: 'auskunft', was: 'melden', person: 'person', ...dann } as never],
          sonst: [],
        },
        k,
      );
    assert.deepEqual(mit({}), []);
    assert.match(mit({ person: 'kanal' }).join(), /„Kanal“ ist kein Verweisfeld/);
    assert.match(mit({ eingang: 'kanal' }).join(), /„Kanal“ ist kein Datumsfeld/);
    assert.match(mit({ person: '' }).join(), /Verweisfeld mit der betroffenen Person wählen/);
    assert.match(mit({}, null).join(), /braucht einen Mappentyp/);
  });

  it('Zustand aus der Historie: wie die Liste der Auskünfte', () => {
    assert.equal(zustandAusHistorie({ auskunft: 'a', mappen: 1 }), 'bereit');
    assert.equal(zustandAusHistorie({ auskunft: 'a', zustellung: 'link', link: 'l' }), null, 'zurückgezogener Link');
    assert.equal(zustandAusHistorie({ auskunft: 'a', zustellung: 'link', ablauf: '2027-01-01' }), 'zugestellt');
    assert.equal(zustandAusHistorie({ auskunft: 'a', geloescht: true }), 'geloescht');
    assert.equal(zustandAusHistorie({ text: 'x' }), null);
  });
});
