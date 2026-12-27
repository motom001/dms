/**
 * Mitgelieferte Automatisierungen laufen unter dem Dienstkonto ihres Pakets (#1247): mit genau dessen Rechten (ohne Code
 * die eigenen Mappentypen, mit Code die bestätigten), mit verständlichem Abbruch, wenn ein Recht fehlt, im Verlauf des
 * Pakets; Kopien und eigene laufen weiter als „Automatisierung“. Paket und Personen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import { paketRechte } from '../../shared/src/pakete';
import { Automatisierungen, speicherAutomatisierungRepo } from '../src/automatisierung';
import '../src/automatisierung/automatisierung-karten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { zipPuffer } from '../src/formate/zip';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const WASM = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
const archiv = (d: Record<string, string | Buffer>) =>
  zipPuffer(
    Object.entries(d).map(([name, inhalt]) => ({ name, daten: Buffer.isBuffer(inhalt) ? inhalt : Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );
const TYPEN = `- schluessel: ausweis
  name: Ausweis
  felder:
    - { key: bezeichnung, label: Bezeichnung, typ: text }
    - { key: stand, label: Stand, typ: text }
  register:
    - { key: ausweis, name: Ausweis, art: felder, felder: [bezeichnung, stand] }
`;
const AUTOS = `- schluessel: pruefen
  name: Ausweis vormerken
  eingeschaltet: true
  wenn: { art: mappe.angelegt, typ: ausweis }
  dann:
    - { art: feld, werte: { stand: "vorgemerkt" } }
- schluessel: taeglich
  name: Übersicht verschicken
  eingeschaltet: true
  wenn: { art: zeitplan, uhrzeit: "00:00", tage: [1, 2, 3, 4, 5, 6, 7], jeBenutzer: true }
  dann:
    - { art: zusammenfassung }
`;
const paket = (code = '') => ({
  'manifest.yaml': `schema: 1\nid: haushalt\nname: Haushalt\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.285.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  automatisierungen: inhalt/automatisierungen.yaml\n${code}`,
  'inhalt/mappentypen.yaml': TYPEN,
  'inhalt/automatisierungen.yaml': AUTOS,
  ...(code ? { 'code/modul.wasm': WASM } : {}),
});

async function aufbau(code = '') {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(
    speicherKontoRepo(),
    () => null,
    () => 'http://localhost',
    d.systemtypen.benutzerspiegel(),
  );
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: markus } = await konten.einrichten({ email: 'markus@example.org', name: 'Markus', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  await konten.systemkonto('automatisierung');
  d.systemkonten = (k) => konten.systemkonto(k);
  d.dienstkonten = async (id) => {
    const p = (await d.kern.repo.listePakete()).find((x) => x.id === id);
    return p ? konten.dienstkonto(id, p.name, !!p.laeufer) : undefined;
  };
  const motor = new Automatisierungen({ dienst: d, repo: speicherAutomatisierungRepo(() => Date.now()) });
  const p = new Paketverwaltung(d, {
    version: () => '0.285.0',
    abruf: async (u) => {
      throw new Error(`404 ${u}`);
    },
    katalogUrl: 'https://katalog.test/katalog.json',
    dienstkonto: async (id, name, mitCode) => (await konten.dienstkonto(id, name, mitCode)).id,
  });
  const h = await p.hochladen(archiv(paket(code)), ICH);
  await p.installiere({ upload: h.upload, bestaetigt: true, rechteBestaetigt: true, automatisierungen: ['pruefen', 'taeglich'] }, ICH);
  const typId = (await d.kern.repo.listePakete()).find((x) => x.id === 'haushalt')!.typen.ausweis;
  const auto = (await motor.uebersicht()).automatisierungen.find((a) => a.name === 'Ausweis vormerken')!;
  const lege = async () => {
    const m = await d.mappen.legeMappeAn({ typId, werte: { bezeichnung: 'Personalausweis' } }, markus.id);
    await motor.ereignis({
      id: crypto.randomUUID(),
      art: 'mappe.angelegt',
      daten: { mappe: m.id, typ: typId },
      ausloeser: { art: 'benutzer', id: markus.id, konto: markus.id },
      erstellt: new Date().toISOString(),
    } as KatalogEreignis);
    return m;
  };
  const lauf = async (id: string) => {
    for (let i = 0; i < 300; i++) {
      const l = (await motor.laeufe(id)).find((x) => x.zustand !== 'laeuft');
      if (l) return l;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error('kein Lauf');
  };
  return { d, konten, markus, motor, typId, auto, lege, lauf };
}

describe('Mitgelieferte Automatisierungen unter dem Dienstkonto des Pakets (#1247)', () => {
  it('Rechte ohne Code: Lesen in der ganzen Ablage, Schreiben nur in eigenen Mappentypen; mit Code die bestätigten', () => {
    assert.deepEqual(paketRechte({ typen: { ausweis: 't1', pass: 't2' } }), {
      lesen: ['*'],
      schreiben: ['ausweis', 'pass'],
      dokumente: 'lesen',
    });
    const rechte = { lesen: ['dms:post'], schreiben: [], dokumente: 'lesen' as const };
    assert.equal(paketRechte({ typen: {}, laeufer: { rechte } as never }), rechte);
  });

  it('ohne Code: läuft unter dem Paket, schreibt in eigene Typen, steht im Verlauf des Pakets', async () => {
    const x = await aufbau();
    const m = await x.lege();
    const l = await x.lauf(x.auto.id);
    assert.equal(l.zustand, 'abgeschlossen', l.fehler ?? '');
    assert.equal((await x.d.mappen.holeMappe(m.id)).mappe.werte.stand, 'vorgemerkt');
    assert.ok(await x.konten.dienstkontoVon('haushalt'), 'Dienstkonto angelegt');
    const verlauf = await x.d.kern.repo.paketVerlauf('haushalt', { anzahl: 20 });
    assert.ok(JSON.stringify(verlauf).includes('"art":"automatisierung"'), 'Lauf im Verlauf des Pakets');
  });

  it('mit Code ohne Schreibrecht: bricht mit verständlichem Grund ab', async () => {
    const x = await aufbau('code:\n  sprache: c\n  quelle: code/\n  ereignisse: [dokument.hochgeladen]\n  rechte:\n    lesen: [ausweis]\n');
    const m = await x.lege();
    const l = await x.lauf(x.auto.id);
    assert.equal(l.zustand, 'fehlgeschlagen');
    assert.match(l.fehler ?? '', /Paket „Haushalt“/);
    assert.equal((await x.d.mappen.holeMappe(m.id)).mappe.werte.stand ?? null, null, 'nichts geschrieben');
  });

  it('ohne Code, eigener Mappentyp am Typ verwehrt (#686): übersprungen mit Grund, nichts geschrieben', async () => {
    const x = await aufbau();
    assert.ok(
      (await x.d.typpakete.paketeAmTyp(x.typId)).some((p) => p.id === 'haushalt'),
      'steht unter „Pakete“ am Typ',
    );
    await x.d.typpakete.setzePaketVerwehrt(x.typId, 'haushalt', true, ICH.email);
    const m = await x.lege();
    const l = await x.lauf(x.auto.id);
    assert.equal(l.zustand, 'uebersprungen');
    assert.match(l.schritte[1]?.text ?? '', /Paket „Haushalt“/);
    assert.equal((await x.d.mappen.holeMappe(m.id)).mappe.werte.stand ?? null, null, 'nichts geschrieben');
  });

  it('nennt das Ereignis nur eine Person (#2585): läuft für sie, ihre Benutzer-Mappe bleibt dem Paket verwehrt', async () => {
    const x = await aufbau();
    const bekam: string[] = [];
    x.d.zusammenfassungAn = async (b) => {
      bekam.push(b);
      return { grund: 'verschickt' } as Awaited<ReturnType<NonNullable<Dienst['zusammenfassungAn']>>>;
    };
    const taeglich = (await x.motor.uebersicht()).automatisierungen.find((a) => a.name === 'Übersicht verschicken')!;
    await x.motor.zeitplan();
    const l = await x.lauf(taeglich.id);
    assert.equal(l.zustand, 'abgeschlossen', JSON.stringify(l.schritte));
    assert.deepEqual(bekam, [x.markus.id]);
  });

  it('eine Kopie läuft als „Automatisierung“ – auch mit Rechten, die das Paket nicht hat', async () => {
    const x = await aufbau('code:\n  sprache: c\n  quelle: code/\n  ereignisse: [dokument.hochgeladen]\n  rechte:\n    lesen: [ausweis]\n');
    const kopie = await x.motor.kopiere(x.auto.id, x.markus.id);
    await x.motor.aendere(kopie.id, { aktiv: true }, x.markus.id).catch(() => null);
    await x.motor.aendere(x.auto.id, { aktiv: false }, x.markus.id).catch(() => null);
    const m = await x.lege();
    const l = await x.lauf(kopie.id);
    assert.equal(l.zustand, 'abgeschlossen', l.fehler ?? '');
    assert.equal((await x.d.mappen.holeMappe(m.id)).mappe.werte.stand, 'vorgemerkt');
  });
});
