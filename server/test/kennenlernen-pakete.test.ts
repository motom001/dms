/** Pakete nach dem Kennenlernen (#2656): was die Zusammenfassung sagt und „So einrichten“ im Hintergrund. Alles erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Kennenlernen } from '../../shared/src/kennenlernen';
import type { Folgen } from '../../shared/src/kennenlernen-folgen';
import { genannte, mitGebrauchten, paketeFuer, type PaketAuskunft } from '../../shared/src/kennenlernen-pakete';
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
  scheitert?: Error;
  ohne?: string[];
}

function aufbau(fall: Fall = {}) {
  const installiert: AblaufInstallation[] = [];
  const da = new Set(fall.installierte);
  const einst = speicherEinstellungen();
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
          { id: 'auto', name: 'Fahrzeuge', beschreibung: 'Autos.', code: false, braucht: ['basis'] },
          { id: 'steuer', name: 'Steuer', code: true, darf: { netz: ['https://steuer.example/x'], adressen: [], schnittstellen: [] } },
        ],
        typen: [{ paket: 'auto', schluessel: 'auto', name: 'Fahrzeug' }],
      }),
    },
    grenze: async () => 'lokal' as const,
    einstellungen: () => einst,
    kurzzustand: () => kurz,
  } satisfies KennenlernenPaketeOptionen;
  const d = new KennenlernenPaketeDienst(o);
  const ende = async () => {
    weiter();
    for (let i = 0; i < 50 && (await d.lauf(LENA))?.zustand === 'laeuft'; i++) await new Promise((r) => setTimeout(r, 5));
    return d.lauf(LENA);
  };
  return { d, installiert, ende };
}

describe('Pakete nach dem Kennenlernen: Auskunft ohne Abruf (#2656)', () => {
  it('sagt, was der gemerkte Katalog weiß, und behauptet über Unbekanntes nichts', async () => {
    const x = await aufbau().d.auskunft(LENA, 'zuhause');
    const p = (id: string) => x.pakete.find((y) => y.id === id)!;
    assert.equal(x.darf, true);
    assert.deepEqual(x.typen, { 'auto:auto': 'Fahrzeug' });
    assert.deepEqual([p('auto').name, p('auto').code, p('auto').netz], ['Fahrzeuge', false, []]);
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

    const mit = aufbau({ netz: ['auto'] });
    await mit.d.starte(LENA, VON, 'zuhause', ['auto']);
    await mit.ende();
    assert.deepEqual(mit.installiert[0].pakete, ['auto', 'vertraege', 'steuer']);
  });

  it('legt ohne Katalog an, was geht, und nennt den Grund für den Rest', async () => {
    const { d, installiert, ende } = aufbau({ ohneKatalog: true });
    await d.starte(LENA, VON, 'zuhause', []);
    const x = await ende();
    assert.equal(x?.zustand, 'fertig');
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
