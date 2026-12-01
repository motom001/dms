/**
 * Passwort-Link für ein bestehendes Konto anzeigen: Zeigt Ablago den Link der Verwaltung an, statt ihn zu verschicken
 * (ohne Mailversand, ohne Adresse oder nach einem Mailfehler), nur mit frischer Anmeldung – sonst gilt kein Link. Die
 * Person sieht beim nächsten Anmelden einen Hinweis, bis sie ihn bestätigt. Verschickt per Mail oder als Einladung: wie
 * bisher ohne frische Anmeldung. Über HTTP (Fastify inject).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { Notfallcode } from '../src/notfall/notfallcode';
import { Wartung } from '../src/wartung/wartung';
import type { Mailer } from '../src/mail/mail';

const PW = 'ein-langes-passwort';
const MIN = 60_000;
const IN_EINEM_JAHR = () => new Date(Date.now() + 365 * 24 * 60 * MIN);

async function aufbau() {
  const repo = speicherKontoRepo();
  let mailer: Mailer | null = null;
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(repo, () => mailer, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: PW });
  const j = await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id);
  await konten.passwortSetzen({ schluessel: j.link!.split('/passwort/')[1], passwort: PW });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const { baueApp } = await import('../src/http/http');
  const { ApiSchluesselDienst, speicherApiSchluesselRepo } = await import('../src/anmeldung/apischluessel');
  const app = await baueApp(d, konten, {
    apiSchluessel: new ApiSchluesselDienst(speicherApiSchluesselRepo()),
    wartung: new Wartung(speicherEinstellungen(), konten),
    notfallcode: new Notfallcode({ konten, einstellungen: speicherEinstellungen(), mailer: () => null }),
  });
  const jetzt = { t: Date.now() };
  konten.uhr = () => jetzt.t;
  const kopf = { 'x-dms': '1' };
  const anmelden = async (email: string) => {
    const an = await app.inject({ method: 'POST', url: '/api/konto/anmelden', payload: { email, passwort: PW }, headers: kopf });
    assert.equal(an.statusCode, 200, an.body);
    return ([] as string[]).concat(an.headers['set-cookie'] as string | string[])[0].split(';')[0];
  };
  const cookie = await anmelden('lena@example.org');
  const rufe = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown, mehr: Record<string, string> = {}, c = cookie) =>
    app.inject({ method, url, ...(payload === undefined ? {} : { payload: payload as object }), headers: { ...kopf, cookie: c, ...mehr } });
  assert.equal((await rufe('POST', '/api/konto/verwaltung', {})).statusCode, 200);
  /** Verwaltungsmodus läuft weiter, die Anmeldung ist aber nicht mehr frisch (#819). */
  const nichtMehrFrisch = async () => {
    jetzt.t += 6 * MIN;
    await rufe('GET', '/api/werkbank/uebersicht', undefined, { 'x-dms-aktiv': '1' });
    jetzt.t += 5 * MIN;
  };
  const frisch = async () => assert.equal((await rufe('POST', '/api/konto/verwaltung/bestaetigen', { passwort: PW })).statusCode, 200);
  const setzeMailer = (m: Mailer | null) => {
    mailer = m;
  };
  /** Gibt es für die Person noch einen gültigen, unbenutzten Link? (kürzt nichts Wirksames: bis in einem Jahr) */
  const gueltigeLinks = (id: string) => repo.kuerzeLinksVon(id, IN_EINEM_JAHR());
  return { app, konten, repo, rufe, anmelden, nichtMehrFrisch, frisch, setzeMailer, gueltigeLinks, jonas: j.benutzer.id };
}

describe('Passwort-Link für ein bestehendes Konto anzeigen', () => {
  it('ohne Mailversand: nur mit frischer Anmeldung, vorher gilt kein Link; danach Hinweis an die Person', async () => {
    const x = await aufbau();
    try {
      await x.nichtMehrFrisch();
      const ohne = await x.rufe('POST', `/api/benutzer/${x.jonas}/link`);
      assert.equal(ohne.statusCode, 403);
      assert.equal((ohne.json() as { details?: { frisch?: boolean } }).details?.frisch, true);
      assert.ok(!ohne.body.includes('/passwort/'), 'kein Link in der Ablehnung');
      assert.equal(await x.gueltigeLinks(x.jonas), 0, 'ohne frische Anmeldung gilt kein Link');
      // Ein schon gültiger Link der Person bleibt, wenn die Anzeige an der frischen Anmeldung scheitert.
      await x.frisch();
      assert.equal((await x.rufe('POST', `/api/benutzer/${x.jonas}/link`)).statusCode, 200);
      await x.nichtMehrFrisch();
      assert.equal((await x.rufe('POST', `/api/benutzer/${x.jonas}/link`)).statusCode, 403);
      assert.equal(await x.gueltigeLinks(x.jonas), 1, 'der bisherige Link gilt weiter');
      await x.frisch();
      const mit = await x.rufe('POST', `/api/benutzer/${x.jonas}/link`);
      assert.equal(mit.statusCode, 200, mit.body);
      assert.match((mit.json() as { link: string }).link, /\/passwort\//);

      const jonas = await x.anmelden('jonas@example.org');
      const status = (await x.rufe('GET', '/api/konto/status', undefined, {}, jonas)).json() as {
        linkHinweise: Array<{ am: string; von: string }>;
      };
      assert.equal(status.linkHinweise.length, 2);
      assert.equal(status.linkHinweise[0].von, 'Lena');
      assert.equal((await x.rufe('POST', '/api/konto/hinweise/gesehen', undefined, {}, jonas)).statusCode, 204);
      const danach = (await x.rufe('GET', '/api/konto/status', undefined, {}, jonas)).json() as {
        linkHinweise: unknown[];
        linkVerlauf: Array<{ am: string; von: string }>;
      };
      assert.deepEqual(danach.linkHinweise, [], 'bestätigt: Hinweis beim Anmelden weg');
      assert.equal(danach.linkVerlauf.length, 2, 'unter Mein Konto → Sicherheit bleiben die Einträge');
      assert.equal(danach.linkVerlauf[1].von, 'Lena');
      // Den Verlauf schreibt nur Ablago: über die Einstellungen der Person lässt er sich weder löschen noch ändern.
      for (const schluessel of ['hinweis:passwort-links', 'Hinweis:passwort-links', 'hinweis%3Apasswort-links']) {
        const weg = await x.rufe('PUT', `/api/konto/einstellungen/${schluessel}`, { wert: null }, {}, jonas);
        assert.equal(weg.statusCode, 422, schluessel);
      }
      assert.equal((await x.konten.linkVerlauf(x.jonas)).length, 2, 'Verlauf bleibt');
    } finally {
      await x.app.close();
    }
  });

  it('per Mail verschickt: wie bisher ohne frische Anmeldung und ohne Hinweis', async () => {
    const x = await aufbau();
    try {
      x.setzeMailer({ sende: async () => {} });
      await x.nichtMehrFrisch();
      const r = await x.rufe('POST', `/api/benutzer/${x.jonas}/link`);
      assert.equal(r.statusCode, 200, r.body);
      assert.equal((r.json() as { mailVerschickt: boolean }).mailVerschickt, true);
      assert.deepEqual(await x.konten.linkHinweise(x.jonas), []);
    } finally {
      await x.app.close();
    }
  });

  it('Mail scheitert: ohne frische Anmeldung kein Link, der erzeugte gilt nicht mehr', async () => {
    const x = await aufbau();
    try {
      x.setzeMailer({
        sende: async () => {
          throw new Error('Mailserver nicht erreichbar');
        },
      });
      await x.nichtMehrFrisch();
      const r = await x.rufe('POST', `/api/benutzer/${x.jonas}/link`);
      assert.equal(r.statusCode, 403);
      assert.ok(!r.body.includes('/passwort/'));
      assert.equal(await x.gueltigeLinks(x.jonas), 0);
      assert.deepEqual(await x.konten.linkHinweise(x.jonas), []);
      await x.frisch();
      const mit = await x.rufe('POST', `/api/benutzer/${x.jonas}/link`);
      assert.equal(mit.statusCode, 200, mit.body);
      assert.ok((mit.json() as { link?: string; mailFehler?: string }).link);
      assert.equal((await x.konten.linkHinweise(x.jonas)).length, 1);
    } finally {
      await x.app.close();
    }
  });

  it('Konto ohne Passwort, aber schon benutzt (Passkey, Anbieter): wie ein Konto mit Passwort, auch als QR-Code', async () => {
    const x = await aufbau();
    try {
      const neu = await x.konten.legeBenutzerAn({ email: 'petra@example.org', name: 'Petra' }, null);
      await x.repo.notiereAnmeldung(neu.benutzer.id);
      await x.nichtMehrFrisch();
      const r = await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link`);
      assert.equal(r.statusCode, 403);
      assert.ok(!r.body.includes('/passwort/'));
      assert.equal(await x.gueltigeLinks(neu.benutzer.id), 1, 'die Einladung von vorhin gilt weiter');
      const qr = await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link/qr`);
      assert.equal(qr.statusCode, 403);
      await x.frisch();
      const mit = await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link`);
      assert.equal(mit.statusCode, 200, mit.body);
      assert.equal((await x.konten.linkHinweise(neu.benutzer.id)).length, 1);
    } finally {
      await x.app.close();
    }
  });

  it('Einladung (noch kein Passwort): wie bisher ohne frische Anmeldung, kein Hinweis', async () => {
    const x = await aufbau();
    try {
      const neu = await x.konten.legeBenutzerAn({ email: 'petra@example.org', name: 'Petra' }, null);
      await x.nichtMehrFrisch();
      const r = await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link`);
      assert.equal(r.statusCode, 200, r.body);
      assert.ok((r.json() as { link?: string }).link);
      assert.deepEqual(await x.konten.linkHinweise(neu.benutzer.id), []);
    } finally {
      await x.app.close();
    }
  });
});
