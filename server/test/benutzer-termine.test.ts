/**
 * Termine nur mit den Rechten der Person (#2165, Kalender): Im Aufruf für einen Benutzer liest ein Paket nur
 * `GET /termine` und `GET /aufgaben?empfaenger=ich&offen=1`, mit der Schnittmenge aus den Rechten der Person und den
 * bestätigten Rechten des Pakets. Titel nur mit „Titel mitschicken“. Namen und Texte sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NICHTS, type Regelwerk } from '../../shared/src/rechte';
import { heuteIn, verschiebe } from '../../shared/src/sichten';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { liesBenutzereinstellungen } from '../../shared/src/benutzereinstellungen';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { benutzerFrage, terminFuerPaket, type BenutzerLauf } from '../src/laeufer/benutzer-fragen';
import type { Hostantwort } from '../src/laeufer/hostanfrage';
import { Paketlaeufer } from '../src/laeufer/verwaltung';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../src/anmeldung/apischluessel';

const heute = heuteIn();
const in_ = (tage: number) => verschiebe(heute, tage);

const paket = (id: string, lesen: string[], typen: Record<string, string>, netz: string[] = []) =>
  ({
    id,
    name: id,
    version: '1.0.0',
    typen,
    code: true,
    laeufer: { rechte: { lesen }, netz, ereignisse: [], mappentypen: [], modul: { sha256: 'x', groesse: 1 } },
  }) as unknown as InstalliertesPaket;

/** Lena und Jonas lesen Verträge, nur Lena liest Gesundheit; Markus verwaltet. Je Typ eine Mappe mit Frist. */
async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: markus } = await konten.einrichten({ email: 'markus@example.org', name: 'Markus', passwort: 'ein-langes-passwort' });
  const neu = async (name: string) =>
    (await konten.legeBenutzerAn({ email: `${name.toLowerCase()}@example.org`, name }, markus.id)).benutzer;
  const lena = await neu('Lena');
  const jonas = await neu('Jonas');
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const frist = { vorlauf: 1, einheit: 'wochen' as const, text: '{feld} {datum}', wiederholung: null };
  const typ = (name: string, feld: string) =>
    d.mappentypen.legeTypAn({
      name,
      titelVorlage: '{name}',
      felder: [
        { key: 'name', label: 'Name', typ: 'text', pflicht: true },
        { key: feld, label: feld, typ: 'datum', frist },
      ],
    });
  const vertrag = await typ('Vertrag', 'kuendigung');
  const gesundheit = await typ('Gesundheit', 'kontrolle');
  const lesen = (ids: string[]): Regelwerk => ({
    grund: { ...NICHTS, C: true },
    regeln: [{ id: 'r', name: 'Lesen', wenn: [{ art: 'benutzer', benutzer: ids }], dann: { R: 'erteilen' }, stopp: false }],
  });
  await d.berechtigungen.setzeBerechtigungen(vertrag.id, lesen([lena.id, jonas.id]), true);
  await d.berechtigungen.setzeBerechtigungen(gesundheit.id, lesen([lena.id]), true);
  const strom = await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { name: 'Stromvertrag', kuendigung: in_(10) } }, markus.id);
  const knie = await d.mappen.legeMappeAn({ typId: gesundheit.id, werte: { name: 'Kniekontrolle', kontrolle: in_(12) } }, markus.id);
  // Kalender liest nur Verträge; „ki“ liest alles und darf ins Netz (KI-Paket, neue Typen gesperrt, #796).
  await d.kern.repo.speicherePaket(paket('kalender', ['vertrag'], { vertrag: vertrag.id }));
  await d.kern.repo.speicherePaket(paket('ki', ['*'], {}, ['https://kalender.example.org']));
  const aufgabe = await d.vertretung.legeAufgabeAn(strom.id, { empfaengerId: jonas.id, text: 'Zähler ablesen' }, markus.id);
  await d.vertretung.legeAufgabeAn(knie.id, { empfaengerId: lena.id, text: 'Termin ausmachen' }, markus.id);
  await d.vertretung.legeAufgabeAn(strom.id, { empfaengerId: lena.id, text: 'Tarif vergleichen' }, markus.id);
  const fragen = async (lauf: BenutzerLauf, pfad: string, o: { paket?: string; methode?: string; inaktiv?: string } = {}) => {
    const k = {
      listeBenutzer: async () => (await konten.listeBenutzer()).map((b) => (b.id === o.inaktiv ? { ...b, aktiv: false } : b)),
    };
    return benutzerFrage({ dienst: d, konten: k }, lauf, o.paket ?? lauf.paket, {
      art: 'api',
      json: JSON.stringify({ methode: o.methode ?? 'GET', pfad }),
    } as never);
  };
  return { d, konten, markus, lena, jonas, strom, knie, aufgabe, fragen };
}

const body = (r: Hostantwort | null) => JSON.parse(new TextDecoder().decode(r!.body)) as Record<string, unknown> & unknown[];
const termine = `/termine?von=${in_(0)}&bis=${in_(30)}`;

describe('Termine mit den Rechten der Person (#2165)', () => {
  it('Schnittmenge: Person und Paket – Lena sieht im Kalender nur Verträge, Jonas keine Gesundheit', async () => {
    const x = await aufbau();
    const lena: BenutzerLauf = { paket: 'kalender', benutzer: x.lena.id, titel: false };
    const r = await x.fragen(lena, termine);
    assert.equal(r?.status, 200);
    const ids = new Set((body(r).eintraege as Array<{ mappeId: string }>).map((e) => e.mappeId));
    assert.ok(ids.has(x.strom.id), 'Vertrag: Person und Paket dürfen');
    assert.ok(!ids.has(x.knie.id), 'Gesundheit: die Person darf, das Paket nicht');
    // Dasselbe Paket für Jonas: Gesundheit darf er selbst nicht.
    const ki = await x.fragen({ paket: 'ki', benutzer: x.jonas.id, titel: false }, termine);
    const kiIds = new Set((body(ki).eintraege as Array<{ mappeId: string }>).map((e) => e.mappeId));
    assert.ok(kiIds.has(x.strom.id) && !kiIds.has(x.knie.id));
  });

  it('Die Sperre „KI-Dienste“ (#796) gilt hier nicht: was die Person sieht, darf in ihren Kalender', async () => {
    const x = await aufbau();
    assert.equal((await x.d.ki.kiSperreFuer('ki'))(x.knie.typId), true, 'für das Dienstkonto gesperrt');
    const r = await x.fragen({ paket: 'ki', benutzer: x.lena.id, titel: false }, termine);
    const ids = new Set((body(r).eintraege as Array<{ mappeId: string }>).map((e) => e.mappeId));
    assert.ok(ids.has(x.strom.id) && ids.has(x.knie.id));
  });

  it('Titel und Mappennamen nur mit „Titel mitschicken“', async () => {
    const x = await aufbau();
    const ohne = body(await x.fragen({ paket: 'kalender', benutzer: x.lena.id, titel: false }, termine)).eintraege as Array<
      Record<string, unknown>
    >;
    assert.ok(ohne.length > 0);
    for (const e of ohne) assert.ok(!('text' in e) && !('mappeTitel' in e), 'ohne Titel');
    const mit = body(await x.fragen({ paket: 'kalender', benutzer: x.lena.id, titel: true }, termine)).eintraege as Array<
      Record<string, unknown>
    >;
    assert.ok(mit.some((e) => e.mappeTitel === 'Stromvertrag'));
    assert.deepEqual(
      Object.keys(
        terminFuerPaket(
          { art: 'frist', datum: heute, ab: heute, text: 'T', mappeId: 'm', mappeTitel: 'M', typId: 't', faellig: false },
          false,
        ),
      ).sort(),
      ['art', 'datum', 'faellig', 'mappeId', 'typId'],
      'nur Art, Datum und Ids',
    );
  });

  it('Aufgaben: nur die eigenen offenen in lesbaren Mappen', async () => {
    const x = await aufbau();
    const pfad = '/aufgaben?empfaenger=ich&offen=1';
    const jonas = body(await x.fragen({ paket: 'kalender', benutzer: x.jonas.id, titel: true }, pfad)) as Array<Record<string, unknown>>;
    assert.deepEqual(
      jonas.map((a) => a.id),
      [x.aufgabe.id],
    );
    assert.equal(jonas[0].text, 'Zähler ablesen');
    const lena = body(await x.fragen({ paket: 'kalender', benutzer: x.lena.id, titel: false }, pfad)) as Array<Record<string, unknown>>;
    assert.equal(lena.length, 1, 'Gesundheit liest der Kalender nicht');
    assert.equal(lena[0].mappeId, x.strom.id);
    assert.ok(!('text' in lena[0]), 'ohne Titel');
  });

  it('Ablehnungen: anderes Paket, andere Methode, andere Pfade, andere Parameter, inaktive Person', async () => {
    const x = await aufbau();
    const lauf: BenutzerLauf = { paket: 'kalender', benutzer: x.lena.id, titel: true };
    const verboten = async (pfad: string, o: Parameters<typeof x.fragen>[2] = {}, grund = pfad) =>
      assert.equal((await x.fragen(lauf, pfad, o))?.status, 403, grund);
    await verboten(termine, { paket: 'ki' }, 'Frage eines anderen Pakets im selben Aufruf');
    await verboten(termine, { methode: 'POST' }, 'nur GET');
    await verboten(termine, { methode: 'DELETE' }, 'nur GET');
    await verboten(`/mappen/${x.strom.id}`);
    await verboten('/mappen?sicht=eingang');
    await verboten('/aufgaben');
    await verboten('/aufgaben?empfaenger=ich');
    await verboten(`/aufgaben?empfaenger=${x.jonas.id}&offen=1`, {}, 'nie die Aufgaben eines anderen');
    await verboten('/aufgaben?empfaenger=ich&offen=0');
    await verboten(`/termine?von=${in_(0)}`, {}, 'bis fehlt');
    await verboten(`${termine}&benutzer=${x.jonas.id}`, {}, 'unbekannter Parameter');
    await verboten(`${termine}&von=${in_(1)}`, {}, 'doppelter Parameter');
    await verboten('/termine/../mappen');
    await verboten('/einstellungen');
    await verboten(termine, { inaktiv: x.lena.id }, 'deaktivierte Person');
    assert.equal((await x.fragen({ ...lauf, benutzer: 'u-geloescht' }, termine))?.status, 403, 'gelöschte Person');
    // Ohne Termine-Fehler: ein ungültiger Zeitraum ist 422 wie in der Oberfläche.
    await assert.rejects(x.fragen(lauf, `/termine?von=${in_(5)}&bis=${in_(1)}`), (e: { status?: number }) => e.status === 422);
    // Speicher des Pakets: wie sonst (null = der Läufer beantwortet ihn selbst).
    assert.equal(
      await benutzerFrage({ dienst: x.d, konten: { listeBenutzer: async () => [] } }, lauf, 'kalender', {
        art: 'speicher_lesen',
        schluessel: 'k',
      } as never),
      null,
    );
  });

  it('Manifest: titelFeld muss ein Ja/Nein-Feld nennen', () => {
    const roh = {
      name: 'Kalender',
      einstellungen: [
        {
          abschnitt: 'Verbindung',
          felder: [
            { schluessel: 'adresse', name: 'Adresse', typ: 'adresse' },
            { schluessel: 'titel', name: 'Titel mitschicken', typ: 'janein' },
          ],
        },
      ],
    };
    const f: string[] = [];
    assert.equal(liesBenutzereinstellungen({ ...roh, titelFeld: 'titel' }, f)?.titelFeld, 'titel');
    assert.deepEqual(f, []);
    liesBenutzereinstellungen({ ...roh, titelFeld: 'adresse' }, f);
    assert.equal(f.length, 1);
  });

  it('Läufer: Fragen aus dem Aufruf für eine Person gehen dorthin, nie ans Dienstkonto; Speicher nur lesen', async () => {
    const x = await aufbau();
    const api: string[] = [];
    const l = new Paketlaeufer({
      dienst: x.d,
      konten: x.konten,
      schluessel: new ApiSchluesselDienst(speicherApiSchluesselRepo()),
      api: async (a) => {
        api.push(a.pfad);
        return { status: 200, kopf: {}, body: Buffer.from('dienstkonto') };
      },
      einstellungen: async () => ({}),
      speicher: { lies: async () => ({ k: 'v' }), schreibe: async () => {} },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Innenleben des Läufers für den Test
    const innen = l as any;
    // Wie benutzerAktion: leerer Zugriff der Aktion und der Lauf der Person unter derselben Nummer.
    innen.zugaenge.set(9, { paket: 'kalender', zugang: { mappe: {}, dokumente: {} }, dateien: [] });
    innen.benutzerLaeufe.set(9, { paket: 'kalender', benutzer: x.lena.id, titel: false });
    const frage = (pfad: string, paket = 'kalender', nr = 9): Promise<Hostantwort> =>
      innen.beantworte(paket, { art: 'api', json: JSON.stringify({ methode: 'GET', pfad }) }, nr);
    assert.equal((await frage(termine)).status, 200);
    assert.equal((await frage('/mappen?sicht=eingang')).status, 403);
    assert.equal((await frage(termine, 'ki')).status, 403, 'anderes Paket mit derselben Nummer');
    const enc = (t: string) => new TextEncoder().encode(t);
    assert.equal((await innen.beantworte('kalender', { art: 'speicher_schreiben', schluessel: 'k', wert: enc('x') }, 9)).status, 403);
    assert.equal((await innen.beantworte('kalender', { art: 'speicher_lesen', schluessel: 'k' }, 9)).status, 200);
    assert.deepEqual(api, [], 'nie über das Dienstkonto');
  });
});
