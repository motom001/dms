/**
 * Einrichtungsassistent (#1566, #2635): Die Einrichtung bringt nur die Technik mit – kein Paket mit Mappentypen außer Basis.
 * Was die Antwort auf „Welche Pakete darf Ablago nutzen?“ nicht erlaubt oder eine Rückfrage braucht, fällt mit Grund weg.
 * „Selbst auswählen“ graut Pakete über der Grenze mit demselben Grund aus.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { erlaubt, PAKETE_GRENZEN, type PaketStufe } from '../../shared/src/darf';
import { FAEHIGKEITEN } from '../../shared/src/einrichtungsplan';
import type { AblaufEingabe, Katalog, KatalogStufe } from '../../shared/src/pakete';

const WEB = new URL('../../web/src/', import.meta.url).href;
const { technischePakete, planeTechnik, technikEingabe, gesperrteAus, ersterSatz } = (await import(
  WEB + 'assistent/paketwahl.ts'
)) as typeof import('../src/assistent/paketwahl');

const version = (code: boolean) => ({
  version: '1.0.0',
  dms: '>=0.1.0',
  abhaengigkeiten: {},
  inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
  code,
  archiv: 'x.zip',
  sha256: '0'.repeat(64),
  groesse: 1,
  veroeffentlicht: '2026-11-01T00:00:00Z',
  quelle: '',
  readme: '',
  changelog: '',
});
const paket = (id: string, code: boolean) => ({
  id,
  name: id,
  beschreibung: `${id}. Mehr.`,
  autor: { name: 'Test', github: 'test' },
  lizenz: 'MIT',
  aktuell: '1.0.0',
  versionen: [version(code)],
});
/** Basis und Haushalt ohne Code, Texterkennung als eingebauter Helfer, Trennblatt nur hier, Sicherung mit Internet. */
const STUFE: Record<string, PaketStufe | null> = {
  basis: 'vorlagen',
  haushalt: 'vorlagen',
  vertraege: 'vorlagen',
  texterkennung: null,
  trennblatt: 'lokal',
  sicherung_webdav: 'netz',
};
const katalog: Katalog = {
  format: 1,
  erstellt: '2026-11-01T00:00:00Z',
  quelle: '',
  empfohlen: ['basis', 'haushalt', 'texterkennung', 'vertraege', 'trennblatt', 'sicherung_webdav'],
  pakete: Object.entries(STUFE).map(([id, st]) => paket(id, st !== 'vorlagen')),
} as Katalog;
const stufen = (grenze: (typeof PAKETE_GRENZEN)[number]): KatalogStufe[] =>
  Object.entries(STUFE).map(([id, stufe]) => {
    const ok = !stufe || erlaubt(grenze, stufe);
    return {
      id,
      stufe,
      erlaubt: ok,
      ...(ok ? {} : { grund: `„${id}“ geht nicht.` }),
      netz: stufe === 'netz' ? ['https://dav.example.org'] : [],
      adressen: [],
    };
  });
const o = {
  nutzung: 'privat' as const,
  sprache: 'de',
  darf: 'lokal' as const,
  faehigkeiten: [],
  katalog: [{ id: 'kennenlernen_privat_de' }],
};

type Plan = Parameters<typeof technikEingabe>[0];
/** Plan wie vom Server: `probleme` und `rechte` je Paket, `fuer` bei Abhängigkeiten. */
const planer = (je: Record<string, { probleme?: string[]; recht?: string; fuer?: string[]; autos?: object[]; pflicht?: boolean }> = {}) => {
  const gefragt: string[][] = [];
  const planen = async (e: AblaufEingabe) => {
    gefragt.push([...(e.pakete ?? [])]);
    const dazu = Object.entries(je).filter(([, x]) => x.fuer?.some((f) => e.pakete?.includes(f)));
    return {
      pakete: [...new Set([...dazu.map(([id]) => id), ...(e.pakete ?? [])])].map((id) => ({
        id,
        name: id,
        gewaehlt: !!e.pakete?.includes(id),
        fuer: je[id]?.fuer ?? [],
        einstellungen: je[id]?.pflicht ? [{}] : [],
        vorschau: {
          probleme: je[id]?.probleme ?? [],
          automatisierungen: je[id]?.autos ?? [],
          laeufer: je[id]?.recht ? { rechte: [{ text: 'Recht', hilfe: je[id].recht }] } : null,
        },
      })),
      rechte: { stand: 'abc' },
    } as unknown as Plan;
  };
  return { planen, gefragt };
};

describe('Die Einrichtung bringt nur die Technik mit (#2635)', () => {
  it('kein Paket mit eigenen Mappentypen außer Basis', () => {
    for (const nutzung of ['privat', 'beruflich', 'beides'] as const) {
      const ids = technischePakete({ ...o, nutzung, darf: 'netz', faehigkeiten: FAEHIGKEITEN });
      for (const id of ['haushalt', 'vertraege', 'rechnung_bestellung', 'finanzen', 'kontierung', 'compliance'])
        assert.ok(!ids.includes(id), `${id} kommt erst aus dem Kennenlernen`);
      assert.ok(ids.includes('basis') && ids.includes('texterkennung'));
    }
  });

  it('Fähigkeiten nur auf Wunsch; Helfer erst, wenn sie erlaubt sind', () => {
    const ohne = technischePakete(o);
    for (const id of ['uebersetzen', 'ki_aehnlich2', 'pdfa', 'nach_aussen']) assert.ok(!ohne.includes(id), id);
    assert.ok(technischePakete({ ...o, faehigkeiten: ['uebersetzen'] }).includes('uebersetzen'));
    assert.ok(ohne.includes('trennblatt'));
    assert.ok(!technischePakete({ ...o, darf: 'vorlagen' }).includes('trennblatt'));
  });

  it('Region und Fragen zum Kennenlernen nach Land, Sprache und Nutzung (#2333, #2446, #2521)', () => {
    const je = (x: object) => technischePakete({ ...o, ...x }).filter((id) => /^(region|kennenlernen)_/.test(id));
    assert.deepEqual(je({}), ['region_de', 'kennenlernen_privat_de']);
    assert.deepEqual(je({ sprache: 'en' }), ['kennenlernen_privat_de']);
    // Ohne eigene Fragen eines Landes die für jedes Land (#2677).
    const oesterreich = { sprache: 'en', land: 'AT', nutzung: 'beides', katalog: [{ id: 'kennenlernen_beruflich_at' }] };
    assert.deepEqual(je(oesterreich), ['region_at', 'kennenlernen_privat_welt', 'kennenlernen_beruflich_at']);
  });

  it('plant nur, was der Katalog kennt, und lässt mit Grund weg, was die Antwort nicht erlaubt', async () => {
    const { planen, gefragt } = planer({ trennblatt: { probleme: ['geht nicht'] } });
    const { plan, nicht } = await planeTechnik(planen, katalog, ['basis', 'trennblatt', 'gibtsnicht'], []);
    assert.deepEqual(gefragt, [['basis', 'trennblatt'], ['basis']]);
    assert.deepEqual(
      plan?.pakete.map((p) => p.id),
      ['basis'],
    );
    assert.deepEqual(nicht, [{ name: 'trennblatt', grund: 'geht nicht' }]);
  });

  it('eine gesperrte Abhängigkeit nimmt mit, was sie braucht; bleibt nichts übrig, gibt es keinen Plan', async () => {
    const { planen } = planer({ sicherung_webdav: { probleme: ['geht nicht'], fuer: ['haushalt'] } });
    assert.deepEqual(await planeTechnik(planen, katalog, ['haushalt'], []), {
      plan: null,
      nicht: [{ name: 'sicherung_webdav', grund: 'geht nicht' }],
    });
  });

  it('heikle Rechte nur mit der Zustimmung am Schalter „E-Mails automatisch senden“', async () => {
    const k = { ...katalog, pakete: [...katalog.pakete, paket('nach_aussen', true)] } as Katalog;
    const je = { nach_aussen: { recht: 'pakete.recht.nach-aussen' }, texterkennung: { recht: 'pakete.recht.lesen' } };
    const ids = ['texterkennung', 'nach_aussen'];
    const ohne = await planeTechnik(planer(je).planen, k, ids, []);
    assert.deepEqual(
      ohne.plan?.pakete.map((p) => p.id),
      ['texterkennung'],
    );
    assert.equal(ohne.nicht[0].name, 'nach_aussen');
    const mit = await planeTechnik(planer(je).planen, k, ids, ['nach-aussen']);
    assert.deepEqual(
      mit.plan?.pakete.map((p) => p.id),
      ids,
    );
    // Die Zustimmung gilt nur für dieses Paket.
    const fremd = await planeTechnik(planer({ texterkennung: { recht: 'pakete.ki' } }).planen, k, ids, ['nach-aussen']);
    assert.deepEqual(
      fremd.plan?.pakete.map((p) => p.id),
      ['nach_aussen'],
    );
  });

  it('Antworten: Rechte mit der Grenze, Automatisierungen wie vom Paket vorgesehen, Pflichtangaben später', async () => {
    const autos = [
      { schluessel: 'an', neu: true, eingeschaltet: true },
      { schluessel: 'aus', neu: true, eingeschaltet: false },
    ];
    const plan = await planer({ basis: { autos }, haushalt: { fuer: ['basis'], pflicht: true } }).planen({ pakete: ['basis'] });
    const e = technikEingabe(plan);
    assert.deepEqual(e.pakete, ['basis']);
    assert.deepEqual(e.automatisierungen, { haushalt: [], basis: ['an'] });
    assert.deepEqual(e.spaeter, ['haushalt']);
    assert.deepEqual([e.rechteStand, e.rechteMitGrenze, e.einrichtung], ['abc', true, 'ablago']);
  });

  it('„Selbst auswählen“: gesperrt mit demselben Grund', () => {
    assert.deepEqual(gesperrteAus(stufen('lokal')), { sicherung_webdav: '„sicherung_webdav“ geht nicht.' });
    assert.deepEqual(gesperrteAus(stufen('netz')), {});
  });

  it('je Paket ein Satz', () => {
    assert.equal(ersterSatz('Ordner und Verträge. Mit Vorlagen.'), 'Ordner und Verträge.');
    assert.equal(ersterSatz('ohne Punkt'), 'ohne Punkt');
  });
});
