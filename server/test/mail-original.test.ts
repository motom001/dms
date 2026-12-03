/**
 * E-Mail als „Original“ lesen (#1322): Kopf, Text und Anhänge einer .eml – nur Text, HTML ohne Skripte und externe
 * Inhalte; Rechte wie beim Anzeigen, keine .eml → 415. Namen und Adressen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAILTEXT_MAX } from '../../shared/src/mailansicht';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { mailAnsicht } from '../src/dokumente/index';
import { liesMail } from '../src/post/imap';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen, type Anfrage } from '../src/http/routen';
import { wieImModus } from './hilfen';

const MEHRTEILIG = Buffer.from(
  [
    'From: Lena Beispiel <lena@example.org>',
    'To: Jonas Beispiel <jonas@example.org>, kita@example.org',
    'Cc: Oma <oma@example.org>',
    'Subject: =?UTF-8?Q?Anmeldung_f=C3=BCr_die_Kita?=',
    'Date: Tue, 01 Dec 2026 09:30:00 +0100',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="b1"',
    '',
    '--b1',
    'Content-Type: multipart/related; boundary="b2"',
    '',
    '--b2',
    'Content-Type: text/html; charset=utf-8',
    '',
    '<html><body><p>Hallo Jonas,</p><script>alert(1)</script><p>anbei die <b>Anmeldung</b>.</p>' +
      '<img src="https://tracker.example.org/pixel.gif"><img src="cid:logo"><a href="https://example.org/x">Link</a></body></html>',
    '--b2',
    'Content-Type: image/png',
    'Content-ID: <logo>',
    'Content-Disposition: inline',
    'Content-Transfer-Encoding: base64',
    '',
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    '--b2--',
    '--b1',
    'Content-Type: application/pdf; name="Anmeldung.pdf"',
    'Content-Disposition: attachment; filename="Anmeldung.pdf"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from('%PDF-1.4 erfunden').toString('base64'),
    '--b1--',
    '',
  ].join('\r\n'),
);

describe('E-Mail lesen (#1322)', () => {
  it('Kopf, Text und Anhänge; HTML nur als Text, ohne Skript, Zählpixel und eingebettete Bilder', async () => {
    const m = await mailAnsicht(MEHRTEILIG);
    assert.equal(m.betreff, 'Anmeldung für die Kita');
    assert.deepEqual(m.von, ['Lena Beispiel <lena@example.org>']);
    assert.deepEqual(m.an, ['Jonas Beispiel <jonas@example.org>', 'kita@example.org']);
    assert.deepEqual(m.cc, ['Oma <oma@example.org>']);
    assert.equal(m.datum, '2026-12-01T08:30:00.000Z');
    assert.match(m.text, /Hallo Jonas/);
    assert.match(m.text, /Anmeldung/);
    assert.doesNotMatch(m.text, /<|alert|pixel\.gif/);
    assert.deepEqual(m.anhaenge, [{ name: 'Anmeldung.pdf', mime: 'application/pdf', groesse: 17 }]);
    assert.equal(m.gekuerzt, false);
  });
  it('Post aus dem Postfach: reine HTML-Mail mit Bildern und Anhang bekommt Text', async () => {
    const m = await liesMail(MEHRTEILIG);
    assert.match(m.text, /Hallo Jonas/);
    assert.doesNotMatch(m.text, /<|alert|pixel\.gif/);
  });
  it('Textbereinigung bleibt bei langen Zeilen schnell', async () => {
    const lang = [' '.repeat(80_000) + 'x', '[http://a.a'.repeat(30_000), 'Ende'].join('\r\n');
    for (const lies of [mailAnsicht, liesMail]) {
      const start = performance.now();
      const m = await lies(Buffer.from(`From: lena@example.org\r\nSubject: Lang\r\n\r\n${lang}\r\n`));
      assert.ok(performance.now() - start < 1500, `${lies.name}: ${Math.round(performance.now() - start)} ms`);
      assert.ok(m.text.length > 100_000);
    }
    // Leerzeichen vor dem Zeilenende fallen weg, Bild-Adressen auch – wie bisher.
    const m = await mailAnsicht(Buffer.from('From: lena@example.org\r\n\r\nHallo   \r\n[https://example.org/logo.png?x=1] Gruß\r\n'));
    assert.equal(m.text, 'Hallo\n Gruß');
  });
  it('ohne Betreff, Datum und Text; sehr langer Text wird gekürzt', async () => {
    const leer = await mailAnsicht(Buffer.from('From: lena@example.org\r\n\r\n'));
    assert.deepEqual([leer.betreff, leer.datum, leer.text, leer.an], ['', null, '', []]);
    const lang = await mailAnsicht(Buffer.from(`From: lena@example.org\r\nSubject: Lang\r\n\r\n${'x'.repeat(MAILTEXT_MAX + 10)}\r\n`));
    assert.equal(lang.text.length, MAILTEXT_MAX);
    assert.equal(lang.gekuerzt, true);
  });

  it('Route: Rechte wie beim Anzeigen, nur .eml', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    d.verbindeKonten(konten.papierkorbHaken());
    const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' });
    const anna = (await konten.legeBenutzerAn({ email: 'anna@example.org', name: 'Anna' }, admin.id)).benutzer;
    await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
    const ALLES = { C: true, R: true, U: true, D: true, P: true };
    const typ = await d.mappentypen.legeTypAn({
      name: 'Kita',
      felder: [{ key: 'nr', label: 'Nr', typ: 'text' }],
      berechtigungen: {
        grund: ALLES,
        regeln: [
          { id: 'anna', name: 'Anna nicht', wenn: [{ art: 'benutzer', benutzer: [anna.id] }], dann: { R: 'entziehen' }, stopp: false },
        ],
      },
    } as never);
    const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: '1' } }, admin.id);
    const hoch = async (name: string, inhalt: Buffer, typAngabe?: string) =>
      (await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name, ...(typAngabe ? { typ: typAngabe } : {}) }, inhalt, admin.id))
        .dokument;
    const mail = await hoch('Kita.eml', MEHRTEILIG, 'message/rfc822');
    const txt = await hoch('notiz.txt', Buffer.from('nur Text'));
    const ich = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
    const tabelle = routen(d, konten);
    const rufe = async (b: { id: string }, id: string, x: Partial<Anfrage> = {}) =>
      tabelle
        .find((t) => t.methode === 'GET' && t.pfad === '/api/dokumente/:id/mail')!
        .handler({ body: {}, query: {}, ip: '1', ...x, params: { id }, benutzer: wieImModus(await ich(b.id)) });
    const r = (await rufe(admin, mail.id)) as { status: number; body: { betreff: string; anhaenge: unknown[] } };
    assert.equal(r.status, 200);
    assert.equal(r.body.betreff, 'Anmeldung für die Kita');
    assert.equal(r.body.anhaenge.length, 1);
    await assert.rejects(rufe(admin, txt.id), (e: unknown) => e instanceof Fachfehler && e.status === 415);
    await assert.rejects(rufe(anna, mail.id), (e: unknown) => e instanceof Fachfehler && [403, 404].includes(e.status));
  });
});
