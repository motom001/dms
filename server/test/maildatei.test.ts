/**
 * Mail-Datei in „Neue Post“ (#1884): Eine abgelegte Outlook-`.msg` oder `.eml` wird eine Post wie aus dem Postfach –
 * Betreff, Absender, Datum, Text, jeder Anhang ein Dokument, die Datei selbst als „Original-E-Mail“. „Original“ zeigt
 * auch die `.msg` zum Lesen. Kaputte Dateien scheitern mit 422, ohne den Server aufzuhalten. Namen und Adressen sind
 * erfunden (Personas, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { POST_KANAL, type Dokument, type Mappe } from '../../shared/src/model';
import { istMailDateiname } from '../../shared/src/archivfassung';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { liesMsg, MSG_ANHAENGE_MAX } from '../src/formate/msg';
import { Fachfehler } from '../src/grundlagen/fehler';
import { routen, type Anfrage } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { baueMsg, type TestMsg } from './hilfen-msg';
import { wieImModus } from './hilfen';

const PDF = Buffer.from('%PDF-1.4 erfunden');
const RECHNUNG: TestMsg = {
  betreff: 'Ihre Rechnung für November',
  absenderName: 'Stadtwerke Musterstadt',
  absenderAdresse: 'Rechnung@Example.org',
  text: 'Hallo Lena,\r\n\r\nanbei die Rechnung.   \r\nViele Grüße',
  datum: new Date('2026-11-30T23:30:00Z'),
  anhaenge: [
    { name: 'Rechnung-2026-11.pdf', inhalt: PDF, mime: 'application/pdf' },
    { name: 'logo.png', inhalt: Buffer.from('PNG'), mime: 'image/png', contentId: 'logo@1', versteckt: true },
  ],
};

describe('Outlook-Nachricht lesen (#1884)', () => {
  it('Kopf, Text, Empfänger und Anhänge; Logo mit Content-ID ist eingebettet', () => {
    const m = liesMsg(baueMsg(RECHNUNG));
    assert.equal(m.betreff, 'Ihre Rechnung für November');
    assert.equal(m.absenderName, 'Stadtwerke Musterstadt');
    assert.equal(m.absenderAdresse, 'rechnung@example.org');
    assert.equal(m.datum, '2026-11-30T23:30:00.000Z');
    assert.deepEqual(m.an, ['Jonas Beispiel <jonas@example.org>']);
    assert.match(m.text, /anbei die Rechnung/);
    assert.deepEqual(
      m.anhaenge.map((a) => [a.name, a.mime, a.groesse, a.eingebettet]),
      [
        ['Rechnung-2026-11.pdf', 'application/pdf', PDF.length, false],
        ['logo.png', 'image/png', 3, true],
      ],
    );
    assert.deepEqual(m.anhaenge[0].inhalt, PDF);
    // Ohne Inhalt (Lese-Ansicht): Größen bleiben, Bytes nicht.
    assert.equal(liesMsg(baueMsg(RECHNUNG), false).anhaenge[0].inhalt.length, 0);
  });

  it('nur HTML: Text kommt aus dem HTML, ohne Skript', async () => {
    const { msgText } = await import('../src/dokumente/index');
    const m = liesMsg(baueMsg({ ...RECHNUNG, text: undefined, html: '<p>Hallo <b>Lena</b></p><script>alert(1)</script>' }));
    assert.equal(m.text, '');
    const text = await msgText(m);
    assert.match(text, /Hallo Lena/i);
    assert.doesNotMatch(text, /alert|</);
  });

  it('keine .msg oder kaputt: Fehler statt Absturz, schnell', () => {
    assert.throws(() => liesMsg(Buffer.from('From: lena@example.org\r\n\r\nHallo')));
    const basis = baueMsg(RECHNUNG);
    let z = 1234567;
    const zufall = () => (z = (z * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    const start = performance.now();
    for (let i = 0; i < 400; i++) {
      const b = Buffer.from(basis);
      for (let k = 0; k <= i % 8; k++) b[8 + Math.floor(zufall() * (b.length - 8))] = Math.floor(zufall() * 256);
      try {
        liesMsg(b);
      } catch {
        // Kaputte Dateien dürfen scheitern – nur nicht hängen.
      }
    }
    assert.ok(performance.now() - start < 10_000, `${Math.round(performance.now() - start)} ms`);
  });

  it('mehrere Einträge auf denselben Daten: scheitert sofort, ohne die Daten vielfach anzulegen', () => {
    const gross = Buffer.alloc(200_000, 7);
    const klein = Array.from({ length: 50 }, (_, i) => ({ name: `k${i}.bin`, inhalt: Buffer.alloc(4096, i) }));
    const b = baueMsg({ ...RECHNUNG, anhaenge: [{ name: 'gross.bin', inhalt: gross }, ...klein] });
    // Verzeichniseinträge der Anhangsdaten (__substg1.0_37010102) suchen und alle auf die Kette des großen setzen.
    const name = Buffer.from('__substg1.0_37010102', 'utf16le');
    const eintraege: number[] = [];
    for (let o = 0; o + 128 <= b.length; o += 128) if (b.subarray(o, o + name.length).equals(name)) eintraege.push(o);
    const grossEintrag = eintraege.find((o) => b.readUInt32LE(o + 120) === gross.length)!;
    assert.ok(grossEintrag !== undefined && eintraege.length === 51);
    for (const o of eintraege) {
      b.writeUInt32LE(b.readUInt32LE(grossEintrag + 116), o + 116);
      b.writeUInt32LE(gross.length, o + 120);
    }
    const start = performance.now();
    assert.throws(() => liesMsg(b), /größer als die Datei/);
    assert.throws(() => liesMsg(b, false), /größer als die Datei/);
    assert.ok(performance.now() - start < 2000);
  });

  it('eingebettete Nachricht mit vielen Strömen auf denselben Daten: scheitert vor dem Lesen', () => {
    const gross = Buffer.alloc(200_000, 7);
    const b = baueMsg({ ...RECHNUNG, anhaenge: [], innen: [gross, ...Array.from({ length: 100 }, (_, i) => Buffer.alloc(4096, i))] });
    // Alle Ströme der inneren Nachricht (__substg1.0_8xxx0102) auf die Kette des großen setzen.
    const eintraege: number[] = [];
    for (let o = 0; o + 128 <= b.length; o += 128) {
      const n = b.subarray(o, o + 40).toString('utf16le');
      if (/^__substg1\.0_8[0-9A-F]{3}0102/.test(n)) eintraege.push(o);
    }
    const grossEintrag = eintraege.find((o) => b.readUInt32LE(o + 120) === gross.length)!;
    assert.ok(grossEintrag !== undefined && eintraege.length === 101);
    for (const o of eintraege) {
      b.writeUInt32LE(b.readUInt32LE(grossEintrag + 116), o + 116);
      b.writeUInt32LE(gross.length, o + 120);
    }
    const start = performance.now();
    assert.throws(() => liesMsg(b), /größer als die Datei/);
    assert.throws(() => liesMsg(b, false), /größer als die Datei/);
    assert.ok(performance.now() - start < 1000, `${Math.round(performance.now() - start)} ms`);
  });

  it('Dateiname entscheidet nur über das Zerlegen in „Neue Post“', () => {
    assert.deepEqual(['a.MSG', 'b.eml ', 'c.pdf', 'msg'].map(istMailDateiname), [true, true, false, false]);
    assert.ok(MSG_ANHAENGE_MAX >= 100);
  });
});

describe('Mail-Datei als Post (#1884)', () => {
  async function aufbau() {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    d.verbindeKonten(konten.papierkorbHaken());
    const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
    const tabelle = routen(d, konten);
    const ich = async () => (await konten.listeBenutzer()).find((b) => b.id === admin.id)!;
    const rufe = async (methode: string, pfad: string, x: Partial<Anfrage>) =>
      tabelle
        .find((t) => t.methode === methode && t.pfad === pfad)!
        .handler({
          body: {},
          query: {},
          params: {},
          ip: '1',
          ...x,
          benutzer: wieImModus(await ich()),
        }) as Promise<{ status: number; body: unknown }>;
    const ablegen = async (name: string, inhalt: Buffer) => {
      const r = await rufe('POST', '/api/post/maildatei', { body: inhalt, query: { name } });
      assert.equal(r.status, 201);
      const post = r.body as Mappe;
      return { post, dokumente: (await d.mappen.holeMappe(post.id)).dokumente as Dokument[] };
    };
    return { d, rufe, ablegen };
  }

  it('.msg: Post mit Kopf und Text, Anhang als Dokument, Original-.msg als Anlage dahinter', async () => {
    const { rufe, ablegen } = await aufbau();
    const { post, dokumente } = await ablegen('Ihre Rechnung für November.msg', baueMsg(RECHNUNG));
    assert.equal(post.werte.betreff, 'Ihre Rechnung für November');
    assert.equal(post.werte.von, 'Stadtwerke Musterstadt <rechnung@example.org>');
    assert.equal(post.werte.kanal, POST_KANAL.email);
    assert.match(String(post.werte.nachricht), /anbei die Rechnung/);
    assert.equal(typeof post.werte.datum, 'string');
    // Logo fällt weg; die PDF ist das Hauptdokument, die .msg hängt als Original-E-Mail daran.
    assert.deepEqual(dokumente.map((x) => x.name).sort(), ['Ihre Rechnung für November.msg', 'Rechnung-2026-11.pdf']);
    const pdf = dokumente.find((x) => x.name.endsWith('.pdf'))!;
    const msg = dokumente.find((x) => x.name.endsWith('.msg'))!;
    assert.equal(msg.anlageZu, pdf.id);
    assert.equal(msg.mime, 'application/vnd.ms-outlook');
    // „Original“ liest die .msg.
    const a = (await rufe('GET', '/api/dokumente/:id/mail', { params: { id: msg.id } })) as {
      status: number;
      body: { betreff: string; von: string[]; anhaenge: Array<{ name: string }> };
    };
    assert.equal(a.status, 200);
    assert.equal(a.body.betreff, 'Ihre Rechnung für November');
    assert.deepEqual(a.body.von, ['Stadtwerke Musterstadt <rechnung@example.org>']);
    assert.deepEqual(
      a.body.anhaenge.map((x) => x.name),
      ['Rechnung-2026-11.pdf'],
    );
  });

  it('.msg ohne Anhang: das Original ist das Hauptdokument', async () => {
    const { ablegen } = await aufbau();
    const { dokumente } = await ablegen('Kurz.msg', baueMsg({ ...RECHNUNG, betreff: 'Kurz', anhaenge: [] }));
    assert.equal(dokumente.length, 1);
    assert.equal(dokumente[0].anlageZu ?? null, null);
  });

  it('.eml geht denselben Weg', async () => {
    const { ablegen } = await aufbau();
    const eml = Buffer.from(
      [
        'From: Kita Sonnenschein <kita@example.org>',
        'Subject: Elternbrief',
        'Date: Tue, 01 Dec 2026 09:30:00 +0100',
        'MIME-Version: 1.0',
        'Content-Type: multipart/mixed; boundary="b1"',
        '',
        '--b1',
        'Content-Type: text/plain; charset=utf-8',
        '',
        'Liebe Eltern',
        '--b1',
        'Content-Type: application/pdf; name="Brief.pdf"',
        'Content-Disposition: attachment; filename="Brief.pdf"',
        'Content-Transfer-Encoding: base64',
        '',
        PDF.toString('base64'),
        '--b1--',
        '',
      ].join('\r\n'),
    );
    const { post, dokumente } = await ablegen('Elternbrief.eml', eml);
    assert.equal(post.werte.betreff, 'Elternbrief');
    assert.equal(post.werte.datum, '2026-12-01');
    assert.deepEqual(dokumente.map((x) => x.name).sort(), ['Brief.pdf', 'Elternbrief.eml']);
  });

  it('kaputte .msg: 422, keine Post', async () => {
    const { rufe } = await aufbau();
    const kaputt = baueMsg(RECHNUNG).subarray(0, 600);
    await assert.rejects(
      rufe('POST', '/api/post/maildatei', { body: kaputt, query: { name: 'x.msg' } }),
      (e: unknown) => e instanceof Fachfehler && e.status === 422,
    );
  });
});
