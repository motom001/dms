/** Postfächer (#196): Ablauf ohne Mailserver – Mails werden Post, Filter, Nachher, keine Doppelten, Fehler. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { POST_KANAL } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { absenderPasst, Postfaecher, pruefePostfach, verstaendlich, type GeleseneMail, type ImapSitzung } from '../src/post/postfach';
import { speicherRepo } from '../src/repo/speicher';
import { mailText } from '../src/mail/mail';

/** Eine Mail im Test: die „Quelle“ ist JSON, der Leser macht daraus wieder die Mail. */
type TestMail = Omit<GeleseneMail, 'anhaenge' | 'datum'> & {
  datum?: string;
  anhaenge?: Array<{ name: string; mime: string; text: string; eingebettet?: boolean }>;
};
const quelleVon = (m: TestMail) => Buffer.from(JSON.stringify(m));
const lies = async (q: Buffer): Promise<GeleseneMail> => {
  const m = JSON.parse(q.toString()) as TestMail;
  return {
    ...m,
    datum: m.datum ? new Date(m.datum) : null,
    anhaenge: (m.anhaenge ?? []).map((a) => ({ name: a.name, mime: a.mime, inhalt: Buffer.from(a.text), eingebettet: !!a.eingebettet })),
  };
};

class TestServer {
  mails = new Map<number, Buffer>();
  verschoben: Array<[number, string]> = [];
  gelesenMarkiert: number[] = [];
  geloescht: number[] = [];
  uidValidity = '1';
  naechste = 1;
  fehler: Error | null = null;
  /** Ordner des Postfachs; ein anderer lässt sich nicht öffnen (#2495). */
  ordner = ['INBOX', 'Ablago'];
  geladen: number[] = [];
  lege(m: TestMail) {
    this.mails.set(this.naechste++, quelleVon(m));
  }
  verbinde = async (_z: unknown, ordner: string): Promise<ImapSitzung> => {
    if (this.fehler) throw this.fehler;
    if (!this.ordner.includes(ordner)) throw Object.assign(new Error('Command failed'), { mailboxMissing: true });
    const s = this;
    return {
      uidValidity: s.uidValidity,
      anzahl: s.mails.size,
      async neue(ab) {
        return [...s.mails.entries()]
          .filter(([u]) => u >= ab)
          .map(([uid, q]) => {
            const m = JSON.parse(q.toString()) as TestMail;
            return {
              uid,
              messageId: m.messageId,
              betreff: m.betreff,
              absenderName: m.absenderName,
              absenderAdresse: m.absenderAdresse,
              ...(m.datum ? { datum: new Date(m.datum) } : {}),
              anhang: !!m.anhaenge?.some((a) => !a.eingebettet),
            };
          });
      },
      async quelle(uid) {
        s.geladen.push(uid);
        const q = s.mails.get(uid);
        if (!q) throw new Error('weg');
        return q;
      },
      async verschiebe(uid, o) {
        s.verschoben.push([uid, o]);
        s.mails.delete(uid);
      },
      async gelesen(uid) {
        s.gelesenMarkiert.push(uid);
      },
      async loesche(uid) {
        s.geloescht.push(uid);
        s.mails.delete(uid);
      },
      async ordnerListe() {
        return s.ordner;
      },
      async legeOrdnerAn(name) {
        s.ordner.push(name);
      },
      async schliessen() {},
    };
  };
}

async function aufbau(o: Record<string, unknown> = {}) {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: anna } = await konten.einrichten({ email: 'anna@example.org', name: 'Anna', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const server = new TestServer();
  const einstellungen = speicherEinstellungen();
  const meldungen: string[] = [];
  const pf = new Postfaecher({
    dienst: d,
    einstellungen,
    verbinde: server.verbinde,
    lies,
    verschluessele: (k) => `v1:${Buffer.from(k).toString('base64')}`,
    entschluessele: (w) => Buffer.from(w.slice(3), 'base64').toString(),
    anAdmins: async (b) => {
      meldungen.push(mailText(b));
    },
  });
  const [p] = await pf.speichere(
    { name: 'Rechnungen', server: 'imap.example.org', port: 993, benutzer: 'dms@example.org', passwort: 'app-passwort', ...o },
    null,
    'test',
  );
  const posten = async () => {
    const post = await d.eingangskanaele.postTyp();
    return Promise.all((await d.mappen.listeMappen(post.id)).map(async (m) => ({ m, x: await d.mappen.holeMappe(m.id) })));
  };
  return { d, pf, p, server, posten, einstellungen, anna, meldungen };
}

const RECHNUNG: TestMail = {
  messageId: '<r1@example.org>',
  betreff: 'Ihre Rechnung 4711',
  datum: '2026-10-30T09:15:00Z',
  absenderName: 'Stadtwerke',
  absenderAdresse: 'rechnung@stadtwerke.example',
  text: 'Anbei Ihre Rechnung.',
  anhaenge: [
    { name: 'Rechnung 4711.pdf', mime: 'application/pdf', text: '%PDF-1.4 x' },
    { name: 'logo.png', mime: 'image/png', text: 'png', eingebettet: true },
  ],
};

describe('Postfach mit Hilfe einrichten (#2495)', () => {
  const NEUES = { name: 'Neu', server: 'imap.example.org', benutzer: 'lena@example.org', passwort: 'p' };
  const mail = (nr: number, x: Partial<TestMail> = {}): TestMail => ({
    ...RECHNUNG,
    messageId: `<m${nr}@example.org>`,
    betreff: `Mail ${nr}`,
    ...x,
  });

  it('Passwort vom Versand (#2535): Probe und Speichern ohne Eingabe, nie in der Antwort; passt es nicht, 422', async () => {
    const zugaenge: string[] = [];
    const { pf, server, einstellungen } = await aufbau();
    const verbinde = server.verbinde;
    const mit = new Postfaecher({
      ...(pf as unknown as { d: ConstructorParameters<typeof Postfaecher>[0] }).d,
      einstellungen,
      verbinde: (z, o) => {
        zugaenge.push(z.passwort);
        return verbinde(z, o);
      },
      versandPasswort: (z) => (z.benutzer === 'lena@example.org' && z.server === 'imap.example.org' ? 'vom-versand' : null),
    });
    const x = { ...NEUES, passwort: '', passwortVomVersand: true };
    assert.equal(mit.versandPasswortPasst(x), true);
    assert.equal(mit.versandPasswortPasst({ ...x, benutzer: 'ben@example.org' }), false);
    const probe = await mit.probe(x, null);
    assert.equal(probe.ok, true);
    const l = await mit.speichere(x, null, 'test');
    assert.ok(!JSON.stringify([probe, l]).includes('vom-versand'));
    assert.equal((await mit.teste({ ...x, passwortVomVersand: undefined }, l.at(-1)!.id)).ok, true);
    assert.deepEqual([...new Set(zugaenge)], ['vom-versand']);
    for (const falsch of [{ benutzer: 'ben@example.org' }, { server: 'imap.example.net' }]) {
      await assert.rejects(mit.speichere({ ...x, ...falsch }, null, 'test'), { status: 422 });
      await assert.rejects(mit.probe({ ...x, ...falsch }, null), { status: 422 });
    }
  });

  it('Probe: Anzahl und die neuesten zehn, ohne etwas herunterzuladen oder zu ändern', async () => {
    const { pf, server, posten } = await aufbau();
    for (let i = 1; i <= 12; i++) server.lege(mail(i));
    server.lege(mail(13, { absenderAdresse: 'werbung@andere.example' }));
    const r = await pf.probe({ ...NEUES, absender: 'stadtwerke.example' }, null);
    assert.ok(r.ok);
    assert.equal(r.anzahl, 12);
    assert.deepEqual([r.mails.length, r.mails[0].betreff, r.mails[0].absender], [10, 'Mail 12', 'Stadtwerke']);
    assert.deepEqual([server.geladen, server.verschoben, server.gelesenMarkiert, server.geloescht], [[], [], [], []]);
    assert.equal((await posten()).length, 0);
  });

  it('Probe: nur mit Anhang, nur ab einem Tag; beim gespeicherten Postfach nur, was noch nicht geholt ist', async () => {
    const { pf, p, server } = await aufbau({ nachher: 'gelesen' });
    server.lege(mail(1, { datum: '2020-01-05T10:00:00Z' }));
    server.lege(mail(2, { anhaenge: [] }));
    server.lege(mail(3));
    const zahl = async (x: Record<string, unknown>, id: string | null = null) => {
      const r = await pf.probe(x, id);
      return r.ok ? r.anzahl : r.text;
    };
    assert.equal(await zahl(NEUES), 3);
    assert.equal(await zahl({ ...NEUES, nurMitAnhang: true }), 2);
    assert.equal(await zahl({ ...NEUES, seit: '2026-10-30' }), 2);
    assert.equal(await pf.abrufen(p.id), 3);
    server.lege(mail(4));
    assert.equal(await zahl({}, p.id), 1);
  });

  it('Probe: fehlender Ordner und Fehler der Verbindung in Worten', async () => {
    const { pf, server } = await aufbau();
    server.ordner = ['INBOX'];
    assert.deepEqual(await pf.probe({ ...NEUES, ordner: 'Ablago' }, null), { ok: true, ordnerFehlt: true, anzahl: 0, mails: [] });
    assert.deepEqual(server.ordner, ['INBOX'], 'die Probe legt nichts an');
    server.fehler = Object.assign(new Error('x'), { authenticationFailed: true });
    const r = await pf.probe(NEUES, null);
    assert.ok(!r.ok && /Anmeldung abgelehnt/.test(r.text));
  });

  it('legt den Ordner beim Speichern an, nur auf Wunsch; scheitert es, ist nichts gespeichert', async () => {
    const { pf, server } = await aufbau();
    server.ordner = ['INBOX'];
    await pf.speichere({ ...NEUES, ordner: 'Ablago' }, null, 'test');
    assert.deepEqual(server.ordner, ['INBOX']);
    await pf.speichere({ ...NEUES, ordner: 'Ablago', ordnerAnlegen: true }, null, 'test');
    await pf.speichere({ ...NEUES, ordner: 'Ablago', ordnerAnlegen: true }, null, 'test');
    assert.deepEqual(server.ordner, ['INBOX', 'Ablago'], 'nur einmal');
    server.fehler = Object.assign(new Error('x'), { authenticationFailed: true });
    const vorher = (await pf.ansicht()).length;
    await assert.rejects(pf.speichere({ ...NEUES, ordnerAnlegen: true }, null, 'test'), /Anmeldung abgelehnt/);
    assert.equal((await pf.ansicht()).length, vorher);
  });

  it('Abruf: „Erst ab diesem Tag“ und Absender entscheiden vor dem Herunterladen', async () => {
    const { pf, p, server, posten } = await aufbau({ absender: 'stadtwerke.example', seit: '2026-10-30', nachher: 'gelesen' });
    server.lege(mail(1, { datum: '2020-01-05T10:00:00Z' }));
    server.lege(mail(2, { absenderAdresse: 'privat@andere.example' }));
    server.lege(mail(3));
    assert.equal(await pf.abrufen(p.id), 1);
    assert.deepEqual(server.geladen, [3]);
    assert.equal((await posten()).length, 1);
    // Tag entfernt: die alte Mail kommt nach, die schon geholte nicht noch einmal.
    await pf.speichere({ seit: null }, p.id, 'test');
    assert.equal(await pf.abrufen(p.id), 1);
    assert.equal((await posten()).length, 2);
    await assert.rejects(pf.speichere({ seit: 'gestern' }, p.id, 'test'), /JJJJ|Tag/);
  });
});

describe('Postfächer (#196)', () => {
  it('nennt zu jedem Prüffehler den Bereich des Editors (#1000)', () => {
    const v = (k: string) => `enc:${k}`;
    const orte = (x: unknown) => {
      try {
        pruefePostfach(x, null, v);
      } catch (e) {
        return ((e as Fachfehler).details as { orte: string[] }).orte;
      }
      return null;
    };
    assert.deepEqual(orte({ server: 'imap.x.example', benutzer: 'a', passwort: 'p' }), ['grunddaten']);
    assert.deepEqual(orte({ name: 'X', benutzer: 'a', passwort: 'p' }), ['verbindung'], 'ohne Server');
    assert.deepEqual(orte({ name: 'X', server: 'imap.x.example', benutzer: 'a', passwort: 'p', abstand: 0, absender: 'kein adresse' }), [
      'abholen',
    ]);
    assert.deepEqual(orte({ server: 'imap.x.example', abstand: 5000 })?.sort(), ['abholen', 'grunddaten', 'verbindung']);
    assert.equal(orte({ name: 'X', server: 'imap.x.example', benutzer: 'a', passwort: 'p' }), null);
  });

  it('prüft Eingaben; Passwort verschlüsselt und nie in der Ansicht', async () => {
    const v = (k: string) => `enc:${k}`;
    assert.throws(
      () => pruefePostfach({ name: 'X', server: 'imap.x.example', benutzer: 'a' }, null, v),
      (e) => e instanceof Fachfehler && /Passwort/.test(e.message),
    );
    assert.throws(
      () => pruefePostfach({ name: 'X', server: 'imap.x.example', benutzer: 'a', passwort: 'p', verschluesselung: 'keine' }, null, v),
      /ausdrücklich/,
    );
    const p = pruefePostfach(
      { name: 'X', server: 'imap.x.example', benutzer: 'a', passwort: 'p', absender: 'chef@firma.example, bank.example' },
      null,
      v,
    );
    assert.equal(p.passwort, 'enc:p');
    assert.deepEqual(p.absender, ['chef@firma.example', 'bank.example']);
    assert.equal(pruefePostfach({ name: 'Y' }, p, v).passwort, 'enc:p', 'leeres Passwort behält das alte');
    const { pf } = await aufbau();
    const [a] = await pf.ansicht();
    assert.equal((a as unknown as { passwort?: string }).passwort, undefined);
    assert.equal(a.passwortGesetzt, true);
    assert.ok(absenderPasst('x@mail.bank.example', ['bank.example']));
    assert.ok(!absenderPasst('x@andere.example', ['bank.example', 'chef@firma.example']));
  });

  it('macht aus jeder Mail eine Post mit Anhängen, Text und Original; verschiebt danach', async () => {
    const { pf, p, server, posten } = await aufbau();
    server.lege(RECHNUNG);
    assert.equal(await pf.abrufen(p.id), 1);
    const [{ m, x }] = await posten();
    assert.equal(m.werte.kanal, POST_KANAL.email);
    assert.equal(m.werte.betreff, 'Ihre Rechnung 4711');
    assert.equal(m.werte.von, 'Stadtwerke <rechnung@stadtwerke.example>');
    assert.equal(m.werte.datum, '2026-10-30');
    assert.equal(m.werte.nachricht, 'Anbei Ihre Rechnung.');
    assert.deepEqual(
      x.dokumente.map((dok) => dok.name).sort(),
      ['Ihre Rechnung 4711.eml', 'Rechnung 4711.pdf'],
      'Logo übersprungen, Original dabei',
    );
    assert.deepEqual(server.verschoben, [[1, 'Ablago']]);
    assert.equal(await pf.abrufen(p.id), 0, 'nichts doppelt');
    assert.equal((await pf.ansicht())[0].stand.uebernommen[0].mappeId, m.id);
  });

  it('Absenderfilter und „nur mit Anhang“ lassen Mails unverändert liegen; Markieren und Löschen', async () => {
    const { pf, p, server, posten } = await aufbau({
      absender: 'stadtwerke.example',
      nurMitAnhang: true,
      nachher: 'gelesen',
      fuer: undefined,
    });
    server.lege({ ...RECHNUNG, messageId: '<a>', absenderAdresse: 'spam@werbung.example' });
    server.lege({ ...RECHNUNG, messageId: '<b>', anhaenge: [] });
    server.lege({ ...RECHNUNG, messageId: '<c>' });
    assert.equal(await pf.abrufen(p.id), 1);
    assert.equal((await posten()).length, 1);
    assert.deepEqual(server.gelesenMarkiert, [3]);
    assert.equal(server.mails.size, 3, 'übersprungene bleiben');
    await pf.speichere({ nachher: 'loeschen' }, p.id, 'test');
    server.lege({ ...RECHNUNG, messageId: '<d>' });
    assert.equal(await pf.abrufen(p.id), 1);
    assert.deepEqual(server.geloescht, [4]);
  });

  it('keine Doppelten: nach geänderter UIDVALIDITY und nach einem Abbruch', async () => {
    const { pf, p, server, posten, einstellungen, d } = await aufbau({ nachher: 'gelesen' });
    server.lege(RECHNUNG);
    await pf.abrufen(p.id);
    server.uidValidity = '2';
    assert.equal(await pf.abrufen(p.id), 0, 'gleiche Message-ID nach UIDVALIDITY-Wechsel');
    assert.equal((await posten()).length, 1);
    // Abbruch nach dem Anlegen der Post, vor dem Wegräumen: Journal liegt noch da.
    server.lege({ ...RECHNUNG, messageId: '<neu>' });
    const id = '11111111-2222-4333-8444-555555555555';
    await d.post.legePostAn({ betreff: 'x' }, { id: null, name: 'Postfach' }, undefined, POST_KANAL.email, undefined, id);
    await einstellungen.schreibe('postfach_journal', { postfach: p.id, uid: 2, schluessel: '<neu>', mappeId: id, erstellt: false });
    assert.equal(await pf.abrufen(p.id), 0);
    assert.equal((await posten()).length, 2, 'keine dritte Post');
    assert.equal((await d.mappen.holeMappe(id)).dokumente.length, 2, 'Anhänge nachgeholt');
  });

  it('meldet Fehler verständlich, wartet länger und benachrichtigt nach dem dritten Mal', async () => {
    const { pf, p, server, meldungen } = await aufbau();
    server.fehler = Object.assign(new Error('Command failed'), { authenticationFailed: true });
    for (let i = 0; i < 3; i++)
      await assert.rejects(pf.abrufen(p.id), (e) => e instanceof Fachfehler && /Anmeldung abgelehnt/.test(e.message));
    const [a] = await pf.ansicht();
    assert.equal(a.stand.fehlerFolge, 3);
    assert.ok(a.stand.naechsterAbruf);
    assert.equal(meldungen.length, 1);
    assert.match(verstaendlich(Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' })), /nicht erreichbar/);
    assert.match(verstaendlich(Object.assign(new Error('self-signed certificate'), { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' })), /Zertifikat/);
    const t = await pf.teste({}, p.id);
    assert.equal(t.ok, false);
    server.fehler = null;
    assert.match((await pf.teste({}, p.id)).text, /Verbunden/);
  });

  it('#1186: nach einem erfolgreichen Abruf sind die Fehler der Störung behoben – mit Zeitpunkt, ältere bleiben unverändert', async () => {
    const { pf, p, server } = await aufbau();
    server.fehler = Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' });
    await assert.rejects(pf.abrufen(p.id));
    server.fehler = null;
    await pf.abrufen(p.id);
    const [a] = await pf.ansicht();
    assert.equal(a.stand.fehlerFolge, 0);
    assert.equal(a.stand.fehler.length, 1);
    assert.equal(a.stand.fehler[0].behobenAm, a.stand.letzterAbruf, 'behoben mit dem erfolgreichen Abruf');
    const behoben = a.stand.fehler[0].behobenAm;
    // Neue Störung: nur ihre Fehler sind aktuell (die ersten fehlerFolge), der alte behält sein „behoben am“.
    server.fehler = Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' });
    await assert.rejects(pf.abrufen(p.id));
    const [b] = await pf.ansicht();
    assert.equal(b.stand.fehlerFolge, 1);
    assert.equal(b.stand.fehler[0].behobenAm, undefined);
    assert.equal(b.stand.fehler[1].behobenAm, behoben);
  });

  it('zu große Anhänge stehen mit Grund in der Historie', async () => {
    const { pf, p, server, posten, d } = await aufbau({ original: false });
    const gross = 'x'.repeat(100 * 1024 * 1024 + 1);
    server.lege({
      ...RECHNUNG,
      anhaenge: [
        { name: 'riesig.bin', mime: 'application/octet-stream', text: gross },
        { name: 'ok.pdf', mime: 'application/pdf', text: '%PDF' },
      ],
    });
    await pf.abrufen(p.id);
    const [{ m, x }] = await posten();
    assert.deepEqual(
      x.dokumente.map((dok) => dok.name),
      ['ok.pdf'],
    );
    const h = await d.mappenHistorie.historie(m.id);
    assert.ok(h.some((e) => e.art === 'uebernommen' && /riesig\.bin: größer als 100 MB/.test(String(e.daten.text))));
  });
});
