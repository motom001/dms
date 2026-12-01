/**
 * Einladungs- und Passwort-Link als QR-Code (#1478): Ein als QR-Code gezeigter Link gilt höchstens 1 Stunde, ein neuer
 * macht den alten ungültig. Für ein bestehendes Konto nur mit frischer Anmeldung und mit Mail an die Person (ohne den
 * Link). Im Protokoll steht, wer ihn gezeigt hat und für wen – nie der Link. Über HTTP (Fastify inject).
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
import { hasheSchluessel } from '../src/anmeldung/passwort';
import { protokoll } from '../src/protokoll/protokoll';
import type { Mailer } from '../src/mail/mail';

const PW = 'ein-langes-passwort';
const MIN = 60_000;
const STUNDE = 60 * MIN;
const schluesselAus = (link: string) => link.split('/passwort/')[1];

async function aufbau() {
  const repo = speicherKontoRepo();
  const mails: Array<{ an: string; betreff: string; text: string }> = [];
  // Mailversand erst nach dem Anlegen: Ohne Mailer zeigt Ablago den Link an – nur dann gibt es den QR-Code.
  let mailer: Mailer | null = null;
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(repo, () => mailer, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: PW });
  const j = await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id);
  await konten.passwortSetzen({ schluessel: schluesselAus(j.link!), passwort: PW });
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
  const an = await app.inject({
    method: 'POST',
    url: '/api/konto/anmelden',
    payload: { email: 'lena@example.org', passwort: PW },
    headers: kopf,
  });
  assert.equal(an.statusCode, 200, an.body);
  const cookie = ([] as string[]).concat(an.headers['set-cookie'] as string | string[])[0].split(';')[0];
  const rufe = (method: 'GET' | 'POST', url: string, payload?: unknown, mehr: Record<string, string> = {}) =>
    app.inject({ method, url, ...(payload === undefined ? {} : { payload: payload as object }), headers: { ...kopf, cookie, ...mehr } });
  assert.equal((await rufe('POST', '/api/konto/verwaltung', {})).statusCode, 200);
  /** Verwaltungsmodus läuft weiter, die Anmeldung ist aber nicht mehr frisch (#819). */
  const nichtMehrFrisch = async () => {
    jetzt.t += 6 * MIN;
    await rufe('GET', '/api/werkbank/uebersicht', undefined, { 'x-dms-aktiv': '1' });
    jetzt.t += 5 * MIN;
  };
  const mailAn = () => {
    mailer = { sende: async (an: string, betreff: string, text: string) => void mails.push({ an, betreff, text }) };
  };
  return { app, repo, konten, rufe, nichtMehrFrisch, mailAn, mails, lena: lena.id, jonas: j.benutzer.id };
}

describe('Link als QR-Code (#1478)', () => {
  it('Einladung: ohne frische Anmeldung, gilt danach höchstens 1 Stunde statt 7 Tage, keine Mail', async () => {
    const x = await aufbau();
    try {
      const neu = await x.konten.legeBenutzerAn({ email: 'petra@example.org', name: 'Petra' }, x.lena);
      const hash = hasheSchluessel(schluesselAus(neu.link!));
      assert.ok((await x.repo.holeLink(hash))!.ablauf.getTime() > Date.now() + 24 * STUNDE, 'Einladung gilt zuerst Tage');
      await x.nichtMehrFrisch();
      x.mailAn();
      const r = await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link/qr`);
      assert.ok(r.statusCode < 400, r.body);
      const ablauf = (await x.repo.holeLink(hash))!.ablauf.getTime();
      assert.ok(ablauf <= Date.now() + STUNDE, 'höchstens 1 Stunde');
      assert.ok(ablauf > Date.now() + 50 * MIN, 'aber knapp 1 Stunde');
      assert.equal(x.mails.length, 0, 'keine Mail bei einer Einladung');
    } finally {
      await x.app.close();
    }
  });

  it('Passwort-Link für ein bestehendes Konto: nur mit frischer Anmeldung, dann Mail an die Person ohne Link', async () => {
    const x = await aufbau();
    try {
      const l = await x.rufe('POST', `/api/benutzer/${x.jonas}/link`);
      assert.equal(l.statusCode, 200, l.body);
      const link = (l.json() as { link: string }).link;
      assert.ok(link, 'ohne Mailversand wird der Link angezeigt');
      await x.nichtMehrFrisch();
      x.mailAn();
      const ohne = await x.rufe('POST', `/api/benutzer/${x.jonas}/link/qr`);
      assert.equal(ohne.statusCode, 403);
      assert.equal((ohne.json() as { details?: { frisch?: boolean } }).details?.frisch, true);
      assert.equal(x.mails.length, 0, 'ohne frische Anmeldung keine Mail');
      assert.equal((await x.rufe('POST', '/api/konto/verwaltung/bestaetigen', { passwort: PW })).statusCode, 200);
      const mit = await x.rufe('POST', `/api/benutzer/${x.jonas}/link/qr`);
      assert.ok(mit.statusCode < 400, mit.body);
      assert.equal(x.mails.length, 1);
      assert.equal(x.mails[0].an, 'jonas@example.org');
      assert.match(x.mails[0].text, /QR-Code/);
      assert.ok(!x.mails[0].text.includes(schluesselAus(link)), 'die Mail enthält den Link nicht');
      assert.ok((await x.repo.holeLink(hasheSchluessel(schluesselAus(link))))!.ablauf.getTime() <= Date.now() + STUNDE);
    } finally {
      await x.app.close();
    }
  });

  it('ein neuer Link macht den alten ungültig; für einen ungültigen gibt es keinen QR-Code', async () => {
    const x = await aufbau();
    try {
      const neu = await x.konten.legeBenutzerAn({ email: 'petra@example.org', name: 'Petra' }, x.lena);
      const alt = schluesselAus(neu.link!);
      const zweiter = schluesselAus((await x.konten.neuerLink(neu.benutzer.id)).link!);
      assert.equal(await x.repo.holeLink(hasheSchluessel(alt)), undefined, 'der alte Link gilt nicht mehr');
      assert.ok(await x.repo.holeLink(hasheSchluessel(zweiter)));
      await x.konten.passwortSetzen({ schluessel: zweiter, passwort: PW });
      // Benutzt: Es gibt keinen gültigen Link mehr – und Petra hat jetzt ein Passwort, also frisch bestätigen.
      assert.equal((await x.rufe('POST', '/api/konto/verwaltung/bestaetigen', { passwort: PW })).statusCode, 200);
      assert.equal((await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link/qr`)).statusCode, 410);
    } finally {
      await x.app.close();
    }
  });

  it('Protokoll: wer ihn gezeigt hat und für wen, ohne den Link', async () => {
    const x = await aufbau();
    try {
      const neu = await x.konten.legeBenutzerAn({ email: 'petra@example.org', name: 'Petra' }, x.lena);
      const schluessel = schluesselAus(neu.link!);
      const vorher = protokoll.letzteNr;
      assert.ok((await x.rufe('POST', `/api/benutzer/${neu.benutzer.id}/link/qr`)).statusCode < 400);
      const e = protokoll.eintraege({ seit: vorher, stufe: 'info' }).filter((z) => /QR-Code/.test(z.text));
      assert.equal(e.length, 1);
      assert.equal(e[0].text, 'Einladungs-/Passwort-Link als QR-Code gezeigt');
      assert.equal(e[0].daten?.von, 'lena@example.org');
      assert.equal(e[0].daten?.fuer, 'petra@example.org');
      const alles = JSON.stringify(protokoll.eintraege({ seit: vorher, stufe: 'trace' }));
      assert.ok(!alles.includes(schluessel), 'der Link steht nicht im Protokoll');
      assert.ok(!alles.includes('/passwort/'), 'kein Link im Protokoll');
    } finally {
      await x.app.close();
    }
  });
});
