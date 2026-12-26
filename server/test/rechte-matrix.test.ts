/**
 * Rechte-Matrix (#1262): jede Route mit jeder Rolle, über HTTP (Fastify inject) wie im Betrieb.
 *
 * `routen-liste.test.ts` prüft, dass jede Route eine Zugriffsstufe nennt; hier wird geprüft, dass die Stufe auch
 * durchgesetzt wird – für alle Routen, auch für künftige, ohne dass jemand an einen eigenen Test denken muss.
 * Erwartet wird die Ablehnung, bevor der Handler etwas tut: Der Rumpf ist leer, ein 400/422 bei einer Rolle ohne
 * Recht hieße, dass der Handler vor der Rechteprüfung den Rumpf liest.
 *
 * Rollen: ohne Anmeldung, Person ohne Verwaltungsrecht, Person mit Verwaltungsrecht ohne Verwaltungsmodus,
 * Verwaltung mit nur einem Bereich, API-Schlüssel (lesen, schreiben), Anfrage ohne X-DMS, Vertretung (#1356).
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen, type Route } from '../src/http/routen';
import { bereicheDerRoute, JEDER } from '../src/werkbank/verwaltungsbereiche';
import { NICHTS, type Regelwerk } from '../../shared/src/rechte';
import { Fehlermeldungen, speicherFehlerRepo } from '../src/system/fehlermeldungen';
import { imModus } from './hilfen';

const PW = 'ein-langes-passwort';
const FREMD = '00000000-0000-4000-8000-000000000001';
type Methode = Route['methode'];

/**
 * Objektebene: Routen, die bei einer fremden Kennung bewusst nicht mit 403/404 antworten – mit Grund. Eine neue
 * Ausnahme macht den Test rot und gehört mit einem Satz Begründung in den PR (wie OFFEN in routen-liste.test.ts).
 */
const OBJEKT_AUSNAHMEN: Record<string, string> = {
  'DELETE /api/mappen/:id/favorit':
    'entfernt nur den eigenen Favoriten-Merker; muss auch gehen, wenn das Leserecht inzwischen fehlt; verrät nichts über die Mappe',
  'DELETE /api/v1/mappen/:id/favorit': 'wie intern: nur der eigene Favoriten-Merker',
};

/**
 * Vertretung (#1356): Ändernde Routen unter /api/konto/, die in einer Vertretung bewusst gehen – mit Grund. Alle übrigen
 * antworten mit 403. Eine neue Route ohne Eintrag macht den Test rot: sperren (`ohneVertretung`) oder hier begründen.
 */
const VERTRETUNG_ERLAUBT: Record<string, string> = {
  'POST /api/konto/verwaltung/beenden': 'beendet nur einen Verwaltungsmodus; in einer Vertretung gibt es keinen',
  'POST /api/konto/hinweise/gesehen': 'tut in einer Vertretung nichts – die Hinweise bleiben für die Person stehen',
  'POST /api/konto/vertretung-beenden': 'beendet die Vertretung selbst',
  'PUT /api/konto/profil': 'Name, Sprache und Entwicklermodus – ändert keinen Zugang',
  'PUT /api/konto/abwesenheit': 'Abwesenheit und Vertreter einzutragen ist ein Zweck der Vertretung',
  'POST /api/konto/abwesenheit/aufgaben-uebergeben': 'wie die Abwesenheit: Aufgaben an den Vertreter',
  'PUT /api/konto/einstellungen/:schluessel': 'Einstellungen der Oberfläche – ändern keinen Zugang',
  'PUT /api/konto/zusammenfassung': 'Zeit der täglichen Zusammenfassung – ändert keinen Zugang',
  'POST /api/konto/fehlermeldung': 'einen Fehler melden ändert nichts am Konto',
  'POST /api/konto/melden/vorschlag': 'schlägt nur ein Paket zum Text vor und speichert nichts',
};

/** Rumpf, der die Prüfung des Rumpfs besteht, damit die Rechteprüfung dahinter erreicht wird. */
const KOERPER: Record<string, unknown> = {
  'POST /api/mappen/:id/mit-verknuepften-loeschen': { auswahl: {} },
  'POST /api/v1/mappen/:id/mit-verknuepften-loeschen': { auswahl: {} },
};

/** Pfad mit Platzhaltern füllen; für die Zugriffsstufe genügt eine beliebige Kennung. */
const fuelle = (pfad: string) => pfad.replace(/:[A-Za-z]+/g, FREMD).replace(/\*$/, 'x');
const name = (r: Pick<Route, 'methode' | 'pfad'>) => `${r.methode} ${r.pfad}`;

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: PW });
  const mitPasswort = async (email: string, n: string) => {
    const r = await konten.legeBenutzerAn({ email, name: n }, lena.id);
    await konten.passwortSetzen({ schluessel: r.link!.split('/passwort/')[1], passwort: PW });
    return r.benutzer;
  };
  const markus = await mitPasswort('markus@example.org', 'Markus');
  const jonas = await mitPasswort('jonas@example.org', 'Jonas');
  const katrin = await mitPasswort('katrin@example.org', 'Katrin');
  await konten.setzeVerwaltung(imModus(lena), jonas.id, ['benutzer']);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const { baueApp } = await import('../src/http/http');
  const { ApiSchluesselDienst, speicherApiSchluesselRepo } = await import('../src/anmeldung/apischluessel');
  const schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
  // „Meine Meldungen“ (#1331): mit Fehlermeldungen, damit die Route nicht schon mangels Dienst mit 404 antwortet.
  const fehler = new Fehlermeldungen(speicherFehlerRepo(), speicherDateien());
  const app = await baueApp(d, konten, { apiSchluessel: schluessel, fehlermeldungen: fehler });
  const anmelden = async (email: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/konto/anmelden', payload: { email, passwort: PW }, headers: { 'x-dms': '1' } });
    assert.equal(r.statusCode, 200, r.body);
    return ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0].split(';')[0];
  };
  const lesen = (await schluessel.lege(markus, { name: 'Lesen', recht: 'lesen' })).schluessel;
  const schreiben = (await schluessel.lege(markus, { name: 'Schreiben', recht: 'schreiben' })).schluessel;
  const zaehler = (await schluessel.lege(markus, { name: 'Zähler', recht: 'zaehler' })).schluessel;
  // Lena hat „Gesamte Verwaltung“, ist aber nicht im Verwaltungsmodus; Jonas ist im Modus, mit nur „Benutzer“.
  const cLena = await anmelden('lena@example.org');
  const cMarkus = await anmelden('markus@example.org');
  const cJonas = await anmelden('jonas@example.org');
  const cKatrin = await anmelden('katrin@example.org');
  const schluesselKatrin = (await schluessel.lege(katrin, { name: 'Katrin', recht: 'schreiben' })).schluessel;
  const modus = await app.inject({ method: 'POST', url: '/api/konto/verwaltung', payload: {}, headers: { 'x-dms': '1', cookie: cJonas } });
  assert.equal(modus.statusCode, 200, modus.body);
  // Vertretung (#1356): Lena (Gesamte Verwaltung, eigene Sitzung im Modus) handelt für Markus.
  const cLenaModus = await anmelden('lena@example.org');
  const lenaModus = await app.inject({
    method: 'POST',
    url: '/api/konto/verwaltung',
    payload: {},
    headers: { 'x-dms': '1', cookie: cLenaModus },
  });
  assert.equal(lenaModus.statusCode, 200, lenaModus.body);
  const vertreten = await app.inject({
    method: 'POST',
    url: `/api/benutzer/${markus.id}/vertreten`,
    payload: {},
    headers: { 'x-dms': '1', cookie: cLenaModus },
  });
  assert.equal(vertreten.statusCode, 200, vertreten.body);
  const cVertretung = ([] as string[]).concat(vertreten.headers['set-cookie'] as string | string[])[0].split(';')[0];
  // Objektebene: Markus' private Mappen – nur er darf lesen; Katrin hat keine Rechte daran.
  const nurMarkus: Regelwerk = {
    grund: { ...NICHTS, C: true },
    regeln: [
      {
        id: 'r',
        name: 'Nur Markus',
        wenn: [{ art: 'benutzer', benutzer: [markus.id] }],
        dann: { R: 'erteilen', U: 'erteilen', D: 'erteilen' },
        stopp: false,
      },
    ],
  };
  const privat = await d.mappentypen.legeTypAn({
    name: 'Privat',
    felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }],
    titelVorlage: '{name}',
  });
  await d.berechtigungen.setzeBerechtigungen(privat.id, nurMarkus, true);
  const mappe = await d.mappen.legeMappeAn({ typId: privat.id, werte: { name: 'Gehalt' } }, markus.id);
  const pdf = Buffer.from('%PDF-1.4 a');
  const dok = (await d.dokumente.ladeHoch(mappe.id, { register: 'dokumente', name: 'A.pdf', typ: 'application/pdf' }, pdf, markus.id))
    .dokument;
  const dokWeg = (await d.dokumente.ladeHoch(mappe.id, { register: 'dokumente', name: 'B.pdf', typ: 'application/pdf' }, pdf, markus.id))
    .dokument;
  await d.dokumente.loescheDokument(dokWeg.id, markus.id, { weg: 'dokument' });
  const mappeWeg = await d.mappen.legeMappeAn({ typId: privat.id, werte: { name: 'Alt' } }, markus.id);
  await d.loeschen.loescheMappe(mappeWeg.id, markus.id);
  const notiz = await d.mappenNotizen.legeNotizAn(mappe.id, 'Notiz', markus.id);
  const aufgabe = await d.vertretung.legeAufgabeAn(mappe.id, { empfaengerId: markus.id, text: 'Prüfen' }, markus.id);
  const ablauf = (await d.ablaeufe.anwenden(mappe.id, 'erinnern', { datum: '2099-01-01', text: 'Später' }, markus.id)).ablauf!;
  const fremd = {
    mappe: mappe.id,
    dok: dok.id,
    dokWeg: dokWeg.id,
    mappeWeg: mappeWeg.id,
    notiz: notiz.id,
    aufgabe: aufgabe.id,
    ablauf: ablauf.id,
    markus: markus.id,
  };
  return { d, konten, app, fehler, cLena, cMarkus, cJonas, cKatrin, cVertretung, lesen, schreiben, zaehler, schluesselKatrin, fremd };
}

type Aufbau = Awaited<ReturnType<typeof aufbau>>;

describe('Rechte-Matrix (#1262)', () => {
  let x: Aufbau;
  let alle: Route[];
  before(async () => {
    x = await aufbau();
    alle = routen(x.d, x.konten, {});
  });
  after(async () => {
    await x.app.close();
  });

  const rufe = (r: Route, kopf: Record<string, string>) =>
    x.app.inject({ method: r.methode as Methode, url: fuelle(r.pfad), ...(r.methode === 'GET' ? {} : { payload: {} }), headers: kopf });

  /** Ruft jede passende Route auf und sammelt alle, deren Status nicht in `erwartet` liegt. */
  async function pruefe(auswahl: (r: Route) => boolean, kopf: Record<string, string>, erwartet: number[], mindestens = 1) {
    const abweichend: string[] = [];
    const auswahlListe = alle.filter((q) => !q.konsole && auswahl(q));
    // Schutz gegen eine leere Auswahl, die immer grün wäre.
    assert.ok(auswahlListe.length >= mindestens, `nur ${auswahlListe.length} Routen geprüft, erwartet mindestens ${mindestens}`);
    for (const r of auswahlListe) {
      const a = await rufe(r, kopf);
      if (!erwartet.includes(a.statusCode)) abweichend.push(`${name(r)} → ${a.statusCode} ${a.body.slice(0, 120)}`);
    }
    return abweichend;
  }

  it('ohne Anmeldung: jede Route außer den offenen → 401', async () => {
    const ab = await pruefe((r) => r.zugang !== 'offen', { 'x-dms': '1' }, [401], 700);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('ohne X-DMS: ändernde Anfragen mit Sitzung → 403', async () => {
    const ab = await pruefe((r) => r.zugang !== 'offen' && r.methode !== 'GET', { cookie: x.cMarkus }, [403], 300);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('Person ohne Verwaltungsrecht: jede Route der Verwaltung → 403', async () => {
    const ab = await pruefe((r) => r.zugang === 'admin', { 'x-dms': '1', cookie: x.cMarkus }, [403], 300);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('Verwaltungsrecht, aber nicht im Verwaltungsmodus: jede Route der Verwaltung → 403', async () => {
    const ab = await pruefe((r) => r.zugang === 'admin', { 'x-dms': '1', cookie: x.cLena }, [403], 300);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('Verwaltung nur „Benutzer“: Routen anderer Bereiche → 403', async () => {
    const fremd = (r: Route) => {
      if (r.zugang !== 'admin') return false;
      const q = r.bereichVon ?? r;
      const b = bereicheDerRoute(q.methode, q.pfad) ?? [];
      return !b.includes('benutzer') && !b.includes(JEDER);
    };
    const ab = await pruefe(fremd, { 'x-dms': '1', cookie: x.cJonas }, [403], 200);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('API-Schlüssel: interne Routen nehmen keinen Schlüssel → 401', async () => {
    const ab = await pruefe((r) => !r.api && r.zugang !== 'offen', { authorization: `Bearer ${x.schreiben}` }, [401, 403]);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('API-Schlüssel nur lesen: ändernde Routen der API → 403', async () => {
    // Übergang #636 (bis 1.0.0): zwei PUT-Routen der Sicherung prüfen selbst, ob ein Paket fragt.
    const uebergang = new Set(['PUT /api/v1/sicherungen/:name/extern', 'PUT /api/v1/sicherungen/:name/holen']);
    const ab = await pruefe(
      (r) => !!r.api && r.methode !== 'GET' && r.zugang !== 'offen' && !uebergang.has(name(r)) && !r.lesenGenuegt,
      { authorization: `Bearer ${x.lesen}` },
      [403],
    );
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  it('API-Schlüssel nur lesen: gesehen und ausgeblendet setzen geht (#1307), nur Zähler nicht', async () => {
    // Genau diese ändernden Routen genügen mit „lesen“: Die beiden ersten setzen nur Merker der eigenen Person; mit der
    // dritten meldet ein Paket seine Wenn-Karten (#1318) – nur über sein Dienstkonto, die Ablage selbst ändert sie nicht.
    assert.deepEqual(alle.filter((r) => r.lesenGenuegt).map(name), [
      'POST /api/v1/entdecken/tipps/:schluessel',
      'POST /api/v1/entdecken/rundgaenge/:schluessel',
      'POST /api/v1/pakete/wenn/:karte',
    ]);
    const kopf = (k: string) => ({ authorization: `Bearer ${k}` });
    // Leerer Rumpf: Die Rechteprüfung lässt durch, der Handler lehnt den Rumpf ab – Wenn-Karten nur für Pakete (403).
    for (const r of alle.filter((q) => q.lesenGenuegt))
      assert.equal((await rufe(r, kopf(x.lesen))).statusCode, r.pfad.includes('/pakete/wenn/') ? 403 : 422, name(r));
    const stand = await x.app.inject({ method: 'GET', url: '/api/v1/entdecken', headers: kopf(x.lesen) });
    assert.equal(stand.statusCode, 200, stand.body);
    type Stand = { tipps: Array<{ schluessel: string; ausgeblendet: boolean }> };
    const tipp = (stand.json() as Stand).tipps[0];
    assert.ok(tipp, 'ein Tipp für Markus');
    const url = `/api/v1/entdecken/tipps/${encodeURIComponent(tipp.schluessel)}`;
    const aus = await x.app.inject({ method: 'POST', url, payload: { aktion: 'ausblenden' }, headers: kopf(x.lesen) });
    assert.equal(aus.statusCode, 204, aus.body);
    const danach = await x.app.inject({ method: 'GET', url: '/api/v1/entdecken', headers: kopf(x.lesen) });
    assert.equal((danach.json() as Stand).tipps.find((y) => y.schluessel === tipp.schluessel)?.ausgeblendet, true);
    await x.app.inject({ method: 'POST', url, payload: { aktion: 'einblenden' }, headers: kopf(x.lesen) });
    // „Nur Zähler“ bekommt weiter nichts.
    for (const r of alle.filter((q) => q.lesenGenuegt)) assert.equal((await rufe(r, kopf(x.zaehler))).statusCode, 403, name(r));
    const z = await x.app.inject({ method: 'POST', url, payload: { aktion: 'ausblenden' }, headers: kopf(x.zaehler) });
    assert.equal(z.statusCode, 403);
  });

  it('Vertretung: ändernde Routen unter /api/konto/ → 403, außer den begründeten (#1356)', async () => {
    const konto = (r: Route) => r.zugang === 'angemeldet' && r.methode !== 'GET' && r.pfad.startsWith('/api/konto/');
    const ab = await pruefe((r) => konto(r) && !(name(r) in VERTRETUNG_ERLAUBT), { 'x-dms': '1', cookie: x.cVertretung }, [403], 20);
    assert.deepEqual(ab, [], ab.join('\n'));
    const da = new Set(alle.filter(konto).map(name));
    assert.deepEqual(
      Object.keys(VERTRETUNG_ERLAUBT).filter((k) => !da.has(k)),
      [],
      'Ausnahme ohne passende Route',
    );
    for (const [k, grund] of Object.entries(VERTRETUNG_ERLAUBT)) assert.ok(grund.trim().length >= 10, `${k}: Grund fehlt`);
    // Gesperrt wegen der Vertretung (nicht aus einem anderen Grund), auch mit gültigem Rumpf.
    for (const [methode, url, payload] of [
      ['POST', '/api/konto/api-schluessel', { name: 'Fremd', recht: 'schreiben' }],
      ['POST', '/api/konto/zweifaktor/beginnen', {}],
      ['PUT', '/api/konto/email', { email: 'neu@example.org', passwort: PW }],
    ] as const) {
      const r = await x.app.inject({ method: methode, url, payload, headers: { 'x-dms': '1', cookie: x.cVertretung } });
      assert.equal(r.statusCode, 403, `${methode} ${url}`);
      assert.match(r.json().fehler, /für jemand anderen/, `${methode} ${url}`);
    }
    // Die Sitzung ist wirklich eine Vertretung: Markus' Status.
    const s = await x.app.inject({ method: 'GET', url: '/api/konto/status', headers: { 'x-dms': '1', cookie: x.cVertretung } });
    assert.equal(s.json().benutzer.email, 'markus@example.org');
    assert.ok(s.json().vertretung);
  });

  it('Gegenprobe: mit dem passenden Recht kommt die Anfrage durch', async () => {
    const r = (methode: Methode, pfad: string) => alle.find((q) => q.methode === methode && q.pfad === pfad)!;
    // Angemeldet: eigene Mappenliste; Verwaltung „Benutzer“ im Modus: Benutzerliste; Schlüssel: API-Route lesend.
    assert.equal((await rufe(r('GET', '/api/konto/status'), { cookie: x.cMarkus })).statusCode, 200);
    assert.equal((await rufe(r('GET', '/api/benutzer'), { 'x-dms': '1', cookie: x.cJonas })).statusCode, 200);
    const api = alle.find((q) => q.api && q.methode === 'GET' && q.zugang === 'angemeldet' && !q.pfad.includes(':'))!;
    const a = await rufe(api, { authorization: `Bearer ${x.lesen}` });
    assert.ok(![401, 403].includes(a.statusCode), `${name(api)} → ${a.statusCode}`);
  });

  it('Meine Meldungen (#1331): jede Person sieht nur ihre eigenen Fehlermeldungen, nie fremde', async () => {
    const melde = async (cookie: string, text: string) => {
      const r = await x.app.inject({
        method: 'POST',
        url: '/api/konto/fehlermeldung',
        payload: { text },
        headers: { 'x-dms': '1', cookie },
      });
      assert.equal(r.statusCode, 201, r.body);
      return (r.json() as { id: string }).id;
    };
    type Meine = Array<{ id: string; anfang: string | null; erledigt: string | null }>;
    const meine = async (kopf: Record<string, string>) => {
      const r = await x.app.inject({ method: 'GET', url: '/api/konto/fehlermeldungen', headers: kopf });
      assert.equal(r.statusCode, 200, r.body);
      return r.json() as Meine;
    };
    const vonMarkus = await melde(x.cMarkus, 'Markus: Knopf geht nicht');
    const vonKatrin = await melde(x.cKatrin, 'Katrin: Liste leer');
    assert.deepEqual(
      (await meine({ cookie: x.cMarkus })).map((m) => m.id),
      [vonMarkus],
    );
    assert.deepEqual(
      (await meine({ cookie: x.cKatrin })).map((m) => m.id),
      [vonKatrin],
    );
    // Jonas (Verwaltung im Modus) sieht hier auch nur seine eigenen – die ganze Liste steht nur in der Werkbank.
    assert.deepEqual(await meine({ cookie: x.cJonas }), []);
    // In der Vertretung die Meldungen der vertretenen Person (Markus), keine von Lena oder Katrin.
    assert.deepEqual(
      (await meine({ cookie: x.cVertretung })).map((m) => m.id),
      [vonMarkus],
    );
    // Gelöscht: für Markus erledigt ohne Inhalt, für Katrin weiter unsichtbar.
    await x.fehler.loesche(vonMarkus);
    const danach = await meine({ cookie: x.cMarkus });
    assert.equal(danach.length, 1);
    assert.equal(danach[0].anfang, null);
    assert.ok(danach[0].erledigt);
    assert.ok(!JSON.stringify(await meine({ cookie: x.cKatrin })).includes(vonMarkus));
    // Ohne Anmeldung und mit API-Schlüssel nichts.
    assert.equal((await x.app.inject({ method: 'GET', url: '/api/konto/fehlermeldungen', headers: { 'x-dms': '1' } })).statusCode, 401);
    const s = await x.app.inject({ method: 'GET', url: '/api/konto/fehlermeldungen', headers: { authorization: `Bearer ${x.lesen}` } });
    assert.ok([401, 403].includes(s.statusCode), String(s.statusCode));
  });

  it('Gesperrte Anmeldungen (#1481): nur mit Verwaltungsrecht Anmeldeschutz im Modus – anzeigen und entsperren', async () => {
    for (let i = 0; i < 5; i++) await x.konten.sperre.fehlschlag('katrin@example.org', '203.0.113.81', true);
    const rufeUrl = (methode: Methode, url: string, cookie: string, payload?: object) =>
      x.app.inject({ method: methode, url, ...(payload ? { payload } : {}), headers: { 'x-dms': '1', cookie } });
    const wege: Array<[Methode, string, object?]> = [
      ['GET', '/api/werkbank/anmeldeschutz'],
      ['GET', '/api/werkbank/anmeldeschutz/sperren?email=katrin%40example.org'],
      ['POST', '/api/werkbank/anmeldeschutz/entsperren', { art: 'konto-ip', email: 'katrin@example.org', ip: '203.0.113.81' }],
      ['POST', '/api/werkbank/anmeldeschutz/entsperren', { art: 'konto', email: 'katrin@example.org' }],
    ];
    // Ohne Recht, nur „Benutzer“, ohne Modus, in der Vertretung: nichts – auch keine E-Mail-Adressen oder Kennungen.
    for (const cookie of [x.cMarkus, x.cJonas, x.cLena, x.cVertretung])
      for (const [m, url, payload] of wege) {
        const r = await rufeUrl(m, url, cookie, payload);
        assert.equal(r.statusCode, 403, `${m} ${url}`);
        assert.ok(!r.body.includes('katrin@example.org') && !r.body.includes('203.0.113'), `${m} ${url}: verrät nichts`);
      }
    // Mit „Gesamte Verwaltung“ im Modus: sichtbar, mit Person, und zu entsperren.
    const an = await x.app.inject({
      method: 'POST',
      url: '/api/konto/anmelden',
      payload: { email: 'lena@example.org', passwort: PW },
      headers: { 'x-dms': '1' },
    });
    const cookie = ([] as string[]).concat(an.headers['set-cookie'] as string | string[])[0].split(';')[0];
    assert.equal((await rufeUrl('POST', '/api/konto/verwaltung', cookie, {})).statusCode, 200);
    const liste = await rufeUrl('GET', '/api/werkbank/anmeldeschutz/sperren?email=katrin%40example.org', cookie);
    assert.equal(liste.statusCode, 200, liste.body);
    const [s] = (liste.json() as { sperren: Array<{ art: string; ip: string; person: { name: string } | null }> }).sperren;
    assert.equal(s.art, 'konto-ip');
    assert.equal(s.ip, '203.0.113.81');
    assert.equal(s.person?.name, 'Katrin');
    const weg = await rufeUrl('POST', '/api/werkbank/anmeldeschutz/entsperren', cookie, wege[2][2]);
    assert.equal(weg.statusCode, 200, weg.body);
    assert.deepEqual((weg.json() as { sperren: unknown[] }).sperren, []);
    assert.equal((await rufeUrl('POST', '/api/werkbank/anmeldeschutz/entsperren', cookie, wege[2][2])).statusCode, 404, 'schon aufgehoben');
    assert.equal((await rufeUrl('POST', '/api/werkbank/anmeldeschutz/entsperren', cookie, { art: 'sonst' })).statusCode, 422);
  });

  it('API-Schlüssel schreiben: Routen der Verwaltung → 403', async () => {
    const ab = await pruefe((r) => !!r.api && r.zugang === 'admin', { authorization: `Bearer ${x.schreiben}` }, [403]);
    assert.deepEqual(ab, [], ab.join('\n'));
  });

  /**
   * Objektebene: Routen mit Kennungen von Mappen, Dokumenten, Notizen, Aufgaben, Abläufen und Papierkorb-Einträgen,
   * gefüllt mit Markus' Kennungen, aufgerufen von Katrin (Sitzung bzw. eigener Schlüssel). Erwartet: 403 oder 404.
   */
  const ziel = (pfad: string, f: Aufbau['fremd']): string | null => {
    const rest = pfad.replace(/^\/api(\/v1)?/, '');
    const art: Array<[RegExp, string]> = [
      [/^\/papierkorb\/dokumente\/:id/, f.dokWeg],
      [/^\/papierkorb\/(vorgang\/)?:id/, f.mappeWeg],
      [/^\/mappen\/:id/, f.mappe],
      [/^\/dokumente\/:id/, f.dok],
      [/^\/notizen\/:id/, f.notiz],
      [/^\/aufgaben\/:id/, f.aufgabe],
      [/^\/(erinnerungen|ablaeufe)\/:id/, f.ablauf],
    ];
    const id = art.find(([m]) => m.test(rest))?.[1];
    if (!id) return null;
    return pfad
      .replace(':id', id)
      .replace(':dokument', f.dok)
      .replace(':anlage', f.dok)
      .replace(':benutzer', f.markus)
      .replace(':nummer', '1')
      .replace(':nr', '1')
      .replace(':feld', 'name')
      .replace(/:[A-Za-z]+/g, 'x');
  };

  it('Gegenprobe Objektebene: der Besitzer liest dieselben Kennungen', async () => {
    // Sonst wäre die Objektebene schon grün, weil es die Kennungen gar nicht gibt (404 für alle).
    const lesend = alle.filter(
      (q) => q.zugang === 'angemeldet' && !q.api && q.methode === 'GET' && ziel(q.pfad, x.fremd) && !/:(?!id\b)[A-Za-z]+/.test(q.pfad),
    );
    const ok: string[] = [];
    for (const r of lesend) {
      const a = await x.app.inject({ method: 'GET', url: ziel(r.pfad, x.fremd)!, headers: { cookie: x.cMarkus } });
      if (a.statusCode === 200) ok.push(r.pfad);
    }
    for (const p of [
      '/api/mappen/:id',
      '/api/dokumente/:id/inhalt',
      '/api/dokumente/:id/versionen',
      '/api/mappen/:id/notizen',
      '/api/mappen/:id/aufgaben',
      '/api/papierkorb/:id',
    ]) {
      assert.ok(ok.includes(p), `Markus bekommt ${p} nicht – Aufbau der Objektebene prüfen`);
    }
    assert.ok(ok.length >= 15, `nur ${ok.length} Lese-Routen mit 200`);
  });

  it('Meldungen (#2494): wer nur die Pakete verwaltet, sieht nur die Bitten um Pakete', async () => {
    const y = await aufbau();
    const jonas = (await y.konten.listeBenutzer()).find((b) => b.email === 'jonas@example.org')!;
    y.fehler.pakete = {
      installiertSeit: async () => new Map(),
      meldePaket: async (id) => ({ id, name: 'Fahrzeuge' }),
    };
    const fehler = await y.fehler.melde(jonas.id, { text: 'Knopf geht nicht' });
    const wunsch = await y.fehler.melde(jonas.id, { anlass: 'wunsch', text: 'Größere Schrift' });
    const bitte = await y.fehler.melde(jonas.id, { anlass: 'paket', text: 'Für das Auto', paket: 'fahrzeuge' });
    const ruf = (method: Methode, pfad: string, cookie = y.cJonas) =>
      y.app.inject({
        method,
        url: `/api/werkbank/fehlermeldungen${pfad}`,
        headers: { 'x-dms': '1', cookie },
        ...(method === 'GET' ? {} : { payload: {} }),
      });
    assert.equal((await ruf('GET', '')).statusCode, 403, 'nur „Benutzer“: gar nichts');
    const lena = (await y.konten.listeBenutzer()).find((b) => b.email === 'lena@example.org')!;
    await y.konten.setzeVerwaltung(imModus(lena), jonas.id, ['pakete']);
    // Die Sitzung liest das neue Recht mit der nächsten Anmeldung im Verwaltungsmodus.
    await y.app.inject({ method: 'POST', url: '/api/konto/verwaltung', payload: {}, headers: { 'x-dms': '1', cookie: y.cJonas } });
    const liste = (await ruf('GET', '')).json() as Array<{ id: string }>;
    assert.deepEqual(
      liste.map((m) => m.id),
      [bitte.id],
    );
    for (const { id } of [fehler, wunsch])
      for (const [m, p] of [
        ['GET', `/${id}`],
        ['GET', `/${id}/bilder/1`],
        ['POST', `/${id}/erledigt`],
        ['POST', `/${id}/jetzt-nicht`],
        ['DELETE', `/${id}`],
      ] as Array<[Methode, string]>)
        assert.equal((await ruf(m, p)).statusCode, 404, `${m} ${p}`);
    assert.equal((await ruf('POST', `/${bitte.id}/jetzt-nicht`)).statusCode, 200);
    assert.equal((await y.fehler.liste(false)).length, 2, 'Fehler und Wunsch unberührt');
  });

  it('Objektebene: fremde Mappen, Dokumente, Notizen, Aufgaben, Abläufe und Papierkorb → 403/404', async () => {
    const abweichend: string[] = [];
    let geprueft = 0;
    const ausnahmenGesehen = new Set<string>();
    for (const r of alle.filter((q) => q.zugang === 'angemeldet' && !q.konsole)) {
      const url = ziel(r.pfad, x.fremd);
      if (!url) continue;
      geprueft++;
      const kopf: Record<string, string> = r.api ? { authorization: `Bearer ${x.schluesselKatrin}` } : { 'x-dms': '1', cookie: x.cKatrin };
      const payload = (KOERPER[name(r)] ?? {}) as object;
      const a = await x.app.inject({ method: r.methode as Methode, url, ...(r.methode === 'GET' ? {} : { payload }), headers: kopf });
      if (name(r) in OBJEKT_AUSNAHMEN) {
        ausnahmenGesehen.add(name(r));
        continue;
      }
      if (![403, 404].includes(a.statusCode)) abweichend.push(`${name(r)} → ${a.statusCode} ${a.body.slice(0, 160)}`);
    }
    assert.ok(geprueft >= 150, `nur ${geprueft} Routen geprüft`);
    assert.deepEqual(
      abweichend,
      [],
      `Fremde Kennung ohne 403/404 – Recht prüfen oder bewusst in OBJEKT_AUSNAHMEN:\n${abweichend.join('\n')}`,
    );
    assert.deepEqual(
      Object.keys(OBJEKT_AUSNAHMEN).filter((k) => !ausnahmenGesehen.has(k)),
      [],
      'Ausnahme ohne passende Route: aus OBJEKT_AUSNAHMEN streichen',
    );
    for (const [k, grund] of Object.entries(OBJEKT_AUSNAHMEN)) assert.ok(grund.trim().length >= 10, `${k}: Grund fehlt`);
  });
});
