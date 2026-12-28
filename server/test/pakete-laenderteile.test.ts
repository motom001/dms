/**
 * Länderteile (#2441, #2442): „Ämter Deutschland“ und „Ämter Österreich“ ergänzen die Mappentypen des Pakets Ämter und
 * kommen von selbst mit. Echter Installer mit signiertem Testkatalog; Briefe, Namen und Nummern sind erfunden.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { laenderZurWahl, eigeneOptionen, typFuerLand } from '../../shared/src/laenderteile';
import { DMS_TYPZUSAETZE_AB, paketeZumLand, pruefeTypzusaetze } from '../../shared/src/pakete';
import { steckbriefFund } from '../../shared/src/steckbriefe';
import type { Katalog } from '../../shared/src/pakete';
import { typUnterschiede, typBild } from '../../shared/src/typvergleich';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { erkennbarMit, liesPaket, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { TEST_PROJEKT, testSigniert } from './katalogschluessel';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const URL_KATALOG = 'https://katalog.test/katalog.json';
type Dateien = Record<string, string>;
interface Version {
  id: string;
  name: string;
  version: string;
  dateien: Dateien;
  ergaenzt?: string;
  laender?: string[];
}

const paket = (id: string, name: string, version: string, extra: string, inhalt: Dateien): Version => ({
  id,
  name,
  version,
  ...(id.includes('.') ? { ergaenzt: 'aemter', laender: [id.split('.')[1].toUpperCase()] } : {}),
  dateien: {
    'manifest.yaml': `schema: 1\nid: ${id}\nname: ${name}\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.355.0"\n${extra}inhalt:\n${Object.keys(
      inhalt,
    )
      .map((k) => `  ${k}: inhalt/${k}.yaml\n`)
      .join('')}`,
    ...Object.fromEntries(Object.entries(inhalt).map(([k, v]) => [`inhalt/${k}.yaml`, v])),
  },
});

const typen = (optionen: string, woerter: string, hilfe: string, erkennbar: string) => `- schluessel: bescheid
  name: Bescheid
  titelVorlage: "{art}"
  erkennbarAn: "${erkennbar}"
  felder:
    - { key: art, label: Art, typ: auswahl, pflicht: true, optionen: [${optionen}], erkennung: { art: auswahl, woerter: { jeOption: { ${woerter} } } } }
    - { key: nummer, label: Aktenzeichen, typ: text, erkennung: { art: nummer } }
    - { key: frist, label: Frist, typ: datum, hilfe: "${hilfe}" }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [art, nummer, frist] }
`;
/** Bis 1.0.0 steht alles Deutsche im Paket selbst, ab 2.0.0 im Teil für Deutschland. */
const ALT = paket('aemter', 'Ämter', '1.0.0', 'laender: [DE]\n', {
  mappentypen: typen(
    'Steuer, Kfz-Steuer, Sonstiges',
    'Steuer: [Steuerbescheid], Kfz-Steuer: [Kraftfahrzeugsteuer]',
    'Bis wann. Nach vier Tagen (§ 122 AO).',
    'Bescheid oder Bußgeldbescheid: Aktenzeichen',
  ),
});
const KERN = (version = '2.0.0', optionen = 'Steuer, Sonstiges') =>
  paket('aemter', 'Ämter', version, '', {
    mappentypen: typen(optionen, 'Steuer: [Steuerbescheid]', 'Bis wann.', 'Bescheid: Aktenzeichen'),
  });
const TEIL = 'ergaenzt: { paket: aemter, gruppe: Länder }\nabhaengigkeiten: { aemter: ">=2.0.0" }\n';
const DE = paket('aemter.de', 'Ämter Deutschland', '1.0.0', `${TEIL}laender: [DE]\n`, {
  typzusaetze: `- typ: aemter:bescheid
  erkennbarAn: [Bußgeldbescheid]
  felder:
    - { key: art, optionen: [Kfz-Steuer], vor: Sonstiges, woerter: { jeOption: { Kfz-Steuer: [Kraftfahrzeugsteuer] } } }
    - { key: frist, hilfe: Nach vier Tagen (§ 122 AO). }
`,
});
const AT = (version = '1.0.0', optionen = 'Pflegegeld, Familienbeihilfe') =>
  paket('aemter.at', 'Ämter Österreich', version, `${TEIL}laender: [AT]\n`, {
    typzusaetze: `- typ: aemter:bescheid
  erkennbarAn: [Strafverfügung]
  felder:
    - { key: art, optionen: [${optionen}], vor: Sonstiges, woerter: { jeOption: { Pflegegeld: [Pflegegeldbescheid] } }, beschriftungen: { en: { optionen: { Pflegegeld: Care allowance } } } }
    - { key: nummer, woerter: { vor: [Geschäftszahl] } }
`,
    steckbriefe: `- schluessel: pflegegeld
  name: Pflegegeldbescheid
  typ: aemter:bescheid
  titel: [Bescheid über das Pflegegeld]
  aussteller: [Pensionsversicherungsanstalt]
  merkmale: [Pflegestufe, Pflegebedarf, Pflegegeld gebührt]
  werte: { art: Pflegegeld }
  woerter: { nummer: [Versicherungsnummer] }
`,
  });

function katalog(versionen: Version[]) {
  const dateien = new Map<string, Buffer>();
  const pakete = [...new Set(versionen.map((v) => v.id))].map((id) => {
    const alle = versionen.filter((v) => v.id === id).reverse();
    return {
      id,
      name: alle[0].name,
      beschreibung: 'Test.',
      autor: { name: 'Test', github: 'test' },
      lizenz: 'MIT',
      aktuell: alle[0].version,
      ...(alle[0].laender ? { laender: alle[0].laender } : {}),
      versionen: alle.map((v) => {
        const zip = zipPuffer(
          Object.entries(v.dateien).map(([name, x]) => ({ name, daten: Buffer.from(x) })),
          new Date('2026-01-01T12:00:00Z'),
        );
        const url = `https://katalog.test/${id}-${v.version}.zip`;
        dateien.set(url, zip);
        return {
          version: v.version,
          dms: '>=0.355.0',
          abhaengigkeiten: v.ergaenzt ? { aemter: '>=2.0.0' } : {},
          archiv: url,
          sha256: createHash('sha256').update(zip).digest('hex'),
          groesse: zip.length,
          code: false,
          inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
          ...(v.ergaenzt ? { ergaenzt: { paket: v.ergaenzt, gruppe: 'Länder' } } : {}),
        };
      }),
    };
  });
  return async (url: string) => {
    if (url === URL_KATALOG) return Buffer.from(JSON.stringify({ format: 1, erstellt: '2026-01-01T00:00:00Z', pakete }));
    const zip = dateien.get(url);
    if (!zip) throw new Error(`fehlt: ${url}`);
    return zip;
  };
}

function ablage() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  /** Paketverwaltung mit genau diesen Paketen im Katalog. */
  const mit = (...versionen: Version[]) =>
    new Paketverwaltung(d, {
      version: () => DMS_TYPZUSAETZE_AB,
      abruf: testSigniert(URL_KATALOG, katalog(versionen)),
      katalogUrl: URL_KATALOG,
      projektSchluessel: TEST_PROJEKT,
    });
  const typ = async () => (await d.kern.repo.listeTypen()).find((x) => x.schluessel === 'aemter:bescheid')!;
  const feld = async (key: string) => (await typ()).felder.find((f) => f.key === key)!;
  const ids = async () => (await d.kern.repo.listePakete()).map((p) => p.id).sort();
  const land = (l: string) => d.kern.einstellungen!.schreibe('region', { land: l, bundesland: null, zeitzone: 'Europe/Vienna' });
  /** Eigene Änderungen gegen den Paketstand, wie die Werkbank sie zeigt. */
  const eigenes = async () => {
    const t = await typ();
    const p = (await d.kern.repo.listePakete()).find((x) => x.id === 'aemter')!;
    return typUnterschiede(p.typStand![t.id], typBild(t))?.liste ?? [];
  };
  return { d, mit, typ, feld, ids, land, eigenes };
}

describe('Länderteil kommt mit (#2442)', () => {
  it('Update: Aus einem Paket werden zwei, der Mappentyp bleibt, wie er war', async () => {
    const x = ablage();
    await x.mit(ALT).installiere({ id: 'aemter' }, ICH);
    const vorher = await x.typ();
    const p = x.mit(ALT, KERN(), DE, AT());
    const v = await p.vorschau({ id: 'aemter' });
    assert.ok(
      v.hinweise.some((h) => h.includes('Ämter Deutschland')),
      v.hinweise.join(),
    );
    assert.deepEqual(v.typen[0].aenderungen ?? [], [], 'in der Vorschau verschwindet nichts');
    await p.aktualisiere('aemter', {}, ICH);
    assert.deepEqual(await x.ids(), ['aemter', 'aemter.de']);
    assert.deepEqual(typUnterschiede(typBild(vorher), typBild(await x.typ())), null);
    assert.equal((await x.typ()).erkennbarAn, vorher.erkennbarAn);
    assert.deepEqual(await x.eigenes(), []);
  });

  it('Neu installiert bringt jedes Land seinen Teil mit, auch über den Ablauf', async () => {
    const x = ablage();
    await x.land('AT');
    await x.mit(KERN(), DE, AT()).installiere({ id: 'aemter' }, ICH);
    assert.deepEqual(await x.ids(), ['aemter', 'aemter.at']);
    const y = ablage();
    const p = y.mit(KERN(), DE, AT());
    const plan = await p.ablaufPlan({ pakete: ['aemter'] });
    assert.deepEqual(
      plan.pakete.map((z) => [z.id, z.gewaehlt, z.fuer]),
      [
        ['aemter', true, []],
        ['aemter.de', false, ['aemter']],
      ],
    );
    await p.ablaufInstallieren({ pakete: ['aemter'] }, ICH);
    assert.deepEqual(await y.ids(), ['aemter', 'aemter.de']);
    assert.deepEqual((await y.feld('art')).optionen, ['Steuer', 'Kfz-Steuer', 'Sonstiges']);
  });

  it('Einrichtung: geplant wird mit dem gewählten Land, auch wenn es noch nicht gespeichert ist (#2446)', async () => {
    const x = ablage();
    const plan = await x.mit(KERN(), DE, AT()).ablaufPlan({ pakete: ['aemter'] }, { land: 'AT' });
    assert.deepEqual(
      plan.pakete.map((p) => p.id),
      ['aemter', 'aemter.at'],
    );
    assert.ok(!plan.pakete[1].vorschau.hinweise.some((h) => h.includes('Deutschland')), plan.pakete[1].vorschau.hinweise.join());
  });

  it('Nach einem Wechsel des Landes: was fehlt und was für ein anderes Land gemacht ist (#2446)', () => {
    const v = { version: '1.0.0', dms: '>=0.1.0', code: false };
    const teil = (land: string) => ({
      id: `aemter.${land}`,
      name: `Ämter ${land}`,
      laender: [land.toUpperCase()],
      versionen: [{ ...v, ergaenzt: { paket: 'aemter' } }],
    });
    const k = { pakete: [{ id: 'region_at', name: 'Region Österreich', versionen: [v] }, teil('de'), teil('at')] } as unknown as Katalog;
    const da = [
      { id: 'aemter', name: 'Ämter' },
      { id: 'aemter.de', name: 'Ämter de', laender: ['DE'], ergaenzt: 'aemter' },
    ];
    const ids = (land: string) => {
      const { dazu, fremd } = paketeZumLand(k, land, '1.0.0', da);
      return { dazu: dazu.map((p) => p.id), fremd: fremd.map((p) => p.id) };
    };
    assert.deepEqual(ids('AT'), { dazu: ['region_at', 'aemter.at'], fremd: ['aemter.de'] });
    assert.deepEqual(ids('DE'), { dazu: [], fremd: [] });
    assert.deepEqual(paketeZumLand(null, 'AT', '1.0.0', da).dazu, [], 'ohne Katalog nur, was da ist');
  });

  it('Der Teil eines anderen Landes geht dazu, beide bleiben nebeneinander und einzeln entfernbar', async () => {
    const x = ablage();
    const p = x.mit(KERN(), DE, AT());
    await p.installiere({ id: 'aemter.at', mitAbhaengigkeiten: true }, ICH);
    assert.deepEqual(await x.ids(), ['aemter', 'aemter.at', 'aemter.de']);
    assert.deepEqual((await x.feld('art')).optionen, ['Steuer', 'Pflegegeld', 'Familienbeihilfe', 'Kfz-Steuer', 'Sonstiges']);
    await p.entferne('aemter.at', ICH);
    assert.deepEqual((await x.feld('art')).optionen, ['Steuer', 'Kfz-Steuer', 'Sonstiges']);
    assert.deepEqual(await x.eigenes(), []);
  });

  it('Wer den Teil entfernt, bekommt ihn beim Update nicht wieder; mit dem Paket gehen seine Teile', async () => {
    const x = ablage();
    await x.mit(KERN(), DE).installiere({ id: 'aemter' }, ICH);
    const p = x.mit(KERN(), KERN('2.1.0'), DE);
    await p.entferne('aemter.de', ICH);
    await p.aktualisiere('aemter', {}, ICH);
    assert.deepEqual(await x.ids(), ['aemter']);
    await p.installiere({ id: 'aemter.de' }, ICH);
    await p.entferne('aemter', ICH);
    assert.deepEqual(await x.ids(), []);
    // Neu installiert kommt der Teil wieder mit, auch wenn er zuletzt einzeln entfernt war – und die Vorschau sagt es.
    await p.installiere({ id: 'aemter' }, ICH);
    await p.entferne('aemter.de', ICH);
    await p.entferne('aemter', ICH);
    assert.ok((await p.vorschau({ id: 'aemter' })).hinweise.some((h) => h.includes('Ämter Deutschland')));
    await p.installiere({ id: 'aemter' }, ICH);
    assert.deepEqual(await x.ids(), ['aemter', 'aemter.de']);
  });

  it('Lässt sich der Teil nicht anlegen, ist auch das Paket nicht aktualisiert', async () => {
    const x = ablage();
    await x.mit(ALT).installiere({ id: 'aemter' }, ICH);
    const kaputt = { ...DE, dateien: { ...DE.dateien, 'manifest.yaml': DE.dateien['manifest.yaml'].replace('>=2.0.0', '>=9.0.0') } };
    await assert.rejects(x.mit(ALT, KERN(), kaputt).aktualisiere('aemter', {}, ICH));
    assert.equal((await x.d.kern.repo.listePakete())[0].version, '1.0.0');
  });
});

describe('Land einer Mappe (#2641)', () => {
  const Z = { id: ICH.id, rolle: 'admin' } as const;

  it('Hinweise eines Länderteils stehen nur an Mappen seiner Länder, seine Auswahlwerte sonst für sich', async () => {
    const x = ablage();
    const p = x.mit(KERN(), DE, AT());
    await p.installiere({ id: 'aemter' }, ICH);
    const typ = async () =>
      (await x.d.mappentypen.typenFuer(await x.d.rechtepruefung.zugriff(Z))).find((t) => t.schluessel === 'aemter:bescheid')!;
    assert.deepEqual(laenderZurWahl((await typ()).laender, null), [], 'nur der Teil des eigenen Landes: nichts zu wählen');
    assert.deepEqual(typFuerLand(await typ(), null), await typ());
    await p.installiere({ id: 'aemter.at' }, ICH);
    const t = await typ();
    assert.deepEqual(laenderZurWahl(t.laender, null), ['DE', 'AT']);
    const sicht = (land: string | null) => {
      const { felder } = typFuerLand(t, land);
      const f = (key: string) => felder.find((y) => y.key === key)!;
      return [eigeneOptionen(f('art')), f('art').fremd, f('frist')?.hilfe];
    };
    const de = ['Steuer', 'Kfz-Steuer', 'Sonstiges'];
    const at = ['Pflegegeld', 'Familienbeihilfe'];
    assert.deepEqual(sicht(null), [de, [{ laender: ['AT'], optionen: at }], 'Bis wann. Nach vier Tagen (§ 122 AO).']);
    assert.deepEqual(sicht('AT'), [['Steuer', ...at, 'Sonstiges'], [{ laender: ['DE'], optionen: ['Kfz-Steuer'] }], 'Bis wann.']);
  });

  it('setzt und räumt das Land, mit Eintrag in der Historie; das der Ablage ist keine Angabe', async () => {
    const x = ablage();
    await x.mit(KERN(), DE, AT()).installiere({ id: 'aemter' }, ICH);
    const m = await x.d.mappen.legeMappeAn({ typId: (await x.typ()).id, werte: { art: 'Kfz-Steuer' } }, ICH.id);
    const z = await x.d.rechtepruefung.zugriff(Z);
    const lies = async () => (await x.d.kern.repo.holeMappe(m.id))!;
    await x.d.mappen.setzeLand(z, m.id, 'AT', ICH.id);
    assert.deepEqual([(await lies()).land, (await lies()).werte.art], ['AT', 'Kfz-Steuer']);
    await x.d.mappen.setzeLand(z, m.id, 'DE', ICH.id);
    assert.equal((await lies()).land, undefined);
    await assert.rejects(x.d.mappen.setzeLand(z, m.id, 'XX', ICH.id), /Land/);
  });
});

describe('Zusätze an Mappentypen (#2441)', () => {
  it('Werte, Wörter, Hilfe und Beschriftungen kommen dazu und gehen wieder', async () => {
    const x = ablage();
    await x.land('AT');
    const p = x.mit(KERN(), AT());
    await p.installiere({ id: 'aemter' }, ICH);
    const art = await x.feld('art');
    assert.deepEqual(art.erkennung?.woerter?.jeOption, { Steuer: ['Steuerbescheid'], Pflegegeld: ['Pflegegeldbescheid'] });
    assert.deepEqual(art.beschriftungen, { en: { optionen: { Pflegegeld: 'Care allowance' } } });
    assert.deepEqual((await x.feld('nummer')).erkennung, { art: 'nummer', woerter: { vor: ['Geschäftszahl'] } });
    assert.equal((await x.typ()).erkennbarAn, 'Bescheid oder Strafverfügung: Aktenzeichen');
    await p.entferne('aemter.at', ICH);
    const y = ablage();
    await y.mit(KERN()).installiere({ id: 'aemter' }, ICH);
    assert.equal(typUnterschiede(typBild(await y.typ()), typBild(await x.typ())), null, 'wie nie ergänzt');
    assert.equal((await x.typ()).erkennbarAn, 'Bescheid: Aktenzeichen');
  });

  it('Updates von Paket und Teil greifen ineinander, eigene Werte und genutzte bleiben', async () => {
    const x = ablage();
    await x.land('AT');
    await x.mit(KERN(), AT()).installiere({ id: 'aemter' }, ICH);
    const t = await x.typ();
    // Die Verwaltung trägt „Verein“ ein, eine Mappe nutzt „Familienbeihilfe“.
    await x.d.mappentypen.aendereTyp(t.id, {
      ...t,
      felder: t.felder.map((f) => (f.key === 'art' ? { ...f, optionen: [...f.optionen!, 'Verein'] } : f)),
    });
    await x.d.mappen.legeMappeAn({ typId: t.id, werte: { art: 'Familienbeihilfe' } }, ICH.id);
    const p = x.mit(KERN(), KERN('2.1.0', 'Steuer, Gebühren, Sonstiges'), AT(), AT('1.1.0', 'Pflegegeld, Klimabonus'));
    await p.aktualisiere('aemter.at', {}, ICH);
    assert.deepEqual((await x.feld('art')).optionen, ['Steuer', 'Pflegegeld', 'Familienbeihilfe', 'Klimabonus', 'Sonstiges', 'Verein']);
    await p.aktualisiere('aemter', { typTeileErsetzen: ['bescheid/feld:art'] }, ICH);
    assert.deepEqual((await x.feld('art')).optionen, ['Steuer', 'Gebühren', 'Pflegegeld', 'Klimabonus', 'Sonstiges', 'Familienbeihilfe']);
  });

  it('Steckbriefe eines Teils finden den Mappentyp des Hauptpakets', async () => {
    const x = ablage();
    await x.land('AT');
    await x.mit(KERN(), AT()).installiere({ id: 'aemter' }, ICH);
    const brief =
      'Pensionsversicherungsanstalt Beispielstadt\n\nBescheid über das Pflegegeld\n\nVersicherungsnummer: 0000 010150\n\nIhr Pflegebedarf entspricht der Pflegestufe 3.\n';
    const f = steckbriefFund(brief, await x.d.kern.repo.listePakete());
    assert.deepEqual([f?.typId, f?.steckbrief.werte], [(await x.typ()).id, { art: 'Pflegegeld' }]);
  });

  it('Was ins Leere geht, ist ein Hinweis', async () => {
    const x = ablage();
    await x.mit(KERN()).installiere({ id: 'aemter' }, ICH);
    const falsch = { ...AT(), dateien: { ...AT().dateien } };
    falsch.dateien['inhalt/typzusaetze.yaml'] = falsch.dateien['inhalt/typzusaetze.yaml'].replace('key: nummer', 'key: gibt_es_nicht');
    const v = await x.mit(KERN(), falsch).vorschau({ id: 'aemter.at' });
    assert.ok(
      v.hinweise.some((h) => h.includes('aemter:bescheid.gibt_es_nicht')),
      v.hinweise.join(),
    );
    assert.ok(v.hinweise.some((h) => h.includes('ergänzt vorhandene Mappentypen: Bescheid')));
    assert.deepEqual(v.probleme, []);
  });

  it('Falsche Angaben lehnt Ablago mit Stelle ab', () => {
    const f = (o: object) => pruefeTypzusaetze([{ typ: 'aemter:bescheid', ...o }], 'aemter').fehler;
    assert.deepEqual(f({ felder: [{ key: 'art', optionen: ['Pflegegeld'] }] }), []);
    assert.match(f({ typ: 'finanzen:rechnung' })[0], /finanzen:rechnung/);
    assert.match(f({ felder: [{ key: 'art', entfernen: ['Steuer'] }] })[0], /entfernen/);
    assert.match(f({ felder: [{ key: 'art', optionen: 'Pflegegeld' }] })[0], /felder\[1\]\.optionen/);
    assert.match(f({ felder: [{ key: 'art' }, { key: 'art' }] })[0], /felder/);
    const ohne = { ...AT().dateien };
    ohne['manifest.yaml'] = ohne['manifest.yaml'].replace('id: aemter.at', 'id: at').replace(/ergaenzt: .*\n/, '');
    assert.throws(
      () => liesPaket(new Map(Object.entries(ohne).map(([k, v]) => [k, Buffer.from(v)]))),
      (e: { details?: { gruende?: string[] } }) => !!e.details?.gruende?.some((g) => g.startsWith('typzusaetze:')),
    );
  });

  it('„Woran man ihn erkennt“: neue Wörter stehen vor dem, was dazu passen muss', () => {
    assert.equal(
      erkennbarMit('Bescheid, Mahnung oder Brief mit Aktenzeichen', ['Strafverfügung']),
      'Bescheid, Mahnung, Brief oder Strafverfügung mit Aktenzeichen',
    );
    assert.equal(erkennbarMit('', ['Bescheid', 'Brief']), 'Bescheid oder Brief');
    assert.equal(erkennbarMit('Bescheid: x', ['Bescheid']), 'Bescheid: x');
    assert.equal(erkennbarMit(`Bescheid: ${'x'.repeat(280)}`, ['Strafverfügung']).length, 290, 'zu lang: bleibt');
  });
});
