/**
 * Passende Zusatzsprachen (#2382): angeboten nur mit Dokumenten in dieser Sprache; bei „Alles erledigen, ich prüfe danach“
 * beim Abruf von selbst installiert – ab drei Dokumenten, ohne Rechte und Netz, und nie wieder nach dem Entfernen.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import type { SelbstStufe } from '../../shared/src/darf';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import { passendeErgaenzungen, zusatzsprache, type ErgaenzungenZu } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { liesPaket, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { TEST_PROJEKT, testSigniert } from './katalogschluessel';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const KATALOG = 'https://katalog.test/katalog.json';

describe('Passende Ergänzungen (#2382)', () => {
  const e = (id: string) => ({ id, name: id, version: '1.0.0', beschreibung: '', gruppe: null, code: true });
  const liste: ErgaenzungenZu[] = [
    { haupt: { id: 'fahrzeuge', name: 'Fahrzeuge' }, quelle: KATALOG, ergaenzungen: [e('fahrzeuge.kba')] },
    {
      haupt: { id: 'texterkennung', name: 'Texterkennung' },
      quelle: KATALOG,
      ergaenzungen: ['ara', 'fra', 'ita'].map((s) => e(`texterkennung.${s}`)),
    },
    { haupt: { id: 'uebersetzen', name: 'Übersetzen' }, quelle: KATALOG, ergaenzungen: [e('uebersetzen.fr'), e('uebersetzen.es')] },
  ];
  const ids = (erkannt: Record<string, number>, entfernt: string[] = []) =>
    passendeErgaenzungen(liste, { erkannt, entfernt }).flatMap((g) => g.ergaenzungen.map((x) => [x.id, x.dokumente]));

  it('erkennt Zusatzsprachen an der Id, auch mit kurzer Kennung', () => {
    assert.deepEqual(
      ['texterkennung.fra', 'texterkennung_fra', 'uebersetzen.fr', 'texterkennung.swe', 'fahrzeuge.kba', 'texterkennung'].map(
        zusatzsprache,
      ),
      ['fra', 'fra', 'fra', 'swe', null, null],
    );
  });
  it('nennt Sprachen nur mit Dokumenten, häufigste zuerst; andere Ergänzungen immer', () => {
    assert.deepEqual(ids({ deu: 500 }), [['fahrzeuge.kba', undefined]]);
    assert.deepEqual(ids({ fra: 2, ita: 7 }), [
      ['fahrzeuge.kba', undefined],
      ['texterkennung.ita', 7],
      ['texterkennung.fra', 2],
      ['uebersetzen.fr', 2],
    ]);
  });
  it('nennt entfernte Sprachen nicht mehr', () => {
    assert.deepEqual(ids({ fra: 2 }, ['texterkennung.fra']), [
      ['fahrzeuge.kba', undefined],
      ['uebersetzen.fr', 2],
    ]);
  });
});

/** Paket mit Code; ohne `rechte` nur Sprachdaten. */
const paket = (id: string, mehr = '', dokumente = 'keine', netz = '[]') => ({
  'manifest.yaml': `schema: 1\nid: ${id}\nname: ${id}\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\nherausgeber: app.ablago\ndms: ">=0.229.0"\n${mehr}inhalt: {}\ncode:\n  sprache: c\n  ereignisse: []\n  rechte: { dokumente: ${dokumente} }\n  netz: ${netz}\n`,
  'code/modul.wasm': '\0asm\u0001\0\0\0',
});
const zusatz = 'abhaengigkeiten:\n  texterkennung: ">=1.0.0"\nergaenzt: { paket: texterkennung, gruppe: Weitere Sprachen }\n';

async function installation(selbst: SelbstStufe, erkannt: Record<string, number>) {
  const daten = new Map<string, Buffer>();
  const pakete = [
    paket('texterkennung', '', 'lesen'),
    paket('texterkennung.fra', zusatz),
    paket('texterkennung.ita', zusatz),
    paket('texterkennung.spa', zusatz, 'lesen'),
    paket('texterkennung.pol', zusatz, 'keine', '["https://example.org"]'),
  ].map((d) => {
    const dateien = Object.entries(d).map(([name, x]) => ({ name, daten: Buffer.from(x) }));
    const m = liesPaket(new Map(dateien.map((x) => [x.name, x.daten]))).manifest;
    const zip = zipPuffer(dateien);
    daten.set(`https://katalog.test/${m.id}.zip`, zip);
    return {
      ...{ id: m.id, name: m.name, beschreibung: m.beschreibung, autor: m.autor, lizenz: m.lizenz, aktuell: m.version },
      herausgeber: 'app.ablago',
      versionen: [
        {
          ...{ version: m.version, dms: m.dms, abhaengigkeiten: m.abhaengigkeiten, code: true, archiv: `${m.id}.zip` },
          inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
          sha256: createHash('sha256').update(zip).digest('hex'),
          groesse: zip.length,
          ...{ veroeffentlicht: '2026-12-01T00:00:00Z', quelle: '', readme: '', changelog: '' },
          ...(m.ergaenzt ? { ergaenzt: m.ergaenzt } : {}),
        },
      ],
    };
  });
  daten.set(KATALOG, Buffer.from(JSON.stringify({ format: 1, erstellt: '2026-12-01T00:00:00Z', quelle: '', pakete })));
  const einst = speicherEinstellungen();
  await einst.schreibe(DARF_EINSTELLUNG, { pakete: 'netz', selbst, hoechstens: {}, herkunft: 'neu' });
  const repo = speicherRepo();
  repo.ocrSprachen = async () => erkannt;
  const p = new Paketverwaltung(new Dienst(repo, speicherDateien(), { einstellungen: einst }), {
    version: () => '0.400.0',
    katalogUrl: KATALOG,
    projektSchluessel: TEST_PROJEKT,
    benutzer: async () => [],
    abruf: testSigniert(KATALOG, async (url) => {
      const b = daten.get(url);
      if (!b) throw new Error(`404 ${url}`);
      return b;
    }),
  });
  await p.installiere({ id: 'texterkennung', rechteBestaetigt: true }, ICH);
  const suche = async () => {
    await p.abrufen(true);
    return p.sprachenBeimAbruf(ICH);
  };
  const da = async () => (await repo.listePakete()).map((x) => x.id).sort();
  return { p, daten, suche, da };
}

describe('Zusatzsprachen von selbst (#2382)', () => {
  it('nur bei „Alles erledigen“ und ab drei Dokumenten', async () => {
    for (const selbst of ['nichts', 'vorschlag'] as const) {
      const { suche, da } = await installation(selbst, { fra: 12 });
      assert.deepEqual(await suche(), { erkannt: { fra: 12 }, entfernt: [], installiert: [] }, selbst);
      assert.deepEqual(await da(), ['texterkennung'], selbst);
    }
    const { suche, da } = await installation('alles', { deu: 90, fra: 3, ita: 2 });
    assert.deepEqual((await suche()).installiert, [{ id: 'texterkennung.fra', name: 'texterkennung.fra', anzahl: 3 }]);
    assert.deepEqual(await da(), ['texterkennung', 'texterkennung.fra']);
    assert.deepEqual((await suche()).installiert, [], 'nur einmal');
  });

  it('nie mit Rechten oder Netz – das bestätigt ein Mensch', async () => {
    const { suche, da } = await installation('alles', { spa: 20, pol: 20 });
    assert.deepEqual((await suche()).installiert, []);
    assert.deepEqual(await da(), ['texterkennung']);
  });

  it('wer eine Sprache entfernt, bekommt sie nicht wieder', async () => {
    const { p, suche, da } = await installation('alles', { fra: 12 });
    await suche();
    await p.entferne('texterkennung.fra', ICH);
    assert.deepEqual(await suche(), { erkannt: { fra: 12 }, entfernt: ['texterkennung.fra'], installiert: [] });
    assert.deepEqual(await da(), ['texterkennung']);
  });

  it('scheitert eine Sprache, läuft die Suche durch und die übrigen kommen', async () => {
    const { daten, suche, da } = await installation('alles', { fra: 12, ita: 12 });
    daten.delete('https://katalog.test/texterkennung.fra.zip');
    assert.deepEqual(
      (await suche()).installiert.map((x) => x.id),
      ['texterkennung.ita'],
    );
    assert.deepEqual(await da(), ['texterkennung', 'texterkennung.ita']);
  });
});
