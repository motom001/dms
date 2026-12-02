/**
 * Schlüssel-Stufe „Betriebszustand“ (#1822): anlegen nur, wer verwaltet, und nur mit frischer Anmeldung; der Schlüssel
 * erreicht nur GET /api/v1/betrieb/zustand (alles andere 403), die Bereiche gelten bei jeder Abfrage neu, die Antwort
 * hat keinen freien Text und kommt mit ETag und 304. Über den echten HTTP-Adapter wie im Betrieb.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { ApiSchluesselDienst, brauchtBestaetigung, speicherApiSchluesselRepo, type ApiSchluessel } from '../src/anmeldung/apischluessel';
import type { Benutzer } from '../../shared/src/model';
import { katalogOhneZugang } from '../src/werkbank/betriebszustand.routen';

const PW = 'ein-langes-passwort';
const MIN = 60_000;

describe('Schlüssel-Stufe „Betriebszustand“ (#1822)', () => {
  let app: Awaited<ReturnType<typeof import('../src/http/http').baueApp>>;
  let konten: Konten;
  let schluessel: ApiSchluesselDienst;
  let lena: Benutzer;
  let markus: Benutzer;
  let cookie = '';
  const mails: Array<{ an: string; betreff: string; text: string }> = [];
  const jetzt = { t: Date.now() };
  const rufe = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, ...(payload ? { payload } : {}), headers: { 'x-dms': '1', cookie } });
  const mitSchluessel = (s: string, url = '/api/v1/betrieb/zustand', weitere: Record<string, string> = {}, method = 'GET') =>
    app.inject({ method: method as 'GET', url, headers: { authorization: `Bearer ${s}`, 'x-dms': '1', ...weitere } });

  before(async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    konten = new Konten(
      speicherKontoRepo(),
      { sende: async (an, betreff, text) => void mails.push({ an, betreff, text }) },
      'http://nas',
      d.systemtypen.benutzerspiegel(),
    );
    d.verbindeKonten(konten.papierkorbHaken());
    lena = (await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: PW })).benutzer;
    markus = (await konten.legeBenutzerAn({ email: 'markus@example.org', name: 'Markus' }, lena.id)).benutzer;
    await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
    const { baueApp } = await import('../src/http/http');
    schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
    app = await baueApp(d, konten, { apiSchluessel: schluessel });
    const a = await app.inject({
      method: 'POST',
      url: '/api/konto/anmelden',
      payload: { email: 'lena@example.org', passwort: PW },
      headers: { 'x-dms': '1' },
    });
    assert.equal(a.statusCode, 200, a.body);
    cookie = ([] as string[]).concat(a.headers['set-cookie'] as string | string[])[0].split(';')[0];
    konten.uhr = () => jetzt.t;
    mails.length = 0;
  });
  after(async () => {
    await app?.close();
  });

  it('brauchtBestaetigung: neu immer, und jeder Wechsel zu „Betriebszustand“', () => {
    const s = (x: Partial<ApiSchluessel>) => ({ recht: 'lesen', passwoerter: false, ablauf: null, ...x }) as ApiSchluessel;
    assert.equal(brauchtBestaetigung(null, s({ recht: 'betrieb' })), true);
    assert.equal(brauchtBestaetigung(s({ recht: 'zaehler' }), s({ recht: 'betrieb' })), true);
    assert.equal(brauchtBestaetigung(s({ recht: 'lesen' }), s({ recht: 'betrieb' })), true);
    assert.equal(brauchtBestaetigung(s({ recht: 'betrieb' }), s({ recht: 'lesen' })), true, 'zu „lesen“ sieht Mappen');
    assert.equal(brauchtBestaetigung(s({ recht: 'betrieb' }), s({ recht: 'zaehler' })), false, 'zu „nur Zähler“ ist weniger');
    assert.equal(brauchtBestaetigung(s({ recht: 'betrieb' }), s({ recht: 'betrieb' })), false, 'nur umbenannt');
  });

  it('anlegen nur, wer verwaltet – nie mit „Passwörter lesen“', async () => {
    await assert.rejects(schluessel.lege(markus, { name: 'HA', recht: 'betrieb' }), /nur Personen anlegen, die in der Werkbank/);
    const z = (await schluessel.lege(markus, { name: 'Anzeige', recht: 'zaehler' })).id;
    await assert.rejects(schluessel.aendere(markus, z, { name: 'Anzeige', recht: 'betrieb' }), /nur Personen anlegen/);
    const s = await schluessel.lege(lena, { name: 'HA', recht: 'betrieb', passwoerter: true });
    assert.equal(s.recht, 'betrieb');
    assert.equal(s.passwoerter, false);
    await schluessel.loesche(lena, s.id);
  });

  it('anlegen über die Oberfläche nur mit frischer Anmeldung, mit Mail', async () => {
    jetzt.t += 11 * MIN;
    const r = await rufe('POST', '/api/konto/api-schluessel', { name: 'Home Assistant', recht: 'betrieb' });
    assert.equal(r.statusCode, 403);
    assert.deepEqual(r.json().details, { frisch: true, handlung: 'api-schluessel' });
    assert.equal((await rufe('POST', '/api/konto/verwaltung/bestaetigen', { passwort: PW })).statusCode, 200);
    const neu = await rufe('POST', '/api/konto/api-schluessel', { name: 'Home Assistant', recht: 'betrieb' });
    assert.equal(neu.statusCode, 201, neu.body);
    assert.equal(mails.length, 1);
    assert.match(mails[0].text, /„Home Assistant“ \(Betriebszustand\)/);
  });

  it('liefert Version, Pakete, Sicherung und Warnungen – ohne freien Text, mit ETag und 304', async () => {
    const s = (await schluessel.lege(lena, { name: 'HA', recht: 'betrieb' })).schluessel;
    const r = await mitSchluessel(s);
    assert.equal(r.statusCode, 200, r.body);
    const z = r.json();
    assert.deepEqual(Object.keys(z).sort(), ['ablago', 'pakete', 'sicherung', 'warnungen']);
    assert.match(z.ablago.version, /^\d+\.\d+\.\d+/);
    assert.ok(Array.isArray(z.pakete));
    for (const p of z.pakete) assert.deepEqual(Object.keys(p).sort(), ['id', 'katalog', 'name', 'version']);
    assert.deepEqual(Object.keys(z.warnungen).sort(), ['codes', 'hinweis', 'kritisch', 'warnung']);
    // Ohne E-Mail-Versand meldet die Übersicht „mail“ – hier als Code, ohne Text.
    assert.ok(
      z.warnungen.codes.some((c: { code: string }) => c.code === 'mail'),
      r.body,
    );
    for (const c of z.warnungen.codes) {
      assert.match(c.code, /^[a-z0-9._-]+(:[a-z]+)?$/);
      assert.ok(['kritisch', 'warnung', 'hinweis'].includes(c.stufe));
    }
    assert.ok(!/@|example\.org|Lena|Markus/.test(r.body), `kein freier Text: ${r.body}`);
    assert.equal(r.headers['cache-control'], 'private, no-cache');
    const etag = String(r.headers.etag);
    const nochmal = await mitSchluessel(s, undefined, { 'if-none-match': etag });
    assert.equal(nochmal.statusCode, 304);
    assert.equal(nochmal.body, '');
  });

  it('der Schlüssel erreicht nichts anderes; andere Schlüssel nicht den Betriebszustand', async () => {
    const s = (await schluessel.lege(lena, { name: 'HA', recht: 'betrieb' })).schluessel;
    for (const [method, url] of [
      ['GET', '/api/v1/ich'],
      ['GET', '/api/v1/ich/zaehler'],
      ['GET', '/api/v1/typen'],
      ['GET', '/api/v1/aufgaben'],
      ['POST', '/api/v1/post'],
      ['GET', '/api/betrieb/zustand'],
      ['GET', '/api/werkbank/uebersicht'],
      ['GET', '/api/konto/api-schluessel'],
      ['GET', '/api/sichten'],
    ]) {
      const r = await mitSchluessel(s, url, {}, method);
      assert.equal(r.statusCode, 403, `${method} ${url}`);
      assert.match(r.json().fehler, /nur den Betriebszustand/, `${method} ${url}`);
    }
    const lesen = (await schluessel.lege(lena, { name: 'Skript', recht: 'lesen' })).schluessel;
    const r = await mitSchluessel(lesen);
    assert.equal(r.statusCode, 403);
    assert.match(r.json().fehler, /nur mit einem Schlüssel der Stufe „Betriebszustand“/);
    const zaehler = (await schluessel.lege(lena, { name: 'Tablet', recht: 'zaehler' })).schluessel;
    assert.equal((await mitSchluessel(zaehler)).statusCode, 403);
  });

  it('in der eigenen Sitzung für alle, die verwalten', async () => {
    assert.equal((await rufe('GET', '/api/betrieb/zustand')).statusCode, 200);
    assert.equal((await rufe('GET', '/api/v1/betrieb/zustand')).statusCode, 200);
    assert.equal((await app.inject({ method: 'GET', url: '/api/v1/betrieb/zustand' })).statusCode, 401);
  });

  it('Bereiche gelten bei jeder Abfrage neu; ohne Verwaltungsrecht 403', async () => {
    markus = await konten.setzeVerwaltung(lena, markus.id, ['pakete']);
    const s = (await schluessel.lege(markus, { name: 'HA', recht: 'betrieb' })).schluessel;
    const nurPakete = (await mitSchluessel(s)).json();
    assert.ok(Array.isArray(nurPakete.pakete), 'Bereich Pakete');
    assert.equal(nurPakete.sicherung, null, 'ohne Bereich Sicherung');
    assert.ok(!nurPakete.warnungen.codes.some((c: { code: string }) => c.code === 'mail'), 'E-Mail-Versand gehört nicht zu Pakete');
    markus = await konten.setzeVerwaltung(lena, markus.id, ['sicherung']);
    const nurSicherung = (await mitSchluessel(s)).json();
    assert.equal(nurSicherung.pakete, null);
    markus = await konten.setzeVerwaltung(lena, markus.id, []);
    const ohne = await mitSchluessel(s);
    assert.equal(ohne.statusCode, 403);
    assert.match(ohne.json().fehler, /verwaltet nichts/);
    // Der Schlüssel ist damit weg: Bekommt Markus das Recht zurück, gilt er nicht von selbst wieder.
    markus = await konten.setzeVerwaltung(lena, markus.id, ['pakete']);
    assert.equal((await mitSchluessel(s)).statusCode, 401);
    markus = await konten.setzeVerwaltung(lena, markus.id, []);
  });

  it('entzieht die Verwaltung das Recht über die Oberfläche, sind die Schlüssel sofort gelöscht', async () => {
    markus = await konten.setzeVerwaltung(lena, markus.id, ['sicherung']);
    await schluessel.lege(markus, { name: 'HA', recht: 'betrieb' });
    const anzeige = await schluessel.lege(markus, { name: 'Anzeige', recht: 'zaehler' });
    assert.equal((await rufe('POST', '/api/konto/verwaltung', {})).statusCode, 200);
    assert.equal((await rufe('POST', '/api/konto/verwaltung/bestaetigen', { passwort: PW })).statusCode, 200);
    const r = await rufe('PUT', `/api/benutzer/${markus.id}/verwaltung`, { verwaltung: [] });
    assert.equal(r.statusCode, 200, r.body);
    const uebrig = await schluessel.liste(markus);
    assert.ok(!uebrig.some((x) => x.recht === 'betrieb'), 'Schlüssel „Betriebszustand“ gelöscht');
    assert.ok(
      uebrig.some((x) => x.id === anzeige.id),
      'andere Schlüssel bleiben',
    );
  });

  it('Katalog-Adresse ohne Zugangsmerkmal', () => {
    assert.equal(katalogOhneZugang('https://katalog.example.org/k.json?token=geheim#x'), 'https://katalog.example.org/k.json');
    assert.equal(katalogOhneZugang('https://lena:geheim@katalog.example.org/k.json'), 'https://katalog.example.org/k.json');
    assert.equal(katalogOhneZugang('file:///etc/passwd'), null);
    assert.equal(katalogOhneZugang('kaputt'), null);
  });
});
