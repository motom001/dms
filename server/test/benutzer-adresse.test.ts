/**
 * Benutzer-Adresse (#2164): Ein Paket darf für einen Benutzer nur zu der Adresse ins Netz, die er selbst eingetragen hat
 * (Host mit Port, Hosts derselben registrierbaren Domain), nur https und nur öffentlich – ins Heimnetz nur zu Hosts,
 * die der Admin freigegeben hat.
 */
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { pruefeBenutzerAdresse, siehtNachHeimnetzAus } from '../../shared/src/benutzereinstellungen';
import { oeffentlicheEndung, registrierbareDomain } from '../src/grundlagen/public-suffix';
import { AdresseGesperrt } from '../src/grundlagen/netzadressen';
import { benutzerZiel } from '../src/laeufer/benutzer-netz';
import { heimnetzNetz, oeffentlichesNetz } from '../src/laeufer/netz-agent';
import { netzWeg } from '../src/laeufer/prozess';
import { netzText } from '../src/laeufer/verwaltung-hilfen';

let server: Server;
let port = 0;
before(async () => {
  server = createServer((_q, r) => r.end('INTERN'));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  port = (server.address() as { port: number }).port;
});
after(() => server.close());

const aufloesenNach = (ips: string[]) => (_h: string, cb: (e: Error | null, a: Array<{ address: string; family: number }>) => void) =>
  cb(
    null,
    ips.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
  );

describe('Public Suffix List (eingebaute Kopie, #2164)', () => {
  it('registrierbare Domain nach den Regeln von publicsuffix.org', () => {
    assert.equal(registrierbareDomain('p42-caldav.icloud.com'), 'icloud.com');
    assert.equal(registrierbareDomain('caldav.icloud.com.'), 'icloud.com', 'Punkt am Ende');
    assert.equal(registrierbareDomain('cloud.example.co.uk'), 'example.co.uk');
    assert.equal(registrierbareDomain('CLOUD.Example.DE'), 'example.de');
    assert.equal(registrierbareDomain('a.b.c.example.org'), 'example.org');
    assert.equal(registrierbareDomain('www.ck'), 'www.ck', 'Ausnahme !www.ck');
    assert.equal(registrierbareDomain('foo.bar.ck'), 'foo.bar.ck', 'Stern *.ck');
    assert.equal(registrierbareDomain('city.kawasaki.jp'), 'city.kawasaki.jp', 'Ausnahme unter *.kawasaki.jp');
    assert.equal(registrierbareDomain('kalender.xn--mgbaam7a8h'), 'kalender.xn--mgbaam7a8h', 'Endung in Punycode');
  });

  it('keine Domain: IP-Adressen, Endungen selbst, private Endungen (github.io, duckdns.org)', () => {
    for (const h of ['co.uk', 'com', '1.2.3.4', '[::1]', '::1', '', 'a..b', 'nutzer.github.io', 'meinhaus.duckdns.org', 'github.io'])
      assert.equal(registrierbareDomain(h), null, h);
    assert.equal(oeffentlicheEndung('nutzer.github.io')?.art, 'privat');
    assert.equal(oeffentlicheEndung('icloud.com')?.art, 'icann');
    assert.equal(oeffentlicheEndung('etwas.unbekannt')?.endung, 'unbekannt', 'ohne Regel: letzte Stelle');
  });
});

describe('Benutzer-Adresse im Läufer (#2164)', () => {
  const A = 'https://caldav.icloud.com/123/calendars/';
  it('Host mit Port genau, sonst dieselbe registrierbare Domain mit demselben Port', () => {
    assert.equal(benutzerZiel('https://caldav.icloud.com/.well-known/caldav', A), 'genau', 'Wurzel, nicht nur der Pfad darunter');
    assert.equal(benutzerZiel('https://caldav.icloud.com:443/x', A), 'genau');
    assert.equal(benutzerZiel('https://p42-caldav.icloud.com/123/', A), 'domain');
    assert.equal(benutzerZiel('https://p42-caldav.icloud.com:8443/', A), null, 'anderer Port');
    assert.equal(benutzerZiel('https://evil.example.org/', A), null, 'andere Domain');
    assert.equal(benutzerZiel('https://icloud.com.evil.example.org/', A), null);
    assert.equal(benutzerZiel('http://caldav.icloud.com/', A), null, 'nur https');
    assert.equal(benutzerZiel('https://user:pw@caldav.icloud.com/', A), null, 'keine Zugangsdaten');
    assert.equal(benutzerZiel('https://caldav.icloud.com/a/..%2Fb', A), null, 'kodierte Schrägstriche');
    assert.equal(benutzerZiel('https://caldav.icloud.com/', null), null, 'nicht verbunden');
    assert.equal(benutzerZiel('https://caldav.icloud.com/', 'http://caldav.icloud.com/'), null, 'Adresse ohne https');
  });

  it('private Endungen und IP-Adressen bekommen keine Erweiterung auf die Domain', () => {
    assert.equal(benutzerZiel('https://anna.github.io/', 'https://anna.github.io/kal/'), 'genau');
    assert.equal(benutzerZiel('https://ben.github.io/', 'https://anna.github.io/kal/'), null);
    assert.equal(benutzerZiel('https://x.meinhaus.duckdns.org/', 'https://meinhaus.duckdns.org/'), null);
    assert.equal(benutzerZiel('https://93.184.215.15/', 'https://93.184.215.14/'), null);
    assert.equal(benutzerZiel('https://[2606:4700::1]/', 'https://[2606:4700::2]/'), null);
  });

  const paket = {
    info: { id: 'kalender', version: '1.0.0', modul: new Uint8Array(), daten: [], netz: [], adressen: ['https://dienst.example.org'] },
  };
  const log = () => ({}) as never;
  const benutzer = (adresse: string | null, heimnetz = false) => ({ id: 'u-anna', adresse, heimnetz });

  it('Weg: öffentlich geprüft, Heimnetz nur für den freigegebenen Host, Dienst-Adressen nicht', async () => {
    const w = await netzWeg(paket, 'https://p42-caldav.icloud.com/x', log, 'GET', benutzer(A));
    assert.ok('dispatcher' in w && w.dispatcher === (await oeffentlichesNetz()));
    const h = await netzWeg(
      paket,
      'https://nextcloud.fritz.box/remote.php/dav',
      log,
      'GET',
      benutzer('https://nextcloud.fritz.box/', true),
    );
    assert.ok('dispatcher' in h && h.dispatcher === (await heimnetzNetz()), 'freigegebener Host darf ins Heimnetz');
    const d = await netzWeg(paket, 'https://fritz.box/', log, 'GET', benutzer('https://nextcloud.fritz.box/', true));
    assert.ok('dispatcher' in d && d.dispatcher === (await oeffentlichesNetz()), 'andere Hosts der Domain nur öffentlich');
    const n = await netzWeg(paket, 'https://dienst.example.org/x', log, 'GET', benutzer(A));
    assert.ok('antwort' in n && n.antwort.status === -2, 'Dienst-Adresse der Verwaltung gilt im Aufruf für einen Benutzer nicht');
    for (const ip of [
      'https://127.0.0.1/',
      'https://[::1]/',
      'https://[fd00::5]/',
      'https://[fe80::1]/',
      'https://[::ffff:10.0.0.1]/',
      'https://169.254.169.254/',
    ])
      assert.ok('antwort' in (await netzWeg(paket, ip, log, 'GET', benutzer(ip))), ip);
    assert.ok('dispatcher' in (await netzWeg(paket, 'https://dienst.example.org/x', log, 'GET')), 'ohne Benutzer wie bisher');
  });

  it('Name zeigt plötzlich aufs Heimnetz (Rebinding) → beim Verbinden gesperrt', async () => {
    for (const ips of [['127.0.0.1'], ['93.184.215.14', '192.168.1.5'], ['fd12::1'], ['::ffff:127.0.0.1']]) {
      const dispatcher = await oeffentlichesNetz(aufloesenNach(ips));
      const e = await fetch(`http://kalender.example.org:${port}/`, { dispatcher } as RequestInit).then(
        () => null,
        (x: unknown) => x as { cause?: unknown },
      );
      assert.ok(e?.cause instanceof AdresseGesperrt, ips.join());
    }
  });

  it('freigegebener Host im Heimnetz: erreichbar, Metadaten-Adressen weiter nie', async () => {
    const r = await fetch(`http://nextcloud.fritz.box:${port}/`, {
      dispatcher: await heimnetzNetz(aufloesenNach(['127.0.0.1'])),
    } as RequestInit);
    assert.equal(await r.text(), 'INTERN');
    const e = await fetch(`http://nextcloud.fritz.box:${port}/`, {
      dispatcher: await heimnetzNetz(aufloesenNach(['169.254.169.254'])),
    } as RequestInit).then(
      () => null,
      (x: unknown) => x as { cause?: unknown },
    );
    assert.ok(e?.cause instanceof AdresseGesperrt);
  });

  it('Protokoll: Benutzer-Id hinter dem Host, nie Pfad', () => {
    const e = {
      zeit: '',
      bis: '',
      methode: 'PUT',
      host: 'caldav.icloud.com',
      status: 201,
      anzahl: 2,
      hin: 10,
      zurueck: 0,
      benutzer: 'u-anna',
    };
    assert.match(netzText(e), /PUT caldav\.icloud\.com .*u-anna/);
    assert.doesNotMatch(netzText(e), /calendars/);
  });
});

describe('Benutzer-Adresse beim Speichern (#2164)', () => {
  it('nur https, ohne Zugangsdaten und kodierte Schrägstriche, nicht ins Heimnetz außer freigegeben', () => {
    assert.equal(pruefeBenutzerAdresse('https://caldav.icloud.com/123/'), null);
    for (const v of [
      'http://caldav.example.org/',
      'https://a:b@caldav.example.org/',
      'https://x.example.org/a%2Fb',
      'ftp://x.example.org/',
    ])
      assert.ok(pruefeBenutzerAdresse(v), v);
    for (const v of [
      'https://nextcloud.fritz.box/',
      'https://nas/',
      'https://192.168.178.2/',
      'https://[fd00::1]/',
      'https://router.local/',
    ])
      assert.match(String(pruefeBenutzerAdresse(v)), /Heimnetz/, v);
    assert.equal(pruefeBenutzerAdresse('https://nextcloud.fritz.box/remote.php/dav', ['nextcloud.fritz.box']), null);
    assert.equal(siehtNachHeimnetzAus('caldav.example.org'), false);
    assert.equal(siehtNachHeimnetzAus('100.64.1.1'), true);
  });
});
