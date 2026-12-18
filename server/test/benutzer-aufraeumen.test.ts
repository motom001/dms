/**
 * Aufräumen je Benutzer (#2166, Kalender): Beim Trennen, Deaktivieren, Löschen, wenn jemand das Paket nicht mehr nutzen
 * darf, und vor dem Entfernen des Pakets bekommt das Paket den Auftrag `kalender.aufraeumen`. Die Zugangsdaten bleiben
 * bis dahin beiseitegelegt; nach dem letzten vergeblichen Versuch erfährt die Person, was zu tun ist. Namen und
 * Adressen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { liesBenutzereinstellungen } from '../../shared/src/benutzereinstellungen';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { benutzerFrage } from '../src/laeufer/benutzer-fragen';
import { BenutzerAbgleich, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const ROH = {
  name: 'Kalender',
  einstellungen: [
    {
      abschnitt: 'Verbindung',
      felder: [
        { schluessel: 'adresse', name: 'Adresse des Kalenders', typ: 'adresse', pflicht: true },
        { schluessel: 'titel', name: 'Titel mitschicken', typ: 'janein', standard: false },
      ],
    },
  ],
  aktionen: [],
  titelFeld: 'titel',
};

async function aufbau(ereignisse = ['kalender.abgleich', 'kalender.aufraeumen']) {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: markus } = await konten.einrichten({ email: 'markus@example.org', name: 'Markus', passwort: 'ein-langes-passwort' });
  const neu = async (name: string) =>
    (await konten.legeBenutzerAn({ email: `${name.toLowerCase()}@example.org`, name }, markus.id)).benutzer;
  const lena = await neu('Lena');
  const jonas = await neu('Jonas');
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const paket = {
    id: 'kalender',
    name: 'Kalender',
    version: '1.0.0',
    beschreibung: '',
    typen: {},
    sichten: {},
    abhaengigkeiten: {},
    code: true,
    laeufer: {
      rechte: { lesen: ['*'], schreiben: [], dokumente: 'keine' },
      netz: [],
      ereignisse,
      benutzereinstellungen: liesBenutzereinstellungen(ROH, [])!,
      modul: { sha256: 'x', groesse: 1 },
    },
  } as unknown as InstalliertesPaket;
  await d.kern.repo.speicherePaket(paket);
  const pv = new Paketverwaltung(d, {
    version: () => '9.9.9',
    abruf: async (u) => {
      throw new Error(`404 ${u}`);
    },
    katalogUrl: 'https://katalog.test/katalog.json',
  });
  const jb = pv.jeBenutzer;
  const abgleich = new BenutzerAbgleich(d, jb, konten);
  const ich = (b: { id: string; email: string }) => ({ id: b.id, email: b.email, rollen: [] as string[] });
  const verbinde = (b: { id: string; email: string }, adresse: string) =>
    jb.speichere(ich(b), 'kalender', { werte: { adresse, titel: true } });
  await verbinde(lena, 'https://kalender.example.org/lena/');
  await verbinde(jonas, 'https://kalender.example.org/jonas/');
  const auftraege = async () =>
    (await d.kern.repo.faelligeEreignisse(50)).filter((e) => e.art === 'kalender.aufraeumen').map((e) => e.daten);
  return { d, konten, markus, lena, jonas, paket, pv, jb, abgleich, ich, verbinde, auftraege };
}

describe('Aufräumen je Benutzer (#2166)', () => {
  it('Trennen: Auftrag ans Paket, Zugangsdaten bis zum Aufräumen beiseite, danach weg', async () => {
    const x = await aufbau();
    await x.jb.trenne(x.ich(x.lena), 'kalender');
    assert.deepEqual(await x.auftraege(), [{ benutzer: x.lena.id, grund: 'getrennt' }]);
    assert.deepEqual(await x.abgleich.verbundene('kalender'), [x.jonas.id], 'Lena ist nicht mehr verbunden');
    assert.equal(await x.abgleich.aufruf('kalender', x.lena.id), null, 'kein Abgleich mehr');
    const a = await x.abgleich.aufruf('kalender', x.lena.id, 'kalender.aufraeumen');
    assert.equal(a?.einstellungen.adresse, 'https://kalender.example.org/lena/', 'mit den beiseitegelegten Werten');
    assert.equal(a?.benutzer.netz.adresse, 'https://kalender.example.org/lena/');
    assert.equal(a?.benutzer.titel, false, 'Aufräumen nie mit Titeln');
    assert.deepEqual(await x.jb.offene('kalender'), { verbunden: [x.jonas.id], aufraeumen: [x.lena.id] });
    await x.abgleich.aufgeraeumt('kalender', x.lena.id, true);
    assert.equal(await x.abgleich.aufruf('kalender', x.lena.id, 'kalender.aufraeumen'), null, 'Zugangsdaten weg');
    assert.deepEqual((await x.d.kern.repo.offeneAufgaben({ mappeIds: [x.lena.id] })).length, 0, 'kein Hinweis');
    // Wieder verbinden geht sofort.
    await x.verbinde(x.lena, 'https://kalender.example.org/lena/');
    assert.deepEqual((await x.abgleich.verbundene('kalender')).sort(), [x.jonas.id, x.lena.id].sort());
  });

  it('Aufgegeben: Zugangsdaten weg und ein Hinweis an die Person, was zu tun ist', async () => {
    const x = await aufbau();
    await x.jb.trenne(x.ich(x.lena), 'kalender');
    await x.abgleich.aufgeraeumt('kalender', x.lena.id, false);
    const h = (await x.d.kern.repo.offeneAufgaben({ mappeIds: [x.lena.id] })).filter((a) => a.empfaengerId === x.lena.id);
    assert.equal(h.length, 1);
    assert.match(h[0].text, /Kalender/);
    assert.equal(await x.abgleich.aufruf('kalender', x.lena.id, 'kalender.aufraeumen'), null);
    // Ein zweites Mal (Wiederholung): kein zweiter Hinweis.
    await x.abgleich.aufgeraeumt('kalender', x.lena.id, false);
    assert.equal((await x.d.kern.repo.offeneAufgaben({ mappeIds: [x.lena.id] })).length, 1);
  });

  it('Ohne kalender.aufraeumen: Werte beim Trennen gleich weg, kein Auftrag', async () => {
    const x = await aufbau(['kalender.abgleich']);
    await x.jb.trenne(x.ich(x.lena), 'kalender');
    assert.deepEqual(await x.auftraege(), []);
    assert.deepEqual(await x.jb.offene('kalender'), { verbunden: [x.jonas.id], aufraeumen: [] });
  });

  it('Deaktiviert, gelöscht, nicht mehr berechtigt: getrennt und aufgeräumt', async () => {
    const x = await aufbau();
    await x.abgleich.nachEreignis({
      id: crypto.randomUUID(),
      art: 'benutzer.deaktiviert',
      daten: { benutzer: x.lena.id },
      ausloeser: { art: 'benutzer', id: x.markus.id },
      erstellt: '',
    } as unknown as KatalogEreignis);
    await x.jb.benutzerGeloescht(x.jonas.id);
    assert.deepEqual(
      (await x.auftraege()).map((a) => [a.benutzer, a.grund]),
      [
        [x.lena.id, 'deaktiviert'],
        [x.jonas.id, 'geloescht'],
      ],
    );
    // Deaktivierte bekommen trotzdem ihr Aufräumen.
    assert.ok(await x.abgleich.aufruf('kalender', x.jonas.id, 'kalender.aufraeumen'));
    // Rollen: Wer nicht mehr darf, wird getrennt.
    const y = await aufbau();
    await y.jb.setzeNutzung('kalender', { rollen: ['r-familie'] }, { email: null }, ['r-familie']);
    assert.deepEqual((await y.auftraege()).map((a) => a.grund).sort(), ['nicht-berechtigt', 'nicht-berechtigt']);
    const offen = await y.jb.offene('kalender');
    assert.deepEqual({ ...offen, aufraeumen: [...offen.aufraeumen].sort() }, { verbunden: [], aufraeumen: [y.lena.id, y.jonas.id].sort() });
  });

  it('Beim Aufräumen liest das Paket nichts aus der Ablage', async () => {
    const x = await aufbau();
    const r = await benutzerFrage(
      { dienst: x.d, konten: x.konten },
      { paket: 'kalender', benutzer: x.lena.id, titel: false, nurAufraeumen: true },
      'kalender',
      { art: 'api', json: JSON.stringify({ methode: 'GET', pfad: '/termine?von=2026-12-01&bis=2026-12-31' }) } as never,
    );
    assert.equal(r?.status, 403);
  });

  it('Paket entfernen: erst fragen, dann aufräumen lassen, solange es läuft wieder fragen – oder trotzdem', async () => {
    const x = await aufbau();
    const frage = (wahl?: 'aufraeumen' | 'trotzdem') =>
      x.pv.entferne('kalender', ICH, false, true, { jeBenutzer: wahl }).then(
        () => 'entfernt',
        (e: Fachfehler) => {
          assert.equal(e.status, 409, e.message);
          return (e.details as { jeBenutzer?: Record<string, number> } | undefined)?.jeBenutzer;
        },
      );
    assert.deepEqual(await frage(), { verbunden: 2 });
    assert.deepEqual(await x.auftraege(), [], 'nur gefragt, nichts getan');
    assert.deepEqual(await frage('aufraeumen'), { aufraeumen: 2 });
    assert.equal((await x.auftraege()).length, 2);
    assert.deepEqual(await frage(), { aufraeumen: 2 }, 'läuft noch');
    await x.abgleich.aufgeraeumt('kalender', x.lena.id, true);
    await x.abgleich.aufgeraeumt('kalender', x.jonas.id, true);
    assert.equal(await frage(), 'entfernt');
    // Trotzdem: gleich weg, samt beiseitegelegter Werte.
    const y = await aufbau();
    assert.equal(await y.pv.entferne('kalender', ICH, false, true, { jeBenutzer: 'trotzdem' }).then(() => 'entfernt'), 'entfernt');
    assert.deepEqual(await y.jb.offene('kalender'), { verbunden: [], aufraeumen: [] });
  });
});
