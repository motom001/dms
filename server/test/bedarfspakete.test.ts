/**
 * Fehlende Pakete im Moment des Bedarfs (#2389): Bei „Alles erledigen, ich prüfe danach“ holt Ablago ein Paket selbst, sobald
 * ein Brief es braucht, und erkennt den Brief neu – samt passender Ergänzung, bis zur Grenze aus „Welche Pakete darf Ablago
 * nutzen?“. Texte und Firmen sind erfunden (example.org).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG, type Darf } from '../../shared/src/darf';
import type { Register } from '../../shared/src/model';
import { darfAusCode } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { bedarfLage, merkeBedarfBekannt, setzeDarf } from '../src/pakete/index';
import { liesPaket, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { TEST_PROJEKT, testSigniert } from './katalogschluessel';

const KATALOG = 'https://katalog.test/katalog.json';
const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const HU = `Prüfstelle Beispiel GmbH · Prüfweg 1 · 01067 Musterstadt
Untersuchungsbericht Hauptuntersuchung
Amtliches Kennzeichen B-XY 123, Fahrzeug-Identifizierungsnummer WVWZZZ1KZ0W000001
Ergebnis: ohne festgestellte Mängel. Prüfplakette zugeteilt.`;
const ERKENNBAR = 'Untersuchungsbericht oder Prüfbericht: amtliches Kennzeichen, Fahrzeug-Identifizierungsnummer, Prüfplakette, Mängel';
const TYP = `- schluessel: hu_bericht
  name: Hauptuntersuchung
  erkennbarAn: "${ERKENNBAR}"
  felder:
    - { key: kennzeichen, label: Kennzeichen, typ: text }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [kennzeichen] }
    - { key: dokumente, name: Dokumente, art: dokumente }
`;
const code = (rechte = '{ dokumente: keine }', mehr = '  netz: []\n') =>
  `code:\n  sprache: c\n  ereignisse: []\n  rechte: ${rechte}\n${mehr}`;
/** Wie „Fahrzeuge – Abruf beim KBA“: Angebot zu einem QR-Code, das einen Dienst im Netz fragt. */
const ABRUF = code(
  '{ lesen: ["fahrzeuge:hu_bericht"], schreiben: ["fahrzeuge:hu_bericht"], dokumente: keine }',
  `  netz: [https://dienst.example.org]
  angebote:
    - { schluessel: abruf, mappentypen: ["fahrzeuge:hu_bericht"], code: { codeart: qr, muster: 'https://dienst.example.org/.+' }, text: Daten abrufen?, knopf: Abrufen }
`,
);
const EINGABE = `  einstellungen:
    - abschnitt: Zugang
      felder: [{ schluessel: konto, name: Konto, typ: text, pflicht: true }]
`;
const CODES = code('{ lesen: ["*"], dokumente: lesen, schnittstellen: ["dms:codes"] }');

interface Wunsch {
  darf?: Darf;
  bekannt?: boolean;
  /** Das Paket selbst bzw. das, was es braucht, bringt Code mit. */
  code?: 'paket' | 'braucht';
  braucht?: boolean;
  unsigniert?: boolean;
  /** Ergänzung zu „fahrzeuge“ im Katalog; `eingabe`: mit einem Pflichtfeld. */
  abruf?: 'ohne' | 'eingabe';
}

function paket(id: string, o: { typ?: boolean; code?: string; braucht?: string; ergaenzt?: string }) {
  return {
    'manifest.yaml': `schema: 1\nid: ${id}\nname: ${id}\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\nherausgeber: app.ablago\ndms: ">=0.339.0"\n${o.ergaenzt ? `ergaenzt: { paket: ${o.ergaenzt} }\n` : ''}${o.braucht ? `abhaengigkeiten:\n  ${o.braucht}: ">=1.0.0"\n` : ''}inhalt: ${o.typ ? '\n  mappentypen: inhalt/mappentypen.yaml\n' : '{}\n'}${o.code ?? ''}`,
    ...(o.typ ? { 'inhalt/mappentypen.yaml': TYP } : {}),
    ...(o.code ? { 'code/modul.wasm': '\0asm\u0001\0\0\0' } : {}),
  };
}

async function aufbau(w: Wunsch = {}) {
  const daten = new Map<string, Buffer>();
  const abrufe: string[] = [];
  const pakete = [
    paket('fahrzeuge', {
      typ: true,
      code: w.code === 'paket' ? code() : undefined,
      ...(w.braucht || w.code === 'braucht' ? { braucht: 'grundlage' } : {}),
    }),
    paket('grundlage', { code: w.code === 'braucht' ? code() : undefined }),
    ...(w.abruf
      ? [
          paket('fahrzeuge.abruf', {
            code: ABRUF + (w.abruf === 'eingabe' ? EINGABE : ''),
            braucht: 'fahrzeuge',
            ergaenzt: 'fahrzeuge',
          }),
          paket('codes', { code: CODES }),
        ]
      : []),
  ].map((d) => {
    const dateien = Object.entries(d).map(([name, x]) => ({ name, daten: Buffer.from(x) }));
    const p = liesPaket(new Map(dateien.map((x) => [x.name, x.daten])));
    const m = p.manifest;
    const zip = zipPuffer(dateien);
    daten.set(`https://katalog.test/${m.id}.zip`, zip);
    const typen = p.typen.map((x) => ({ schluessel: x.schluessel, name: x.name, erkennbarAn: ERKENNBAR }));
    return {
      ...{ id: m.id, name: m.name, beschreibung: m.beschreibung, autor: m.autor, lizenz: m.lizenz, aktuell: m.version },
      herausgeber: 'app.ablago',
      versionen: [
        {
          ...{ version: m.version, dms: m.dms, abhaengigkeiten: m.abhaengigkeiten, archiv: `${m.id}.zip` },
          ...(p.code ? { code: true, darf: darfAusCode(p.code.info, 'app.ablago') } : {}),
          ...(m.ergaenzt ? { ergaenzt: m.ergaenzt } : {}),
          inhalt: { mappentypen: typen, sichten: [], beispiele: 0 },
          sha256: createHash('sha256').update(zip).digest('hex'),
          groesse: zip.length,
          ...{ veroeffentlicht: '2026-12-01T00:00:00Z', quelle: '', readme: '', changelog: '' },
        },
      ],
    };
  });
  daten.set(KATALOG, Buffer.from(JSON.stringify({ format: 1, erstellt: '2026-12-01T00:00:00Z', quelle: '', pakete })));
  const einst = speicherEinstellungen();
  await einst.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', ...w.darf, hoechstens: {}, herkunft: 'neu' });
  if (w.bekannt !== false) await merkeBedarfBekannt(einst, 'admin@example.org');
  const repo = speicherRepo();
  const d = new Dienst(repo, speicherDateien(), { einstellungen: einst });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const felder: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr'] };
  await d.mappentypen.legeTypAn({ name: 'Rechnung', felder: [{ key: 'nr', label: 'Nummer', typ: 'text' }], register: [felder] });
  const netz = { an: true };
  const hole = async (url: string) => {
    abrufe.push(url);
    const b = netz.an ? daten.get(url) : undefined;
    if (!b) throw new Error(`404 ${url}`);
    return b;
  };
  const p = new Paketverwaltung(d, {
    version: () => '0.400.0',
    katalogUrl: KATALOG,
    projektSchluessel: TEST_PROJEKT,
    benutzer: async () => [],
    abruf: w.unsigniert ? hole : testSigniert(KATALOG, hole),
  });
  // Die Mappentypen des Katalogs kennt Ablago aus einem früheren Abruf; danach beginnt alles ohne gemerkten Katalog.
  await d.erkennung.fehlendePakete.merkeKatalog({ pakete } as never);
  d.erkennung.vorberechnung.holePakete = (post, k) => p.beiBedarf.fuerBrief(post, k);
  const brief = async (text = HU) => {
    const post = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const ziel = { register: 'dokumente', name: 'hu.pdf', typ: 'application/pdf' };
    const { dokument } = await d.dokumente.ladeHoch(post.id, ziel, Buffer.from('%PDF-1.4 x'), lena.id);
    await d.volltexte.schreibeVolltext(dokument.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
    await d.erkennung.vorberechnung.fertig();
    const v = ((await repo.erkennungLies(post.id))!.ergebnis as { vorberechnet?: { klass: Record<string, unknown> } }).vorberechnet!;
    const typen = v.klass.typen as Array<{ typId: string }>;
    return { fehlt: v.klass.fehlendesPaket, typ: typen[0] && (await repo.holeTyp(typen[0].typId))?.name };
  };
  const da = async () => (await repo.listePakete()).map((x) => x.id).sort();
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const nachsehen = async () => (await d.nachsehen.liste({ ich: { id: lena.id, rolle: 'admin' }, z: A })).filter((e) => e.art === 'paket');
  const zurueck = (id: string) => d.nachsehen.rueckgaengig(id, { ich: { id: lena.id, rolle: 'admin' }, z: A });
  return { p, einst, brief, da, abrufe, netz, nachsehen, zurueck };
}

describe('Fehlende Pakete im Moment des Bedarfs (#2389)', () => {
  it('holt ein Paket mit Vorlagen samt dem, was es braucht, und erkennt den Brief neu', async () => {
    const x = await aufbau({ braucht: true });
    assert.deepEqual(await x.brief(), { fehlt: undefined, typ: 'Hauptuntersuchung' });
    assert.deepEqual(await x.da(), ['fahrzeuge', 'grundlage']);
  });

  it('mit eigenem Code, der nur hier arbeitet, kommt es ab „Auch Helfer, die nur hier arbeiten“', async () => {
    const x = await aufbau({ code: 'braucht' });
    assert.deepEqual(await x.brief(), { fehlt: undefined, typ: 'Hauptuntersuchung' });
    assert.deepEqual(await x.da(), ['fahrzeuge', 'grundlage']);
  });

  it('holt mit „Dienste im Netz“ auch die passende Ergänzung und was den Code vom Dokument liest; steht unter „Zum Nachsehen“', async () => {
    const x = await aufbau({ darf: { pakete: 'netz', selbst: 'alles' }, abruf: 'ohne' });
    assert.equal((await x.brief()).typ, 'Hauptuntersuchung');
    assert.deepEqual(await x.da(), ['codes', 'fahrzeuge', 'fahrzeuge.abruf']);
    const liste = await x.nachsehen();
    assert.equal(liste.length, 3);
    for (const e of liste) assert.match(e.grund, /gebraucht für „Hauptuntersuchung“/);
    await assert.rejects(x.zurueck(liste[0].id), { status: 409 });
  });

  it('Paket schon da: Die Ergänzung kommt zum ersten Brief, der sich so nennt – nicht zu einem anderen', async () => {
    const x = await aufbau({ darf: { pakete: 'netz', selbst: 'alles' }, abruf: 'ohne' });
    await x.p.installiere({ id: 'fahrzeuge' }, ICH);
    await x.brief('Einladung zum Sommerfest am 12.07.2026 im Vereinsheim Musterstadt.');
    assert.deepEqual(await x.da(), ['fahrzeuge']);
    await x.brief(`Hauptuntersuchung\n${HU}`);
    assert.deepEqual(await x.da(), ['codes', 'fahrzeuge', 'fahrzeuge.abruf']);
  });

  for (const [wann, w] of [
    ['ohne „Dienste im Netz“', { abruf: 'ohne' }],
    ['wenn jemand etwas eintragen muss', { darf: { pakete: 'netz', selbst: 'alles' }, abruf: 'eingabe' }],
  ] as Array<[string, Wunsch]>)
    it(`lässt die Ergänzung weg: ${wann}`, async () => {
      const x = await aufbau(w);
      assert.equal((await x.brief()).typ, 'Hauptuntersuchung');
      assert.deepEqual(await x.da(), ['fahrzeuge']);
    });

  for (const [wann, w] of [
    ['„Erkennen und vorlegen“', { darf: { pakete: 'lokal', selbst: 'vorschlag' } }],
    ['„Keine – nur Ablago selbst“', { darf: { pakete: 'keine', selbst: 'alles' } }],
    ['„Alles erledigen“ von früher, solange niemand zugestimmt hat', { bekannt: false }],
  ] as Array<[string, Wunsch]>)
    it(`bietet nur an und baut keine Verbindung auf: ${wann}`, async () => {
      const x = await aufbau(w);
      assert.ok((await x.brief()).fehlt);
      assert.deepEqual([await x.da(), x.abrufe], [[], []]);
    });

  for (const [wann, w] of [
    ['das Paket eigenen Code hat und nur Vorlagen erlaubt sind', { darf: { pakete: 'vorlagen', selbst: 'alles' }, code: 'paket' }],
    [
      'ein Paket, das es braucht, eigenen Code hat und nur Vorlagen erlaubt sind',
      { darf: { pakete: 'vorlagen', selbst: 'alles' }, code: 'braucht' },
    ],
    ['der Katalog nicht signiert ist', { unsigniert: true }],
  ] as Array<[string, Wunsch]>)
    it(`bietet nur an, wenn ${wann}`, async () => {
      const x = await aufbau(w);
      assert.ok((await x.brief()).fehlt);
      assert.deepEqual(await x.da(), []);
    });

  it('ohne Internet bleibt es beim Angebot, und der nächste Brief versucht es nicht gleich wieder', async () => {
    const x = await aufbau();
    x.netz.an = false;
    assert.ok((await x.brief()).fehlt);
    const n = x.abrufe.length;
    assert.ok(n > 0);
    assert.ok((await x.brief()).fehlt);
    assert.equal(x.abrufe.length, n);
  });

  it('was jemand entfernt, kommt nicht von selbst wieder', async () => {
    const x = await aufbau();
    await x.p.installiere({ id: 'fahrzeuge' }, ICH);
    await x.p.entferne('fahrzeuge', ICH);
    assert.ok((await x.brief()).fehlt);
    assert.deepEqual(await x.da(), []);
  });
});

describe('Zustimmung zu „fehlende Pakete selbst holen“ (#2389)', () => {
  const k = { pakete: async () => [], einrichtungOffen: async () => false, frisch: () => {}, mail: async () => {}, von: 'a@example.org' };
  it('wer „Alles erledigen“ jetzt wählt, wird nicht noch einmal gefragt; wer es schon hatte, einmal', async () => {
    const neu = speicherEinstellungen();
    await setzeDarf(neu, { pakete: 'lokal', selbst: 'alles' }, k);
    assert.equal(await bedarfLage(neu), 'an');
    await setzeDarf(neu, { selbst: 'vorschlag' }, k);
    assert.equal(await bedarfLage(neu), null);
    const alt = speicherEinstellungen();
    await alt.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', hoechstens: {}, herkunft: 'neu' });
    assert.equal(await bedarfLage(alt), 'fragen');
    await merkeBedarfBekannt(alt, 'a@example.org');
    assert.equal(await bedarfLage(alt), 'an');
  });
});
