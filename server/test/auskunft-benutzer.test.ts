/**
 * Auskunft für Benutzer (#471): Konto, Aufgaben, Favoriten und Tätigkeiten als ZIP – auch für deaktivierte Benutzer,
 * ohne Geheimnisse und ohne Inhalte fremder Mappen. Erfundene Daten (example.org). Arbeitsspeicher und – wenn
 * TEST_DATABASE_URL gesetzt ist – PostgreSQL.
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import type { BenutzerAuskunftVorschau } from '../../shared/src/auskunft';
import { erzeugeAuskunft } from '../src/datenschutz/auskunft';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen, type Anfrage } from '../src/http/routen';
import { imModus, wieImModus } from './hilfen';
import { eigeneDatenbank } from './hilfe-db';

const H = '00000000-0000-4000-8000-000000000001';
const offen: Array<{ end(): Promise<void> }> = [];

async function repos(pg: boolean): Promise<{ repo: Repo; konto: ReturnType<typeof speicherKontoRepo> }> {
  if (!pg) return { repo: speicherRepo(), konto: speicherKontoRepo() };
  const { pgRepo } = await import('../src/repo/pg');
  const { pgKontoRepo } = await import('../src/konten/konto-repo');
  const sql = (await eigeneDatenbank('ausb')).sql;
  offen.push(sql);
  return { repo: pgRepo(sql, H) as never, konto: pgKontoRepo(sql, H) as never };
}

/** Unkomprimierte ZIP lesen: Name → Inhalt. */
function liesZip(b: Buffer): Map<string, Buffer> {
  const ende = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const anzahl = b.readUInt16LE(ende + 10);
  let p = b.readUInt32LE(ende + 16);
  const r = new Map<string, Buffer>();
  for (let i = 0; i < anzahl; i++) {
    const komprimiert = b.readUInt32LE(p + 20);
    const nl = b.readUInt16LE(p + 28);
    const el = b.readUInt16LE(p + 30);
    const kl = b.readUInt16LE(p + 32);
    const versatz = b.readUInt32LE(p + 42);
    const name = b.subarray(p + 46, p + 46 + nl).toString('utf8');
    const start = versatz + 30 + b.readUInt16LE(versatz + 26) + b.readUInt16LE(versatz + 28);
    r.set(name.slice(name.indexOf('/') + 1), b.subarray(start, start + komprimiert));
    p += 46 + nl + el + kl;
  }
  return r;
}

async function aufbau(pg: boolean) {
  const r = await repos(pg);
  const d = new Dienst(r.repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(r.konto, null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({
    email: 'verwalter@example.org',
    name: 'Vera Verwalter',
    passwort: 'ein-langes-passwort',
  });
  const anna = (await konten.legeBenutzerAn({ email: 'anna@example.org', name: 'Anna Arbeit' }, admin.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const kundeTyp = await d.mappentypen.legeTypAn({
    name: 'Kunde',
    titelVorlage: '{name}',
    felder: [
      { key: 'name', label: 'Name', typ: 'text' },
      { key: 'notiz', label: 'Notiz', typ: 'text' },
    ],
  });
  // Anna legt eine Kundin an und ändert sie: Das sind ihre Tätigkeiten – Name und Werte der Kundin gehören nicht hinein.
  const kundin = await d.mappen.legeMappeAn({ typId: kundeTyp.id, werte: { name: 'Bea Beispiel', notiz: 'zahlt bar' } }, anna.id);
  await d.mappen.aendereMappe(kundin.id, { werte: { name: 'Bea Beispiel', notiz: 'zahlt bar, Rabatt 5 %' } }, anna.id);
  await d.mappen.setzeFavorit({ id: anna.id }, kundin.id, true);
  const aufgabe = await d.vertretung.legeAufgabeAn(kundin.id, { empfaengerId: anna.id, text: 'Bitte Angebot schicken' }, admin.id);
  await d.mappenNotizen.legeNotizAn(anna.id, 'Arbeitet dienstags im Homeoffice.', admin.id);
  const tabelle = routen(d, konten, {});
  const route = (m: string, p: string) => tabelle.find((x) => x.methode === m && x.pfad === p)!;
  const ich = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
  const rufe = async (b: { id: string }, m: string, p: string, x: Partial<Anfrage> = {}) =>
    route(m, p).handler({ body: {}, params: {}, query: {}, ip: '1', ...x, benutzer: wieImModus(await ich(b.id)) } as Anfrage);
  return { d, konten, admin, anna, kundin, aufgabe, rufe };
}

const VORSCHAU = '/api/werkbank/auskunft/benutzer/:id/vorschau';

after(async () => {
  for (const s of offen) await s.end();
});

for (const pg of [false, ...(process.env.TEST_DATABASE_URL ? [true] : [])])
  describe(`Auskunft für Benutzer (#471, ${pg ? 'PostgreSQL' : 'Arbeitsspeicher'})`, () => {
    it('nur für Administratoren', async () => {
      const { d, konten } = await aufbau(pg);
      const r = routen(d, konten, {}).filter((x) => x.pfad.startsWith('/api/werkbank/auskunft/benutzer'));
      assert.equal(r.length, 2);
      assert.ok(r.every((x) => x.zugang === 'admin'));
    });

    it('nur „Auskünfte“ reicht nicht für das Konto einer Person mit Gesamter Verwaltung (#818)', async () => {
      const { d, konten, admin, anna } = await aufbau(pg);
      const anna2 = (await konten.listeBenutzer()).find((b) => b.id === anna.id)!;
      const nurAuskuenfte = imModus({ ...anna2, verwaltung: ['auskuenfte'] });
      const r = routen(d, konten, {});
      for (const pfad of [VORSCHAU, '/api/werkbank/auskunft/benutzer/:id'])
        await assert.rejects(
          r
            .find((x) => x.methode === 'POST' && x.pfad === pfad)!
            .handler({
              body: { geprueft: true },
              params: { id: admin.id },
              query: {},
              ip: '1',
              benutzer: nurAuskuenfte,
            } as Anfrage),
          (e) => e instanceof Fachfehler && e.status === 403,
          pfad,
        );
    });

    it('Vorschau zählt, ZIP enthält Konto und Tätigkeiten ohne Geheimnisse und fremde Inhalte', async () => {
      const { d, konten, admin, anna, aufgabe, rufe } = await aufbau(pg);
      const v = (await rufe(admin, 'POST', VORSCHAU, { params: { id: anna.id } })).body as BenutzerAuskunftVorschau;
      assert.equal(v.benutzer.email, 'anna@example.org');
      assert.equal(v.mappe, true);
      assert.equal(v.zweiFaktor, false);
      assert.equal(v.anzahl.aufgaben, 1);
      assert.equal(v.anzahl.favoriten, 1);
      assert.equal(v.anzahl.notizen, 1);
      assert.ok(v.anzahl.taetigkeiten >= 2, `Tätigkeiten: ${v.anzahl.taetigkeiten}`);
      assert.ok(!JSON.stringify(v).includes('Bea'));
      await assert.rejects(
        rufe(admin, 'POST', VORSCHAU, { params: { id: 'gibt-es-nicht' } }),
        (e) => e instanceof Fachfehler && e.status === 404,
      );
      await assert.rejects(
        rufe(admin, 'POST', '/api/werkbank/auskunft/benutzer/:id', { params: { id: anna.id }, body: { geprueft: false } }),
        (e) => e instanceof Fachfehler && e.status === 422,
      );

      // Auch nach dem Deaktivieren (Benutzer werden nie gelöscht, wer sich angemeldet hat).
      const vera = wieImModus((await konten.listeBenutzer()).find((b) => b.id === admin.id)!);
      await konten.setzeAbwesenheit(vera, anna.id, { an: true, vertreterId: admin.id });
      await d.vertretung.erledigeAufgabe(aufgabe.id, { id: anna.id, rolle: 'mitglied' });
      await konten.aendereBenutzer(vera, anna.id, { aktiv: false });
      const angaben = {
        benutzer: (await konten.listeBenutzer()).find((b) => b.id === anna.id)!,
        export: (await konten.exportDatenVon(anna.id)).benutzer[0],
        vertretungen: [],
        sitzungen: [],
        zweiFaktor: true,
        apiSchluessel: [{ name: 'Kalender', erstellt: '2026-11-01T10:00:00.000Z', zuletztBenutzt: null, ablauf: null }],
        sperren: [],
      };
      assert.equal(angaben.benutzer.aktiv, false);
      const { daten } = await d.datenschutzDienst.benutzerAuskunft(
        angaben,
        { geprueft: true, empfaenger: '' },
        { mandant: 'Beispiel GmbH', version: '0.350.0' },
      );
      const ordner = await mkdtemp(join(tmpdir(), 'dms-ausb-'));
      const r = await erzeugeAuskunft(daten!, ordner, {
        von: { id: admin.id, name: 'Vera Verwalter', email: 'verwalter@example.org' },
        mandant: 'Beispiel GmbH',
      });
      assert.equal(r.mappeId, anna.id);
      const roh = await readFile(join(ordner, `${r.id}.zip`));
      const e = liesZip(roh);
      for (const n of ['Deckblatt.pdf', 'Uebersicht.html', 'Konto.html', 'Taetigkeiten.csv', 'konto.json', 'daten/notizen.jsonl'])
        assert.ok(e.has(n), `${n} fehlt`);
      const konto = JSON.parse(e.get('konto.json')!.toString('utf8'));
      assert.equal(konto.profil.email, 'anna@example.org');
      assert.equal(konto.profil.aktiv, false);
      assert.equal(konto.zweiFaktor, true);
      assert.deepEqual(
        konto.apiSchluessel.map((s: { name: string }) => s.name),
        ['Kalender'],
      );
      assert.equal(konto.aufgaben[0].rolle, 'an');
      assert.match(konto.aufgaben[0].mappe, /^Kunde /);
      assert.ok(
        konto.taetigkeiten.every((x: { typ: string }) => x.typ === 'Kunde' || x.typ === ''),
        JSON.stringify(konto.taetigkeiten),
      );
      assert.match(e.get('Taetigkeiten.csv')!.toString('utf8'), /Kunde/);
      assert.match(e.get('daten/notizen.jsonl')!.toString('utf8'), /Homeoffice/);
      // Nie: Name und Werte der Kundin, Passwort-Hash, Geheimnisse.
      for (const verboten of ['Bea Beispiel', 'zahlt bar', 'Rabatt', '$argon2', 'scrypt', 'dms1$'])
        assert.ok(!roh.includes(Buffer.from(verboten)), `${verboten} gehört nicht in die Auskunft`);
      // Nachweis in der Historie des Benutzers.
      await d.datenschutzDienst.auskunftNachweis(daten!, { id: admin.id, email: 'verwalter@example.org' }, r);
      assert.ok((await d.mappenHistorie.historie(anna.id)).some((h) => h.art === 'auskunft'));
    });
  });
