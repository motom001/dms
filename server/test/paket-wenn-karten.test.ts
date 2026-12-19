/**
 * Eigene Wenn-Karten aus Paketen (#1318): Anmeldung im Manifest (`code.wenn_karten`), Werte nur wie angemeldet, Auslösen
 * nur durch das Paket selbst über sein Dienstkonto, Mappe nur eines angemeldeten Typs, Bremse je Minute, Verlauf ohne
 * Werte, Probleme im Editor und Ausschalten, wenn das Paket die Karte nicht mehr anbietet. Personen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  automatisierungsProbleme,
  bereinigeAutomatisierung,
  PAKET_WENN_GRENZEN,
  paketWennWerte,
  platzhalterFuer,
  type WennPaket,
} from '../../shared/src/automatisierung';
import { liesCode } from '../../shared/src/pakete';
import { Automatisierungen, speicherAutomatisierungRepo } from '../src/automatisierung';
import '../src/automatisierung/automatisierung-karten';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../src/anmeldung/apischluessel';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { schluesselRecht } from '../src/laeufer/verwaltung';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { pruefeZugang, routen, type Anfrage, type Route } from '../src/http/routen';
import { zipPuffer } from '../src/formate/zip';
import { wieImModus } from './hilfen';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const WASM = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
const archiv = (d: Record<string, string | Buffer>) =>
  zipPuffer(
    Object.entries(d).map(([name, inhalt]) => ({ name, daten: Buffer.isBuffer(inhalt) ? inhalt : Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );
const WENN = `  rechte:
    lesen: [dms:post]
  wenn_karten:
    - schluessel: rechnung_erkannt
      name: Neue Rechnung erkannt
      beschreibung: Das Paket hat in der Post eine Rechnung erkannt.
      mappentypen: [dms:post]
      werte:
        - { schluessel: betrag, name: Betrag, typ: zahl }
    - schluessel: konto_leer
      name: Konto fast leer
      werte:
        - { schluessel: konto, name: Konto, typ: text }
        - { schluessel: dringend, name: Dringend, typ: janein }
`;
const manifest = (karten: string) =>
  `schema: 1\nid: rechnungen\nname: Rechnungen\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.285.0"\ninhalt: {}\ncode:\n  sprache: c\n  quelle: code/\n  ereignisse: [dokument.hochgeladen]\n${karten}`;

async function aufbau() {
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
  const zeit = { jetzt: Date.parse('2026-11-10T10:00:00Z') };
  const motor = new Automatisierungen({ dienst: d, repo: speicherAutomatisierungRepo(() => zeit.jetzt), uhr: () => zeit.jetzt });
  const p = new Paketverwaltung(d, {
    version: () => '0.285.0',
    abruf: async (u) => {
      throw new Error(`404 ${u}`);
    },
    katalogUrl: 'https://katalog.test/katalog.json',
  });
  const installiere = async (karten = WENN) => {
    const h = await p.hochladen(archiv({ 'manifest.yaml': manifest(karten), 'code/modul.wasm': WASM }), ICH);
    return p.installiere({ upload: h.upload, bestaetigt: true, rechteBestaetigt: true }, ICH);
  };
  const schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
  const tabelle = routen(d, konten, { apiSchluessel: schluessel, automatisierungen: motor });
  const route = (m: string, pfad: string) => tabelle.find((y) => y.methode === m && y.pfad === pfad)!;
  const alsPaket = async (paketId: string, karte: string, body: unknown) => {
    const konto = await konten.dienstkonto(paketId, paketId);
    d.kern.paketKonten.set(konto.id, paketId);
    const laeufer = (await d.kern.repo.listePakete()).find((y) => y.id === paketId)!.laeufer!;
    const k = await schluessel.fuerDienstkonto(konto, schluesselRecht(laeufer));
    const anfrage = { body, params: { karte }, query: {}, ip: '127.0.0.1' } as unknown as Anfrage;
    const rt = route('POST', '/api/v1/pakete/wenn/:karte');
    await pruefeZugang(rt as Route, anfrage, (n) => (n === 'authorization' ? `Bearer ${k}` : undefined), konten, schluessel);
    return rt.handler(anfrage);
  };
  const alsMensch = async (karte: string, body: unknown) =>
    route('POST', '/api/pakete/wenn/:karte').handler({
      body,
      params: { karte },
      query: {},
      ip: '1',
      benutzer: wieImModus((await konten.listeBenutzer()).find((b) => b.id === markus.id)!),
    } as unknown as Anfrage);
  const benachrichtigungen = async () => (await d.ohneLeserecht.alleAufgaben()).filter((x) => x.empfaengerId === markus.id);
  const lege = (wenn: Record<string, unknown>, text: string) =>
    motor.lege(
      {
        name: 'Hinweis vom Paket',
        aktiv: true,
        wenn,
        dann: [{ id: 'a', art: 'aufgabe', als: 'benachrichtigung', empfaenger: [{ art: 'person', id: markus.id }], text }],
      },
      markus.id,
    );
  return { d, konten, markus, motor, zeit, p, installiere, alsPaket, alsMensch, benachrichtigungen, lege };
}

/** Bis die Läufe im Hintergrund fertig sind. */
async function warte(bis: () => Promise<boolean>) {
  for (let i = 0; i < 200; i++) {
    if (await bis()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('kam nicht');
}

const fehler = async (p: Promise<unknown>, status: number) =>
  assert.rejects(p, (e: Error & { status?: number }) => {
    assert.equal(e.status, status, e.message);
    return true;
  });

describe('Wenn-Karten aus Paketen: Manifest und Werte (#1318)', () => {
  it('liest Karten mit Werten und Mappentypen; Mappentypen nur, die das Paket lesen darf, nie „*“', () => {
    const r = liesCode({
      sprache: 'c',
      rechte: { lesen: ['dms:post'] },
      wenn_karten: [
        { schluessel: 'a', name: 'A', mappentypen: ['dms:post'], werte: [{ schluessel: 'x', name: 'X', typ: 'zahl' }] },
        { schluessel: 'b', name: 'B' },
      ],
    });
    assert.deepEqual(r.fehler, []);
    assert.deepEqual(r.code!.wennKarten, [
      { schluessel: 'a', name: 'A', werte: [{ schluessel: 'x', name: 'X', typ: 'zahl' }], mappentypen: ['dms:post'] },
      { schluessel: 'b', name: 'B' },
    ]);
    const f = (wenn_karten: unknown, lesen = ['dms:post']) => liesCode({ sprache: 'c', rechte: { lesen }, wenn_karten }).fehler.join(' ');
    assert.notEqual(f([{ schluessel: 'a', name: 'A', mappentypen: ['dms:vertrag'] }]), '', 'nicht lesbarer Typ');
    assert.notEqual(f([{ schluessel: 'a', name: 'A', mappentypen: ['*'] }], ['*']), '', 'alle Typen');
    assert.notEqual(f([{ schluessel: 'A!', name: 'A' }]), '', 'Schlüssel');
    assert.notEqual(
      f([
        { schluessel: 'a', name: 'A' },
        { schluessel: 'a', name: 'B' },
      ]),
      '',
      'doppelt',
    );
    assert.notEqual(f([{ schluessel: 'a', name: 'A', werte: [{ schluessel: 'titel', name: 'T' }] }]), '', 'reservierter Platzhalter');
    assert.notEqual(f([{ schluessel: 'a', name: 'A', werte: [{ schluessel: 'x', name: 'X', typ: 'datei' }] }]), '', 'Werttyp');
    assert.notEqual(f(Array.from({ length: PAKET_WENN_GRENZEN.karten + 1 }, (_, i) => ({ schluessel: `k${i}`, name: 'K' }))), '');
  });

  it('Werte: nur angemeldete Schlüssel und Typen, Text ohne Steuerzeichen und gekürzt, Ja/Nein als Text', () => {
    const k = {
      schluessel: 'k',
      name: 'K',
      werte: [
        { schluessel: 'konto', name: 'Konto', typ: 'text' as const },
        { schluessel: 'betrag', name: 'Betrag', typ: 'zahl' as const },
        { schluessel: 'dringend', name: 'Dringend', typ: 'janein' as const },
      ],
    };
    const r = paketWennWerte(k, { konto: `Giro\u0000\n${'x'.repeat(600)}`, betrag: 12.5, dringend: true });
    assert.equal(r.fehler, null);
    assert.equal(r.werte.konto.length, PAKET_WENN_GRENZEN.wert);
    assert.ok(r.werte.konto.startsWith('Giro x'));
    assert.equal(r.werte.betrag, '12.5');
    assert.equal(r.werte.dringend, 'ja');
    assert.ok(paketWennWerte(k, { fremd: 'x' }).fehler);
    assert.ok(paketWennWerte(k, { betrag: '12' }).fehler);
    assert.ok(paketWennWerte(k, { konto: { a: 1 } }).fehler);
    assert.ok(paketWennWerte(k, ['x']).fehler);
    assert.deepEqual(paketWennWerte(k, undefined), { werte: {}, fehler: null });
  });

  it('Karte bereinigt; ohne Mappe nur Datum, Name, Zeitpunkt und die Werte als Platzhalter', () => {
    const d = bereinigeAutomatisierung({
      name: 'x',
      wenn: { art: 'paket', paket: 'rechnungen', karte: 'konto_leer', werte: ['konto', 'titel', 'konto', 'A!'], mappe: false, typ: 'egal' },
      dann: [{ id: 'a', art: 'stopp' }],
    });
    assert.deepEqual(d.wenn, { art: 'paket', paket: 'rechnungen', karte: 'konto_leer', werte: ['konto'], mappe: false });
    assert.deepEqual(
      platzhalterFuer(d.wenn, null).map((x) => x.key),
      ['heute', 'automatisierung', 'zeitpunkt', 'konto'],
    );
    const mit = platzhalterFuer(
      { art: 'paket', paket: 'rechnungen', karte: 'k', werte: ['betrag'], mappe: true, typ: null } as WennPaket,
      null,
    );
    assert.ok(mit.some((x) => x.key === 'titel') && mit.some((x) => x.key === 'betrag'));
  });
});

describe('Wenn-Karten aus Paketen: auslösen (#1318)', () => {
  it('im Kontext mit Typ-Ids; Probleme, wenn Paket oder Karte fehlt oder sich die Mappe geändert hat', async () => {
    const x = await aufbau();
    await x.installiere();
    const k = await x.motor.kontext();
    const karten = k.pakete?.find((p) => p.id === 'rechnungen')?.wennKarten;
    assert.deepEqual(
      karten?.map((c) => c.name),
      ['Neue Rechnung erkannt', 'Konto fast leer'],
    );
    const post = (await x.d.mappentypen.listeTypen()).find((t) => t.system === 'post')!;
    assert.deepEqual(karten?.[0].typen, [post.id]);
    const daten = (wenn: Record<string, unknown>) =>
      bereinigeAutomatisierung({
        name: 'x',
        wenn,
        dann: [{ id: 'a', art: 'aufgabe', als: 'benachrichtigung', empfaenger: [], text: 'x' }],
      });
    const p = (wenn: Record<string, unknown>) => automatisierungsProbleme(daten(wenn), k).join(' ');
    assert.doesNotMatch(p({ art: 'paket', paket: 'rechnungen', karte: 'konto_leer', werte: [], mappe: false }), /Wenn-Karte/);
    assert.match(p({ art: 'paket', paket: 'rechnungen', karte: 'fehlt', werte: [], mappe: false }), /nicht mehr an/);
    assert.match(p({ art: 'paket', paket: 'rechnungen', karte: 'konto_leer', werte: [], mappe: true }), /geändert/);
    assert.match(p({ art: 'paket', paket: 'weg', karte: 'konto_leer', werte: [], mappe: false }), /weg/);
  });

  it('nur das Paket über sein Dienstkonto; Werte als Platzhalter; Verlauf ohne Werte; Fehler werden abgelehnt', async () => {
    const x = await aufbau();
    await x.installiere();
    await x.lege(
      { art: 'paket', paket: 'rechnungen', karte: 'konto_leer', werte: ['konto', 'dringend'], mappe: false },
      'Konto {konto} (dringend: {dringend})',
    );
    await fehler(x.alsMensch('konto_leer', { werte: { konto: 'Giro' } }), 403);
    const r = (await x.alsPaket('rechnungen', 'konto_leer', { werte: { konto: 'Giro', dringend: true } })) as {
      status: number;
      body: unknown;
    };
    assert.equal(r.status, 202);
    assert.deepEqual(r.body, { angenommen: true });
    await warte(async () => (await x.benachrichtigungen()).length === 1);
    assert.equal((await x.benachrichtigungen())[0].text, 'Konto Giro (dringend: ja)');
    await fehler(x.alsPaket('rechnungen', 'fremd', {}), 404);
    await fehler(x.alsPaket('rechnungen', 'konto_leer', { werte: { betrag: 3 } }), 400);
    await fehler(x.alsPaket('rechnungen', 'konto_leer', { werte: { dringend: 'ja' } }), 400);
    const verlauf = JSON.stringify(await x.d.kern.repo.paketVerlauf('rechnungen', { anzahl: 50 }));
    assert.doesNotMatch(verlauf, /Giro/, 'Werte stehen nicht im Verlauf');
    assert.match(verlauf, /wenn:konto_leer/);
  });

  it('mit Mappe: Pflicht, nur angemeldete Typen, nur lesbar; die Felder der Mappe stehen bereit', async () => {
    const x = await aufbau();
    await x.installiere();
    const post = await x.d.post.legePostAn({ betreff: 'Stromrechnung' }, { id: x.markus.id, name: 'Markus' });
    await x.lege(
      { art: 'paket', paket: 'rechnungen', karte: 'rechnung_erkannt', werte: ['betrag'], mappe: true, typ: null },
      '{titel}: {betrag} €',
    );
    await fehler(x.alsPaket('rechnungen', 'rechnung_erkannt', { werte: { betrag: 42 } }), 400);
    await fehler(x.alsPaket('rechnungen', 'konto_leer', { mappe: post.id }), 400);
    await fehler(x.alsPaket('rechnungen', 'rechnung_erkannt', { mappe: '00000000-0000-4000-8000-00000000dead' }), 404);
    // Eine Mappe eines Typs, den die Karte nicht angemeldet hat (und den das Paket nicht lesen darf): wie verborgen.
    const werkstatt = await x.d.mappentypen.legeTypAn({
      name: 'Werkstatt',
      titelVorlage: '{nr}',
      felder: [{ key: 'nr', label: 'Nummer', typ: 'text' }],
      register: [{ key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr'] }],
    } as never);
    const fremd = await x.d.mappen.legeMappeAn({ typId: werkstatt.id, werte: { nr: 'W-1' } }, x.markus.id);
    await fehler(x.alsPaket('rechnungen', 'rechnung_erkannt', { mappe: fremd.id }), 404);
    await x.alsPaket('rechnungen', 'rechnung_erkannt', { mappe: post.id, werte: { betrag: 42 } });
    await warte(async () => (await x.benachrichtigungen()).some((a) => a.text === 'Stromrechnung: 42 €'));
  });

  it('Bremse: höchstens 30 je Paket und Minute (429), in der nächsten Minute wieder', async () => {
    const x = await aufbau();
    await x.installiere();
    for (let i = 0; i < PAKET_WENN_GRENZEN.jeMinute; i++) await x.motor.paketWenn('rechnungen', 'konto_leer', {});
    await fehler(x.motor.paketWenn('rechnungen', 'konto_leer', {}), 429);
    x.zeit.jetzt += 60_000;
    assert.deepEqual(await x.motor.paketWenn('rechnungen', 'konto_leer', {}), { automatisierungen: 0 });
  });

  it('bietet das Paket die Karte nicht mehr an oder ist es weg: Automatisierung aus und angehalten, mit Grund', async () => {
    const x = await aufbau();
    await x.installiere();
    const a = await x.lege({ art: 'paket', paket: 'rechnungen', karte: 'konto_leer', werte: [], mappe: false }, 'x');
    const b = await x.lege({ art: 'paket', paket: 'rechnungen', karte: 'rechnung_erkannt', werte: [], mappe: true, typ: null }, 'x');
    assert.equal(await x.motor.wennKartenWeg('rechnungen'), 0);
    await x.d.kern.repo.speicherePaket({
      ...(await x.d.kern.repo.listePakete()).find((p) => p.id === 'rechnungen')!,
      laeufer: {
        ...(await x.d.kern.repo.listePakete()).find((p) => p.id === 'rechnungen')!.laeufer!,
        wennKarten: [{ schluessel: 'konto_leer', name: 'Konto fast leer' }],
      },
    });
    assert.equal(await x.motor.wennKartenWeg('rechnungen'), 1);
    const aa = await x.motor.hole(a.id);
    const bb = await x.motor.hole(b.id);
    assert.equal(aa.aktiv, true);
    assert.equal(bb.aktiv, false);
    assert.match(bb.angehalten?.text ?? '', /nicht mehr/);
  });
});
