/** Fortschritt der Installation und gleichzeitiges Laden (#2622): echter Stand, richtige Reihenfolge, nichts doppelt. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import type { PaketFortschritt } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { Archivspeicher } from '../src/pakete/verwaltung/archivspeicher';
import { liesFortschritt, mitFortschritt } from '../src/pakete/verwaltung/fortschritt';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { speicherKurzzustand } from '../src/zwischenspeicher/kurzzustand';
import { TEST_PROJEKT, testSigniert } from './katalogschluessel';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const KATALOG = 'https://katalog.test/katalog.json';
const IDS = ['eins', 'zwei', 'drei', 'vier', 'fuenf', 'sechs'];
const kurz = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function aufbau(verzoegerung: (id: string) => number) {
  const daten = new Map<string, Buffer>();
  const pakete = IDS.map((id) => {
    const b = zipPuffer(
      [
        {
          name: 'manifest.yaml',
          daten: Buffer.from(
            `schema: 1\nid: ${id}\nname: Paket ${id}\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.133.0"\ninhalt: {}\n`,
          ),
        },
      ],
      new Date('2026-01-01T12:00:00Z'),
    );
    daten.set(`https://katalog.test/archive/${id}.zip`, b);
    const version = {
      ...{ version: '1.0.0', dms: '>=0.133.0', abhaengigkeiten: {}, inhalt: { mappentypen: [], sichten: [], beispiele: 0 }, code: false },
      ...{ archiv: `archive/${id}.zip`, sha256: createHash('sha256').update(b).digest('hex'), groesse: b.length },
      ...{ veroeffentlicht: '2026-11-01T00:00:00Z', quelle: '', readme: '', changelog: '' },
    };
    const autor = { name: 'Test', github: 'test' };
    return { id, name: `Paket ${id}`, beschreibung: 'Test.', autor, lizenz: 'MIT', aktuell: '1.0.0', versionen: [version] };
  });
  daten.set(KATALOG, Buffer.from(JSON.stringify({ format: 1, erstellt: '2026-11-01T00:00:00Z', quelle: '', pakete })));
  const geholt: string[] = [];
  let zugleich = 0;
  let hoechstens = 0;
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const p = new Paketverwaltung(d, {
    version: () => '0.151.0',
    abruf: testSigniert(KATALOG, async (url) => {
      const b = daten.get(url);
      if (!b) throw new Error(`404 ${url}`);
      const id = /archive\/(\w+)\.zip/.exec(url)?.[1];
      if (id) {
        geholt.push(id);
        hoechstens = Math.max(hoechstens, ++zugleich);
        await kurz(verzoegerung(id));
        zugleich--;
      }
      return b;
    }),
    katalogUrl: KATALOG,
    projektSchluessel: TEST_PROJEKT,
    benutzer: async () => [],
  });
  return { d, p, geholt, hoechstens: () => hoechstens };
}

describe('Pakete laden (#2622)', () => {
  it('mehrere zugleich, die Reihenfolge der Installation bleibt; die Installation lädt nichts noch einmal', async () => {
    // Das erste braucht am längsten und kommt trotzdem zuerst dran.
    const { p, geholt, hoechstens } = aufbau((id) => (id === 'eins' ? 60 : 5));
    const plan = await p.ablaufPlan({ pakete: IDS });
    assert.deepEqual(
      plan.pakete.map((x) => x.id),
      IDS,
    );
    assert.equal(hoechstens(), 4);
    const erg = await p.ablaufInstallieren({ pakete: IDS, rechteStand: plan.rechte.stand }, ICH);
    assert.deepEqual(
      erg.installiert.map((x) => x.id),
      IDS,
    );
    assert.deepEqual([...geholt].sort(), [...IDS].sort(), 'jedes Archiv genau einmal');
  });

  it('Archivspeicher: laufender Abruf wird geteilt, Fehler nicht gemerkt, Grenze und Frist gelten', async () => {
    let jetzt = 0;
    const s = new Archivspeicher(10, 6, () => jetzt);
    let n = 0;
    const lade = (groesse: number) => async () => {
      n++;
      await kurz(1);
      return Buffer.alloc(groesse);
    };
    await Promise.all([s.hole('a', lade(5)), s.hole('a', lade(5))]);
    assert.equal(n, 1);
    await s.hole('b', lade(5));
    await s.hole('c', lade(5)); // a fällt weg: über 10
    await s.hole('b', lade(5));
    assert.equal(n, 3);
    await s.hole('a', lade(5));
    assert.equal(n, 4);
    await s.hole('gross', lade(7));
    await s.hole('gross', lade(7));
    assert.equal(n, 6, 'zu groß zum Merken');
    await assert.rejects(s.hole('x', () => Promise.reject(new Error('weg'))));
    await s.hole('x', lade(1));
    assert.equal(n, 7);
    jetzt = 31 * 60_000;
    await s.hole('x', lade(1));
    assert.equal(n, 8, 'abgelaufen');
  });
});

describe('Fortschritt einer Installation (#2622)', () => {
  it('nennt Paket und Zahl beim Laden und Installieren, danach liegt das Ergebnis bereit', async () => {
    const { d, p } = aufbau((id) => (id === 'eins' ? 80 : 10));
    const gesehen: PaketFortschritt[] = [];
    // Jeden gemeldeten Stand mitlesen, wie die Oberfläche ihn läse.
    const setze = d.kurzzustand.setze.bind(d.kurzzustand);
    d.kurzzustand.setze = async (...a) => {
      await setze(...a);
      gesehen.push((await liesFortschritt(d.kurzzustand))!);
    };
    const erg = await mitFortschritt(d.kurzzustand, 'pakete', 'lauf-0001', (f) => p.ablaufInstallieren({ pakete: IDS }, ICH, f));
    const laden = gesehen.filter((x) => x.phase === 'laden' && x.name);
    assert.ok(laden.length);
    assert.equal(laden[0].name, 'Paket eins');
    assert.ok(laden.every((x) => x.anzahl === 6 && x.von === 12 && x.laeuft && x.nr <= 6));
    const installieren = gesehen.filter((x) => x.phase === 'installieren' && x.laeuft);
    assert.equal(installieren.at(-1)?.name, 'Paket sechs');
    assert.equal(installieren.at(-1)?.fertig, 11);
    for (const [i, x] of gesehen.entries()) if (i) assert.ok(x.fertig >= gesehen[i - 1].fertig, 'der Balken läuft nie zurück');
    const ende = await liesFortschritt(d.kurzzustand);
    assert.equal(ende?.laeuft, false);
    assert.equal(ende?.lauf, 'lauf-0001');
    assert.deepEqual(ende?.ergebnis, erg);
  });

  it('nach einem Fehler ist der Stand weg; ohne Kennung gibt es keinen', async () => {
    const k = speicherKurzzustand();
    await assert.rejects(
      mitFortschritt(k, 'pakete', 'lauf-0002', async () => {
        throw new Error('geht nicht');
      }),
      /geht nicht/,
    );
    assert.equal(await liesFortschritt(k), null);
    await mitFortschritt(k, 'pakete', '../böse', async (f) => assert.equal(f, undefined));
    assert.equal(await liesFortschritt(k), null);
  });

  it('stirbt der Prozess, verfällt der Stand', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
    const k = speicherKurzzustand(() => Date.now());
    void mitFortschritt(k, 'demodaten', 'lauf-0003', async (f) => {
      f?.unterlage(3, 93);
      await new Promise(() => {});
    });
    await new Promise((ok) => setImmediate(ok));
    t.mock.timers.tick(5_000);
    const s = await liesFortschritt(k);
    assert.deepEqual([s?.phase, s?.nr, s?.anzahl, s?.fertig, s?.sekunden], ['unterlagen', 3, 93, 2, 5]);
    t.mock.timers.tick(31_000);
    assert.equal(await liesFortschritt(k), null);
  });
});
