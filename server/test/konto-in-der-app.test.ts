/**
 * Mein Konto und geschützte PDFs in der iPhone-App (#2476): eigenes Profil, Profilbild und Entsperren über /api/v1, mit
 * dem Schlüssel des verbundenen iPhones. Namen und Adressen sind erfunden.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { IPHONE } from '../../shared/src/geraete';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../src/anmeldung/apischluessel';
import { speicherDateien } from '../src/dateien/dateispeicher';
import type { PdfEntsperren } from '../src/dateien/entsperren';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { baueApp } from '../src/http/http';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const echtesFastify = await import('fastify').then(
  (m) => typeof m.default === 'function',
  () => false,
);

interface App {
  inject(o: { method: string; url: string; headers?: Record<string, string>; payload?: unknown }): Promise<{
    statusCode: number;
    body: string;
    rawPayload: Buffer;
  }>;
  close(): Promise<unknown>;
}

/** Kleinstes PNG, das die Prüfung annimmt: ein Bildpunkt. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

describe('Mein Konto und geschützte PDFs in der App (#2476)', { skip: echtesFastify ? false : 'Fastify nicht installiert' }, () => {
  let app: App;
  let iphone = '';
  let eigener = '';
  let lena: { id: string };
  let dokument = '';
  const gemerkt: unknown[] = [];
  const ruf = (schluessel: string, method: string, url: string, payload?: unknown) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${schluessel}`,
        ...(Buffer.isBuffer(payload) ? { 'content-type': 'application/octet-stream' } : {}),
      },
      ...(payload === undefined ? {} : { payload }),
    });

  before(async () => {
    const dienst = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', dienst.systemtypen.benutzerspiegel());
    dienst.verbindeKonten(konten.papierkorbHaken());
    const { benutzer } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    lena = benutzer;
    const schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
    iphone = (await schluessel.fuerGeraet(benutzer, IPHONE)).schluessel;
    eigener = (await schluessel.lege(benutzer, { name: 'Skript', recht: 'schreiben' })).schluessel;
    // Ohne qpdf: Hier zählt nur, wer merken darf.
    dienst.geschuetztePdfs.verbindeEntsperren({
      mitPasswort: async (_d: unknown, _konto: string, _pw: unknown, merken: unknown) => {
        gemerkt.push(merken);
        return { pdfSchutz: null, gemerkt: !!merken };
      },
      stand: async () => null,
      neu: async () => 0,
    } as unknown as PdfEntsperren);
    const post = await dienst.eingangskanaele.postTyp();
    const m = await dienst.post.legePostAn({ betreff: 'Gehaltsabrechnung Oktober 2026' }, { id: lena.id, name: 'Lena' });
    const register = post.register.find((r) => r.art === 'dokumente')!.key;
    dokument = (
      await dienst.dokumente.ladeHoch(
        m.id,
        { register, name: 'abrechnung.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.7\n'),
        lena.id,
      )
    ).dokument.id;
    app = (await baueApp(dienst, konten, { apiSchluessel: schluessel, mandantName: async () => 'Familie Becker' })) as unknown as App;
  });
  after(async () => {
    await app?.close();
  });

  it('eigenes Profil lesen; über die API ändert sich nur der Name', async () => {
    const r = await ruf(iphone, 'GET', '/konto/profil');
    assert.equal(r.statusCode, 200, r.body);
    assert.deepEqual(JSON.parse(r.body), {
      id: lena.id,
      name: 'Lena',
      email: 'lena@example.org',
      ablage: 'Familie Becker',
      profilbild: { an: true, selbst: true, bild: null, quelle: null },
    });
    const neu = await ruf(iphone, 'PUT', '/konto/profil', { name: 'Lena Becker', entwicklermodus: true });
    assert.equal(neu.statusCode, 200, neu.body);
    assert.equal(JSON.parse(neu.body).name, 'Lena Becker');
    assert.ok(!JSON.parse(neu.body).entwicklermodus);
    assert.equal((await ruf(iphone, 'PUT', '/konto/profil', {})).statusCode, 422, 'nie ohne Namen');
  });

  it('eigenes Bild setzen, abrufen und entfernen', async () => {
    const r = await ruf(iphone, 'PUT', '/konto/profilbild', PNG);
    assert.equal(r.statusCode, 200, r.body);
    const { bild } = JSON.parse(r.body) as { bild: string };
    const b = await ruf(iphone, 'GET', `/profilbild/${lena.id}?v=${bild}`);
    assert.equal(b.statusCode, 200);
    assert.equal(b.rawPayload.subarray(1, 4).toString('latin1'), 'PNG');
    assert.equal((await ruf(iphone, 'PUT', '/konto/profilbild', Buffer.from('kein Bild'))).statusCode, 422);
    assert.equal(JSON.parse((await ruf(iphone, 'DELETE', '/konto/profilbild')).body).bild, null);
    assert.equal((await ruf(iphone, 'GET', `/profilbild/${lena.id}`)).statusCode, 404);
  });

  it('geschütztes PDF öffnen: merken nur aus der verbundenen App, nicht mit einem eigenen Schlüssel', async () => {
    const e = { passwort: 'Lena-2026!', merken: true, name: 'Gehaltsabrechnung' };
    const r = await ruf(iphone, 'POST', `/dokumente/${dokument}/entsperren`, e);
    assert.equal(r.statusCode, 200, r.body);
    assert.equal(JSON.parse(r.body).gemerkt, true);
    assert.deepEqual(gemerkt, [{ name: 'Gehaltsabrechnung' }]);
    assert.equal((await ruf(eigener, 'POST', `/dokumente/${dokument}/entsperren`, e)).statusCode, 403);
    assert.equal((await ruf(eigener, 'POST', `/dokumente/${dokument}/entsperren`, { passwort: 'Lena-2026!' })).statusCode, 200);
    // Die Liste der gemerkten Passwörter gibt es über die API nicht.
    assert.equal((await ruf(iphone, 'GET', '/konto/dokument-passwoerter')).statusCode, 404);
  });
});
