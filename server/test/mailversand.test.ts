/**
 * E-Mail-Versand leicht einrichten (#813): Server aus der Adresse finden (Liste, DNS, Autoconfig, Thunderbird nur
 * auf Knopfdruck, Zeitlimit), verständliche Fehlermeldungen und Versand über OAuth mit der Anmeldung der Postfächer.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { createServer, TLSSocket } from 'node:tls';
import net from 'node:net';
import { absenderVorschlag, anbieterFuerAdresse, anbieterFuerMx, MAIL_ANBIETER } from '../../shared/src/mailanbieter';
import { Betrieb, mailFehler, speicherBetrieb, type transport } from '../src/einstellungen/betrieb';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { Einrichtung } from '../src/einrichtung/einrichtung';
import { Einrichtungscode } from '../src/einrichtung/einrichtungscode';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { AddressBlocked } from '@basis-app/packages/addresses';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { ausAutoconfig, sucheMailserver, type SucheDeps } from '../src/mail/mailsuche';
import { begruesstImap, bietetAbruf, bietetAnmeldung, holeOeffentlich, nimmtAnmeldung } from '../src/mail/mailsuche-netz';
import type { Abruf } from '../src/anmeldung/oidc';
import { endpunkte, PostfachOAuth, VERSAND_OAUTH_ID } from '../src/post/postfach-oauth';
import { speicherRepo } from '../src/repo/speicher';
import { POSTFACH_BINDUNG_COOKIE, routen, type Anfrage } from '../src/http/routen';
import { Tresor } from '../src/geheimnisse/tresor';
import { wieImModus } from './hilfen';

const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;

/** Nachgestelltes Netz: merkt sich jede Anfrage; was nicht vorgegeben ist, gibt es nicht. */
function netz(
  o: {
    srv?: Record<string, Array<{ name: string; port: number }>>;
    mx?: Record<string, string[]>;
    dateien?: Record<string, string>;
    /** Server, die Anmeldungen annehmen: „host:port“. */
    annahme?: string[];
    /** Antwort der Probe am gefundenen Server; Vorgabe: nimmt Anmeldungen an. */
    probe?: () => Promise<boolean>;
    haengt?: boolean;
  } = {},
) {
  const gefragt: string[] = [];
  const nie = new Promise<never>(() => {});
  const d: SucheDeps = {
    zeitMs: 200,
    srv: async (n) => {
      gefragt.push(`srv ${n}`);
      if (o.haengt) return nie;
      const l = o.srv?.[n];
      if (!l) throw Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' });
      return l.map((x) => ({ ...x, priority: 0, weight: 0 }));
    },
    mx: async (n) => {
      gefragt.push(`mx ${n}`);
      if (o.haengt) return nie;
      const l = o.mx?.[n];
      if (!l) throw new Error('ENODATA');
      return l.map((exchange, priority) => ({ exchange, priority }));
    },
    abruf: async (url, init) => {
      gefragt.push(`https ${url} ${init.redirect}`);
      if (o.haengt) return new Promise((_, nein) => init.signal.addEventListener('abort', () => nein(new Error('abgebrochen'))));
      const t = o.dateien?.[url.split('?')[0]];
      return { ok: t !== undefined, status: t !== undefined ? 200 : 404, text: async () => t ?? '' };
    },
    abrufHoster: async (url) => {
      gefragt.push(`hoster ${url}`);
      return o.haengt ? nie : (o.dateien?.[url.split('?')[0]] ?? null);
    },
    nimmtAnmeldung: async (host, port) => {
      gefragt.push(`smtp ${host}:${port}`);
      return o.haengt ? nie : !!o.annahme?.includes(`${host}:${port}`);
    },
    probeServer: async (host, port, verbindung) => {
      gefragt.push(`probe ${host}:${port} ${verbindung}`);
      return o.probe ? o.probe() : true;
    },
    bietetAbruf: async (host) => {
      gefragt.push(`imap ${host}`);
      return o.haengt ? nie : !!o.annahme?.includes(`${host}:993`);
    },
    probeAbruf: async (host, port, verbindung) => {
      gefragt.push(`imap-probe ${host}:${port} ${verbindung}`);
      return o.probe ? o.probe() : true;
    },
  };
  return { d, gefragt };
}

const XML = (
  host: string,
  port: number,
  art: string,
  user = '%EMAILADDRESS%',
) => `<?xml version="1.0"?><clientConfig version="1.1"><emailProvider id="example.org">
  <incomingServer type="imap"><hostname>imap.example.org</hostname><port>993</port><socketType>SSL</socketType></incomingServer>
  <outgoingServer type="smtp"><hostname>${host}</hostname><port>${port}</port><socketType>${art}</socketType><username>${user}</username><authentication>password-cleartext</authentication></outgoingServer>
</emailProvider></clientConfig>`;

/** Die Person hat zugestimmt (#2500). */
const JA = { nachfragen: true };

describe('Server aus der Adresse finden (#813)', () => {
  it('eingebaute Liste: GMX, WEB.DE, T-Online, Gmail, Outlook, iCloud, Posteo, mailbox.org – ohne jeden Netzaufruf', async () => {
    const { d, gefragt } = netz();
    for (const [adresse, host, port, verbindung] of [
      ['lena@gmx.de', 'mail.gmx.net', 587, 'starttls'],
      ['lena@web.de', 'smtp.web.de', 587, 'starttls'],
      ['lena@t-online.de', 'securesmtp.t-online.de', 465, 'ssl'],
      ['lena@gmail.com', 'smtp.gmail.com', 465, 'ssl'],
      ['lena@outlook.de', 'smtp-mail.outlook.com', 587, 'starttls'],
      ['lena@icloud.com', 'smtp.mail.me.com', 587, 'starttls'],
      ['lena@posteo.de', 'posteo.de', 587, 'starttls'],
      ['lena@mailbox.org', 'smtp.mailbox.org', 465, 'ssl'],
      ['Lena@GMX.NET', 'mail.gmx.net', 587, 'starttls'],
    ] as const) {
      const r = await sucheMailserver(adresse, JA, d);
      assert.deepEqual([r.fund?.host, r.fund?.port, r.fund?.verbindung, r.fund?.quelle], [host, port, verbindung, 'liste'], adresse);
      assert.deepEqual(r.gefragt, []);
    }
    assert.deepEqual(gefragt, []);
    // Auch der Knopf „Thunderbird“ fragt bei bekannten Anbietern niemanden.
    assert.equal((await sucheMailserver('lena@gmx.de', { thunderbird: true }, d)).fund?.quelle, 'liste');
    assert.deepEqual(gefragt, []);
  });

  it('Liste: Hinweise mit Link, OAuth bei Microsoft und Google, keine doppelten Domains', () => {
    assert.equal(anbieterFuerAdresse('lena@gmx.de')?.hinweise[0].text, 'werkbank.mail.hinweis.freischalten');
    assert.match(anbieterFuerAdresse('lena@gmail.com')!.hinweise[0].link!, /^https:\/\/support\.google\.com\//);
    assert.equal(anbieterFuerAdresse('lena@icloud.com')?.hinweise[0].text, 'werkbank.mail.hinweis.app-passwort');
    assert.equal(anbieterFuerAdresse('lena@hotmail.com')?.oauth, 'microsoft');
    assert.equal(anbieterFuerAdresse('lena@googlemail.com')?.oauth, 'google');
    assert.equal(anbieterFuerAdresse('lena@example.org'), null);
    const alle = MAIL_ANBIETER.flatMap((a) => a.domains);
    assert.equal(new Set(alle).size, alle.length);
    for (const a of MAIL_ANBIETER) for (const h of a.hinweise) if (h.link) assert.match(h.link, /^https:\/\//);
    assert.equal(anbieterFuerMx('mx00.ionos.de.')?.id, 'ionos');
    assert.equal(anbieterFuerMx('brandt-example-org.mail.protection.outlook.com')?.id, 'microsoft365');
    assert.equal(anbieterFuerMx('evil-ionos.de'), null);
  });

  it('Absender-Vorschlag: „Ablago – Name der Ablage <adresse>“', () => {
    assert.equal(absenderVorschlag('lena@example.org', 'Familie Becker'), 'Ablago – Familie Becker <lena@example.org>');
    assert.equal(absenderVorschlag(' lena@example.org ', ''), 'Ablago <lena@example.org>');
    assert.equal(absenderVorschlag('lena@example.org', 'A <b> "c"'), 'Ablago – A b c <lena@example.org>');
  });

  it('eigene Domain: SRV-Eintrag (RFC 8314 vor RFC 6186), nur die Domain geht hinaus', async () => {
    const { d, gefragt } = netz({
      srv: {
        '_submission._tcp.example.org': [{ name: 'smtp.example.org', port: 587 }],
        '_submissions._tcp.example.org': [{ name: 'smtps.example.org.', port: 465 }],
      },
    });
    const r = await sucheMailserver('lena.geheim@example.org', JA, d);
    assert.deepEqual(r.fund, {
      host: 'smtps.example.org',
      port: 465,
      verbindung: 'ssl',
      quelle: 'dns',
      anbieter: null,
      benutzer: 'adresse',
      bei: null,
    });
    assert.deepEqual(r.gefragt, ['DNS (example.org)']);
    assert.ok(
      gefragt.every((g) => !g.includes('lena')),
      gefragt.join(),
    );
    // „.“ heißt laut RFC 6186: kein Dienst.
    const n2 = netz({ srv: { '_submission._tcp.example.org': [{ name: '.', port: 0 }] } });
    assert.equal((await sucheMailserver('lena@example.org', JA, n2.d)).fund?.quelle ?? null, null);
  });

  it('eigene Domain bei IONOS, Strato, Microsoft 365: am MX-Eintrag erkannt', async () => {
    const { d } = netz({
      mx: {
        'example.org': ['mx01.ionos.de', 'mx00.ionos.de'],
        'example.com': ['smtpin.rzone.de'],
        'example.net': ['example-net.mail.protection.outlook.com'],
      },
    });
    assert.deepEqual((await sucheMailserver('lena@example.org', JA, d)).fund, {
      host: 'smtp.ionos.de',
      port: 587,
      verbindung: 'starttls',
      quelle: 'mx',
      anbieter: 'ionos',
      benutzer: 'adresse',
      bei: null,
    });
    assert.equal((await sucheMailserver('lena@example.com', JA, d)).fund?.host, 'smtp.strato.de');
    const m365 = (await sucheMailserver('brandt@example.net', JA, d)).fund!;
    assert.deepEqual([m365.host, m365.anbieter], ['smtp.office365.com', 'microsoft365']);
  });

  it('Autoconfig des eigenen Anbieters: ohne Adresse in der Anfrage, ohne Weiterleitung', async () => {
    const { d, gefragt } = netz({
      dateien: {
        'https://example.org/.well-known/autoconfig/mail/config-v1.1.xml': XML('smtp.example.org', 587, 'STARTTLS', '%EMAILLOCALPART%'),
      },
    });
    const r = await sucheMailserver('lena@example.org', JA, d);
    assert.deepEqual(r.fund, {
      host: 'smtp.example.org',
      port: 587,
      verbindung: 'starttls',
      quelle: 'autoconfig',
      anbieter: null,
      benutzer: 'lokalteil',
      bei: null,
    });
    assert.deepEqual(r.gefragt, ['DNS (example.org)', 'autoconfig.example.org', 'example.org']);
    const https = gefragt.filter((g) => g.startsWith('https'));
    assert.deepEqual(https, [
      'https https://autoconfig.example.org/mail/config-v1.1.xml?emailaddress=mail%40example.org error',
      'https https://example.org/.well-known/autoconfig/mail/config-v1.1.xml?emailaddress=mail%40example.org error',
    ]);
    assert.ok(!gefragt.some((g) => g.includes('thunderbird')));
  });

  it('Autoconfig: SSL/TLS bevorzugt, unverschlüsselt und ungültige Namen nicht', () => {
    const zwei = XML('smtp.example.org', 587, 'STARTTLS').replace(
      '</emailProvider>',
      `<outgoingServer type="smtp"><hostname>smtp.example.org</hostname><port>465</port><socketType>SSL</socketType></outgoingServer></emailProvider>`,
    );
    assert.deepEqual(ausAutoconfig(zwei), { host: 'smtp.example.org', port: 465, verbindung: 'ssl', benutzer: 'adresse' });
    assert.equal(ausAutoconfig(XML('smtp.example.org', 25, 'plain')), null);
    assert.equal(ausAutoconfig(XML('smtp example;org', 465, 'SSL')), null);
    assert.equal(ausAutoconfig('kein xml'), null);
  });

  it('Thunderbird-Datenbank nur auf Knopfdruck, dann nur sie', async () => {
    const { d, gefragt } = netz({
      dateien: { 'https://autoconfig.thunderbird.net/v1.1/example.org': XML('mail.example.org', 465, 'SSL') },
    });
    const ohne = await sucheMailserver('lena@example.org', JA, d);
    assert.equal(ohne.fund, null);
    assert.ok(!gefragt.some((g) => g.includes('thunderbird')));
    gefragt.length = 0;
    const mit = await sucheMailserver('lena@example.org', { thunderbird: true }, d);
    assert.deepEqual([mit.fund?.host, mit.fund?.quelle], ['mail.example.org', 'thunderbird']);
    assert.deepEqual(mit.gefragt, ['autoconfig.thunderbird.net']);
    assert.deepEqual(gefragt, ['https https://autoconfig.thunderbird.net/v1.1/example.org follow']);
  });

  it('Zeitlimit: hängt DNS oder Server, kommt die Antwort trotzdem', async () => {
    const { d } = netz({ haengt: true });
    const start = Date.now();
    const r = await sucheMailserver('lena@example.org', JA, d);
    assert.equal(r.fund, null);
    assert.ok(Date.now() - start < 2000, `${Date.now() - start} ms`);
  });

  it('ungültige Adresse: 422', async () => {
    await assert.rejects(sucheMailserver('keine-adresse', {}, netz().d), status(422));
  });

  it('ohne Ja: niemand wird gefragt, auch kein DNS (#2500)', async () => {
    const { d, gefragt } = netz({ mx: { 'example.org': ['mx00.ionos.de'] } });
    assert.deepEqual(await sucheMailserver('lena@example.org', {}, d), { fund: null, domain: 'example.org', gefragt: [], frage: true });
    assert.deepEqual(gefragt, []);
  });

  it('kleiner Hoster: Autoconfig-Datei unter der Domain des MX, mit festem Namen statt der Adresse (#2500)', async () => {
    const { d, gefragt } = netz({
      mx: { 'example.org': ['mx2.hoster.example.net.', 'mx1.hoster.example.net'] },
      dateien: { 'https://autoconfig.example.net/mail/config-v1.1.xml': XML('mail.example.net', 465, 'SSL', 'mail') },
    });
    const r = await sucheMailserver('lena.geheim@example.org', JA, d);
    assert.deepEqual(r.fund, {
      host: 'mail.example.net',
      port: 465,
      verbindung: 'ssl',
      quelle: 'hoster',
      anbieter: null,
      benutzer: 'lokalteil',
      bei: 'example.net',
    });
    assert.deepEqual(r.gefragt.slice(-2), ['autoconfig.hoster.example.net', 'autoconfig.example.net']);
    assert.ok(gefragt.includes('hoster https://autoconfig.example.net/mail/config-v1.1.xml?emailaddress=mail%40example.org'));
    assert.ok(!gefragt.some((g) => g.includes('lena')), gefragt.join());
  });

  it('kleiner Hoster ohne Datei: der MX-Server selbst, wenn er Anmeldungen annimmt; 465 vor 587 (#2500)', async () => {
    const mx = { 'example.org': ['mx1.example.net'] };
    const beide = await sucheMailserver('lena@example.org', JA, netz({ mx, annahme: ['mx1.example.net:465', 'mx1.example.net:587'] }).d);
    assert.deepEqual(
      [beide.fund?.host, beide.fund?.port, beide.fund?.verbindung, beide.fund?.quelle, beide.fund?.bei],
      ['mx1.example.net', 465, 'ssl', 'mxserver', 'example.net'],
    );
    const nur587 = await sucheMailserver('lena@example.org', JA, netz({ mx, annahme: ['mx1.example.net:587'] }).d);
    assert.deepEqual([nur587.fund?.port, nur587.fund?.verbindung], [587, 'starttls']);
    // Nur Empfang: kein Vorschlag, aber Ablago sagt, wen es gefragt hat.
    const keiner = await sucheMailserver('lena@example.org', JA, netz({ mx }).d);
    assert.equal(keiner.fund, null);
    assert.equal(keiner.gefragt.at(-1), 'mx1.example.net');
  });

  it('nie eine öffentliche Endung fragen: der MX liegt direkt unter co.uk (#2500)', async () => {
    const { d, gefragt } = netz({ mx: { 'example.org': ['hoster.co.uk'] } });
    await sucheMailserver('lena@example.org', JA, d);
    assert.deepEqual(
      gefragt.filter((g) => g.startsWith('hoster ')),
      ['hoster https://autoconfig.hoster.co.uk/mail/config-v1.1.xml?emailaddress=mail%40example.org'],
    );
  });

  it('Thunderbird-Datenbank: sonst zur Domain des Hosters (#2500)', async () => {
    const { d } = netz({
      mx: { 'example.org': ['mx1.example.net'] },
      dateien: { 'https://autoconfig.thunderbird.net/v1.1/example.net': XML('smtp.example.net', 465, 'SSL') },
    });
    const r = await sucheMailserver('lena@example.org', { thunderbird: true }, d);
    assert.deepEqual([r.fund?.host, r.fund?.quelle, r.fund?.bei], ['smtp.example.net', 'thunderbird', 'example.net']);
  });

  it('fremde Server: Adressen im eigenen Netz sind gesperrt (#2500)', async () => {
    const heim = (_h: string, cb: (e: Error | null, a: Array<{ address: string; family: number }>) => void) =>
      cb(null, [{ address: '127.0.0.1', family: 4 }]);
    assert.equal(await holeOeffentlich('https://autoconfig.example.net/', AbortSignal.timeout(500), heim), null);
    assert.equal(await nimmtAnmeldung('mx1.example.net', 465, 'ssl', 500, heim), false);
    assert.equal(await bietetAbruf('mx1.example.net', 500, heim), false);
  });

  it('Probe am Server: nur mit Anmeldung, gültigem Zertifikat und passendem Namen; hinaus geht nur die Begrüßung (#2500)', async (t) => {
    const ordner = await mkdtemp(join(tmpdir(), 'mailprobe-'));
    const [key, cert] = [join(ordner, 'key.pem'), join(ordner, 'cert.pem')];
    const san = ['-subj', '/CN=mx1.example.net', '-addext', 'subjectAltName=DNS:mx1.example.net'];
    try {
      execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-keyout', key, '-out', cert, ...san], {
        stdio: 'ignore',
      });
    } catch {
      return t.skip('openssl fehlt');
    }
    const ca = await readFile(cert, 'utf8');
    const empfangen: string[] = [];
    let anmeldung = true;
    let begruessung = '220 mx1.example.net ESMTP';
    const server = createServer({ key: await readFile(key), cert: ca }, (s) => {
      s.on('error', () => {});
      s.write(`${begruessung}\r\n`);
      s.on('data', (b) => {
        const zeile = b.toString().trim();
        empfangen.push(zeile);
        if (zeile.startsWith('EHLO')) s.write(anmeldung ? '250-mx1.example.net\r\n250 AUTH PLAIN LOGIN\r\n' : '250 mx1.example.net\r\n');
        else s.end('221 Bye\r\n');
      });
    });
    server.on('tlsClientError', () => {});
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    try {
      const o = { host: 'mx1.example.net', port: (server.address() as AddressInfo).port, verbindung: 'ssl' as const, ms: 3000 };
      assert.equal(await bietetAnmeldung('127.0.0.1', { ...o, ca }), true, 'bietet Anmeldung an');
      assert.deepEqual(
        empfangen.filter((z) => z !== 'QUIT'),
        ['EHLO [127.0.0.1]'],
        'nichts außer der Begrüßung',
      );
      await assert.rejects(bietetAnmeldung('127.0.0.1', o), /certificate|self-signed/i, 'unbekanntes Zertifikat');
      await assert.rejects(bietetAnmeldung('127.0.0.1', { ...o, ca, host: 'mail.example.org' }), 'Zertifikat auf anderen Namen');
      anmeldung = false;
      assert.equal(await bietetAnmeldung('127.0.0.1', { ...o, ca }), false, 'reiner Empfangsserver');
      // Zum Abholen zählt die Begrüßung eines IMAP-Servers (#2495), nicht die eines Mailservers („220 …“).
      assert.equal(await begruesstImap('127.0.0.1', { ...o, ca }), false, 'kein IMAP-Server');
      begruessung = '* OK IMAP4rev1 bereit';
      assert.equal(await begruesstImap('127.0.0.1', { ...o, ca }), true, 'IMAP-Server');
      await assert.rejects(begruesstImap('127.0.0.1', o), /certificate|self-signed/i, 'IMAP-Server mit unbekanntem Zertifikat');
      await starttlsPruefen({ key: await readFile(key), cert: ca });
    } finally {
      server.close();
    }
  });
});

/** IMAP mit STARTTLS (#2535): erst die Begrüßung, dann der Wechsel; gesendet wird sonst nichts. */
async function starttlsPruefen(z: { key: Buffer; cert: string }) {
  const empfangen: string[] = [];
  let kann = true;
  const server = net.createServer((s) => {
    s.on('error', () => {});
    s.write('* OK IMAP4rev1 bereit\r\n');
    s.once('data', (b) => {
      empfangen.push(b.toString());
      if (!kann) return s.write('a1 BAD unbekannt\r\n');
      s.write('a1 OK los\r\n');
      new TLSSocket(s, { isServer: true, ...z }).on('error', () => {});
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  try {
    const o = { host: 'mx1.example.net', port: (server.address() as AddressInfo).port, verbindung: 'starttls' as const, ms: 3000 };
    assert.equal(await begruesstImap('127.0.0.1', { ...o, ca: z.cert }), true, 'STARTTLS');
    assert.deepEqual(empfangen, ['a1 STARTTLS\r\n']);
    await assert.rejects(begruesstImap('127.0.0.1', o), /certificate|self-signed/i, 'STARTTLS mit unbekanntem Zertifikat');
    kann = false;
    assert.equal(await begruesstImap('127.0.0.1', { ...o, ca: z.cert }), false, 'ohne STARTTLS');
  } finally {
    server.close();
  }
  await assert.rejects(
    begruesstImap('127.0.0.1', { host: 'mx1.example.net', port: 1, verbindung: 'starttls', ms: 3000 }),
    /ECONNREFUSED/,
    'Port zu',
  );
}

describe('Passwort vom Versand für ein Postfach (#2535)', () => {
  const m = { host: 'smtp.example.org', port: 465, verbindung: 'ssl', benutzer: 'lena@example.org', absender: 'Ablago <lena@example.org>' };
  const ziel = { server: 'imap.example.org', verschluesselung: 'ssl', benutzer: 'lena@example.org' };
  const betrieb = async (x: object = {}) => {
    const speicher = speicherBetrieb();
    await speicher.schreibe('mail', { ...m, aktiv: true, selbstsigniert: false, passwort: 'gespeichert', ...x });
    const b = new Betrieb(speicher, 'http://nas');
    await b.laden();
    return b;
  };

  it('nur dieselbe Adresse, derselbe Betreiber und verschlüsselt', async () => {
    const b = await betrieb();
    assert.equal(b.versandPasswort(ziel), 'gespeichert');
    assert.equal(b.versandPasswort({ ...ziel, benutzer: 'Lena@Example.org', verschluesselung: 'starttls' }), 'gespeichert');
    assert.equal(b.versandPasswort({ ...ziel, benutzer: 'lena' }), 'gespeichert', 'nur der Teil vor dem @');
    assert.equal(b.versandPasswort({ ...ziel, benutzer: 'ben@example.org' }), null, 'andere Adresse');
    assert.equal(b.versandPasswort({ ...ziel, benutzer: '' }), null);
    assert.equal(b.versandPasswort({ ...ziel, verschluesselung: 'keine' }), null, 'unverschlüsselt');
    for (const server of ['imap.example.net', 'example.org.example.net', '192.0.2.1', ''])
      assert.equal(b.versandPasswort({ ...ziel, server }), null, server);
  });

  it('bekannter Anbieter auch mit verschiedenen Servern; nie bei OAuth oder ohne Passwort', async () => {
    const icloud = await betrieb({ host: 'smtp.mail.me.com', benutzer: 'lena@icloud.com', absender: '' });
    assert.equal(icloud.versandPasswort({ ...ziel, server: 'imap.mail.me.com', benutzer: 'lena@icloud.com' }), 'gespeichert');
    assert.equal((await betrieb({ anmeldung: 'oauth', anbieter: 'google' })).versandPasswort(ziel), null);
    assert.equal((await betrieb({ passwort: '' })).versandPasswort(ziel), null);
  });
});

describe('Gefundenen Server gleich prüfen (#2532)', () => {
  const srv = { '_submissions._tcp.example.org': [{ name: 'smtp.example.org', port: 465 }] };
  const finde = async (o: Parameters<typeof netz>[0], e: object = { email: 'lena@example.org', nachfragen: true }) => {
    const { d, gefragt } = netz(o);
    const b = new Betrieb(speicherBetrieb(), 'http://nas', undefined, { suche: d });
    await b.laden();
    return { r: await b.findeServer(e), gefragt };
  };

  it('Fund aus dem Netz: antwortet, ohne Anmeldung oder die Ursache; hinaus gehen weder Adresse noch Passwort', async () => {
    const gut = await finde({ srv });
    assert.equal(gut.r.probe?.ok, true);
    assert.match(gut.r.probe!.meldung, /Port 465/);
    assert.equal(gut.gefragt.at(-1), 'probe smtp.example.org:465 ssl');
    assert.ok(!gut.gefragt.join().includes('lena'));

    const ohne = await finde({ srv, probe: async () => false });
    assert.equal(ohne.r.probe?.ok, false);
    assert.match(ohne.r.probe!.meldung, /keine Anmeldung/);

    const zu = await finde({
      srv,
      probe: async () => {
        throw Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' });
      },
    });
    assert.equal(zu.r.fund?.host, 'smtp.example.org', 'der Fund bleibt');
    assert.equal(zu.r.probe?.ok, false);
    assert.match(zu.r.probe!.meldung, /antwortet nicht/);
  });

  it('beim Abholen fragt die Probe den IMAP-Server (#2535)', async () => {
    const { d, gefragt } = netz({ srv: { '_imaps._tcp.example.org': [{ name: 'imap.example.org', port: 993 }] } });
    const b = new Betrieb(speicherBetrieb(), 'http://nas', undefined, { suche: d });
    const e = { email: 'lena@example.org', nachfragen: true };
    assert.match((await b.findeServer(e, 'imap')).probe!.meldung, /Port 993.*Abholen/);
    assert.equal(gefragt.at(-1), 'imap-probe imap.example.org:993 ssl');
    assert.ok(!gefragt.join().includes('lena'));
    d.probeAbruf = async () => {
      throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    };
    const { probe } = await b.findeServer(e, 'imap');
    assert.equal(probe?.ok, false);
    assert.match(probe!.meldung, /nicht erreichbar/);
  });

  it('keine Probe: eingebaute Liste, nichts gefunden, ohne Ja und bei Adressen im eigenen Netz', async () => {
    for (const [o, e] of [
      [{}, { email: 'lena@gmx.de', nachfragen: true }],
      [{}, undefined],
      [{ srv }, { email: 'lena@example.org' }],
    ] as const) {
      const { r, gefragt } = await finde(o, e);
      assert.equal(r.probe, undefined);
      assert.ok(!gefragt.some((g) => g.startsWith('probe')));
    }
    const heim = await finde({
      srv,
      probe: async () => {
        throw new AddressBlocked('smtp.example.org');
      },
    });
    assert.equal(heim.r.probe, undefined);
    assert.equal(heim.r.fund?.host, 'smtp.example.org');
  });

  it('Prüfen im Assistenten nimmt nie das gespeicherte Passwort', async () => {
    const benutzt: string[] = [];
    const speicher = speicherBetrieb();
    const m = { host: 'smtp.example.org', port: 465, verbindung: 'ssl', benutzer: 'lena@example.org', absender: '', selbstsigniert: false };
    await speicher.schreibe('mail', { ...m, aktiv: true, passwort: 'gespeichert' });
    const b = new Betrieb(speicher, 'http://nas', undefined, {
      transport: ((_m: unknown, passwort: string) => {
        benutzt.push(passwort);
        return { verify: async () => true, sendMail: async () => ({}) };
      }) as never,
    });
    await b.laden();
    benutzt.length = 0;
    await b.pruefeImAssistenten({ ...m, host: 'mail.example.net' });
    assert.equal((await b.pruefeImAssistenten({ ...m, passwort: 'eingegeben' })).ok, true);
    assert.deepEqual(benutzt, ['', 'eingegeben']);
  });
});

describe('Server zum Abholen aus der Adresse finden (#2495)', () => {
  const suche = (adresse: string, d: SucheDeps, o = JA) => sucheMailserver(adresse, o, d, 'imap');

  it('eingebaute Liste ohne Netzaufruf; eigene Domains am MX-Eintrag', async () => {
    const { d, gefragt } = netz();
    for (const [adresse, host] of [
      ['lena@gmx.de', 'imap.gmx.net'],
      ['lena@web.de', 'imap.web.de'],
      ['lena@t-online.de', 'secureimap.t-online.de'],
      ['lena@gmail.com', 'imap.gmail.com'],
      ['lena@icloud.com', 'imap.mail.me.com'],
      ['lena@posteo.de', 'posteo.de'],
      ['lena@mailbox.org', 'imap.mailbox.org'],
      ['lena@outlook.de', 'outlook.office365.com'],
    ]) {
      const { fund } = await suche(adresse, d, { nachfragen: false });
      assert.deepEqual([fund?.host, fund?.port, fund?.verbindung, fund?.quelle], [host, 993, 'ssl', 'liste'], adresse);
    }
    assert.deepEqual(gefragt, []);
    const eigene = netz({ mx: { 'example.org': ['mx00.ionos.de'], 'example.com': ['smtpin.rzone.de'] } }).d;
    assert.equal((await suche('lena@example.org', eigene)).fund?.host, 'imap.ionos.de');
    assert.equal((await suche('lena@example.com', eigene)).fund?.host, 'imap.strato.de');
  });

  it('jeder Anbieter mit Passwort nennt die Schritte dorthin; Microsoft kennt keines', () => {
    const ohne = MAIL_ANBIETER.filter((a) => !a.abholen).map((a) => a.id);
    assert.deepEqual(ohne, ['outlook', 'microsoft365']);
    for (const h of MAIL_ANBIETER.flatMap((a) => a.abholen ?? [])) if (h.link) assert.match(h.link, /^https:\/\//);
  });

  it('ohne Ja fragt Ablago niemanden; danach SRV, Autoconfig und zuletzt der MX-Server auf 993', async () => {
    const srv = netz({ srv: { '_imaps._tcp.example.org': [{ name: 'imap.example.org', port: 993 }] } });
    assert.equal((await suche('lena@example.org', srv.d, { nachfragen: false })).frage, true);
    assert.equal(srv.gefragt.length, 0);
    assert.equal((await suche('lena.geheim@example.org', srv.d)).fund?.host, 'imap.example.org');
    assert.ok(srv.gefragt.every((g) => !g.includes('lena') && !g.includes('submission')));

    const datei = netz({ dateien: { 'https://autoconfig.example.org/mail/config-v1.1.xml': XML('smtp.example.org', 465, 'SSL') } });
    const a = (await suche('lena@example.org', datei.d)).fund;
    assert.deepEqual([a?.host, a?.port, a?.quelle], ['imap.example.org', 993, 'autoconfig']);

    const mx = netz({ mx: { 'example.org': ['mx1.example.net'] }, annahme: ['mx1.example.net:993'] });
    const m = (await suche('lena@example.org', mx.d)).fund;
    assert.deepEqual([m?.host, m?.port, m?.quelle, m?.bei], ['mx1.example.net', 993, 'mxserver', 'example.net']);
    assert.ok(!mx.gefragt.some((g) => g.startsWith('smtp')));
  });
});

describe('Verständliche Fehlermeldungen beim Prüfen (#813)', () => {
  const f = (x: Record<string, unknown>) => mailFehler(Object.assign(new Error(String(x.message ?? '')), x));
  it('Ursache statt Server-Code, Antwort des Servers zum Nachlesen', () => {
    const p = f({ code: 'EAUTH', responseCode: 535, response: '535 Authentication credentials invalid' });
    assert.match(p.text, /^Passwort falsch oder App-Passwort nötig/);
    assert.equal(p.technisch, '535 Authentication credentials invalid');
    assert.match(
      f({ code: 'EAUTH', responseCode: 534, response: '534-5.7.9 Application-specific password required.' }).text,
      /App-Passwort/,
    );
    assert.match(
      f({
        code: 'EAUTH',
        responseCode: 535,
        response: '535 5.7.139 Authentication unsuccessful, SmtpClientAuthentication is disabled for the Tenant.',
      }).text,
      /Microsoft .*OAuth/,
    );
    assert.match(
      mailFehler(Object.assign(new Error('x'), { code: 'EAUTH', responseCode: 535 }), 'oauth').text,
      /OAuth abgelehnt.*SMTP\.Send/,
    );
    assert.match(
      f({ code: 'EENVELOPE', responseCode: 553, response: '553 5.7.1 Sender address rejected: not owned by user' }).text,
      /Absender/,
    );
    assert.match(
      f({ code: 'ESOCKET', message: 'C0:error:0A00010B:SSL routines:ssl3_get_record:wrong version number' }).text,
      /465 gehört zu SSL\/TLS/,
    );
    assert.match(f({ code: 'ESOCKET', message: 'self-signed certificate' }).text, /Zertifikat/);
    assert.match(f({ code: 'EDNS', message: 'getaddrinfo ENOTFOUND smtp.example.org' }).text, /gibt es nicht/);
    assert.match(f({ code: 'ETIMEDOUT', message: 'Connection timeout' }).text, /antwortet nicht/);
    assert.match(f({ code: 'ESOCKET', message: 'connect ECONNREFUSED 127.0.0.1:25' }).text, /Keine Verbindung/);
    assert.match(f({ message: 'etwas Unerwartetes' }).text, /Antwort steht darunter/);
    // Keine Zeilenumbrüche, begrenzte Länge.
    assert.ok(!f({ response: `a\r\nb${'x'.repeat(900)}` }).technisch.includes('\n'));
    assert.ok(f({ response: 'x'.repeat(900) }).technisch.length <= 500);
  });

  it('„Verbindung prüfen“ liefert Ursache und Antwort getrennt', async () => {
    const b = new Betrieb(speicherBetrieb(), 'http://nas', undefined, {
      transport: () =>
        ({
          verify: async () => {
            throw Object.assign(new Error('Invalid login'), { code: 'EAUTH', responseCode: 535, response: '535 Authentication failed' });
          },
          sendMail: async () => ({}),
        }) as never,
    });
    const p = await b.pruefeVerbindung({
      host: 'mail.gmx.net',
      port: 587,
      verbindung: 'starttls',
      benutzer: 'lena@gmx.de',
      passwort: 'falsch',
    });
    assert.equal(p.ok, false);
    assert.match(p.meldung, /^Passwort falsch oder App-Passwort nötig/);
    assert.equal(p.technisch, '535 Authentication failed');
  });
});

/** Nachgestellter Microsoft-Anbieter (wie in postfach-oauth.test.ts), merkt sich den Bereich. */
function microsoft() {
  const TOKEN = 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
  const codes = new Map<string, string>();
  const bereiche: string[] = [];
  let nr = 0;
  const antwort = (s: number, d: unknown) => ({ ok: s < 400, status: s, json: async () => d, text: async () => JSON.stringify(d) });
  const abruf: Abruf = async (url, init) => {
    const felder = Object.fromEntries(new URLSearchParams(init?.body ?? ''));
    if (url !== TOKEN) return antwort(404, {});
    if (felder.scope) bereiche.push(felder.scope);
    if (felder.grant_type === 'authorization_code' && codes.has(felder.code)) {
      codes.delete(felder.code);
      nr++;
      return antwort(200, { access_token: `zugriff-${nr}-GEHEIM`, refresh_token: `aktualisierung-${nr}-GEHEIM`, expires_in: 3600 });
    }
    if (felder.grant_type === 'refresh_token') {
      nr++;
      return antwort(200, { access_token: `zugriff-${nr}-GEHEIM`, expires_in: 3600 });
    }
    return antwort(400, { error: 'invalid_grant' });
  };
  const anmelden = (url: string) => {
    const u = new URL(url);
    const code = `code-${Math.random()}`;
    codes.set(code, u.searchParams.get('scope')!);
    return { code, state: u.searchParams.get('state')!, u };
  };
  return { abruf, anmelden, bereiche };
}

async function aufbau() {
  let jetzt = Date.parse('2026-11-04T10:00:00Z');
  const einstellungen = speicherEinstellungen();
  const tresor = new Tresor(einstellungen, join(await mkdtemp(join(tmpdir(), 'dms-a813-')), 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen(), tresor });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  const { benutzer: admin } = await konten.einrichten({ email: 'katrin@example.org', name: 'Katrin', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const ms = microsoft();
  const oauth = new PostfachOAuth({
    einstellungen,
    verschluessele: (k) => tresor.verschluessele(k),
    entschluessele: (w) => tresor.entschluessele(w),
    abruf: ms.abruf,
    jetzt: () => jetzt,
  });
  const versand: Array<{ host: string; zugriff?: string; passwort: string; an?: string }> = [];
  const tr: typeof transport = (m, passwort, zugriff) =>
    ({
      verify: async () => true,
      sendMail: async (x: { to?: string }) => {
        versand.push({ host: m.host, zugriff, passwort, an: x.to });
        return {};
      },
    }) as never;
  const betrieb = new Betrieb(speicherBetrieb(), 'https://dms.example.org', tresor, { transport: tr, suche: netz().d });
  await betrieb.laden();
  betrieb.verbindeOAuth(oauth);
  const tabelle = routen(d, konten, { postfachOAuth: oauth, betrieb });
  const ich = async () => (await konten.listeBenutzer()).find((b) => b.id === admin.id)!;
  const rufe = async (m: string, pfad: string, x: Partial<Anfrage> = {}) =>
    tabelle
      .find((t) => t.methode === m && t.pfad === pfad)!
      .handler({ body: {}, params: {}, query: {}, ip: '1', ...x, benutzer: wieImModus(await ich()) });
  await betrieb.speichereAdresse('https://dms.example.org');
  await rufe('PUT', '/api/werkbank/postfaecher-oauth/:anbieter', {
    params: { anbieter: 'microsoft' },
    body: { clientId: 'app-1', clientSecret: 'app-geheimnis', tenant: 'common' },
  });
  return {
    betrieb,
    oauth,
    ms,
    rufe,
    versand,
    einstellungen,
    weiter: (x: number) => {
      jetzt += x;
    },
  };
}

const M365 = {
  aktiv: true,
  anmeldung: 'oauth',
  anbieter: 'microsoft',
  host: 'smtp.office365.com',
  port: 587,
  verbindung: 'starttls',
  benutzer: 'brandt@example.org',
  absender: 'Ablago – Tischlerei Brandt <brandt@example.org>',
};

describe('Versand über OAuth (#813)', () => {
  it('Bereich zum Senden: Microsoft SMTP.Send, Google mail.google.com; „anderer Anbieter“ nicht', () => {
    assert.equal(
      endpunkte('microsoft', { clientId: 'x', clientSecret: '' }, 'versand').bereich,
      'https://outlook.office.com/SMTP.Send offline_access',
    );
    assert.equal(
      endpunkte('microsoft', { clientId: 'x', clientSecret: '' }).bereich,
      'https://outlook.office.com/IMAP.AccessAsUser.All offline_access',
    );
    assert.equal(endpunkte('google', { clientId: 'x', clientSecret: '' }, 'versand').bereich, 'https://mail.google.com/');
    assert.throws(
      () =>
        endpunkte('andere', { clientId: 'x', clientSecret: '', autorisierung: 'https://a', token: 'https://b', bereich: 'c' }, 'versand'),
      status(422),
    );
  });

  it('Token nur an den Server des Anbieters, nur verschlüsselt, Benutzer ist die Adresse', async () => {
    const { betrieb } = await aufbau();
    await assert.rejects(
      betrieb.speichereMail({ ...M365, host: 'smtp.example.org' }),
      (e) => e instanceof Fachfehler && /smtp\.office365\.com/.test(e.message),
    );
    await assert.rejects(betrieb.speichereMail({ ...M365, anbieter: 'google' }), status(422));
    await assert.rejects(betrieb.speichereMail({ ...M365, verbindung: 'keine' }), status(422));
    await assert.rejects(betrieb.speichereMail({ ...M365, benutzer: 'brandt' }), status(422));
    await assert.rejects(betrieb.speichereMail({ ...M365, anbieter: 'andere' }), status(422));
    const s = await betrieb.speichereMail({ ...M365, passwort: 'bleibt-nicht', selbstsigniert: true });
    assert.deepEqual(
      [s.mail.anmeldung, s.mail.anbieter, s.mail.passwortGesetzt, s.mail.selbstsigniert],
      ['oauth', 'microsoft', false, false],
    );
    assert.equal(s.oauth?.zustand, 'abgemeldet');
  });

  it('Anmeldung im Browser über dieselbe App und denselben Rückruf; zurück zu E-Mail und Adresse; Versand mit Token', async () => {
    const { betrieb, ms, rufe, versand } = await aufbau();
    // Vor dem Speichern gibt es keine Anmeldung.
    await assert.rejects(rufe('POST', '/api/werkbank/betrieb/mail/oauth/start'), status(409));
    await betrieb.speichereMail(M365);
    const s = await rufe('POST', '/api/werkbank/betrieb/mail/oauth/start');
    const bindung = /dms_postfach_bindung=([^;]*)/.exec(s.cookies![0])![1];
    const { code, state, u } = ms.anmelden((s.body as { url: string }).url);
    assert.equal(u.searchParams.get('scope'), 'https://outlook.office.com/SMTP.Send offline_access');
    assert.equal(u.searchParams.get('redirect_uri'), 'https://dms.example.org/api/oauth/postfach/rueckruf');
    assert.equal(u.searchParams.get('login_hint'), 'brandt@example.org');
    const r = await rufe('GET', '/api/oauth/postfach/rueckruf', {
      query: { code, state },
      cookieKopf: `${POSTFACH_BINDUNG_COOKIE}=${bindung}`,
    });
    assert.equal(r.weiterleiten, '/werkbank/betrieb?oauth=angemeldet');
    const st = await rufe('GET', '/api/werkbank/betrieb');
    assert.equal((st.body as Awaited<ReturnType<Betrieb['stand']>>).oauth?.zustand, 'ok');
    assert.ok(!JSON.stringify(st.body).includes('GEHEIM'));
    await betrieb.mailer()!.sende('petra@example.org', 'Hallo', 'Text');
    assert.deepEqual(versand.at(-1), { host: 'smtp.office365.com', zugriff: 'zugriff-1-GEHEIM', passwort: '', an: 'petra@example.org' });
    // Prüfen und Testmail gehen mit derselben Anmeldung.
    assert.equal((await betrieb.pruefeVerbindung(M365)).ok, true);
    assert.equal((await betrieb.sendeTestmail(M365, 'petra@example.org')).ok, true);
    // Mit ungespeichert anderem Konto kein Token.
    await assert.rejects(betrieb.pruefeVerbindung({ ...M365, benutzer: 'herr.oezdemir@example.org' }), status(409));
  });

  it('Token läuft ab → wird erneuert mit dem Bereich zum Senden', async () => {
    const { betrieb, ms, rufe, versand, weiter } = await aufbau();
    await betrieb.speichereMail(M365);
    const s = await rufe('POST', '/api/werkbank/betrieb/mail/oauth/start');
    const { code, state } = ms.anmelden((s.body as { url: string }).url);
    await rufe('GET', '/api/oauth/postfach/rueckruf', {
      query: { code, state },
      cookieKopf: `${POSTFACH_BINDUNG_COOKIE}=${/dms_postfach_bindung=([^;]*)/.exec(s.cookies![0])![1]}`,
    });
    weiter(2 * 3600_000);
    await betrieb.mailer()!.sende('petra@example.org', 'Hallo', 'Text');
    assert.equal(versand.at(-1)?.zugriff, 'zugriff-2-GEHEIM');
    assert.equal(ms.bereiche.at(-1), 'https://outlook.office.com/SMTP.Send offline_access');
  });

  it('Konto, Anbieter oder Anmeldeart geändert: Anmeldung entfernt', async () => {
    const { betrieb, ms, rufe, einstellungen } = await aufbau();
    await betrieb.speichereMail(M365);
    const s = await rufe('POST', '/api/werkbank/betrieb/mail/oauth/start');
    const { code, state } = ms.anmelden((s.body as { url: string }).url);
    await rufe('GET', '/api/oauth/postfach/rueckruf', {
      query: { code, state },
      cookieKopf: `${POSTFACH_BINDUNG_COOKIE}=${/dms_postfach_bindung=([^;]*)/.exec(s.cookies![0])![1]}`,
    });
    assert.ok(await einstellungen.lies(`postfach_oauth_${VERSAND_OAUTH_ID}`));
    await betrieb.speichereMail({ ...M365, benutzer: 'jonas@example.org' });
    assert.equal(await einstellungen.lies(`postfach_oauth_${VERSAND_OAUTH_ID}`), null);
    assert.equal((await betrieb.stand()).oauth?.zustand, 'abgemeldet');
    // Ohne Anmeldung scheitert der Versand mit einer klaren Meldung, nicht mit einem Server-Code.
    await assert.rejects(betrieb.mailer()!.sende('petra@example.org', 'x', 'y'), /nicht per OAuth angemeldet/);
  });

  it('neue App-Registrierung (anderer Mandant) meldet auch den Versand ab', async () => {
    const { betrieb, ms, rufe, einstellungen } = await aufbau();
    await betrieb.speichereMail(M365);
    const s = await rufe('POST', '/api/werkbank/betrieb/mail/oauth/start');
    const { code, state } = ms.anmelden((s.body as { url: string }).url);
    await rufe('GET', '/api/oauth/postfach/rueckruf', {
      query: { code, state },
      cookieKopf: `${POSTFACH_BINDUNG_COOKIE}=${/dms_postfach_bindung=([^;]*)/.exec(s.cookies![0])![1]}`,
    });
    await rufe('PUT', '/api/werkbank/postfaecher-oauth/:anbieter', { params: { anbieter: 'microsoft' }, body: { tenant: 'example.org' } });
    assert.equal(await einstellungen.lies(`postfach_oauth_${VERSAND_OAUTH_ID}`), null);
  });

  it('Passwort-Anmeldung wie bisher; ältere Stände ohne „anmeldung“ gelten als Passwort', async () => {
    const speicher = speicherBetrieb();
    await speicher.schreibe('mail', {
      aktiv: true,
      host: 'smtp.example.org',
      port: 587,
      verbindung: 'starttls',
      benutzer: 'lena@example.org',
      passwort: 'alt',
      absender: '',
      selbstsigniert: false,
    });
    const versand: Array<{ passwort: string; zugriff?: string }> = [];
    const b = new Betrieb(speicher, 'http://nas', undefined, {
      transport: ((_m: unknown, passwort: string, zugriff?: string) => ({
        verify: async () => true,
        sendMail: async () => {
          versand.push({ passwort, zugriff });
          return {};
        },
      })) as never,
    });
    await b.laden();
    assert.equal(b.ansicht().mail.anmeldung, 'passwort');
    await b.mailer()!.sende('jonas@example.org', 'x', 'y');
    assert.deepEqual(versand, [{ passwort: 'alt', zugriff: undefined }]);
  });

  it('Routen: nur für Administratoren', async () => {
    const t = routen(new Dienst(speicherRepo(), speicherDateien()), new Konten(speicherKontoRepo(), null, 'http://nas'), {});
    for (const r of t.filter((x) => x.pfad.startsWith('/api/werkbank/betrieb/mail/'))) assert.equal(r.zugang, 'admin', r.pfad);
  });
});

describe('E-Mail-Versand im Einrichtungsassistenten (#813, #804)', () => {
  it('Server-Suche vor der Einrichtung nur mit gültigem Code; danach nur für den Administrator bei offenem Assistenten', async () => {
    const code = new Einrichtungscode(await mkdtemp(join(tmpdir(), 'dms-a803-')));
    const c = await code.bereitstellen();
    const d = new Dienst(speicherRepo(), speicherDateien());
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    const einrichtung = new Einrichtung({
      konten,
      code,
      einstellungen: speicherEinstellungen(),
      mandant: { name: async () => null, umbenennen: async () => {} },
      datenbank: () => ({ host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms' }),
    });
    const { d: suche, gefragt } = netz({ srv: { '_submissions._tcp.example.org': [{ name: 'smtp.example.org', port: 465 }] } });
    const betrieb = new Betrieb(speicherBetrieb(), 'http://nas', undefined, { suche });
    await betrieb.laden();
    const tabelle = routen(d, konten, { einrichtung, betrieb });
    const route = tabelle.find((r) => r.methode === 'POST' && r.pfad === '/api/einrichtung/mail/finden')!;
    assert.equal(route.zugang, 'offen');
    assert.equal(route.lesend, true);
    const rufe = (x: Partial<Anfrage>) =>
      route.handler({ body: { email: 'lena@example.org', nachfragen: true }, params: {}, query: {}, ip: '1', ...x });
    await assert.rejects(rufe({}), status(403));
    await assert.rejects(rufe({ einrichtungscode: 'AAAA-AAAA-AAAA' }), status(403));
    assert.deepEqual(gefragt, [], 'ohne Code fragt Ablago niemanden');
    const pruefen = tabelle.find((r) => r.methode === 'POST' && r.pfad === '/api/einrichtung/mail/pruefen')!;
    const eingabe = { host: 'smtp.example.org', port: 465, verbindung: 'ssl', benutzer: 'lena@example.org', passwort: 'x' };
    await assert.rejects(async () => pruefen.handler({ body: eingabe, params: {}, query: {}, ip: '1' }), status(403));
    const r = (await rufe({ einrichtungscode: c })).body as { fund: { host: string; port: number; quelle: string } | null };
    assert.deepEqual([r.fund?.host, r.fund?.port, r.fund?.quelle], ['smtp.example.org', 465, 'dns']);
    // Gespeichert ist dabei nichts (#804).
    assert.equal(betrieb.ansicht().mail.host, '');
    await einrichtung.einrichten(
      { mandant: 'Familie Becker', name: 'Lena', email: 'lena@example.org', passwort: 'ein-langes-passwort' },
      c,
      { ip: '1', geraet: '' },
    );
    await assert.rejects(rufe({ einrichtungscode: c }), status(409));
  });
});
