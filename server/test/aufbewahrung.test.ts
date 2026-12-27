/**
 * Aufbewahrungsfrist an der Mappe (#2594): festgehalten beim Anlegen, wird von selbst nur länger, gilt nach dem Ausschalten
 * des Archivmodus und im Papierkorb weiter, lässt sich mit Begründung aufheben oder neu berechnen – jeweils mit dauerhaftem
 * Eintrag im Löschprotokoll. Im Speicher und in PostgreSQL gleich; dazu die Übernahme vorhandener Mappen (Migration 147).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it, mock } from 'node:test';
import { type Archiv, type Aufbewahrung, fristAngabe, fristNachAenderung, fristNachEinstellung, fristNeu } from '../../shared/src/archiv';
import { wechselText } from '../../shared/src/loeschprotokoll';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { migriere } from '../src/datenbank/db';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { bereicheDerRoute, heikleHandlung, NUR_GESAMT } from '../src/werkbank/verwaltungsbereiche';
import { eigeneDatenbank, MIGRATIONEN } from './hilfe-db';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const ICH = { id: '00000000-0000-4000-8000-0000000000aa', rolle: 'admin' };
const ARCHIV: Archiv = { jahre: 8, stichtag: 'datum' };
const JAHR = new Date().getFullYear();
const gesperrt = (e: unknown) => e instanceof Fachfehler && e.status === 409 && /Aufbewahrungspflicht/.test(e.message);
const status = (n: number) => (e: unknown) => e instanceof Fachfehler && e.status === n;
/** Ab jetzt ist es so viele Tage später (nur die Uhr, keine Zeitgeber). */
const spaeter = (tage: number) => mock.timers.enable({ apis: ['Date'], now: Date.now() + tage * 86_400_000 });

const FELDER = [
  { key: 'name', label: 'Name', typ: 'text' },
  { key: 'datum', label: 'Rechnungsdatum', typ: 'datum' },
];

describe('Frist an der Mappe: Rechnung (#2594)', () => {
  const erstellt = '2026-03-01T10:00:00Z';
  const m = (datum: string | null, aufbewahrung?: Aufbewahrung | null) => ({ werte: { datum }, erstellt, aufbewahrung });
  const nach = (alt: ReturnType<typeof m>, datum: string | null, archiv: Archiv | null = ARCHIV, jetzt = '2028-06-01T10:00:00Z') =>
    fristAngabe({ aufbewahrung: fristNachAenderung(archiv, alt, { datum }, true, new Date(jetzt)) });
  const mit = (datum: string | null, archiv = ARCHIV) => m(datum, fristNeu(archiv, m(datum)));

  it('späterer Stichtag verlängert; ein früherer verkürzt höchstens bis zur Mindestfrist', () => {
    assert.equal(nach(mit('2026-02-01'), '2027-02-01'), '2035-12-31');
    assert.equal(nach(mit('2027-02-01'), '2010-02-01'), '2035-12-31', 'mindestens ab dem Vorjahr der Änderung');
    assert.equal(nach(mit('2062-02-01'), '2026-02-01'), '2035-12-31', 'vertipptes Jahr lässt sich richtigstellen');
    assert.equal(nach(mit('2020-02-01'), '2010-02-01'), '2028-12-31', 'schon früher als die Mindestfrist: nie noch früher');
    assert.equal(nach(mit('2020-02-01'), null), '2034-12-31', 'geleert: ab Anlagedatum');
  });

  it('am ersten Tag nach dem Anlegen lässt sich der Stichtag frei berichtigen', () => {
    assert.equal(nach(mit(null), '2019-05-01', ARCHIV, '2026-03-02T09:00:00Z'), '2027-12-31');
    assert.equal(nach(mit(null), '2019-05-01', ARCHIV, '2026-03-02T11:00:00Z'), '2034-12-31');
  });

  it('läuft noch nicht: gefüllt beginnt die Frist, geleert läuft sie wieder nicht', () => {
    const offen: Archiv = { ...ARCHIV, leererStichtag: 'laeuftNicht' };
    assert.equal(fristAngabe(mit(null, offen)), 'offen');
    assert.equal(nach(mit(null, offen), '2028-01-05', offen), '2036-12-31');
    assert.equal(nach(mit(null, offen), '2001-01-05', offen), '2035-12-31');
    assert.equal(nach(mit('2028-01-05', offen), null, offen), 'offen');
  });

  it('Einstellung: kürzer oder aus ändert nichts, länger verlängert; fehlt das Stichtag-Feld, bleibt das Ende', () => {
    const alt = mit('2026-02-01');
    const f = (a: Archiv | null) => fristAngabe({ aufbewahrung: fristNachEinstellung(a, alt) });
    assert.equal(f(null), '2034-12-31');
    assert.equal(f({ jahre: 1, stichtag: 'datum' }), '2034-12-31');
    assert.equal(f({ jahre: 10, stichtag: 'datum' }), '2036-12-31');
    assert.equal(nach(alt, '2026-05-01', null), '2034-12-31', 'auch ohne Archivmodus gilt die Regel der Mappe');
    assert.equal(fristAngabe({ aufbewahrung: fristNachAenderung(null, alt, {}, false) }), '2034-12-31');
  });

  it('aufgehoben: bleibt beim Bearbeiten aufgehoben, eine neue Einstellung gilt wieder', () => {
    const auf = m('2026-02-01', { ...fristNeu(ARCHIV, m('2026-02-01'))!, aufgehoben: '2027-01-01T00:00:00Z' });
    assert.equal(nach(auf, '2027-02-01'), null);
    assert.equal(fristAngabe({ aufbewahrung: fristNachEinstellung({ jahre: 2, stichtag: 'datum' }, auf) }), '2028-12-31');
  });
});

/** Dieselben Abläufe mit jedem Repo. */
function ablaeufe(repo: () => Promise<Repo>) {
  afterEach(() => mock.timers.reset());

  async function aufbau(archiv: Archiv | null = ARCHIV) {
    const r = await repo();
    const d = new Dienst(r, speicherDateien(), { einstellungen: speicherEinstellungen() });
    await d.papierkorbVerwaltung.setzePapierkorbTage(30);
    const t = await d.mappentypen.legeTypAn({ name: 'Beleg', titelVorlage: '{name}', archiv, felder: FELDER });
    const lege = (name: string, datum: string | null) => d.mappen.legeMappeAn({ typId: t.id, werte: { name, datum } });
    const z = await d.rechtepruefung.zugriff(ICH as never);
    const bis = async (id: string) => (await d.mappen.holeMappe(id)).aufbewahrenBis;
    const eintraege = async () => (await r.loeschprotokoll({ max: 100 })).eintraege;
    return { r, d, t, z, lege, bis, eintraege };
  }

  it('Ausschalten und Lockern: vorhandene Mappen bleiben gesperrt, neue nicht; der Wechsel steht dauerhaft im Löschprotokoll', async () => {
    const { r, d, t, lege, bis, eintraege } = await aufbau();
    const alt = await lege('Alt', `${JAHR}-02-01`);
    const kurz = await d.mappentypen.aendereTyp(t.id, { ...t, archiv: { jahre: 1, stichtag: 'datum' } });
    assert.equal(await bis(alt.id), `${JAHR + 8}-12-31`);
    await d.mappentypen.aendereTyp(t.id, { ...kurz, archiv: null });
    await assert.rejects(d.loeschen.loescheMappe(alt.id, ICH.id), gesperrt);
    const neu = await lege('Neu', `${JAHR}-02-01`);
    assert.equal(await bis(neu.id), null);
    await d.loeschen.loescheMappe(neu.id, ICH.id);
    // Bearbeiten nach dem Ausschalten lässt die Frist stehen.
    await d.mappen.aendereMappe(alt.id, { werte: { name: 'Anders' } });
    assert.equal(await bis(alt.id), `${JAHR + 8}-12-31`);
    const archiv = async () => (await eintraege()).filter((e) => e.schritt === 'archiv').map((e) => wechselText(e));
    const erwartet = [
      '1 Jahr ab Rechnungsdatum → aus',
      '8 Jahre ab Rechnungsdatum → 1 Jahr ab Rechnungsdatum',
      'aus → 8 Jahre ab Rechnungsdatum',
    ];
    assert.deepEqual((await archiv()).sort(), erwartet.sort());
    // Das Aufräumen nach der eingestellten Dauer nimmt die Einträge über Löschungen mit, diese nicht.
    assert.ok((await eintraege()).some((e) => e.schritt === 'papierkorb'));
    await r.loeschprotokollAufraeumen(new Date(Date.now() + 86_400_000).toISOString());
    assert.equal((await eintraege()).length, 3);
    assert.equal((await archiv()).length, 3);
  });

  it('Speichern ohne Änderung am Archivmodus schreibt keinen Eintrag', async () => {
    const { d, t, eintraege } = await aufbau();
    await d.mappentypen.aendereTyp(t.id, { ...t, name: 'Belege' });
    assert.equal((await eintraege()).length, 1);
  });

  it('Verlängern gilt für vorhandene Mappen, auch im Papierkorb; „zuletzt geändert“ bleibt', async () => {
    const { r, d, t, lege, bis } = await aufbau(null);
    const m = await lege('Offen', `${JAHR}-02-01`);
    const weg = await lege('Weg', `${JAHR}-02-01`);
    await d.loeschen.loescheMappe(weg.id, ICH.id);
    await d.mappentypen.aendereTyp(t.id, { ...t, archiv: ARCHIV });
    assert.equal(await bis(m.id), `${JAHR + 8}-12-31`);
    assert.equal((await r.holeMappe(m.id))?.geaendert, m.geaendert);
    await assert.rejects(d.papierkorbVerwaltung.loescheEndgueltig([weg.id], ICH, true), gesperrt);
    // Wiederhergestellt trägt sie ihre Frist weiter.
    await d.papierkorbVerwaltung.stelleWiederHer(weg.id, ICH as never);
    assert.equal(await bis(weg.id), `${JAHR + 8}-12-31`);
  });

  it('Stichtag ändern: nach dem ersten Tag nicht unter die Mindestfrist; die Historie nennt das wirkliche Ende', async () => {
    const { d, lege, bis } = await aufbau();
    const m = await lege('Beleg', `${JAHR + 3}-02-01`);
    spaeter(3);
    const ende = `${Math.max(JAHR, new Date().getFullYear() - 1) + 8}-12-31`;
    await d.mappen.aendereMappe(m.id, { werte: { datum: '2001-02-01' } });
    assert.equal(await bis(m.id), ende);
    await assert.rejects(d.loeschen.loescheMappe(m.id, ICH.id), gesperrt);
    const h = (await d.mappenHistorie.historie(m.id)).flatMap((x) => x.daten.aenderungen ?? []).find((x) => x.label === 'Aufbewahren bis');
    assert.deepEqual([h?.alt, h?.neu], [`31.12.${JAHR + 11}`, ende.split('-').reverse().join('.')]);
  });

  it('eine Mappe aufheben: nur mit Begründung; danach löschbar, Historie und Löschprotokoll nennen beides', async () => {
    const { d, z, lege, bis, eintraege } = await aufbau();
    const m = await lege('Beleg', `${JAHR}-02-01`);
    assert.deepEqual(await d.mappenArchiv.fristVorschau(z, m.id), { frist: `${JAHR + 8}-12-31`, neu: `${JAHR + 8}-12-31` });
    const hebe = (e: Record<string, unknown>) => d.mappenArchiv.fristAufheben(z, { mappeId: m.id, art: 'aufheben', ...e }, ICH.id);
    await assert.rejects(hebe({}), status(422));
    await assert.rejects(hebe({ grund: '   ' }), status(422));
    await assert.rejects(hebe({ grund: 'x'.repeat(201) }), status(422));
    await assert.rejects(hebe({ grund: 'x', art: 'irgendwas' }), status(422));
    await assert.rejects(hebe({ grund: 'x', art: 'neu' }), status(409), 'entspricht schon der Einstellung');
    assert.equal(await bis(m.id), `${JAHR + 8}-12-31`);
    assert.deepEqual(await hebe({ grund: 'Falsch abgelegt' }), { frist: null });
    assert.equal(await bis(m.id), null);
    await assert.rejects(hebe({ grund: 'Noch einmal' }), status(409));
    const e = (await eintraege()).find((x) => x.schritt === 'frist')!;
    assert.deepEqual([e.art, e.weg, e.mappeId, e.vonId, e.grundText], ['mappe', 'aufgehoben', m.id, ICH.id, 'Falsch abgelegt']);
    assert.equal(wechselText(e), `31.12.${JAHR + 8} → keine Frist`);
    assert.ok((await d.mappenHistorie.historie(m.id)).some((x) => /Falsch abgelegt/.test(String(x.daten.text ?? ''))));
    await d.loeschen.loescheMappe(m.id, ICH.id);
  });

  it('eine Mappe neu berechnen: Frist nach der heutigen Einstellung', async () => {
    const { d, t, z, lege, bis } = await aufbau();
    const m = await lege('Beleg', `${JAHR}-02-01`);
    await d.mappentypen.aendereTyp(t.id, { ...t, archiv: { jahre: 2, stichtag: 'datum' } });
    assert.equal((await d.mappenArchiv.fristVorschau(z, m.id)).neu, `${JAHR + 2}-12-31`);
    await d.mappenArchiv.fristAufheben(z, { mappeId: m.id, art: 'neu', grund: 'Zwei Jahre genügen' }, ICH.id);
    assert.equal(await bis(m.id), `${JAHR + 2}-12-31`);
  });

  it('alle Mappen eines Typs: zählt die abweichenden, rechnet sie neu, auch im Papierkorb; ein Eintrag', async () => {
    const { d, t, z, lege, bis, eintraege } = await aufbau(null);
    const a = await lege('A', `${JAHR}-02-01`);
    const b = await lege('B', `${JAHR}-03-01`);
    const c = await lege('C', `${JAHR}-04-01`);
    await d.loeschen.loescheMappe(b.id, ICH.id);
    const an = await d.mappentypen.aendereTyp(t.id, { ...t, archiv: ARCHIV });
    assert.deepEqual(await d.mappenArchiv.fristenAbweichend(t.id), { mappen: 0 });
    await d.mappenArchiv.fristAufheben(z, { mappeId: c.id, art: 'aufheben', grund: 'Test' }, ICH.id);
    await d.mappentypen.aendereTyp(t.id, { ...an, archiv: null });
    assert.deepEqual(await d.mappenArchiv.fristenAbweichend(t.id), { mappen: 2 }, 'die aufgehobene zählt nicht');
    await assert.rejects(d.mappenArchiv.fristenAngleichen({ typId: t.id }, ICH.id), status(422));
    assert.deepEqual(await d.mappenArchiv.fristenAngleichen({ typId: t.id, grund: 'Versehen' }, ICH.id), { mappen: 2 });
    assert.equal(await bis(a.id), null);
    assert.equal(await d.papierkorbVerwaltung.loescheEndgueltig([b.id], ICH, true), 1);
    await assert.rejects(d.mappenArchiv.fristenAngleichen({ typId: t.id, grund: 'Versehen' }, ICH.id), status(409));
    const e = (await eintraege()).filter((x) => x.schritt === 'frist' && x.art === 'typ');
    assert.deepEqual(
      e.map((x) => [x.typ, x.mappeId, x.grundText, wechselText(x)]),
      [['Beleg', null, 'Versehen', 'aus · Fristen von 2 Mappen geändert']],
    );
  });

  it('„Aufbewahrung abgelaufen“ und Datenexport folgen der Mappe, auch nach dem Ausschalten', async () => {
    const { d, t, lege } = await aufbau();
    await lege('Abgelaufen', '2010-02-01');
    await lege('Läuft', `${JAHR}-02-01`);
    await d.mappentypen.aendereTyp(t.id, { ...t, archiv: null });
    assert.deepEqual(
      (await d.mappenArchiv.darfWeg()).map((x) => [x.titel, x.aufbewahrenBis]),
      [['Abgelaufen', '2018-12-31']],
    );
  });
}

describe('Frist an der Mappe: Arbeitsspeicher (#2594)', () => ablaeufe(async () => speicherRepo()));

describe('Frist an der Mappe: PostgreSQL (#2594)', { skip: !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' }, () => {
  ablaeufe(async () => {
    const { pgRepo } = await import('../src/repo/pg');
    const { sql } = await eigeneDatenbank('aufbewahrung', { jeTest: true });
    await sql`INSERT INTO benutzer (id, haushalt_id, email, passwort_hash, rolle) VALUES (${ICH.id}, ${HAUSHALT}, 'admin@example.org', 'x', 'admin')`;
    return pgRepo(sql, HAUSHALT) as never as Repo;
  });

  it('Migration 147: vorhandene Mappen bekommen die Frist, die bisher berechnet wurde – auch im Papierkorb', async () => {
    const db = await eigeneDatenbank('aufbewahrung_alt', { migrieren: false });
    const ordner = mkdtempSync(join(tmpdir(), 'migrationen-'));
    try {
      for (const f of readdirSync(MIGRATIONEN)) if (f < '147') copyFileSync(join(MIGRATIONEN, f), join(ordner, f));
      await migriere(db.sql, ordner);
      const { sql } = db;
      const typ = async (archiv: Archiv | null) =>
        (
          await sql`INSERT INTO mappentypen (id, haushalt_id, name, schluessel, felder, trefferlisten, archiv)
            VALUES (${randomUUID()}, ${HAUSHALT}, ${`T ${randomUUID()}`}, ${`t_${randomUUID().slice(0, 8)}`}, ${sql.json(FELDER)}, '[]', ${archiv ? sql.json({ ...archiv }) : null}) RETURNING id`
        )[0].id as string;
      const lege = async (typId: string, datum: string | null, erstellt = '2025-12-31T23:30:00Z') =>
        (
          await sql`INSERT INTO mappen (id, haushalt_id, typ_id, werte, erstellt) VALUES (${randomUUID()}, ${HAUSHALT}, ${typId}, ${sql.json({ datum })}, ${erstellt}) RETURNING id`
        )[0].id as string;
      const an = await typ(ARCHIV);
      const offen = await typ({ ...ARCHIV, leererStichtag: 'laeuftNicht' });
      const ids = {
        mitDatum: await lege(an, '2020-05-01'),
        leer: await lege(an, null),
        offen: await lege(offen, null),
        ohne: await lege(await typ(null), '2020-05-01'),
        korb: await lege(an, '2021-05-01'),
      };
      await sql`INSERT INTO papierkorb (id, haushalt_id, typ_id, mappe, verweise, dokumente, notizen, aufgaben)
        SELECT id, haushalt_id, typ_id, to_jsonb(mappen), '[]', '[]', '[]', '[]' FROM mappen WHERE id = ${ids.korb}`;
      await sql`DELETE FROM mappen WHERE id = ${ids.korb}`;
      await migriere(sql, MIGRATIONEN);
      const { pgRepo } = await import('../src/repo/pg');
      const r = pgRepo(sql, HAUSHALT) as never as Repo;
      const frist = async (id: string) => (await r.holeMappe(id))?.aufbewahrung;
      assert.deepEqual(await frist(ids.mitDatum), { ...ARCHIV, bis: '2028-12-31' });
      assert.deepEqual(await frist(ids.leer), { ...ARCHIV, bis: '2034-12-31' }, 'Anlagedatum in der Zeitzone der Ablage: schon 2026');
      assert.deepEqual(await frist(ids.offen), { ...ARCHIV, leererStichtag: 'laeuftNicht', bis: null });
      assert.equal(await frist(ids.ohne), undefined);
      assert.deepEqual((await r.papierkorb()).find((x) => x.id === ids.korb)?.aufbewahrung, { ...ARCHIV, bis: '2029-12-31' });
    } finally {
      rmSync(ordner, { recursive: true, force: true });
      await db.ende();
    }
  });
});

describe('Frist aufheben: nur Gesamte Verwaltung, frisch angemeldet (#2594)', () => {
  it('alle Wege sind zugeordnet, die ändernden verlangen eine frische Anmeldung', () => {
    for (const pfad of ['/api/werkbank/archiv/frist', '/api/werkbank/archiv/fristen']) {
      assert.deepEqual(bereicheDerRoute('POST', pfad), [NUR_GESAMT]);
      assert.deepEqual(bereicheDerRoute('GET', `${pfad}/:id`), [NUR_GESAMT]);
      assert.equal(heikleHandlung('POST', pfad, {}), 'aufbewahrung');
    }
  });
});
