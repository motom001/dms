/**
 * Hochlade-Links (#2004, „Dokumente anfordern“): Link anlegen (nur Hashes gespeichert), öffentlich öffnen und Dateien
 * hochladen – sie landen als Neue Post bei der gewählten Person. Sicherheit: gleiche Antwort für unbekannte,
 * abgelaufene, widerrufene und volle Links, Passwort, Fehlversuche je IP-Bereich, Höchstzahl atomar, Dateien je
 * Stunde, nichts aus der Ablage auf der Seite. Namen und Adressen sind erfunden (example.org).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { after, describe, it } from 'node:test';
import {
  einzeilig,
  hochladeLinkStand,
  mehrzeilig,
  pruefeHochladeLink,
  type HochladeLink,
  type HochladeSeite,
} from '../../shared/src/hochladelinks';
import { auswahlText, type Dokument, POST_KANAL, POST_STAND } from '../../shared/src/model';
import { neuerSchluessel } from '../src/anmeldung/passwort';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { routen, type Anfrage } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { HOCHLADEN_DATEIEN_JE_IP, HOCHLADEN_FEHLER_MAX } from '../src/post';
import { speicherRepo } from '../src/repo/speicher';
import { wieImModus } from './hilfen';
import { eigeneDatenbank } from './hilfe-db';

const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;
const PDF = Buffer.from('%PDF-1.4 erfunden');
const KOPF = 'x-hochladen-ticket';

const H = '00000000-0000-4000-8000-000000000001';
const offen: Array<{ end(): Promise<void> }> = [];
async function repos(pg: boolean) {
  if (!pg) return { repo: speicherRepo(), kontoRepo: speicherKontoRepo() };
  const { pgRepo } = await import('../src/repo/pg');
  const { pgKontoRepo } = await import('../src/konten/konto-repo');
  // Eigene Datenbank (#900), nach dem Test gelöscht.
  const sql = (await eigeneDatenbank('hochl', { jeTest: true })).sql;
  offen.push(sql);
  return {
    repo: pgRepo(sql, H) as never as ReturnType<typeof speicherRepo>,
    kontoRepo: pgKontoRepo(sql, H) as never as ReturnType<typeof speicherKontoRepo>,
  };
}

async function aufbau(pg: boolean) {
  const { repo, kontoRepo } = await repos(pg);
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(kontoRepo, null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  d.hochladeLinks.verbinde({ ablageName: async () => 'Familie Beispiel' });
  const { benutzer: petra } = await konten.einrichten({
    email: 'petra@example.org',
    name: 'Petra Beispiel',
    passwort: 'ein-langes-passwort',
  });
  const jonas = (await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas Beispiel' }, petra.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  // Eine Mappe, von der die Hochladeseite nichts verraten darf.
  const typ = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    titelVorlage: '{name}',
    felder: [{ key: 'name', label: 'Name', typ: 'text' }],
    register: [
      { key: 'daten', name: 'Daten', art: 'felder' },
      { key: 'dok', name: 'Unterlagen', art: 'dokumente' },
    ],
  });
  await d.mappen.legeMappeAn({ typId: typ.id, werte: { name: 'Geheimer Vertrag' } }, petra.id);
  const tabelle = routen(d, konten);
  const route = (m: string, p: string) => tabelle.find((x) => x.methode === m && x.pfad === p)!;
  const ich = async (id: string) => wieImModus((await konten.listeBenutzer()).find((b) => b.id === id)!);
  const rufe = async (wer: { id: string } | null, m: string, p: string, x: Partial<Anfrage> = {}) =>
    (await route(m, p).handler({
      body: {},
      params: {},
      query: {},
      ip: '203.0.113.5',
      ...x,
      benutzer: wer ? await ich(wer.id) : undefined,
    } as Anfrage)) as { status?: number; body: unknown };
  const anlegen = async (wer: { id: string }, e: Record<string, unknown> = {}) =>
    (
      await rufe(wer, 'POST', '/api/hochladelinks', {
        body: { titel: 'Unterlagen Mutter', text: 'Bitte alles von der Pflegekasse.', an: petra.id, ...e },
      })
    ).body as { link: HochladeLink; schluessel: string; url: string | null };
  const oeffne = async (body: Record<string, unknown>, ip = '203.0.113.5') =>
    (await rufe(null, 'POST', '/api/hochladen', { body, ip })).body as { seite: HochladeSeite; ticket: string };
  /** Wie der HTTP-Adapter: erst `vorab` (vor dem Lesen des Körpers), dann der Handler. */
  const hochladen = async (ticket: string, inhalt: Buffer, query: Record<string, string> = {}, ip = '203.0.113.5') => {
    const r = route('POST', '/api/hochladen/datei');
    const a = {
      body: inhalt,
      params: {},
      query: { name: 'Bescheid.pdf', ...query },
      ip,
      kopf: (n: string) => (n === KOPF ? ticket : undefined),
    } as Anfrage;
    await r.vorab!(a);
    return (await r.handler(a)).body as { rest: number };
  };
  const posts = async () => {
    const postTyp = (await d.kern.system()).post;
    return d.kern.repo.listeMappen(postTyp.id);
  };
  return { d, konten, kontoRepo, petra, jonas, rufe, route, anlegen, oeffne, hochladen, posts };
}

describe('Hochlade-Links: Eingaben und Stand (#2004)', () => {
  it('Grenzen: Titel und Person nötig, 1–90 Tage, 1–50 Dateien, Passwort ab 8 Zeichen', () => {
    const gut = pruefeHochladeLink({ titel: ' Unterlagen ', an: 'x' });
    assert.deepEqual(gut.fehler, []);
    assert.equal(gut.wert.titel, 'Unterlagen');
    assert.equal(gut.wert.tage, 14);
    assert.equal(gut.wert.maxDateien, 10);
    assert.deepEqual(pruefeHochladeLink({}).fehler, ['titel-fehlt', 'an-fehlt']);
    assert.deepEqual(pruefeHochladeLink({ titel: 'a', an: 'x', tage: 91 }).fehler, ['tage']);
    assert.deepEqual(pruefeHochladeLink({ titel: 'a', an: 'x', tage: 1.5 }).fehler, ['tage']);
    assert.deepEqual(pruefeHochladeLink({ titel: 'a', an: 'x', maxDateien: 51 }).fehler, ['dateien']);
    assert.deepEqual(pruefeHochladeLink({ titel: 'a', an: 'x', passwort: 'kurz' }).fehler, ['passwort-kurz']);
  });

  it('Texte ohne Steuer- und Richtungszeichen, mit Längengrenze; Markup bleibt Text', () => {
    assert.equal(einzeilig('Rech‮nung\n\tneu\u0000', 100), 'Rech nung neu');
    assert.equal(einzeilig('x'.repeat(300), 120).length, 120);
    assert.equal(mehrzeilig('Zeile 1\r\n\r\n\r\n\r\nZeile 2​', 100), 'Zeile 1\n\nZeile 2');
    assert.equal(einzeilig('<script>alert(1)</script>', 100), '<script>alert(1)</script>', 'kein HTML – die Seite zeigt es als Text');
  });

  it('Stand: widerrufen vor abgelaufen vor voll', () => {
    const l = { ablauf: new Date(Date.now() + 60_000).toISOString(), maxDateien: 2, dateien: 0, widerrufen: null };
    assert.equal(hochladeLinkStand(l), 'aktiv');
    assert.equal(hochladeLinkStand({ ...l, dateien: 2 }), 'voll');
    assert.equal(hochladeLinkStand({ ...l, dateien: 2, ablauf: new Date(Date.now() - 1).toISOString() }), 'abgelaufen');
    assert.equal(hochladeLinkStand({ ...l, widerrufen: 'x', ablauf: new Date(Date.now() - 1).toISOString() }), 'widerrufen');
  });
});

for (const pg of [false, ...(process.env.TEST_DATABASE_URL ? [true] : [])])
  describe(`Hochlade-Links (#2004, ${pg ? 'PostgreSQL' : 'Arbeitsspeicher'})`, () => {
    after(async () => {
      if (pg) for (const x of offen.splice(0)) await x.end();
    });

    it('Anlegen speichert nur Hashes; die Liste zeigt weder Schlüssel noch Passwort', async () => {
      const { d, petra, anlegen, rufe } = await aufbau(pg);
      const r = await anlegen(petra, { passwort: 'geheim-genug' });
      assert.match(r.schluessel, /^[A-Za-z0-9_-]{43}$/);
      assert.equal(r.url, null, 'ohne eingestellte Adresse setzt die Oberfläche die eigene davor');
      const [gespeichert] = await d.kern.repo.hochladeLinks({ id: r.link.id });
      assert.equal(gespeichert.schluessel, createHash('sha256').update(r.schluessel).digest('hex'));
      assert.match(gespeichert.passwort!, /^scrypt\$/);
      assert.ok(!gespeichert.passwort!.includes('geheim-genug'));
      const liste = JSON.stringify((await rufe(petra, 'GET', '/api/hochladelinks')).body);
      assert.ok(!liste.includes(r.schluessel) && !liste.includes(gespeichert.schluessel) && !liste.includes('scrypt'));
      assert.equal(r.link.passwort, true);
      assert.equal(r.link.stand, 'aktiv');
    });

    it('Hochladen: eine Post für den Besuch, an die gewählte Person, Herkunft „über einen Hochlade-Link“', async () => {
      const { d, petra, jonas, anlegen, oeffne, hochladen, posts } = await aufbau(pg);
      const { schluessel, link } = await anlegen(petra, { an: jonas.id, maxDateien: 3 });
      const { seite, ticket } = await oeffne({ schluessel });
      // Nur Name der Ablage, Titel, Text und Grenzen – nichts aus der Ablage selbst.
      assert.deepEqual(Object.keys(seite).sort(), ['ablage', 'bis', 'maxGroesse', 'rest', 'text', 'titel']);
      assert.equal(seite.ablage, 'Familie Beispiel');
      assert.equal(seite.rest, 3);
      assert.ok(!JSON.stringify(seite).includes('Geheimer Vertrag'));
      assert.ok(!JSON.stringify(seite).includes(petra.id) && !JSON.stringify(seite).includes(jonas.id));
      assert.deepEqual(await hochladen(ticket, PDF, { von: 'Bruder‮ Max' }), { rest: 2 });
      assert.deepEqual(await hochladen(ticket, Buffer.from('zweite Datei'), { name: 'Liste.txt' }), { rest: 1 });
      const [post] = await posts();
      assert.equal((await posts()).length, 1, 'beide Dateien in derselben Post');
      assert.equal(post.werte.an, jonas.id);
      assert.equal(auswahlText(post.werte.kanal), POST_KANAL.hochgeladen);
      assert.equal(auswahlText(post.werte.stand), POST_STAND.neu);
      assert.equal(post.werte.von, 'Bruder Max');
      assert.equal(post.werte.betreff, 'Unterlagen Mutter');
      const voll = await d.mappen.holeMappe(post.id);
      const doks = voll.dokumente as Dokument[];
      assert.deepEqual(doks.map((x) => [x.name, x.herkunft, x.erstelltVon]).sort(), [
        ['Bescheid.pdf', 'link', null],
        ['Liste.txt', 'link', null],
      ]);
      const historie = JSON.stringify(await d.kern.repo.historie(post.id));
      assert.match(historie, /Unterlagen Mutter/);
      const [l] = await d.kern.repo.hochladeLinks({ id: link.id });
      assert.equal(l.dateien, 2);
      assert.ok(l.zuletzt);
    });

    it('Keine Aufzählung: unbekannt, kaputt, abgelaufen, widerrufen und voll – dieselbe Antwort', async () => {
      const { d, petra, anlegen, oeffne, hochladen, rufe } = await aufbau(pg);
      const fehler = async (body: Record<string, unknown>, ip: string) => {
        const e = await oeffne(body, ip).then(
          () => null,
          (x: unknown) => x as Fachfehler,
        );
        assert.ok(e instanceof Fachfehler, JSON.stringify(body));
        return [e.status, e.message, e.details];
      };
      const unbekannt = await fehler({ schluessel: neuerSchluessel() }, '198.51.100.1');
      assert.deepEqual(await fehler({ schluessel: '../../etc/passwd' }, '198.51.100.2'), unbekannt);
      assert.deepEqual(await fehler({ schluessel: 42 }, '198.51.100.3'), unbekannt);
      // Abgelaufen: direkt im Repo angelegt.
      const alt = neuerSchluessel();
      await d.kern.repo.legeHochladeLinkAn(
        {
          id: crypto.randomUUID(),
          titel: 'Alt',
          text: '',
          an: petra.id,
          schluessel: createHash('sha256').update(alt).digest('hex'),
          passwort: null,
          erstellt: new Date(Date.now() - 3 * 86400_000).toISOString(),
          erstelltVon: petra.id,
          ablauf: new Date(Date.now() - 1000).toISOString(),
          maxDateien: 5,
          dateien: 0,
          zuletzt: null,
          widerrufen: null,
        },
        20,
      );
      assert.deepEqual(await fehler({ schluessel: alt }, '198.51.100.4'), unbekannt);
      // Widerrufen: auch ein schon ausgestelltes Ticket gilt danach nicht mehr.
      const w = await anlegen(petra);
      const { ticket } = await oeffne({ schluessel: w.schluessel });
      await rufe(petra, 'POST', '/api/hochladelinks/:id/widerrufen', { params: { id: w.link.id } });
      assert.deepEqual(await fehler({ schluessel: w.schluessel }, '198.51.100.5'), unbekannt);
      await assert.rejects(hochladen(ticket, PDF), status(404));
      // Voll.
      const v = await anlegen(petra, { maxDateien: 1 });
      const t2 = (await oeffne({ schluessel: v.schluessel })).ticket;
      await hochladen(t2, PDF);
      assert.deepEqual(await fehler({ schluessel: v.schluessel }, '198.51.100.6'), unbekannt);
      await assert.rejects(hochladen(t2, PDF), status(404), 'über der Höchstzahl');
      assert.equal(unbekannt[0], 404);
    });

    it('Passwort: erst nach gültigem Link gefragt, falsch zählt je IP-Bereich; danach gesperrt, auch mit richtigem', async () => {
      const { petra, anlegen, oeffne } = await aufbau(pg);
      const { schluessel } = await anlegen(petra, { passwort: 'richtig-und-lang' });
      await assert.rejects(oeffne({ schluessel }), (e) => status(401)(e) && (e as Fachfehler).details !== undefined);
      const ohne = await oeffne({ schluessel }).catch((e: Fachfehler) => e.details);
      assert.deepEqual(ohne, { passwort: true });
      const falsch = await oeffne({ schluessel, passwort: 'falsch' }).catch((e: Fachfehler) => [e.status, e.details]);
      assert.deepEqual(falsch, [401, { passwort: true, falsch: true }]);
      const gut = await oeffne({ schluessel, passwort: 'richtig-und-lang' });
      assert.ok(gut.ticket && gut.seite.text, 'Text erst nach dem richtigen Passwort');
      // Ohne Passwort zählt nicht als Fehlversuch; falsche schon – nach der Grenze sperrt der IP-Bereich.
      for (let i = 0; i < HOCHLADEN_FEHLER_MAX; i++) await oeffne({ schluessel, passwort: `falsch-${i}` }, '192.0.2.77').catch(() => null);
      await assert.rejects(oeffne({ schluessel, passwort: 'richtig-und-lang' }, '192.0.2.77'), status(429));
      await assert.rejects(oeffne({ schluessel: neuerSchluessel() }, '192.0.2.77'), status(429), 'auch für andere Links');
      assert.ok((await oeffne({ schluessel, passwort: 'richtig-und-lang' }, '192.0.2.78')).ticket, 'andere Adressen bleiben frei');
    });

    it('Höchstzahl atomar: von gleichzeitigen Dateien kommen nur so viele durch, wie erlaubt', async () => {
      const { petra, anlegen, oeffne, hochladen, posts } = await aufbau(pg);
      const { schluessel } = await anlegen(petra, { maxDateien: 2 });
      const { ticket } = await oeffne({ schluessel });
      const r = await Promise.allSettled(
        Array.from({ length: 6 }, (_, i) => hochladen(ticket, Buffer.from(`Datei ${i}`), { name: `d${i}.txt` })),
      );
      assert.equal(r.filter((x) => x.status === 'fulfilled').length, 2);
      const doks = (await posts()).length;
      assert.ok(doks >= 1);
    });

    it('Dateien je IP-Bereich und Stunde begrenzt; ohne gültiges Ticket kein Körper', async () => {
      const { petra, anlegen, oeffne, route } = await aufbau(pg);
      const { schluessel } = await anlegen(petra, { maxDateien: 50 });
      const { ticket } = await oeffne({ schluessel });
      const vorab = route('POST', '/api/hochladen/datei').vorab!;
      const a = (t: string, ip = '203.0.113.9') =>
        ({ body: null, params: {}, query: {}, ip, kopf: (n: string) => (n === KOPF ? t : undefined) }) as Anfrage;
      await assert.rejects(vorab(a(neuerSchluessel())), status(401));
      await assert.rejects(vorab(a('kaputt')), status(401));
      for (let i = 0; i < HOCHLADEN_DATEIEN_JE_IP; i++) await vorab(a(ticket));
      await assert.rejects(vorab(a(ticket)), status(429));
      await vorab(a(ticket, '203.0.113.10'));
    });

    it('Nur eigene Links: fremde gelten als unbekannt; eine deaktivierte Person macht ihre Links ungültig', async () => {
      const { petra, jonas, kontoRepo, anlegen, oeffne, rufe } = await aufbau(pg);
      const { schluessel, link } = await anlegen(jonas, { an: jonas.id });
      await assert.rejects(rufe(petra, 'POST', '/api/hochladelinks/:id/widerrufen', { params: { id: link.id } }), status(404));
      assert.deepEqual((await rufe(petra, 'GET', '/api/hochladelinks')).body, { links: [], adresse: null });
      assert.ok((await oeffne({ schluessel })).ticket);
      await kontoRepo.aendereBenutzer(jonas.id, { aktiv: false });
      await assert.rejects(oeffne({ schluessel }, '198.51.100.20'), status(404));
    });

    it('Empfänger: nur aktive Personen, die man sehen kann', async () => {
      const { petra, anlegen } = await aufbau(pg);
      await assert.rejects(anlegen(petra, { an: crypto.randomUUID() }), status(422));
      await assert.rejects(anlegen(petra, { an: '' }), status(422));
    });

    it('Ist die Post schon bearbeitet, kommt die nächste Datei in eine neue Post', async () => {
      const { d, petra, anlegen, oeffne, hochladen, posts } = await aufbau(pg);
      const { schluessel } = await anlegen(petra);
      const { ticket } = await oeffne({ schluessel });
      await hochladen(ticket, PDF);
      const [erste] = await posts();
      await d.kern.repo.aendereMappe(erste.id, { ...erste.werte, stand: POST_STAND.erledigt }, [], petra.id);
      await hochladen(ticket, Buffer.from('noch eine'), { name: 'Nachtrag.txt' });
      assert.equal((await posts()).length, 2);
    });
  });

describe('Hochlade-Links über HTTP (#2004)', () => {
  it('ohne gültiges Ticket oder ohne X-DMS: abgelehnt, bevor der Körper gelesen ist; mit Ticket als Neue Post', async () => {
    const { d, konten, petra, anlegen, oeffne } = await aufbau(false);
    const { baueApp } = await import('../src/http/http');
    const app = await baueApp(d, konten, {});
    try {
      const MB = 1024 * 1024;
      let gelesen = 0;
      const koerper = () =>
        Readable.from(
          (function* () {
            for (let i = 0; i < 16; i++) {
              gelesen += MB;
              yield Buffer.alloc(MB);
            }
          })(),
        );
      const senden = (koepfe: Record<string, string>, payload: Readable | Buffer) =>
        app.inject({
          method: 'POST',
          url: '/api/hochladen/datei?name=Bescheid.pdf',
          payload,
          headers: { 'content-type': 'application/octet-stream', ...koepfe },
        });
      const ohneTicket = await senden({ 'x-dms': '1', [KOPF]: neuerSchluessel() }, koerper());
      assert.equal(ohneTicket.statusCode, 401, ohneTicket.body);
      assert.ok(gelesen < 4 * MB, `${gelesen / MB} MB gelesen`);
      const { schluessel } = await anlegen(petra);
      const { ticket } = await oeffne({ schluessel });
      gelesen = 0;
      const ohneKennung = await senden({ [KOPF]: ticket }, koerper());
      assert.equal(ohneKennung.statusCode, 403, ohneKennung.body);
      assert.ok(gelesen < 4 * MB, `${gelesen / MB} MB gelesen`);
      // Ein unbekannter Link: nur die einheitliche Meldung.
      const unbekannt = await app.inject({
        method: 'POST',
        url: '/api/hochladen',
        payload: { schluessel: neuerSchluessel() },
        headers: { 'x-dms': '1' },
      });
      assert.equal(unbekannt.statusCode, 404);
      assert.deepEqual(Object.keys(JSON.parse(unbekannt.body) as object), ['fehler'], 'nur die Meldung, keine Einzelheiten');
      const gut = await senden({ 'x-dms': '1', [KOPF]: ticket }, PDF);
      assert.equal(gut.statusCode, 201, gut.body);
      assert.deepEqual(JSON.parse(gut.body), { rest: 9 });
    } finally {
      await app.close();
    }
  });
});
