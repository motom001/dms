/** Pakete nach dem Kennenlernen (#2656): was die Zusammenfassung sagt und „So einrichten“ im Hintergrund. Alles erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Kennenlernen } from '../../shared/src/kennenlernen';
import type { Folgen } from '../../shared/src/kennenlernen-folgen';
import {
  andereLaender,
  genannte,
  mitGebrauchten,
  paketeFuer,
  paketeMitTeilen,
  type PaketAuskunft,
} from '../../shared/src/kennenlernen-pakete';
import type { PaketeGrenze } from '../../shared/src/darf';
import type { Benutzer } from '../../shared/src/model';
import type { AblaufInstallation, InstalliertesPaket } from '../../shared/src/pakete';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { KennenlernenPaketeDienst, type KennenlernenPaketeOptionen } from '../src/entdecken/kennenlernen-pakete';
import { Fachfehler } from '../src/grundlagen/fehler';
import { speicherKurzzustand } from '../src/zwischenspeicher/kurzzustand';

const LENA = { id: 'lena', name: 'Lena Muster', email: 'lena@example.org', rolle: 'admin', verwaltung: ['pakete'] } as Benutzer;
const VON = { id: 'lena', email: 'lena@example.org' };
const mappe = (typ: string, name: string) => ({ schluessel: `mappe:${typ}:${name}`, typ, name, werte: { name } });
const FOLGEN: Folgen = {
  pakete: ['auto', 'vertraege', 'steuer'],
  wegen: { steuer: ['Selbstständig'] },
  mappen: [mappe('auto:auto', 'Rotes Auto'), mappe('vertraege:vertrag', 'Handy')],
  fehlt: [],
  naechstes: [],
  notizen: [],
  offen: [],
};
const AUTO = FOLGEN.mappen[0].schluessel;

describe('Pakete nach dem Kennenlernen: welche nötig sind (#2656)', () => {
  it('lässt weg, wovon alle Mappen abgewählt sind, und behält, was eine Antwort selbst nennt', () => {
    assert.deepEqual(paketeFuer(FOLGEN), ['auto', 'vertraege', 'steuer']);
    assert.deepEqual(paketeFuer(FOLGEN, [AUTO]), ['vertraege', 'steuer']);
  });

  it('nimmt Gebrauchtes einmal dazu und lässt weg, was schon da ist', () => {
    const p = (id: string, braucht: string[] = [], da = false): PaketAuskunft => ({
      id,
      name: id,
      netz: [],
      braucht,
      ...(da ? { da } : {}),
    });
    const wissen = [p('auto', ['basis', 'werkstatt']), p('vertraege', ['basis']), p('basis'), p('werkstatt', [], true)];
    assert.deepEqual(
      mitGebrauchten(['auto', 'vertraege'], wissen).map((x) => x.id),
      ['auto', 'vertraege', 'basis'],
    );
  });

  it('holt zu einer Mappe aus einem anderen Land den Teil dieses Landes (#2641)', () => {
    const teil = (id: string, land: string) => ({ id, laenderteil: { zu: 'auto', laender: [land] } });
    const wissen: Array<Pick<PaketAuskunft, 'id' | 'laenderteil'>> = [{ id: 'auto' }, teil('auto.de', 'DE'), teil('auto.at', 'AT')];
    assert.deepEqual(andereLaender('auto:auto', wissen, 'DE'), ['AT']);
    assert.deepEqual(andereLaender('vertraege:vertrag', wissen, 'DE'), []);
    const laender = { [AUTO]: 'AT' };
    assert.deepEqual(paketeMitTeilen(FOLGEN, { laender }, wissen), ['auto', 'vertraege', 'steuer', 'auto.at']);
    assert.deepEqual(paketeMitTeilen(FOLGEN, { laender, ohne: [AUTO] }, wissen), ['vertraege', 'steuer'], 'abgewählt: kein Teil');
  });

  it('findet Pakete und Mappentypen überall in den Fragen', () => {
    const { pakete, typen } = genannte({ seiten: [{ fragen: [{ folgt: [{ paket: 'steuer' }, { mappe: { typ: 'auto:auto' } }] }] }] });
    assert.deepEqual(pakete, ['steuer', 'auto', 'basis']);
    assert.deepEqual(typen, ['auto:auto', 'basis:person']);
  });
});

interface Fall {
  /** Pakete, die ins Internet wollen. */
  netz?: string[];
  installierte?: string[];
  ohneKatalog?: boolean;
  /** Rechner, mit denen „auto“ laut gemerktem Katalog spricht. */
  bekannt?: string[];
  grenze?: PaketeGrenze;
  konto?: Benutzer | null;
  beruflich?: boolean;
  scheitert?: Error;
  ohne?: string[];
}

const autoCode = (netz?: string[]) => (netz ? { code: true, darf: { netz, adressen: [], schnittstellen: [] } } : {});

function aufbau(fall: Fall = {}, einst = speicherEinstellungen()) {
  let jetzt = Date.parse('2027-01-01T08:00:00Z');
  let gefragt = 0;
  const installiert: AblaufInstallation[] = [];
  const da = new Set(fall.installierte);
  const kurz = speicherKurzzustand();
  let weiter = () => {};
  const haelt = new Promise<void>((r) => (weiter = r));
  const o = {
    kennenlernen: {
      fragen: async (_b, paket) => {
        if (paket !== 'zuhause') throw new Fachfehler(404, 'Dieses Kennenlernen gibt es nicht.');
        return { seiten: [{ fragen: [{ folgt: [{ mappe: { typ: 'auto:auto' } }, { paket: 'steuer' }] }] }] } as unknown as Kennenlernen;
      },
      folgen: async () => ({ folgen: FOLGEN, ohne: fall.ohne ?? [] }),
      einrichten: async () => {
        await haelt;
        if (fall.scheitert) throw fall.scheitert;
        return {
          mappen: [],
          offen: da.has('auto') ? [] : [{ text: 'Rotes Auto', grund: 'Das Paket dafür ist noch nicht installiert.', paket: 'auto' }],
          ergebnis: { mappen: {}, liste: [] },
        };
      },
    },
    pakete: {
      mitSperre: <T>(f: () => Promise<T>) => f(),
      ablaufPlan: async ({ pakete = [] }) => {
        gefragt++;
        if (fall.ohneKatalog) throw new Fachfehler(502, 'Der Katalog ist nicht zu erreichen.');
        return {
          pakete: pakete.map((id) => ({
            id,
            name: id,
            fuer: [],
            vorschau: { fehlercodes: [], probleme: [], laeufer: { rechte: [{ ziele: fall.netz?.includes(id) ? ['x.example'] : [] }] } },
          })),
          probleme: [],
          rechte: { bestaetigen: false, stand: 'stand' },
        };
      },
      ablaufInstallieren: async (e: AblaufInstallation) => {
        installiert.push(e);
        for (const id of e.pakete ?? []) da.add(id);
        return {
          installiert: (e.pakete ?? []).map((id) => ({ id, name: id, version: '1.0.0', einstellungen: 'keine' })),
          fehlgeschlagen: [],
          fehler: null,
          nichtInstalliert: [],
        };
      },
    } as unknown as KennenlernenPaketeOptionen['pakete'],
    installierte: async () => [...da].map((id) => ({ id, name: id, version: '1.0.0', typen: {} }) as unknown as InstalliertesPaket),
    typen: async () => [],
    katalog: {
      katalogPakete: async () => ({
        pakete: [
          { id: 'auto', name: 'Fahrzeuge', beschreibung: 'Autos.', ...autoCode(fall.bekannt), braucht: ['basis'] },
          { id: 'steuer', name: 'Steuer', code: true, darf: { netz: ['https://steuer.example/x'], adressen: [], schnittstellen: [] } },
        ],
        typen: [{ paket: 'auto', schluessel: 'auto', name: 'Fahrzeug' }],
      }),
    },
    land: async () => 'DE',
    grenze: async () => fall.grenze ?? 'lokal',
    benutzer: async (id) => (id === LENA.id && fall.konto !== null ? (fall.konto ?? LENA) : undefined),
    beruflich: async () => !!fall.beruflich,
    jetzt: () => jetzt,
    einstellungen: () => einst,
    kurzzustand: () => kurz,
  } satisfies KennenlernenPaketeOptionen;
  const d = new KennenlernenPaketeDienst(o);
  const ende = async () => {
    weiter();
    for (let i = 0; i < 50 && (await d.lauf(LENA))?.zustand === 'laeuft'; i++) await new Promise((r) => setTimeout(r, 5));
    return d.lauf(LENA);
  };
  const spaeter = (minuten: number) => (jetzt += minuten * 60_000);
  return { d, installiert, ende, spaeter, fall, da, einst, anfragen: () => gefragt };
}

describe('Pakete nach dem Kennenlernen: Auskunft ohne Abruf (#2656)', () => {
  it('sagt, was der gemerkte Katalog weiß, und behauptet über Unbekanntes nichts', async () => {
    const x = await aufbau().d.auskunft(LENA, 'zuhause');
    const p = (id: string) => x.pakete.find((y) => y.id === id)!;
    assert.equal(x.darf, true);
    assert.deepEqual(x.typen, { 'auto:auto': 'Fahrzeug' });
    assert.deepEqual([p('auto').name, p('auto').netz], ['Fahrzeuge', []]);
    assert.deepEqual(p('steuer').netz, ['steuer.example']);
    assert.match(p('steuer').gesperrt ?? '', /Steuer/);
    assert.equal(p('basis').code, undefined);
  });
});

describe('„So einrichten“ im Hintergrund (#2656)', () => {
  it('antwortet, sobald es läuft, holt die Pakete und merkt sich das Ergebnis, bis es gesehen ist', async () => {
    const { d, installiert, ende } = aufbau();
    await d.starte(LENA, VON, 'zuhause', []);
    assert.equal((await d.lauf(LENA))?.zustand, 'laeuft');
    await d.gesehen(LENA);
    assert.equal((await d.lauf(LENA))?.zustand, 'laeuft', 'was läuft, räumt niemand weg');
    const x = await ende();
    assert.equal(x?.zustand, 'fertig');
    assert.deepEqual(installiert[0].pakete, ['auto', 'vertraege', 'steuer']);
    assert.deepEqual(x?.ergebnis?.nicht, []);
    assert.equal(await d.lauf({ ...LENA, id: 'tom' }), null, 'nur für die Person, die es begonnen hat');
    await d.gesehen(LENA);
    assert.equal(await d.lauf(LENA), null);
  });

  it('holt nichts für abgewählte Mappen', async () => {
    const { d, installiert, ende } = aufbau({ ohne: [AUTO] });
    await d.starte(LENA, VON, 'zuhause', []);
    await ende();
    assert.deepEqual(installiert[0].pakete, ['vertraege', 'steuer']);
  });

  it('lässt ein Paket mit Internet draußen, bis die Person eigens zustimmt', async () => {
    const ohne = aufbau({ netz: ['auto'] });
    await ohne.d.starte(LENA, VON, 'zuhause', []);
    const x = await ohne.ende();
    assert.deepEqual(ohne.installiert[0].pakete, ['vertraege', 'steuer']);
    assert.deepEqual(
      x?.ergebnis?.nicht.map((n) => [n.id, n.name]),
      [['auto', 'Fahrzeuge']],
    );
    // Die Mappe nennt den wahren Grund, nicht nur „Paket fehlt“.
    assert.equal(x?.ergebnis?.eingerichtet.offen[0].grund, x?.ergebnis?.nicht[0].grund);

    const mit = aufbau({ netz: ['auto'], bekannt: ['x.example'] });
    await mit.d.starte(LENA, VON, 'zuhause', ['auto']);
    await mit.ende();
    assert.deepEqual(mit.installiert[0].pakete, ['auto', 'vertraege', 'steuer']);
  });

  it('holt nichts, was inzwischen mehr will, als bestätigt war', async () => {
    const { d, installiert, ende } = aufbau({ netz: ['auto'], bekannt: ['anders.example'] });
    await d.starte(LENA, VON, 'zuhause', ['auto']);
    const x = await ende();
    assert.deepEqual(installiert[0].pakete, ['vertraege', 'steuer']);
    assert.match(x?.ergebnis?.nicht[0].grund ?? '', /mehr, als du bestätigt hast/);
  });

  it('fragt den Katalog nicht, wenn Ablago keine Pakete nutzen darf', async () => {
    const { d, ende, anfragen } = aufbau({ grenze: 'keine', ohneKatalog: true });
    await d.starte(LENA, VON, 'zuhause', []);
    assert.equal((await ende())?.zustand, 'fertig', 'es wartet nichts');
    assert.equal(anfragen(), 0);
  });

  it('legt ohne Katalog an, was geht, und nennt den Grund für den Rest', async () => {
    const { d, installiert, ende } = aufbau({ ohneKatalog: true });
    await d.starte(LENA, VON, 'zuhause', []);
    const x = await ende();
    assert.equal(x?.zustand, 'wartet');
    assert.deepEqual(x?.ergebnis?.warten, ['auto', 'vertraege', 'steuer']);
    assert.equal(installiert.length, 0);
    assert.equal(x?.ergebnis?.eingerichtet.offen[0].grund, 'Der Katalog ist nicht zu erreichen.');
  });

  it('sagt, wenn es abbrach, ohne Technisches zu verraten', async () => {
    const { d, ende } = aufbau({ scheitert: new Error('connect ECONNREFUSED 10.0.0.1') });
    await d.starte(LENA, VON, 'zuhause', []);
    const x = await ende();
    assert.equal(x?.zustand, 'abgebrochen');
    assert.doesNotMatch(x?.fehler ?? '', /ECONN/);
  });

  it('fängt ohne Gespräch gar nicht erst an', async () => {
    const { d } = aufbau();
    await assert.rejects(d.starte(LENA, VON, 'fehlt', []), /gibt es nicht/);
    assert.equal(await d.lauf(LENA), null);
  });
});

describe('Ohne Internet macht Ablago von selbst weiter (#2639)', () => {
  const wartend = async (fall: Fall = {}) => {
    const x = aufbau({ ohneKatalog: true, ...fall });
    await x.d.starte(LENA, VON, 'zuhause', []);
    assert.equal((await x.ende())?.zustand, 'wartet');
    return x;
  };

  it('versucht es mit wachsenden Pausen und holt dann nur, was bestätigt war', async () => {
    const x = await wartend();
    const vorher = x.anfragen();
    await x.d.versucheWartende();
    assert.equal(x.anfragen(), vorher, 'die Pause ist noch nicht um');
    x.spaeter(5);
    await x.d.versucheWartende();
    assert.equal(x.anfragen(), vorher + 1);
    assert.equal((await x.d.lauf(LENA))?.naechster, '2027-01-01T08:15:00.000Z', 'die nächste Pause ist doppelt so lang');
    x.fall.ohneKatalog = false;
    x.fall.netz = ['auto'];
    x.spaeter(10);
    await x.d.versucheWartende();
    const e = await x.ende();
    assert.equal(e?.zustand, 'fertig');
    assert.deepEqual(x.installiert[0].pakete, ['vertraege', 'steuer']);
    assert.match(e?.ergebnis?.nicht[0].grund ?? '', /Internet/);
  });

  it('macht nach einem Neustart weiter', async () => {
    const { einst } = await wartend();
    const neu = aufbau({}, einst);
    assert.equal((await neu.d.lauf(LENA))?.zustand, 'wartet');
    neu.spaeter(5);
    await neu.d.versucheWartende();
    assert.equal((await neu.ende())?.zustand, 'fertig');
    assert.deepEqual(neu.installiert[0].pakete, ['auto', 'vertraege', 'steuer']);
  });

  it('legt die Mappen gleich an, wenn die Pakete aus einer Datei kamen', async () => {
    const x = await wartend();
    for (const id of ['auto', 'vertraege', 'steuer']) x.da.add(id);
    const vorher = x.anfragen();
    await x.d.versucheWartende();
    assert.deepEqual((await x.ende())?.ergebnis?.eingerichtet.offen, []);
    assert.equal(x.anfragen(), vorher);
  });

  it('hört auf, wenn die Person es sagt, nichts mehr installieren darf oder Pakete nicht mehr erlaubt sind', async () => {
    const a = await wartend();
    await a.d.gesehen(LENA);
    assert.equal(await a.d.lauf(LENA), null);
    for (const [aendere, grund] of [
      [(f: Fall) => (f.konto = { ...LENA, rolle: 'benutzer', verwaltung: [] } as unknown as Benutzer), /darfst/],
      [(f: Fall) => (f.grenze = 'keine'), /keine Pakete/],
    ] as const) {
      const x = await wartend();
      const vorher = x.anfragen();
      aendere(x.fall);
      x.spaeter(60);
      await x.d.versucheWartende();
      assert.match((await x.d.lauf(LENA))?.fehler ?? '', grund);
      assert.equal(x.anfragen(), vorher);
    }
  });
});

describe('Themen auf der Startseite statt des Gesprächs (#2637)', () => {
  it('bietet an, was zur Nutzung passt, und nur denen, die Pakete verwalten', async () => {
    const zuhause = await aufbau().d.themen(LENA);
    assert.ok(zuhause.themen.includes('wohnen') && !zuhause.themen.includes('vermietung'));
    const betrieb = await aufbau({ beruflich: true }).d.themen(LENA);
    assert.ok(betrieb.themen.includes('vermietung') && !betrieb.themen.includes('wohnen'));
    const beides = await aufbau({ beruflich: true, installierte: ['kennenlernen_privat_de'] }).d.themen(LENA);
    assert.ok(beides.themen.includes('vermietung') && beides.themen.includes('wohnen'));
    assert.deepEqual((await aufbau().d.themen({ ...LENA, rolle: 'benutzer', verwaltung: [] } as unknown as Benutzer)).themen, []);
    assert.deepEqual((await aufbau({ grenze: 'keine' }).d.themen(LENA)).themen, []);
  });

  it('holt die Pakete der gewählten Themen, ohne Mappen anzulegen, und wartet ohne Internet genauso', async () => {
    const { d, installiert, ende, fall, spaeter } = aufbau({ ohneKatalog: true });
    await assert.rejects(d.starteThemen(LENA, VON, ['gibt-es-nicht'], []), /Thema/);
    await d.starteThemen(LENA, VON, ['vertraege', 'gesundheit'], []);
    assert.equal((await ende())?.zustand, 'wartet');
    fall.ohneKatalog = false;
    spaeter(5);
    await d.versucheWartende();
    const x = await ende();
    assert.deepEqual([x?.zustand, x?.paket, x?.ergebnis?.eingerichtet.mappen], ['fertig', '', []]);
    assert.deepEqual(installiert[0].pakete, ['vertraege', 'rechnung_bestellung', 'gesundheit']);
  });
});
