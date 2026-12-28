/**
 * Fragen vor dem Installieren aus dem Katalog (#2646): Der Plan lädt kein Archiv, nennt dieselben Rechte wie das Archiv,
 * und ein Archiv, das anders lautet als der Katalog, wird nicht installiert.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { it } from 'node:test';
import { parse } from 'yaml';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { TEST_PROJEKT, testSigniert } from './katalogschluessel';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const KATALOG = 'https://katalog.test/katalog.json';
const WASM = '\0asm\u0001\0\0\0';
type Dateien = Record<string, string>;

const kopf = (id: string, rest: string) =>
  `schema: 1\nid: ${id}\nname: ${id[0].toUpperCase()}${id.slice(1)}\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.133.0"\n${rest}`;
const helfer = (rechte = 'dokumente: lesen', id = 'helfer'): Dateien => ({
  'manifest.yaml': kopf(
    id,
    `inhalt: {}\ncode:\n  sprache: c\n  ereignisse: []\n  rechte: { ${rechte} }\n  netz: []\n  einstellungen:\n    - abschnitt: A\n      felder:\n        - { schluessel: ziel, name: Ziel, typ: text, pflicht: true }\n`,
  ),
  'code/modul.wasm': WASM,
});
const wecker = (uhrzeit = '07:00'): Dateien => ({
  'manifest.yaml': kopf('wecker', 'inhalt: { automatisierungen: inhalt/automatisierungen.yaml }\n'),
  'inhalt/automatisierungen.yaml': `- schluessel: morgens\n  name: Jeden Morgen\n  wenn: { art: zeitplan, tage: [1], uhrzeit: "${uhrzeit}" }\n  dann: [{ art: aufgabe, text: Hallo, empfaenger: [{ art: ersteller }] }]\n`,
});

/** Was werkzeuge/katalog.py der Registry unter `fragen` einträgt (hier ohne Felder und Ansichten). */
function fragen(d: Dateien) {
  const m = parse(d['manifest.yaml']) as { code?: unknown };
  return {
    ...(d['code/modul.wasm'] ? { modul: true } : {}),
    ...(m.code ? { code: m.code } : {}),
    ...(d['inhalt/automatisierungen.yaml'] ? { automatisierungen: parse(d['inhalt/automatisierungen.yaml']) } : {}),
  };
}

/** Pakete mit dem Inhalt des Archivs und – falls anders – dem, was der Katalog sagt; `geladen` sammelt die Archive. */
function aufbau(pakete: Array<{ archiv: Dateien; katalog?: Dateien; ohneFragen?: boolean; fehlt?: boolean }>) {
  const daten = new Map<string, Buffer>();
  const eintraege = pakete.map(({ archiv, katalog = archiv, ohneFragen, fehlt }) => {
    const m = parse(katalog['manifest.yaml']) as { id: string; name: string; code?: unknown };
    const b = zipPuffer(
      Object.entries(archiv).map(([name, x]) => ({ name, daten: Buffer.from(x) })),
      new Date('2026-01-01T12:00:00Z'),
    );
    if (!fehlt) daten.set(`https://katalog.test/archive/${m.id}.zip`, b);
    return {
      id: m.id,
      name: m.name,
      beschreibung: 'Test.',
      autor: { name: 'Test', github: 'test' },
      lizenz: 'MIT',
      aktuell: '1.0.0',
      versionen: [
        {
          version: '1.0.0',
          dms: '>=0.133.0',
          abhaengigkeiten: {},
          inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
          code: m.code !== undefined,
          archiv: `archive/${m.id}.zip`,
          sha256: createHash('sha256').update(b).digest('hex'),
          groesse: b.length,
          veroeffentlicht: '2026-11-01T00:00:00Z',
          quelle: '',
          readme: '',
          changelog: '',
          ...(ohneFragen ? {} : { fragen: fragen(katalog) }),
        },
      ],
    };
  });
  daten.set(KATALOG, Buffer.from(JSON.stringify({ format: 1, erstellt: '2026-11-01T00:00:00Z', quelle: '', pakete: eintraege })));
  const geladen: string[] = [];
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const p = new Paketverwaltung(d, {
    version: () => '0.151.0',
    abruf: testSigniert(KATALOG, async (url) => {
      if (url.endsWith('.zip')) geladen.push(url.split('/').at(-1)!);
      const b = daten.get(url);
      if (!b) throw new Error(`404 ${url}`);
      return b;
    }),
    katalogUrl: KATALOG,
    projektSchluessel: TEST_PROJEKT,
    benutzer: async () => [],
  });
  return { p, geladen, installiert: async () => (await d.kern.repo.listePakete()).map((x) => x.id).sort() };
}
const konflikt = (e: unknown) => e instanceof Fachfehler && e.status === 409;

it('Der Plan aus dem Katalog lädt nichts und sagt dasselbe wie der Plan aus dem Archiv', async () => {
  const pakete = [{ archiv: helfer() }, { archiv: wecker() }];
  const wahl = { pakete: ['helfer', 'wecker'] };
  const neu = aufbau(pakete);
  const alt = aufbau(pakete.map((x) => ({ ...x, ohneFragen: true })));
  const plan = await neu.p.ablaufPlan(wahl);
  assert.deepEqual(neu.geladen, []);
  // Die Auswahl der Ablage (Mappentypen, Rollen) hat je Ablage eigene Ids.
  const ohneAuswahl = ({ auswahl: _, ...rest }: typeof plan) => rest;
  assert.deepEqual(ohneAuswahl(plan), ohneAuswahl(await alt.p.ablaufPlan(wahl)));
  assert.equal(alt.geladen.length, 2);
  assert.ok(plan.rechte.bestaetigen);
  assert.deepEqual(
    plan.pakete.map((x) => [x.id, x.einstellungen.map((f) => f.schluessel), x.vorschau.automatisierungen.length]),
    [
      ['helfer', ['ziel'], 0],
      ['wecker', [], 1],
    ],
  );
});

it('Ohne Bestätigung der Rechte wird nichts installiert, mit ihr genau das Gezeigte', async () => {
  const { p, installiert } = aufbau([{ archiv: helfer() }]);
  const wahl = { pakete: ['helfer'], spaeter: ['helfer'] };
  const plan = await p.ablaufPlan(wahl);
  await assert.rejects(p.ablaufInstallieren(wahl, ICH), konflikt);
  await assert.rejects(p.ablaufInstallieren({ ...wahl, rechteStand: 'falsch' }, ICH), konflikt);
  assert.deepEqual(await installiert(), []);
  await p.ablaufInstallieren({ ...wahl, rechteStand: plan.rechte.stand }, ICH);
  assert.deepEqual(await installiert(), ['helfer']);
});

for (const [name, archiv, katalog] of [
  ['mehr Rechte', helfer('dokumente: schreiben'), helfer()],
  ['weniger Rechte', helfer('dokumente: keine'), helfer()],
  ['eine andere Automatisierung', wecker('09:00'), wecker()],
] as const)
  it(`Ein Archiv, das anders lautet als der Katalog (${name}), wird nicht installiert`, async () => {
    const { p, installiert } = aufbau([{ archiv, katalog }]);
    const id = (parse(katalog['manifest.yaml']) as { id: string }).id;
    const wahl = { pakete: [id], spaeter: [id] };
    const plan = await p.ablaufPlan(wahl);
    const e = await p.ablaufInstallieren({ ...wahl, rechteStand: plan.rechte.stand }, ICH);
    assert.deepEqual(e.installiert, []);
    assert.match(e.nichtInstalliert[0].grund, /passen nicht/);
    assert.deepEqual(await installiert(), []);
  });

it('Lässt sich ein Paket erst beim Installieren nicht laden, gilt die Bestätigung für die übrigen weiter', async () => {
  const { p, installiert } = aufbau([{ archiv: helfer() }, { archiv: helfer('dokumente: lesen', 'zweiter'), fehlt: true }]);
  const wahl = { pakete: ['helfer', 'zweiter'], spaeter: ['helfer', 'zweiter'] };
  const plan = await p.ablaufPlan(wahl);
  assert.equal(plan.ausgelassen, undefined);
  const e = await p.ablaufInstallieren({ ...wahl, rechteStand: plan.rechte.stand }, ICH);
  assert.deepEqual([e.installiert.map((x) => x.id), e.nichtInstalliert.map((x) => x.id)], [['helfer'], ['zweiter']]);
  assert.deepEqual(await installiert(), ['helfer']);
});

it('Unbrauchbare Angaben im Katalog: Ablago plant mit dem Archiv', async () => {
  const { p, geladen } = aufbau([{ archiv: helfer(), katalog: helfer('dokumente: alles') }]);
  await p.ablaufPlan({ pakete: ['helfer'] });
  assert.deepEqual(geladen, ['helfer.zip']);
});
