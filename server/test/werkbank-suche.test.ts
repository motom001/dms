/**
 * Werkbank-Suche (#2204): GET /api/werkbank/sucheintraege liefert Benutzer, Paket-Einstellungen und Einstellungen des Haushalts
 * mit Wert – nur, was die Person verwalten darf, und Geheimnisse nie im Klartext.
 */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { WerkbankSucheDaten } from '../../shared/src/werkbank-suche';
import type { Benutzer } from '../../shared/src/model';
import { Betrieb, speicherBetrieb } from '../src/einstellungen/betrieb';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen } from '../src/http/routen';
import { Tresor } from '../src/geheimnisse/tresor';
import { paketWert } from '../src/werkbank';
import { wieImModus } from './hilfen';

/** Postfächer, wie der Dienst sie zeigt; ein Feld mehr, als die Suche kennt, darf nicht durchrutschen. */
const postfaecher = {
  ansicht: () =>
    Promise.resolve([
      {
        id: 'p1',
        name: 'Familie',
        aktiv: true,
        server: 'imap.example.org',
        port: 993,
        benutzer: 'familie@example.org',
        passwortGesetzt: true,
        geheimerRest: 'streng-geheim',
        ordner: 'INBOX',
        abstand: 15,
      },
    ]),
} as unknown as NonNullable<Parameters<typeof routen>[2]>['postfaecher'];

async function aufbau() {
  const einstellungen = speicherEinstellungen();
  const tresor = new Tresor(einstellungen, join(await mkdtemp(join(tmpdir(), 'dms-2204-')), 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen, tresor });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Beispiel', passwort: 'ein-langes-passwort' });
  const { benutzer: jonas } = await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas Beispiel' }, lena.id);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const konto = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
  await konten.setzeAbwesenheit(await konto(jonas.id), jonas.id, { an: true, von: '2026-12-20', bis: '2027-01-06', vertreterId: lena.id });
  const betrieb = new Betrieb(speicherBetrieb(), 'https://dms.example.org', tresor, {});
  await betrieb.laden();
  await betrieb.speichereMail(
    {
      aktiv: false,
      host: 'smtp.example.org',
      port: 587,
      verbindung: 'starttls',
      benutzer: 'ablage@example.org',
      passwort: 'streng-geheim',
      absender: 'ablage@example.org',
    },
    lena.email,
  );
  const tabelle = routen(d, konten, { betrieb, postfaecher });
  const suche = async (wer: Benutzer) =>
    (await tabelle
      .find((t) => t.methode === 'GET' && t.pfad === '/api/werkbank/sucheintraege')!
      .handler({ body: {}, params: {}, query: {}, ip: '1', benutzer: wer })) as { status: number; body: WerkbankSucheDaten };
  return { lena: await konto(lena.id), suche };
}

describe('Werkbank-Suche (#2204): Daten vom Server', () => {
  it('Benutzer mit Abwesenheit und Vertreter, Einstellungen mit Wert, Geheimnisse nur als „gesetzt“', async () => {
    const { lena, suche } = await aufbau();
    const r = await suche(wieImModus(lena));
    assert.equal(r.status, 200);
    const jonas = r.body.benutzer!.find((b) => b.name === 'Jonas Beispiel')!;
    assert.deepEqual(jonas.abwesenheit, { an: true, von: '2026-12-20', bis: '2027-01-06', vertreter: 'Lena Beispiel' });
    assert.equal(jonas.aktiv, true);
    assert.equal(r.body.einstellungen.mail?.server, 'smtp.example.org');
    assert.equal(r.body.einstellungen.mail?.passwort, true);
    assert.ok(!JSON.stringify(r.body).includes('streng-geheim'), 'das Passwort steht nirgends');
    assert.equal(typeof r.body.einstellungen.papierkorb?.tage, 'number');
    assert.deepEqual(r.body.pakete, []);
  });

  it('mit Verwaltungsrecht nur für Benutzer: keine Einstellungen anderer Bereiche', async () => {
    const { lena, suche } = await aufbau();
    const r = await suche({ ...wieImModus(lena), verwaltung: ['benutzer'] });
    assert.equal(r.body.benutzer?.length, 2);
    assert.equal(r.body.pakete, undefined);
    assert.deepEqual(r.body.einstellungen, {});
  });

  it('Werte der Paket-Einstellungen: Optionen und Verweise mit Namen, Geheimnisse ohne Wert', () => {
    const namen = new Map([['u1', 'Jonas Beispiel']]);
    assert.equal(paketWert({ schluessel: 'a', name: 'A', typ: 'benutzer' }, 'u1', namen), 'Jonas Beispiel');
    assert.deepEqual(paketWert({ schluessel: 'a', name: 'A', typ: 'geheim' }, { gesetzt: true }, namen), { gesetzt: true });
    assert.equal(paketWert({ schluessel: 'a', name: 'A', typ: 'janein' }, true, namen), true);
    assert.equal(paketWert({ schluessel: 'a', name: 'A', typ: 'text' }, '', namen), null);
    assert.deepEqual(paketWert({ schluessel: 'a', name: 'A', typ: 'mehrfachauswahl', optionen: ['x', 'y'] }, ['x', 'y'], namen), [
      'x',
      'y',
    ]);
  });

  it('Zugangsdaten in einer Adresse stehen nicht in der Antwort (#2409)', () => {
    const wert = paketWert({ schluessel: 'a', name: 'A', typ: 'text' }, 'https://haus:streng-geheim@192.0.2.20/api', new Map());
    assert.equal(wert, 'https://…@192.0.2.20/api');
  });

  it('Postfächer (#2409): nur mit Recht darauf, das Passwort nur als „gesetzt“', async () => {
    const { lena, suche } = await aufbau();
    const r = await suche(wieImModus(lena));
    assert.deepEqual(r.body.postfaecher, [
      {
        id: 'p1',
        name: 'Familie',
        aktiv: true,
        server: 'imap.example.org',
        port: 993,
        benutzer: 'familie@example.org',
        passwort: true,
        ordner: 'INBOX',
        abstand: 15,
      },
    ]);
    assert.equal((await suche({ ...wieImModus(lena), verwaltung: ['pakete'] })).body.postfaecher, undefined);
  });
});
