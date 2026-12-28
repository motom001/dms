/**
 * Gegenseite in Titel und Trefferlisten (#2654): Regel, Titel nach Änderungen daran, wer zu uns gehört, Export, Paket-Update
 * und die einmalige Frage nach der eigenen Organisation. Namen sind erfunden. Läuft im Arbeitsspeicher und – mit
 * TEST_DATABASE_URL – gegen PostgreSQL.
 */
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { gegenseiteVon } from '../../shared/src/gegenseite';
import { MERKMALE_EINSTELLUNG } from '../../shared/src/merkmale';
import { pruefeMappentyp, titelAus, type Feld, type Mappentyp } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { exportSpalten, spaltenKopf, zeile } from '../src/export/export';
import { zipPuffer } from '../src/formate/zip';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { traegtNamen } from '../src/mappen/index';
import { liesPaket, liesZip, Paketverwaltung } from '../src/pakete/verwaltung';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Verbindungen nur zum Schließen
const offen: any[] = [];
after(async () => {
  for (const s of offen) await s.end();
});

async function repos(name: string | null) {
  if (!name) return { repo: speicherRepo(), konto: speicherKontoRepo() };
  const { pgRepo } = await import('../src/repo/pg');
  const { pgKontoRepo } = await import('../src/konten/konto-repo');
  const { sql } = await eigeneDatenbank(name, { jeTest: true });
  offen.push(sql);
  await sql`INSERT INTO haushalte (id, name) VALUES (${HAUSHALT}, 'Test') ON CONFLICT DO NOTHING`;
  return { repo: pgRepo(sql, HAUSHALT), konto: pgKontoRepo(sql, HAUSHALT) };
}

const feld = (key: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label: key, typ, ...x });
const RECHNUNG = {
  felder: [feld('nummer', 'text'), feld('von', 'referenz', { gegenseite: 'an' }), feld('an', 'referenz', { mehrfach: true })],
  titelVorlage: 'Rechnung {nummer} – {gegenseite}',
};

const manifest = (version: string) =>
  `schema: 1\nid: buero\nname: Büro\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.230.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n`;
const typen = (gegenseite: string, titel: string) => `- schluessel: organisation
  name: Organisation
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text, erkennung: { art: name } }
    - { key: eigene_organisation, label: Eigene Organisation, typ: janein, merkmal: eigeneOrganisation, schreibschutz: verwaltung }
  register: [{ key: a, name: A, art: felder, felder: [name, eigene_organisation] }]
- schluessel: person
  name: Person
  titelVorlage: "{vorname} {nachname}"
  felder:
    - { key: vorname, label: Vorname, typ: text, erkennung: {} }
    - { key: nachname, label: Nachname, typ: text, erkennung: {} }
    - { key: email, label: E-Mail, typ: text, erkennung: {} }
  register: [{ key: a, name: A, art: felder, felder: [vorname, nachname, email] }]
- schluessel: rechnung
  name: Rechnung
  titelVorlage: "${titel}"
  felder:
    - { key: nummer, label: Nummer, typ: text }
    - { key: von, label: Von, typ: referenz, ziel: [organisation, person]${gegenseite} }
    - { key: an, label: An, typ: referenz, ziel: [organisation, person] }
  register: [{ key: a, name: A, art: felder, felder: [nummer, von, an] }]
  trefferliste: [_titel${gegenseite ? ', _gegenseite' : ''}]
`;
const NEU = [', gegenseite: an', '{nummer} – {gegenseite}'] as const;
const zip = (version: string, inhalt: string) =>
  zipPuffer(
    [
      { name: 'manifest.yaml', daten: Buffer.from(manifest(version)) },
      { name: 'inhalt/mappentypen.yaml', daten: Buffer.from(inhalt) },
    ],
    new Date('2026-01-01T12:00:00Z'),
  );

async function aufbau(db: string | null, start: string = typen(...NEU)) {
  const r = await repos(db);
  const einstellungen = speicherEinstellungen();
  await einstellungen.schreibe(MERKMALE_EINSTELLUNG, { beruflich: true });
  const d = new Dienst(r.repo, speicherDateien(), { einstellungen });
  const konten = new Konten(
    r.konto,
    () => null,
    () => 'http://localhost',
    d.systemtypen.benutzerspiegel(),
  );
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  const { benutzer: jonas } = await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas Beispiel' }, lena.id);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const p = new Paketverwaltung(d, {
    version: () => '0.400.0',
    katalogUrl: 'https://katalog.test/katalog.json',
    abruf: async () => {
      throw new Error('ohne Netz');
    },
  });
  const installiere = async (version: string, inhalt: string) =>
    p.installiere({ upload: (await p.hochladen(zip(version, inhalt), lena)).upload, bestaetigt: true, rechteBestaetigt: true }, lena);
  const { typen: ids } = await installiere('1.0.0', start);
  const lege = (typ: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId: ids[typ], werte }, lena.id);
  const titel = async (id: string) => (await r.repo.holeMappe(id))!.titel;
  return { d, konten, lena, jonas, ids, lege, titel, installiere, repo: r.repo };
}

describe('Gegenseite (#2654): Regel', () => {
  const eigen = (id: string) => id.startsWith('wir');
  const g = (von: string | null, an: string[] = []) => gegenseiteVon(RECHNUNG, { von, an }, eigen)?.ids;
  it('fremder Aussteller, eigener Aussteller, ohne Empfänger, beide eigen, ohne Aussteller', () => {
    assert.deepEqual(g('werk', ['wir']), ['werk']);
    assert.deepEqual(g('werk'), ['werk']);
    assert.deepEqual(g('wir', ['kundin']), ['kundin']);
    assert.deepEqual(g('wir', ['wir2', 'kundin']), ['kundin']);
    assert.equal(g('wir'), undefined);
    assert.deepEqual(g('wir', ['wir2']), ['wir']);
    assert.deepEqual(g(null, ['kundin']), ['kundin']);
    assert.equal(g(null, ['wir']), undefined);
  });

  it('im Titel: leer fällt der Teil weg, Filter gehen, ein gleichnamiges Feld geht vor', () => {
    const t = (werte: Record<string, unknown>, x = RECHNUNG) => titelAus(x as unknown as Mappentyp, werte as never, (id) => id, {}, eigen);
    assert.equal(t({ nummer: '7', von: 'wir', an: ['kundin'] }), 'Rechnung 7 – kundin');
    assert.equal(t({ nummer: '7', von: 'wir' }), 'Rechnung 7');
    assert.equal(t({ von: 'wir', an: ['kundin'] }, { ...RECHNUNG, titelVorlage: '{gegenseite|gross}' }), 'KUNDIN');
    assert.equal(
      t({ gegenseite: 'Text' }, { felder: [...RECHNUNG.felder, feld('gegenseite', 'text')], titelVorlage: '{gegenseite}' }),
      'Text',
    );
  });

  it('Prüfung: nur ein anderes Verweisfeld, nur einmal je Typ; ohne sie kennt der Titel den Platzhalter nicht', () => {
    const pruefe = (felder: Feld[], titelVorlage = '') =>
      pruefeMappentyp({ name: 'X', felder, titelVorlage, register: [] } as never, { namenAndererTypen: [] } as never);
    const [nummer, von, an] = RECHNUNG.felder;
    assert.match(String(pruefe([nummer, { ...von, gegenseite: 'nummer' }]).felder['1']), /anderes Verweisfeld/);
    assert.match(String(pruefe([nummer, von, { ...an, gegenseite: 'von' }]).felder['2']), /Nur ein Feld/);
    assert.match(JSON.stringify(pruefe([nummer], '{gegenseite}')), /\{gegenseite\}/);
    assert.doesNotMatch(JSON.stringify(pruefe(RECHNUNG.felder, '{gegenseite}')), /\{gegenseite\}/);
  });

  it('Paket: gegenseite muss ein Verweisfeld nennen', () => {
    assert.throws(
      () => liesPaket(liesZip(zip('1.0.0', typen(', gegenseite: nummer', '{nummer}')))),
      (e: { message: string; details?: unknown }) => /gegenseite/.test(e.message + JSON.stringify(e.details)),
    );
  });

  it('Namen: nur, wenn die Organisation den ganzen Namen trägt', () => {
    assert.equal(traegtNamen(['Lena Muster Fotografie'], 'Lena Muster'), true);
    assert.equal(traegtNamen(['Lena Musterfrau'], 'Lena Muster'), false);
    assert.equal(traegtNamen(['Lena'], 'Lena'), false);
  });
});

const url = process.env.TEST_DATABASE_URL;
for (const pg of url ? [false, true] : [false])
  describe(`Gegenseite (#2654): Titel folgen (${pg ? 'PostgreSQL' : 'Speicher'})`, () => {
    let nr = 0;
    const db = () => (pg ? `gegenseite${++nr}` : null);

    it('Merkmal „eigene Organisation“, „beruflich genutzt“ und Konten ändern die Titel', async () => {
      const x = await aufbau(db());
      const firma = await x.lege('organisation', { name: 'Atelier Nord' });
      const kundin = await x.lege('organisation', { name: 'Hotel Seeblick' });
      const r1 = await x.lege('rechnung', { nummer: 'R1', von: firma.id, an: kundin.id });
      assert.equal(await x.titel(r1.id), 'R1 – Atelier Nord');

      await x.d.mappen.aendereMappe(firma.id, { werte: { eigene_organisation: true } });
      assert.equal(await x.titel(r1.id), 'R1 – Hotel Seeblick');
      assert.deepEqual((await x.d.sichten.zaehlerRahmen()).eigene.includes(firma.id), true);

      // Nummer geändert: Der Titel steht schon im UPDATE und kennt die Gegenseite auch.
      await x.d.mappen.aendereMappe(r1.id, { werte: { nummer: 'R2' } });
      assert.equal(await x.titel(r1.id), 'R2 – Hotel Seeblick');

      await x.d.werkbank.setzeMerkmale({ beruflich: false }, 'lena@example.org');
      assert.equal(await x.titel(r1.id), 'R2 – Atelier Nord');
      await x.d.werkbank.setzeMerkmale({ beruflich: true }, 'lena@example.org');

      // Person: erst fremd, mit einem Konto gleichen Namens gehört sie zu uns.
      const tina = await x.lege('person', { vorname: 'Tina', nachname: 'Beispiel' });
      const r3 = await x.lege('rechnung', { nummer: 'R3', von: tina.id, an: kundin.id });
      assert.equal(await x.titel(r3.id), 'R3 – Tina Beispiel');
      await x.konten.legeBenutzerAn({ email: 'tina@example.org', name: 'Tina Beispiel' }, x.lena.id);
      assert.equal(await x.titel(r3.id), 'R3 – Hotel Seeblick');
    });

    it('Update des Pakets bringt die Gegenseite auch an ein von Hand umbenanntes Feld; alte Mappen bekommen den neuen Titel', async () => {
      const x = await aufbau(db(), typen('', '{nummer} – {von}'));
      const lena = await x.lege('person', { vorname: 'Lena', nachname: 'Muster' });
      const mieter = await x.lege('person', { vorname: 'Ali', nachname: 'Beispiel' });
      const r1 = await x.lege('rechnung', { nummer: 'R1', von: lena.id, an: mieter.id });
      assert.equal(await x.titel(r1.id), 'R1 – Lena Muster');
      const typ = (await x.d.mappentypen.listeTypen()).find((y) => y.id === x.ids.rechnung)!;
      await x.d.mappentypen.aendereTyp(typ.id, {
        ...typ,
        felder: typ.felder.map((f) => (f.key === 'von' ? { ...f, label: 'Aussteller' } : f)),
      });

      await x.installiere('1.1.0', typen(...NEU));
      const danach = (await x.d.mappentypen.listeTypen()).find((y) => y.id === x.ids.rechnung)!;
      assert.deepEqual(
        [danach.felder.find((f) => f.key === 'von')!.gegenseite, danach.felder.find((f) => f.key === 'von')!.label],
        ['an', 'Aussteller'],
      );
      assert.equal(danach.titelVorlage, NEU[1]);
      assert.equal(await x.titel(r1.id), 'R1 – Ali Beispiel');
    });

    it('Export: Spalte „Gegenseite“ mit Überschrift; ohne die Einstellung gibt es die Spalte nicht', async () => {
      const x = await aufbau(db());
      const typ = (await x.d.mappentypen.listeTypen()).find((y) => y.id === x.ids.rechnung)!;
      assert.deepEqual(exportSpalten([typ], 'liste'), ['_titel', '_gegenseite']);
      assert.equal(spaltenKopf('_gegenseite', [typ]), 'Gegenseite');
      const m = { typId: typ.id, titel: 'x', werte: { von: 'wir', an: 'kundin' } } as never;
      const quelle = {
        typen: new Map([[typ.id, typ]]),
        titel: (id: string | null | undefined) => id ?? '',
        istEigen: (id: string) => id === 'wir',
      };
      assert.deepEqual(zeile(m, ['_gegenseite'], quelle).text, ['kundin']);
      const ohne = await x.d.mappentypen.aendereTyp(typ.id, {
        ...typ,
        titelVorlage: '{nummer}',
        felder: typ.felder.map(({ gegenseite: _g, ...f }) => f),
      });
      assert.ok(!JSON.stringify(ohne.trefferlisten).includes('_gegenseite'));
    });

    it('Frage nach der eigenen Organisation: nur mit dem eigenen Namen und nur, wer das Merkmal setzen darf', async () => {
      const x = await aufbau(db());
      const firma = await x.lege('organisation', { name: 'Lena Muster Fotografie' });
      const fremd = await x.lege('organisation', { name: 'Hotel Seeblick' });
      const r1 = await x.lege('rechnung', { nummer: 'R1', von: firma.id, an: fremd.id });
      const r2 = await x.lege('rechnung', { nummer: 'R2', von: fremd.id });
      const ich = async (b: { id: string }, rolle: 'admin' | 'mitglied') =>
        x.d.rechtepruefung.zugriff({ ...(await x.konten.listeBenutzer()).find((y) => y.id === b.id)!, rolle } as never);
      const frage = async (id: string, z: Awaited<ReturnType<typeof ich>>) => (await x.d.mappen.holeMappe(id, z)).eigeneFrage;
      const verwaltend = await ich(x.lena, 'admin');
      assert.deepEqual(await frage(r1.id, verwaltend), { id: firma.id, titel: 'Lena Muster Fotografie', feld: 'eigene_organisation' });
      assert.equal(await frage(r2.id, verwaltend), undefined, 'fremder Name');
      assert.equal(await frage(r1.id, await ich(x.lena, 'mitglied')), undefined, 'ohne Verwaltungsmodus');
      assert.equal(await frage(r1.id, await ich(x.jonas, 'mitglied')), undefined, 'verwaltet nicht');
      await x.d.mappen.aendereMappe(firma.id, { werte: { eigene_organisation: true } });
      assert.equal(await frage(r1.id, verwaltend), undefined, 'gilt schon als eigene');
    });
  });
