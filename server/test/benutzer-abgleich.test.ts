/**
 * Abgleich je Benutzer (#2166, Kalender): neue Ereignisse im Katalog, Vormerken (frühestens 2, höchstens alle 10
 * Minuten je Benutzer), Auftrag `kalender.abgleich` an genau dieses Paket, Zustellung für genau diesen Benutzer und der
 * Abgleich nach Zeitplan je Benutzer. Namen und Adressen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EREIGNISKATALOG, PAKET_KATALOG, wennFaehig, type KatalogEreignis } from '../../shared/src/ereignisse';
import { WENN_EREIGNISSE } from '../../shared/src/automatisierung';
import { liesBenutzereinstellungen } from '../../shared/src/benutzereinstellungen';
import { liesCode, type InstalliertesPaket } from '../../shared/src/pakete';
import { NICHTS, type Regelwerk } from '../../shared/src/rechte';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../src/anmeldung/apischluessel';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Paketlaeufer } from '../src/laeufer/verwaltung';
import { liesBenutzerStand } from '../src/laeufer/verwaltung-hilfen';
import { BenutzerAbgleich, PaketBenutzer, festeId } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { speicherKurzzustand } from '../src/zwischenspeicher/kurzzustand';

const MIN = 60_000;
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
  aktionen: [{ schluessel: 'abgleichen', name: 'Jetzt abgleichen' }],
  titelFeld: 'titel',
};

/** Lena und Jonas lesen Verträge; Lena ist verbunden, Jonas nicht. Uhr zum Vorstellen. */
async function aufbau() {
  let uhr = Date.parse('2026-12-01T10:00:00Z');
  const d = new Dienst(speicherRepo(), speicherDateien(), {
    einstellungen: speicherEinstellungen(),
    zustand: speicherKurzzustand(() => uhr),
  });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: markus } = await konten.einrichten({ email: 'markus@example.org', name: 'Markus', passwort: 'ein-langes-passwort' });
  const neu = async (name: string) =>
    (await konten.legeBenutzerAn({ email: `${name.toLowerCase()}@example.org`, name }, markus.id)).benutzer;
  const lena = await neu('Lena');
  const jonas = await neu('Jonas');
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const vertrag = await d.mappentypen.legeTypAn({ name: 'Vertrag', felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }] });
  const lesen: Regelwerk = {
    grund: { ...NICHTS, C: true },
    regeln: [{ id: 'r', name: 'Lesen', wenn: [{ art: 'benutzer', benutzer: [lena.id, jonas.id] }], dann: { R: 'erteilen' }, stopp: false }],
  };
  await d.berechtigungen.setzeBerechtigungen(vertrag.id, lesen, true);
  const fehler: string[] = [];
  const benutzereinstellungen = liesBenutzereinstellungen(ROH, fehler)!;
  assert.deepEqual(fehler, []);
  const paket = {
    id: 'kalender',
    name: 'Kalender',
    version: '1.0.0',
    typen: {},
    code: true,
    laeufer: {
      rechte: { lesen: ['*'] },
      netz: [],
      ereignisse: ['kalender.abgleich', 'zeitplan.ausgefuehrt'],
      benutzereinstellungen,
      modul: { sha256: 'x', groesse: 1 },
    },
  } as unknown as InstalliertesPaket;
  await d.kern.repo.speicherePaket(paket);
  const jb = new PaketBenutzer(d, {});
  const abgleich = new BenutzerAbgleich(d, jb, konten, () => uhr);
  const ich = (b: { id: string; email: string }) => ({ id: b.id, email: b.email, rollen: [] });
  await jb.speichere(ich(lena), 'kalender', { werte: { adresse: 'https://kalender.example.org/lena/', titel: true } });
  const auftraege = async () => (await d.kern.repo.faelligeEreignisse(50)).filter((e) => e.art === 'kalender.abgleich');
  const vor = (ms: number) => {
    uhr += ms;
  };
  const ereignis = (art: string, daten: Record<string, unknown>): KatalogEreignis =>
    ({
      id: crypto.randomUUID(),
      art,
      daten,
      ausloeser: { art: 'benutzer', id: markus.id },
      erstellt: new Date(uhr).toISOString(),
    }) as never;
  return { d, konten, markus, lena, jonas, vertrag, paket, jb, abgleich, auftraege, vor, ereignis, ich };
}

describe('Abgleich je Benutzer (#2166)', () => {
  it('Katalog: neue Ereignisse nur mit Ids, keine Wenn-Karten; kalender.abgleich nur mit Einstellungen je Benutzer', () => {
    for (const a of ['aufgabe.erledigt', 'aufgabe.geaendert', 'erinnerung.geaendert', 'benutzer.rechte_geaendert'] as const) {
      assert.ok(a in EREIGNISKATALOG, a);
      assert.equal(wennFaehig(a), false, a);
      assert.ok(!(WENN_EREIGNISSE as string[]).includes(a), a);
    }
    assert.ok(PAKET_KATALOG.includes('kalender.abgleich'));
    assert.equal(wennFaehig('aufgabe.neu'), true, 'bestehende Wenn-Karten bleiben');
    const ohne = liesCode({ sprache: 'c', ereignisse: ['kalender.abgleich'], rechte: {}, netz: [] });
    assert.equal(ohne.code, null);
    assert.match(ohne.fehler.join(' '), /benutzereinstellungen/);
    const mit = liesCode({ sprache: 'c', ereignisse: ['kalender.abgleich'], rechte: {}, netz: [], benutzereinstellungen: ROH });
    assert.deepEqual(mit.fehler, []);
  });

  it('Aufgaben erledigen und weitergeben melden aufgabe.erledigt und aufgabe.geaendert (Empfänger vorher und nachher)', async () => {
    const x = await aufbau();
    const m = await x.d.mappen.legeMappeAn({ typId: x.vertrag.id, werte: { name: 'Strom' } }, x.markus.id);
    const liste: Array<{ art: string; daten: Record<string, unknown> }> = [];
    const echt = x.d.kern.ereignis.bind(x.d.kern);
    x.d.kern.ereignis = async (art, daten, von) => {
      liste.push({ art, daten });
      return echt(art, daten, von);
    };
    const a = await x.d.vertretung.legeAufgabeAn(m.id, { empfaengerId: x.lena.id, text: 'Zähler ablesen' }, x.markus.id);
    await x.d.vertretung.delegiereAufgabe(a.id, x.jonas.id, { id: x.lena.id, rolle: 'mitglied' });
    await x.d.vertretung.erledigeAufgabe(a.id, { id: x.jonas.id, rolle: 'mitglied' });
    const g = liste.find((e) => e.art === 'aufgabe.geaendert');
    assert.deepEqual(
      { empfaenger: g?.daten.empfaenger, vorher: g?.daten.vorher, mappe: g?.daten.mappe, typ: g?.daten.typ },
      { empfaenger: x.jonas.id, vorher: x.lena.id, mappe: m.id, typ: x.vertrag.id },
    );
    const e = liste.find((y) => y.art === 'aufgabe.erledigt');
    assert.equal(e?.daten.empfaenger, x.jonas.id);
    assert.deepEqual(Object.keys(e!.daten).sort(), ['aufgabe', 'empfaenger', 'mappe', 'typ'], 'nur Ids');
    // Regeln am Mappentyp: was alle lesen dürfen, kann sich geändert haben.
    await x.d.berechtigungen.setzeBerechtigungen(x.vertrag.id, null, true);
    assert.deepEqual(liste.at(-1), { art: 'benutzer.rechte_geaendert', daten: { benutzer: null } });
  });

  it('Vormerken bündelt: frühestens 2 Minuten nach dem letzten Auslöser, höchstens alle 10 Minuten', async () => {
    const x = await aufbau();
    // Speichern der eigenen Einstellungen hat schon vorgemerkt; eine Mappe kommt dazu.
    await x.abgleich.nachEreignis(x.ereignis('mappe.geaendert', { mappe: 'm1', typ: x.vertrag.id, felder: ['name'] }));
    assert.equal(await x.abgleich.stelleFaelligeZu(), 0, 'zu früh');
    x.vor(1 * MIN);
    await x.abgleich.nachEreignis(x.ereignis('mappe.angelegt', { mappe: 'm2', typ: x.vertrag.id }));
    x.vor(1.5 * MIN);
    assert.equal(await x.abgleich.stelleFaelligeZu(), 0, 'der letzte Auslöser ist erst 1,5 Minuten her');
    x.vor(1 * MIN);
    assert.equal(await x.abgleich.stelleFaelligeZu(), 1);
    let a = await x.auftraege();
    assert.equal(a.length, 1);
    assert.deepEqual(a[0].daten, { benutzer: x.lena.id, grund: 'einstellungen,mappen' });
    assert.equal(a[0].paketId, 'kalender');
    // Gleich wieder etwas: erst nach 10 Minuten seit dem letzten Auftrag.
    await x.abgleich.nachEreignis(x.ereignis('benutzer.rechte_geaendert', { benutzer: null }));
    x.vor(3 * MIN);
    assert.equal(await x.abgleich.stelleFaelligeZu(), 0, 'höchstens alle 10 Minuten');
    x.vor(8 * MIN);
    assert.equal(await x.abgleich.stelleFaelligeZu(), 1);
    a = await x.auftraege();
    assert.equal(a.length, 2);
    assert.equal(a[1].daten.grund, 'rechte');
    assert.equal(await x.abgleich.stelleFaelligeZu(), 0, 'nichts mehr vorgemerkt');
  });

  it('Wer betroffen ist: Aufgaben je Empfänger, Typen, die das Paket nicht liest, nie; Demo-Daten nie', async () => {
    const x = await aufbau();
    const vorgemerkt = async () => (await x.d.kurzzustand.liste('abgleich-vorgemerkt')).map((e) => e.schluessel);
    await x.d.kurzzustand.loesche('abgleich-vorgemerkt');
    await x.abgleich.nachEreignis(x.ereignis('aufgabe.neu', { aufgabe: 'a', mappe: 'm', typ: x.vertrag.id, empfaenger: x.jonas.id }));
    assert.deepEqual(await vorgemerkt(), [], 'Jonas ist nicht verbunden');
    await x.abgleich.nachEreignis(
      x.ereignis('aufgabe.geaendert', { aufgabe: 'a', mappe: 'm', typ: x.vertrag.id, empfaenger: x.jonas.id, vorher: x.lena.id }),
    );
    assert.deepEqual(await vorgemerkt(), [`kalender|${x.lena.id}`], 'Lena hatte die Aufgabe vorher');
    await x.d.kurzzustand.loesche('abgleich-vorgemerkt');
    await x.abgleich.nachEreignis(x.ereignis('erinnerung.geaendert', { mappe: 'm', typ: x.vertrag.id, benutzer: x.jonas.id }));
    await x.abgleich.nachEreignis(x.ereignis('mappe.notiz', { mappe: 'm', typ: x.vertrag.id, notiz: 'n' }));
    await x.abgleich.nachEreignis({
      ...x.ereignis('mappe.angelegt', { mappe: 'm', typ: x.vertrag.id }),
      ausloeser: { still: true },
    } as never);
    assert.deepEqual(await vorgemerkt(), []);
    // Ein Paket, das nur seine eigenen Typen liest, sieht Verträge nicht.
    await x.d.kern.repo.speicherePaket({
      ...x.paket,
      laeufer: { ...x.paket.laeufer!, rechte: { ...x.paket.laeufer!.rechte, lesen: [] } },
    } as InstalliertesPaket);
    await x.abgleich.nachEreignis(x.ereignis('mappe.geaendert', { mappe: 'm', typ: x.vertrag.id, felder: ['name'] }));
    assert.deepEqual(await vorgemerkt(), []);
    // Angehalten: nichts.
    await x.d.kern.repo.speicherePaket({ ...x.paket, angehalten: { seit: 'x' } } as never);
    await x.abgleich.nachEreignis(x.ereignis('benutzer.rechte_geaendert', { benutzer: x.lena.id }));
    assert.deepEqual(await vorgemerkt(), []);
  });

  it('Aufruf für einen Benutzer: nur verbunden, aktiv und berechtigt; mit Titel-Wahl und Adresse', async () => {
    const x = await aufbau();
    const a = await x.abgleich.aufruf('kalender', x.lena.id);
    assert.equal(a?.benutzer.titel, true);
    assert.equal(a?.benutzer.netz.adresse, 'https://kalender.example.org/lena/');
    assert.equal(a?.einstellungen.adresse, 'https://kalender.example.org/lena/');
    assert.equal(a?.benutzer.ablago, null, 'ohne gepflegte Adresse keine Links');
    const mitAdresse = new PaketBenutzer(x.d, { ablagoAdresse: () => 'https://ablago.example.org/' });
    const m = await mitAdresse.aufrufFuer('kalender', { ...x.ich(x.lena), sprache: null });
    assert.equal(m?.benutzer.ablago, 'https://ablago.example.org');
    assert.equal(await x.abgleich.aufruf('kalender', x.jonas.id), null, 'nicht verbunden');
    assert.deepEqual(await x.abgleich.verbundene('kalender'), [x.lena.id]);
    await x.jb.setzeNutzung('kalender', { rollen: ['r-niemand'] }, { email: null }, ['r-niemand']);
    assert.equal(await x.abgleich.aufruf('kalender', x.lena.id), null, 'nicht (mehr) berechtigt');
    assert.deepEqual(await x.abgleich.verbundene('kalender'), []);
  });

  it('Läufer: Zeitplan wird je verbundenem Benutzer ein Abgleich; ohne Verbindung erledigt; nie zwei gleichzeitig', async () => {
    const x = await aufbau();
    const l = new Paketlaeufer({
      dienst: x.d,
      konten: x.konten,
      schluessel: new ApiSchluesselDienst(speicherApiSchluesselRepo()),
      api: async () => ({ status: 500, kopf: {}, body: Buffer.from('') }),
      einstellungen: async () => ({}),
      speicher: { lies: async () => ({}), schreibe: async () => {} },
      jeBenutzer: {
        aufruf: (p, b, art) => x.abgleich.aufruf(p, b, art),
        verbundene: (p) => x.abgleich.verbundene(p),
        aufgeraeumt: (p, b, ok) => x.abgleich.aufgeraeumt(p, b, ok),
        gemeldet: (p, b, s) => x.abgleich.gemeldet(p, b, s),
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Innenleben des Läufers für den Test
    const innen = l as any;
    innen.pakete = [x.paket];
    const zeitplan = { id: crypto.randomUUID(), paketId: 'kalender', art: 'zeitplan.ausgefuehrt', daten: {}, erstellt: '', versuche: 0 };
    await x.d.kern.repo.legeEreignisseAn([zeitplan]);
    assert.equal(await innen.zeitplanJeBenutzer('kalender', zeitplan), true);
    const a = await x.auftraege();
    assert.deepEqual(
      a.map((e) => [e.id, e.daten]),
      [[festeId(`${zeitplan.id}|${x.lena.id}`), { benutzer: x.lena.id, grund: 'zeitplan' }]],
    );
    assert.ok(!(await x.d.kern.repo.faelligeEreignisse(50)).some((e) => e.id === zeitplan.id), 'Zeitplan selbst erledigt');
    // Ein anderes Ereignis bleibt, wie es ist.
    assert.equal(await innen.zeitplanJeBenutzer('kalender', { ...zeitplan, art: 'mappe.angelegt' }), false);
    // Für wen? Unbekannt oder getrennt: als erledigt.
    assert.equal(await innen.fuerBenutzer('kalender', { ...a[0], daten: { benutzer: x.jonas.id } }), 'weg');
    assert.equal((await innen.fuerBenutzer('kalender', a[0])).benutzer.id, x.lena.id);
    assert.equal(await innen.fuerBenutzer('kalender', zeitplan), null, 'kein Auftrag je Benutzer');
    // Nie zwei gleichzeitig: Eine Aktion wird abgelehnt, eine Zustellung wartet.
    let fertig!: () => void;
    const lauf = innen.alleinFuer('kalender', x.lena.id, true, () => new Promise<void>((ok) => (fertig = ok)));
    await assert.rejects(
      innen.alleinFuer('kalender', x.lena.id, false, async () => 'x'),
      /läuft gerade schon/,
    );
    const reihenfolge: string[] = [];
    const warten = innen.alleinFuer('kalender', x.lena.id, true, async () => reihenfolge.push('zweiter'));
    reihenfolge.push('erster fertig');
    fertig();
    await lauf;
    await warten;
    assert.deepEqual(reihenfolge, ['erster fertig', 'zweiter']);
    assert.equal(await innen.alleinFuer('kalender', x.jonas.id, false, async () => 'ok'), 'ok', 'andere Benutzer laufen nebenher');
  });
  it('Stand: Das Paket meldet ihn; „ruhen“ hält Abgleiche an, sagt es einmal, Speichern hebt es auf', async () => {
    const x = await aufbau();
    const hinweise = async () =>
      (await x.d.kern.repo.offeneAufgaben({ mappeIds: [x.lena.id] })).filter((a) => a.empfaengerId === x.lena.id);
    assert.deepEqual(liesBenutzerStand('{"stand":{"ok":true,"text":"14 Einträge"}}'), { ok: true, text: '14 Einträge' });
    assert.deepEqual(liesBenutzerStand('{"stand":{"ok":false,"text":"Anmeldung abgelehnt","ruhen":true}}'), {
      ok: false,
      text: 'Anmeldung abgelehnt',
      ruht: true,
    });
    assert.equal(liesBenutzerStand('fertig'), null);
    await x.abgleich.gemeldet('kalender', x.lena.id, { ok: true, text: '14 Einträge' });
    assert.equal((await x.jb.mein(x.ich(x.lena), 'kalender')).stand?.text, '14 Einträge');
    assert.ok(await x.abgleich.aufruf('kalender', x.lena.id));
    await x.abgleich.gemeldet('kalender', x.lena.id, { ok: false, text: 'Anmeldung abgelehnt.', ruht: true });
    await x.abgleich.gemeldet('kalender', x.lena.id, { ok: false, text: 'Anmeldung abgelehnt.', ruht: true });
    assert.equal(await x.abgleich.aufruf('kalender', x.lena.id), null, 'ruht');
    assert.ok((await x.abgleich.aufruf('kalender', x.lena.id, 'kalender.aufraeumen')) === null, 'nicht getrennt: nichts aufzuräumen');
    const h = await hinweise();
    assert.equal(h.length, 1, 'einmal');
    assert.match(h[0].text, /Anmeldung abgelehnt/);
    await x.jb.speichere(x.ich(x.lena), 'kalender', { werte: { adresse: 'https://kalender.example.org/lena/', titel: true } });
    assert.ok(await x.abgleich.aufruf('kalender', x.lena.id), 'nach dem Speichern geht es weiter');
    assert.equal((await x.jb.mein(x.ich(x.lena), 'kalender')).stand?.text, 'Anmeldung abgelehnt.', 'Stand bleibt sichtbar');
  });
});
