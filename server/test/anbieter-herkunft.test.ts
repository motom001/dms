/**
 * Herkunft eines Benutzers: Anmeldung über einen Anbieter an der festen Kennung, Verknüpfen mit Passwort, Lösen und
 * Erlauben durch die Verwaltung, Profilbild vom Anbieter – im Arbeitsspeicher und (mit TEST_DATABASE_URL) in PostgreSQL.
 */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import { Konten } from '../src/konten';
import { speicherKontoRepo, type KontoRepo } from '../src/konten/konto-repo';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { ausBase32, totp, Zweifaktor } from '../src/anmeldung/zweifaktor';
import { OIDC_STANDARD, type AnbieterIdentitaet, type OidcEinstellung } from '../src/anmeldung/oidc';
import { holeBild } from '../src/anmeldung';
import { anbieterFehlerCode } from '../src/anmeldung/anmeldung.routen';
import { anbieterName } from '../../shared/src/anbieter';
import type { Benutzer } from '../../shared/src/model';

const PW = 'ein-langes-passwort';
const ISS = 'https://login.example.org/tenant/v2.0';
const G = { ip: '192.0.2.1', geraet: 'Test' };
const wer = (sub: string, email: string, extra: Partial<AnbieterIdentitaet> = {}): AnbieterIdentitaet => ({
  sub,
  email,
  name: '',
  gruppen: [],
  ...extra,
});
/** Kleinstes PNG, das die Prüfung besteht (Bilddaten sind egal). */
function png(kante: number) {
  const teil = (typ: string, d: Buffer) => {
    const l = Buffer.alloc(4);
    l.writeUInt32BE(d.length);
    return Buffer.concat([l, Buffer.from(typ), d, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(kante, 0);
  ihdr.writeUInt32BE(kante, 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    teil('IHDR', ihdr),
    teil('IDAT', Buffer.from([1, 2, 3, 4])),
    teil('IEND', Buffer.alloc(0)),
  ]);
}

async function pgRepo(): Promise<{ repo: KontoRepo; ende: () => Promise<void> }> {
  const { ausUrl, alsUrl, legeDatenbankAn } = await import('../src/datenbank/anbindung');
  const { verbinde, migriere } = await import('../src/datenbank/db');
  const { pgKontoRepo } = await import('../src/konten/konto-repo');
  const a = { ...ausUrl(process.env.TEST_DATABASE_URL!)!, datenbank: `dms_herkunft_${Date.now().toString(36)}` };
  await legeDatenbankAn(a);
  const sql = verbinde(alsUrl(a));
  await migriere(sql, fileURLToPath(new URL('../migrations', import.meta.url)), () => {});
  const h = '00000000-0000-4000-8000-000000000001';
  await sql`INSERT INTO haushalte (id, name) VALUES (${h}, 'Test') ON CONFLICT DO NOTHING`;
  return {
    repo: pgKontoRepo(sql, h),
    ende: async () => {
      await sql.end();
      const admin = verbinde(alsUrl(a, 'postgres'));
      await admin.unsafe(`DROP DATABASE IF EXISTS "${a.datenbank}" WITH (FORCE)`);
      await admin.end();
    },
  };
}

for (const pg of [false, true]) {
  describe(
    `Herkunft eines Benutzers${pg ? ' – PostgreSQL' : ''}`,
    { skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
    () => {
      const enden: Array<() => Promise<void>> = [];
      after(async () => {
        for (const e of enden) await e();
      });

      /** Lena (Verwaltung) und Jonas mit Passwort, Mia nur eingeladen; der Anbieter ist eingeschaltet. */
      async function aufbau(extra: Partial<OidcEinstellung> = {}) {
        const db = pg ? await pgRepo() : null;
        if (db) enden.push(db.ende);
        const repo = db?.repo ?? speicherKontoRepo();
        const k = new Konten(repo, null, 'http://nas:3000');
        k.verbindeSchutzart(speicherEinstellungen());
        const zf = new Zweifaktor(
          speicherEinstellungen(),
          (x) => `v:${x}`,
          (w) => (w.startsWith('v:') ? w.slice(2) : null),
        );
        k.verbindeZweifaktor(zf);
        const e: OidcEinstellung = { ...OIDC_STANDARD, aktiv: true, aussteller: ISS, clientId: 'c', ...extra };
        k.verbindeAnbieter(async () => e);
        const { benutzer: lena } = await k.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: PW });
        const j = await k.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id);
        await k.passwortSetzen({ schluessel: j.link!.split('/passwort/')[1], passwort: PW });
        const { benutzer: mia } = await k.legeBenutzerAn({ email: 'mia@example.org', name: 'Mia' }, lena.id);
        const an = (id: AnbieterIdentitaet) => k.anmeldenMitAnbieter(id, e, G);
        const drin = async (id: AnbieterIdentitaet): Promise<Benutzer> => {
          const r = await an(id);
          assert.ok('schluessel' in r && r.schluessel, 'angemeldet');
          return r.benutzer;
        };
        const code = async (id: AnbieterIdentitaet) => {
          try {
            await an(id);
          } catch (x) {
            return anbieterFehlerCode(x);
          }
          return 'kein Fehler';
        };
        return { k, e, zf, repo, lena, jonas: j.benutzer, mia, an, drin, code };
      }
      const kennungVon = (r: unknown) => {
        const v = (r as { verknuepfen?: string }).verknuepfen;
        assert.ok(v, 'fragt nach dem Passwort');
        assert.equal((r as { schluessel?: string }).schluessel, undefined, 'keine Sitzung');
        return v;
      };

      it('gleiche Adresse öffnet kein Konto mit Passwort; danach zählt nur die Kennung', async () => {
        const { k, jonas, an, drin, code } = await aufbau();
        const kennung = kennungVon(await an(wer('j-1', 'jonas@example.org')));
        await assert.rejects(k.verknuepfeMitPasswort({ kennung, passwort: 'falsch' }, G), /Passwort stimmt nicht/);
        await assert.rejects(k.verknuepfeMitPasswort({ kennung, passwort: PW }, { ...G, ip: '192.0.2.9' }), /abgelaufen/, 'andere Adresse');
        const r = await k.verknuepfeMitPasswort({ kennung, passwort: PW }, G);
        assert.ok('benutzer' in r && r.schluessel);
        assert.equal(r.benutzer.anbieter?.aussteller, ISS);
        await assert.rejects(k.verknuepfeMitPasswort({ kennung, passwort: PW }, G), /abgelaufen/, 'nur einmal');
        // Neue, fehlende oder fremde Adresse beim Anbieter: derselbe Benutzer.
        assert.equal((await drin(wer('j-1', 'neu@example.org'))).id, jonas.id);
        assert.equal((await drin(wer('j-1', '', { ohneEmail: 'fehlt' }))).id, jonas.id);
        assert.equal((await drin(wer('j-1', 'lena@example.org'))).id, jonas.id, 'nicht Lena');
        // Jemand anderes mit derselben Adresse kommt nicht hinein.
        kennungVon(await an(wer('fremd', 'jonas@example.org')));
        assert.equal(await code(wer('fremd', '', { ohneEmail: 'unbestaetigt' })), 'email-fehlt');
      });

      it('höchstens fünf Versuche je Kennung', async () => {
        const { k, an } = await aufbau();
        const kennung = kennungVon(await an(wer('j-1', 'jonas@example.org')));
        k.sperre.versuch = async () => null as never;
        k.sperre.fehlschlag = async () => undefined as never;
        for (let i = 0; i < 5; i++) await assert.rejects(k.verknuepfeMitPasswort({ kennung, passwort: 'falsch' }, G), /stimmt nicht/);
        await assert.rejects(k.verknuepfeMitPasswort({ kennung, passwort: PW }, G), /abgelaufen/);
      });

      it('mit zweitem Faktor: verknüpft erst nach dem Code', async () => {
        const { k, zf, repo, jonas, an } = await aufbau();
        const b = await zf.beginne(jonas);
        const geheim = ausBase32(b.geheimnis.replace(/ /g, ''));
        const schritt = Math.floor(Date.now() / 30_000);
        await zf.bestaetige(jonas.id, totp(geheim, schritt - 1), jonas.email);
        const kennung = kennungVon(await an(wer('j-1', 'jonas@example.org')));
        const r = await k.verknuepfeMitPasswort({ kennung, passwort: PW }, G);
        assert.ok('zweiterSchritt' in r && r.zweiterSchritt);
        assert.equal(await repo.holeMitAnbieter(ISS, 'j-1'), undefined, 'noch nicht verknüpft');
        await k.anmeldenMitCode({ kennung: r.zweiterSchritt, code: totp(geheim, schritt) }, G.ip);
        assert.equal((await repo.holeMitAnbieter(ISS, 'j-1'))?.id, jonas.id);
      });

      it('mit zweitem Faktor: ebenso nach der Erlaubnis der Verwaltung und bei einem Konto ohne Passwort', async () => {
        const { k, e, zf, repo, lena, jonas, mia, an } = await aufbau();
        const schritt = Math.floor(Date.now() / 30_000);
        const faktor = async (b: Benutzer) => {
          const geheim = ausBase32((await zf.beginne(b)).geheimnis.replace(/ /g, ''));
          await zf.bestaetige(b.id, totp(geheim, schritt - 1), b.email);
          return () => totp(geheim, schritt);
        };
        const zweiter = async (id: AnbieterIdentitaet) => {
          const r = await an(id);
          assert.ok('zweiterSchritt' in r && r.zweiterSchritt, 'fragt nach dem Code');
          assert.equal(await repo.holeMitAnbieter(ISS, id.sub), undefined, 'noch nicht verknüpft');
          return r.zweiterSchritt;
        };
        const codeJ = await faktor(jonas);
        const codeM = await faktor(mia);
        await k.erlaubeAnbieter(lena, jonas.id);
        await k.anmeldenMitCode({ kennung: await zweiter(wer('j-1', 'jonas@example.org')), code: codeJ() }, G.ip);
        assert.equal((await repo.holeMitAnbieter(ISS, 'j-1'))?.id, jonas.id);
        // Gehört das Konto inzwischen zu jemand anderem beim Anbieter, gilt der offene Schritt nicht mehr.
        const kennung = await zweiter(wer('m-1', 'mia@example.org'));
        await repo.setzeAnbieter(mia.id, { aussteller: e.aussteller, kennung: 'm-2' });
        await assert.rejects(k.anmeldenMitCode({ kennung, code: codeM() }, G.ip), /abgelaufen/);
        assert.equal((await repo.holeMitAnbieter(ISS, 'm-2'))?.id, mia.id);
      });

      it('Konto ohne Passwort: mit der Adresse des Anbieters, nicht mit dem Anmeldenamen und nicht für eine zweite Person', async () => {
        const { mia, drin, code } = await aufbau();
        assert.equal(await code(wer('m-1', 'mia@example.org', { ausAnmeldename: true })), 'verknuepfen-noetig');
        assert.equal((await drin(wer('m-1', 'mia@example.org'))).id, mia.id);
        assert.equal(await code(wer('m-2', 'mia@example.org')), 'verknuepfen-noetig');
        assert.equal((await drin(wer('m-1', 'mia@example.org', { ausAnmeldename: true }))).id, mia.id);
      });

      it('neue Adresse: nur mit „anlegen“, dann mit Herkunft', async () => {
        const ohne = await aufbau();
        assert.equal(await ohne.code(wer('n', 'neu@example.org')), 'kein-konto');
        const { drin } = await aufbau({ anlegen: true });
        const n = await drin(wer('n', 'neu@example.org', { name: 'Neu' }));
        assert.equal(n.anbieter?.aussteller, ISS);
        assert.equal((await drin(wer('n', 'anders@example.org'))).id, n.id);
      });

      it('Verwaltung: ohne Passwort erlauben gilt einmal und 24 Stunden; lösen meldet ab', async () => {
        const { k, repo, lena, jonas, an, drin, code } = await aufbau();
        await k.erlaubeAnbieter(lena, jonas.id);
        const j = await drin(wer('j-1', 'jonas@example.org', { ausAnmeldename: true }));
        assert.equal(j.id, jonas.id);
        assert.equal(j.anbieterFreiBis, undefined, 'verbraucht');
        assert.equal((await repo.listeSitzungen(jonas.id)).length > 0, true);
        const g = await k.loeseAnbieter(lena, jonas.id);
        assert.equal(g.anbieter, undefined);
        assert.equal((await repo.listeSitzungen(jonas.id)).length, 0);
        kennungVon(await an(wer('j-1', 'jonas@example.org')));
        await repo.erlaubeAnbieter(jonas.id, new Date(Date.now() - 1000));
        kennungVon(await an(wer('j-1', 'jonas@example.org')));
        await assert.rejects(k.loeseAnbieter(lena, jonas.id), /keinem Anbieter/);
        // Wer nicht alles verwaltet, darf Konten von Verwaltenden nicht anfassen.
        const teil = { ...jonas, verwaltung: ['benutzer'] };
        await assert.rejects(k.erlaubeAnbieter(teil, lena.id));
        assert.equal(await code(wer('x', 'niemand@example.org')), 'kein-konto');
      });

      it('eine Kennung gehört höchstens einem Benutzer', async () => {
        const { repo, jonas, mia } = await aufbau();
        await repo.setzeAnbieter(jonas.id, { aussteller: ISS, kennung: 'a' });
        await assert.rejects(
          repo.setzeAnbieter(mia.id, { aussteller: ISS, kennung: 'a' }),
          (x) => (x as { code?: string }).code === '23505',
        );
        await repo.setzeAnbieter(mia.id, { aussteller: 'https://anderer.example.org', kennung: 'a' });
      });

      it('Profilbild: fest vom Anbieter nur für dessen Benutzer; abgeschaltet fällt es weg', async () => {
        const { k, e, lena, mia, drin } = await aufbau({ bildAendern: false });
        const bild = async () => png(8);
        await drin(wer('m-1', 'mia@example.org', { bild }));
        assert.deepEqual(
          { ...(await k.profilbilder.stand(mia.id)), bild: null },
          { an: true, selbst: false, bild: null, quelle: 'anbieter' },
        );
        await assert.rejects(k.profilbilder.setzeEigenes(mia.id, png(9)));
        assert.equal((await k.profilbilder.setzeEigenes(lena.id, png(9))).quelle, 'eigen', 'lokale Benutzer ändern ihres weiter selbst');
        e.bilder = false;
        await drin(
          wer('m-1', 'mia@example.org', {
            bild: async () => {
              throw new Error('darf nicht abgerufen werden');
            },
          }),
        );
        assert.equal((await k.profilbilder.stand(mia.id)).quelle, null);
        assert.equal((await k.profilbilder.setzeEigenes(mia.id, png(9))).quelle, 'eigen');
      });
    },
  );
}

describe('Profilbild vom Anbieter abrufen', () => {
  const auftrag = (url: string, anbieter = 'login.example.org') => ({ url, koepfe: {}, anbieter });
  it('nur https und nur öffentliche Adressen, auch über einen Namen', async () => {
    await assert.rejects(holeBild(auftrag('http://bild.example.org/a.png')), /https/);
    await assert.rejects(holeBild(auftrag('https://name:pw@bild.example.org/a.png')), /https/);
    for (const u of ['https://192.168.1.1/a.png', 'https://127.0.0.1/', 'https://[::1]/', 'https://169.254.169.254/'])
      await assert.rejects(holeBild(auftrag(u)), /SSRF-Schutz/, u);
    await assert.rejects(
      holeBild(auftrag('https://bild.example.org/a.png'), (_h, cb) => cb(null, [{ address: '10.0.0.5', family: 4 }])),
      /SSRF-Schutz/,
    );
  });
  it('der Anbieter selbst darf im eigenen Netz stehen, Metadaten-Dienste nie', async () => {
    const zu = (address: string) => (_h: string, cb: (e: Error | null, a: Array<{ address: string; family: number }>) => void) =>
      cb(null, [{ address, family: 4 }]);
    // Kein Dienst auf dem Port: Die Adresse wird angesprochen, der Schutz greift also nicht.
    await assert.rejects(holeBild(auftrag('https://login.example.org:1/a.png'), zu('127.0.0.1')), (e: Error) => !/SSRF/.test(e.message));
    await assert.rejects(holeBild(auftrag('https://login.example.org/a.png'), zu('169.254.169.254')), /SSRF-Schutz/);
  });
});

it('Name des Anbieters', () => {
  assert.equal(anbieterName('https://login.microsoftonline.com/abc/v2.0'), 'Microsoft Entra ID');
  assert.equal(anbieterName('https://accounts.google.com'), 'Google');
  assert.equal(anbieterName('http://auth.home.arpa:8080/realms/x'), 'auth.home.arpa:8080');
});
