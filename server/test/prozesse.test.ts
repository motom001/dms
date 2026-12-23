/**
 * Mehrere Prozesse (#745) ohne Datenbank: Einstellung ABLAGO_PROZESSE, Aufteilung von Verbindungen und Arbeitern, der
 * Verbund (ein Prozess und echt mit node:cluster: Aufrufe beim Leiter, Teile, Fachfehler, Meldungen, Fragen an alle,
 * Neustart eines abgestürzten Prozesses, Beenden), Anstöße der weiteren Prozesse an den Leiter, der Paket-Läufer aus
 * der Ferne, hochgeladene Pakete über Prozessgrenzen, eigene Änderungen der Zähler, Aufräumen der Uploads.
 */
import { NUR_LINUX } from './plattform';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { arbeiterAus } from '../src/arbeit';
import { teileArbeit } from '../src/prozesse/aufteilung';
import { Auftraege } from '../src/prozesse/auftrag';
import { speicherDateien } from '../src/dateien/dateispeicher';
import {
  VERBINDUNGEN_LEITER_MIN,
  verbindungenAus,
  verbindungenFuer,
  verbindungenVorgabe,
  verbindungsaufteilung,
} from '../src/datenbank/db';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { raeumeHochladenAuf } from '../src/dateien/hochladen';
import { speicherKurzzustand } from '../src/zwischenspeicher/kurzzustand';
import { bedieneLaeufer, Fernlaeufer } from '../src/laeufer/fern';
import type { Paketlaeufer } from '../src/laeufer/verwaltung';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { kontext } from '../src/protokoll/protokoll';
import { BEENDEN_MS, einzeln, empfohleneProzesse, haldeJeProzess, haldeLeiter, prozesseAus, type Verbund } from '../src/prozesse/prozesse';
import { speicherRepo } from '../src/repo/speicher';
import { Tresor } from '../src/geheimnisse/tresor';
import { notfallHilfen } from '../src/http/routen-kontext-betrieb';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Haushaltsstand, MINDESTENS_MS, Zaehlerspeicher } from '../src/zwischenspeicher/zaehlerspeicher';
import { zipPuffer } from '../src/formate/zip';

const SERVER = fileURLToPath(new URL('..', import.meta.url));
/** Leser für /sys und /proc: ohne cgroup, Werte aus dem Test. */
const ohneCgroup = () => null;

describe('Einstellung ABLAGO_PROZESSE (#745)', () => {
  it('Vorgabe automatisch (#1309), Zahl, auto, Unsinn', () => {
    const klein = { kerne: 2, speicher: 4 * 1024 ** 3 };
    assert.deepEqual([prozesseAus({}, ohneCgroup, klein).anzahl, prozesseAus({}, ohneCgroup, klein).quelle], [1, 'auto']);
    assert.deepEqual(
      [prozesseAus({ ABLAGO_PROZESSE: '3' }, ohneCgroup).anzahl, prozesseAus({ ABLAGO_PROZESSE: '3' }, ohneCgroup).quelle],
      [3, 'umgebung'],
    );
    const f = prozesseAus({ ABLAGO_PROZESSE: '0' }, ohneCgroup);
    assert.equal(f.anzahl, 1);
    assert.equal(f.ungueltig, '0');
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: '17' }, ohneCgroup).anzahl, 1);
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: 'zwei' }, ohneCgroup).anzahl, 1);
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: 'AUTO' }, ohneCgroup).quelle, 'auto');
  });

  it('Empfehlung (#1259): 2 Prozesse ab 4 Kernen und 8 GB, sonst 1 (Raspberry Pi, kleine NAS); Verbindungen müssen reichen', () => {
    const GB = 1024 ** 3;
    const n = (k: number, s: number | null, o?: Parameters<typeof empfohleneProzesse>[2]) => empfohleneProzesse(k, s, o).anzahl;
    assert.deepEqual(empfohleneProzesse(6, 16 * GB), { anzahl: 2, begrenzt: 'hoechstens' }, 'NAS aus #576');
    assert.equal(n(4, 8 * GB), 2);
    assert.equal(n(4, 7.6 * GB), 2, 'ein Gerät mit 8 GB meldet etwas weniger');
    assert.equal(n(32, 64 * GB), 2, 'höchstens 2');
    assert.deepEqual(empfohleneProzesse(3, 16 * GB), { anzahl: 1, begrenzt: 'kerne' }, 'bis #1259: Kerne − 1 = 2');
    assert.deepEqual(empfohleneProzesse(3.5, 16 * GB), { anzahl: 1, begrenzt: 'kerne' });
    assert.deepEqual(empfohleneProzesse(8, 4 * GB), { anzahl: 1, begrenzt: 'speicher' });
    assert.equal(n(4, 1 * GB), 1, 'Raspberry Pi mit 1 GB');
    assert.deepEqual(
      empfohleneProzesse(8, 16 * GB, { verbindungen: 7 }),
      { anzahl: 1, begrenzt: 'verbindungen' },
      'ABLAGO_DB_VERBINDUNGEN=7: Leiter braucht 6, ein weiterer 2',
    );
    assert.equal(n(8, 16 * GB, { verbindungen: 8 }), 2);
  });

  it('Grenze des Containers (#1259): cgroup v2 und v1, höchstens der Rechner; Herkunft für den Systemzustand', () => {
    const GB = 1024 ** 3;
    const nas = { kerne: 6, speicher: 16 * GB };
    const v2 = (cpu: string, mem: string) => (p: string) =>
      p.endsWith('cpu.max')
        ? cpu
        : p.endsWith('memory.max')
          ? mem
          : p.endsWith('memory.current')
            ? '1000'
            : p.endsWith('cpu.stat')
              ? 'usage_usec 1'
              : null;
    // Ohne Grenze („max“): der Rechner.
    let e = prozesseAus({ ABLAGO_VARIANTE: 'komplett' }, v2('max 100000', 'max'), nas);
    assert.deepEqual(
      [e.anzahl, e.quelle, e.autoVorgabe, e.kerne, e.speicher, e.herkunft],
      [2, 'auto', true, 6, 16 * GB, { kerne: 'rechner', speicher: 'rechner' }],
    );
    // Container auf 2 Kerne begrenzt → 1 Prozess; auf 4 GB → 1 Prozess.
    e = prozesseAus({ ABLAGO_VARIANTE: 'komplett' }, v2('200000 100000', 'max'), nas);
    assert.deepEqual([e.anzahl, e.begrenzt, e.kerne, e.herkunft?.kerne], [1, 'kerne', 2, 'container']);
    e = prozesseAus({ ABLAGO_VARIANTE: 'komplett' }, v2('max 100000', String(4 * GB)), nas);
    assert.deepEqual([e.anzahl, e.begrenzt, e.speicher, e.herkunft?.speicher], [1, 'speicher', 4 * GB, 'container']);
    // Grenze über dem Rechner zählt nicht.
    e = prozesseAus({ ABLAGO_VARIANTE: 'komplett' }, v2('1600000 100000', String(64 * GB)), { kerne: 2, speicher: 4 * GB });
    assert.deepEqual([e.anzahl, e.kerne, e.speicher, e.herkunft], [1, 2, 4 * GB, { kerne: 'rechner', speicher: 'rechner' }]);
    // cgroup v1.
    const v1 = (p: string) =>
      p.endsWith('cpu.cfs_quota_us')
        ? '400000'
        : p.endsWith('cpu.cfs_period_us')
          ? '100000'
          : p.endsWith('memory.limit_in_bytes')
            ? String(8 * GB)
            : p.endsWith('memory.usage_in_bytes')
              ? '1000'
              : null;
    e = prozesseAus({ ABLAGO_VARIANTE: 'komplett' }, v1, { kerne: 12, speicher: 32 * GB });
    assert.deepEqual([e.anzahl, e.kerne, e.speicher, e.herkunft], [2, 4, 8 * GB, { kerne: 'container', speicher: 'container' }]);
    e = prozesseAus({ ABLAGO_VARIANTE: 'komplett' }, ohneCgroup, { kerne: 4, speicher: 4 * GB });
    assert.deepEqual([e.anzahl, e.begrenzt], [1, 'speicher'], 'Raspberry Pi 5 mit 4 GB');
  });

  it('Vorgabe (#1259, #1309): automatisch in beiden Images; eine gesetzte Zahl gilt; auto wie die Vorgabe', () => {
    const GB = 1024 ** 3;
    const nas = { kerne: 6, speicher: 16 * GB };
    const ohne = (p: string) => (p.endsWith('memory.current') ? '1000' : p.endsWith('cpu.stat') ? 'usage_usec 1' : null);
    const dms = prozesseAus({}, ohne, nas);
    assert.deepEqual(
      [dms.anzahl, dms.quelle, dms.autoVorgabe, dms.datenbankImContainer],
      [2, 'auto', true, false],
      'Image dms mit eigener Datenbank (#1309): wie dms-komplett',
    );
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: '1' }, ohne, nas).anzahl, 1, 'Weg zurück im Image dms');
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: '1' }, ohne, nas).quelle, 'umgebung');
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: '1', ABLAGO_VARIANTE: 'komplett' }, ohne, nas).anzahl, 1, 'Weg zurück');
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: '1', ABLAGO_VARIANTE: 'komplett' }, ohne, nas).quelle, 'umgebung');
    assert.equal(
      prozesseAus({ ABLAGO_PROZESSE: '3', ABLAGO_VARIANTE: 'komplett' }, ohne, { kerne: 2, speicher: 2 * GB }).anzahl,
      3,
      'eine feste Zahl gilt, wie sie ist',
    );
    const a = prozesseAus({ ABLAGO_PROZESSE: 'auto', ABLAGO_VARIANTE: 'komplett' }, ohne, nas);
    assert.deepEqual([a.anzahl, a.quelle, a.autoVorgabe], [2, 'auto', undefined]);
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: 'auto' }, ohne, nas).anzahl, 2, 'auto auch mit eigener Datenbank');
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: 'auto' }, ohne, { kerne: 3, speicher: 16 * GB }).anzahl, 1);
    assert.equal(
      prozesseAus({ ABLAGO_VARIANTE: 'komplett', ABLAGO_DB_VERBINDUNGEN: '6' }, ohne, nas).anzahl,
      1,
      'zu wenige Verbindungen für zwei',
    );
    assert.equal(prozesseAus({ ABLAGO_PROZESSE: 'zwei', ABLAGO_VARIANTE: 'komplett' }, ohne, nas).anzahl, 1, 'Unsinn: 1 mit Hinweis');
  });

  it('Image dms ohne ABLAGO_PROZESSE (#1309): 6 Kerne/16 GB → 2, Grenze 2 Kerne oder 4 GB (cgroup v2/v1) → 1, feste Zahl bleibt', () => {
    const GB = 1024 ** 3;
    const nas = { kerne: 6, speicher: 16 * GB };
    const v2 = (cpu: string, mem: string) => (p: string) =>
      p.endsWith('cpu.max')
        ? cpu
        : p.endsWith('memory.max')
          ? mem
          : p.endsWith('memory.current')
            ? '1000'
            : p.endsWith('cpu.stat')
              ? 'usage_usec 1'
              : null;
    const v1 = (quota: string, grenze: string) => (p: string) =>
      p.endsWith('cpu.cfs_quota_us')
        ? quota
        : p.endsWith('cpu.cfs_period_us')
          ? '100000'
          : p.endsWith('memory.limit_in_bytes')
            ? grenze
            : p.endsWith('memory.usage_in_bytes')
              ? '1000'
              : null;
    const wie = (e: ReturnType<typeof prozesseAus>) => [e.anzahl, e.quelle, e.autoVorgabe, e.begrenzt];
    assert.deepEqual(wie(prozesseAus({}, v2('max 100000', 'max'), nas)), [2, 'auto', true, 'hoechstens']);
    assert.deepEqual(wie(prozesseAus({}, v2('200000 100000', 'max'), nas)), [1, 'auto', true, 'kerne'], 'cgroup v2: cpus 2');
    assert.deepEqual(wie(prozesseAus({}, v2('max 100000', String(4 * GB)), nas)), [1, 'auto', true, 'speicher'], 'cgroup v2: 4 GB');
    assert.deepEqual(wie(prozesseAus({}, v1('-1', String(64 * GB)), nas)), [2, 'auto', true, 'hoechstens'], 'cgroup v1 ohne Grenze');
    assert.deepEqual(wie(prozesseAus({}, v1('200000', String(64 * GB)), nas)), [1, 'auto', true, 'kerne'], 'cgroup v1: cpus 2');
    assert.deepEqual(wie(prozesseAus({}, v1('-1', String(4 * GB)), nas)), [1, 'auto', true, 'speicher'], 'cgroup v1: 4 GB');
    for (const n of ['1', '2', '3'])
      assert.deepEqual(wie(prozesseAus({ ABLAGO_PROZESSE: n }, v2('200000 100000', String(4 * GB)), nas)), [
        Number(n),
        'umgebung',
        undefined,
        undefined,
      ]);
  });

  it('Image dms ohne ABLAGO_PROZESSE (#1309): die Pools aller Prozesse bleiben unter ABLAGO_DB_VERBINDUNGEN, sonst 1 Prozess', () => {
    const nas = { kerne: 6, speicher: 16 * 1024 ** 3 };
    const ohne = () => null;
    for (const v of [2, 7]) {
      const e = prozesseAus({ ABLAGO_DB_VERBINDUNGEN: String(v) }, ohne, nas);
      assert.deepEqual([e.anzahl, e.quelle, e.begrenzt], [1, 'auto', 'verbindungen'], `ABLAGO_DB_VERBINDUNGEN=${v}`);
    }
    for (const v of [8, 10, 24, 100]) {
      const e = prozesseAus({ ABLAGO_DB_VERBINDUNGEN: String(v) }, ohne, nas);
      assert.equal(e.anzahl, 2, `ABLAGO_DB_VERBINDUNGEN=${v}`);
      const a = verbindungsaufteilung(v, e.anzahl, null);
      assert.ok(!a.angehoben && a.leiter + a.andere * (e.anzahl - 1) <= v, `zusammen höchstens ${v}: ${JSON.stringify(a)}`);
    }
    // Ohne die Variable: die Vorgabe für zwei Prozesse (14) passt in die übliche Grenze der Datenbank (100, 10 bleiben frei).
    const vorgabe = verbindungsaufteilung(verbindungenVorgabe(2), 2, 100);
    assert.deepEqual([vorgabe.gesamt, vorgabe.angehoben, vorgabe.gekuerzt], [14, false, false]);
  });

  it('Verbindungen (#874): ABLAGO_DB_VERBINDUNGEN gilt für alle Prozesse zusammen; Leiter bekommt 4 vorab (Sperrverbindung und Hintergrund, #1198), mindestens 6, jeder weitere 2', () => {
    assert.deepEqual(
      verbindungsaufteilung(10, 1, 20),
      { gesamt: 10, leiter: 10, andere: 0, angehoben: false, gekuerzt: false },
      'ein Prozess: wie bisher',
    );
    assert.deepEqual(verbindungsaufteilung(10, 1, null), { gesamt: 10, leiter: 10, andere: 0, angehoben: false, gekuerzt: false });
    assert.deepEqual(verbindungsaufteilung(14, 2, 100), { gesamt: 14, leiter: 9, andere: 5, angehoben: false, gekuerzt: false });
    assert.deepEqual(verbindungsaufteilung(22, 4, 100), { gesamt: 22, leiter: 10, andere: 4, angehoben: false, gekuerzt: false });
    assert.deepEqual(verbindungsaufteilung(12, 4, 100), { gesamt: 12, leiter: 6, andere: 2, angehoben: false, gekuerzt: false });
    assert.deepEqual(
      verbindungsaufteilung(10, 4, 100),
      { gesamt: 12, leiter: 6, andere: 2, angehoben: true, gekuerzt: false },
      'zu wenig: angehoben',
    );
    assert.deepEqual(
      verbindungsaufteilung(100, 4, 50),
      { gesamt: 40, leiter: 13, andere: 9, angehoben: false, gekuerzt: true },
      'max_connections − 10',
    );
    for (const n of [1, 2, 3, 4, 8, 16]) {
      for (const g of [2, 10, 13, 22, 40, 100]) {
        const a = verbindungsaufteilung(g, n, 200);
        assert.equal(a.leiter + (n - 1) * a.andere, a.gesamt, `Summe ${g}/${n}`);
        if (n > 1) {
          assert.ok(a.leiter >= VERBINDUNGEN_LEITER_MIN, `Leiter ${g}/${n}`);
          assert.ok(a.andere >= 2);
        }
      }
      const a = verbindungsaufteilung(verbindungenVorgabe(n), n, 100);
      assert.equal(verbindungenFuer(a, 1), a.leiter);
      if (n > 1) assert.equal(verbindungenFuer(a, 2), a.andere);
    }
    assert.deepEqual(
      [1, 2, 4].map((n) => verbindungenVorgabe(n)),
      [10, 14, 22],
      'Vorgabe: 10, je weiteren Prozess 4 mehr',
    );
    assert.deepEqual(verbindungenAus({}, 4), { max: 22, quelle: 'vorgabe' });
    assert.deepEqual(
      verbindungenAus({ ABLAGO_DB_VERBINDUNGEN: '20' }, 4),
      { max: 20, quelle: 'umgebung' },
      'gesetzt: zusammen, nicht je Prozess',
    );
  });

  it('Halde der weiteren Prozesse (#874): 60 % des Anteils, 1024–1536 MB; ein Prozess oder von Hand gesetzt: nichts', () => {
    const GB = 1024 ** 3;
    assert.equal(haldeJeProzess({ anzahl: 1, speicher: 16 * GB }, []), null);
    assert.equal(haldeJeProzess({ anzahl: 2, speicher: 16 * GB }, []), 1536);
    assert.equal(haldeJeProzess({ anzahl: 2, speicher: 5 * GB }, []), 1228);
    assert.equal(haldeJeProzess({ anzahl: 4, speicher: 4 * GB }, []), 1024, 'mindestens 1024');
    assert.equal(haldeJeProzess({ anzahl: 2, speicher: null }, []), 1536);
    assert.equal(haldeJeProzess({ anzahl: 2, speicher: 16 * GB }, ['--max-old-space-size=3000']), null, 'von Hand gesetzt');
    assert.equal(
      haldeJeProzess({ anzahl: 2, speicher: 16 * GB }, ['', '--enable-source-maps --max-old-space-size=512']),
      null,
      'NODE_OPTIONS',
    );
  });

  it('Halde des Leiters (#891): 512 MB über der der anderen; ein Prozess oder von Hand gesetzt: nichts', () => {
    const GB = 1024 ** 3;
    assert.equal(haldeLeiter(haldeJeProzess({ anzahl: 2, speicher: 16 * GB }, [])), 2048);
    assert.equal(haldeLeiter(haldeJeProzess({ anzahl: 2, speicher: 5 * GB }, [])), 1740);
    assert.equal(haldeLeiter(haldeJeProzess({ anzahl: 4, speicher: 4 * GB }, [])), 1536);
    assert.equal(haldeLeiter(haldeJeProzess({ anzahl: 1, speicher: 16 * GB }, [])), null, 'ein Prozess');
    assert.equal(haldeLeiter(haldeJeProzess({ anzahl: 2, speicher: 16 * GB }, ['--max-old-space-size=3000'])), null, 'von Hand gesetzt');
  });

  it('Arbeiter: Vorgabe teilt sich auf die Prozesse auf, ABLAGO_ARBEITER gilt je Prozess', () => {
    assert.equal(arbeiterAus({}, 8).groesse, 4);
    assert.equal(arbeiterAus({}, 8, 2).groesse, 2);
    assert.equal(arbeiterAus({}, 8, 4).groesse, 1);
    assert.equal(arbeiterAus({}, 2, 3).groesse, 1, 'mindestens 1');
    assert.equal(arbeiterAus({ ABLAGO_ARBEITER: '3' }, 8, 4).groesse, 3);
  });
});

describe('Verbund mit einem Prozess (#745)', () => {
  it('Aufrufe, Meldungen und Fragen bleiben im eigenen Prozess', async () => {
    const v = einzeln();
    assert.deepEqual([v.mehrere, v.leiter, v.erster, v.nr, v.konsole], [false, true, true, 1, null]);
    v.bediene('summe', ([a, b]) => Number(a) + Number(b));
    v.bediene('teile', (_a, teil) => {
      teil('x');
      return 'ok';
    });
    assert.equal(await v.rufe('summe', [1, 2]), 3);
    const teile: unknown[] = [];
    assert.equal(await v.rufe('teile', [], { teil: (x) => teile.push(x) }), 'ok');
    assert.deepEqual(teile, ['x']);
    const gehoert: unknown[] = [];
    v.hoere('m', (d) => gehoert.push(d));
    v.melde('m', 1);
    v.melde('m', 2, 'alle');
    v.melde('m', 3, 'andere');
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(gehoert, [1, 2], 'an andere: niemand');
    assert.deepEqual(
      (await v.frageAlle('summe')).map((p) => p.nr),
      [1],
    );
    assert.equal(v.beendeAlle('x'), false);
  });
});

describe('Verbund mit node:cluster (#745)', () => {
  it(
    'Hauptprozess, Leiter und zwei weitere: Aufrufe, Fehler, Teile, Puffer, Meldungen, Neustart, Beenden',
    { timeout: 60_000, skip: NUR_LINUX },
    async () => {
      const { NODE_TEST_CONTEXT: _t, ...env } = process.env;
      const p = spawn(process.execPath, ['--import', 'tsx', 'test/hilfen-prozesse.ts'], {
        cwd: SERVER,
        env: { ...env, ABLAGO_LOG_LEVEL: 'warn' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const zeilen: Array<Record<string, unknown>> = [];
      let rest = '',
        fehler = '';
      p.stdout.on('data', (d: Buffer) => {
        rest += d.toString();
        const teile = rest.split('\n');
        rest = teile.pop()!;
        for (const z of teile) if (z.startsWith('{')) zeilen.push(JSON.parse(z));
      });
      p.stderr.on('data', (d: Buffer) => {
        fehler += d.toString();
      });
      const warte = async (f: () => boolean, was: string) => {
        for (let i = 0; i < 400; i++) {
          if (f()) return;
          await new Promise((r) => setTimeout(r, 50));
        }
        throw new Error(`${was} nicht erreicht: ${JSON.stringify(zeilen)}\n${fehler}`);
      };
      try {
        const ergebnisse = () => zeilen.filter((z) => z.art === 'ergebnis');
        await warte(() => ergebnisse().length >= 2, 'Ergebnisse von Prozess 2 und 3');
        for (const e of ergebnisse()) {
          assert.equal(e.leiter, false);
          assert.equal(e.summe, 5, 'Aufruf beim Leiter');
          assert.deepEqual(
            e.fehler,
            { fach: true, status: 409, text: 'Belegt', details: { grund: 'test' } },
            'Fachfehler mit Status und Einzelheiten',
          );
          assert.deepEqual(e.teile, { wert: 'fertig', teile: ['a', 'b'] }, 'Teile vor dem Ergebnis');
          assert.equal(e.puffer, 'ab!', 'Puffer kommen als Bytes an');
          assert.deepEqual(
            (e.alle as Array<{ nr: number; leiter: boolean; wert: { nr: number } | null }>)
              .map((x) => [x.nr, x.leiter, x.wert?.nr ?? null])
              .filter((x) => x[2] !== null)
              .map((x) => x[0])
              .includes(1),
            true,
          );
        }
        const [e2, e3] = [ergebnisse().find((e) => e.nr === 2)!, ergebnisse().find((e) => e.nr === 3)!];
        assert.equal(typeof e2.konsole, 'string');
        assert.equal(e2.konsole, e3.konsole, 'ein gemeinsamer Schlüssel für den Befehl dms');
        await warte(() => zeilen.filter((z) => z.art === 'gruss').length >= 2, 'Meldungen an den Leiter');
        assert.ok(
          zeilen.filter((z) => z.art === 'gruss').every((z) => z.bei === 1),
          'nur der Leiter hört „an den Leiter“',
        );
        await warte(() => zeilen.filter((z) => z.art === 'alle').length >= 3, 'Meldung an alle');
        assert.deepEqual(
          zeilen
            .filter((z) => z.art === 'alle')
            .map((z) => z.bei)
            .sort(),
          [1, 2, 3],
        );
        // Absturz: Prozess 2 hart beenden – der Hauptprozess startet ihn neu, er läuft wieder durch.
        process.kill(Number(e2.pid), 'SIGKILL');
        await warte(() => ergebnisse().some((e) => e.nr === 2 && e.pid !== e2.pid), 'Neustart von Prozess 2');
        // #874: Der Neustart ist gezählt, mit Nummer und Signal (für Lasttest und Systemzustand).
        assert.deepEqual(e2.neustarts, { anzahl: 0, letzte: [] });
        const neu = ergebnisse().find((e) => e.nr === 2 && e.pid !== e2.pid)!.neustarts as {
          anzahl: number;
          letzte: Array<{ nr: number; signal: string | null }>;
        };
        assert.equal(neu.anzahl, 1);
        assert.deepEqual(
          neu.letzte.map((x) => [x.nr, x.signal]),
          [[2, 'SIGKILL']],
        );
        // Beenden: SIGTERM an den Hauptprozess beendet alle.
        p.kill('SIGTERM');
        // „close“ statt „exit“: erst dann ist auch die letzte Ausgabe gelesen.
        const code = await new Promise((r) => p.once('close', (c) => r(c)));
        assert.equal(code, 0);
        assert.deepEqual(
          zeilen
            .filter((z) => z.art === 'ende')
            .map((z) => z.nr)
            .sort(),
          [1, 2, 3],
        );
      } finally {
        if (p.exitCode === null) p.kill('SIGKILL');
      }
    },
  );
});

describe('Beenden mit mehreren Prozessen (#1328)', () => {
  it('die Frist des Hauptprozesses liegt unter den 10 s von docker stop', () => {
    assert.ok(BEENDEN_MS <= 8_000, `${BEENDEN_MS} ms`);
  });

  it(
    'zwei Prozesse, die beim Beenden hängen: Der Hauptprozess beendet sie hart und endet vor den 10 s von docker stop',
    { timeout: 60_000, skip: NUR_LINUX },
    async () => {
      const env: NodeJS.ProcessEnv = { ...process.env, ABLAGO_LOG_LEVEL: 'warn' };
      delete env.NODE_TEST_CONTEXT;
      const p = spawn(process.execPath, ['--import', 'tsx', 'test/hilfen-prozesse-beenden.ts'], {
        cwd: SERVER,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const zeilen: Array<Record<string, unknown>> = [];
      let rest = '',
        fehler = '';
      p.stdout.on('data', (d: Buffer) => {
        rest += d.toString();
        const teile = rest.split('\n');
        rest = teile.pop()!;
        for (const z of teile) if (z.startsWith('{')) zeilen.push(JSON.parse(z));
      });
      p.stderr.on('data', (d: Buffer) => {
        fehler += d.toString();
      });
      try {
        for (let i = 0; i < 600 && zeilen.filter((z) => z.art === 'bereit').length < 2; i++) await new Promise((r) => setTimeout(r, 50));
        const pids = zeilen.filter((z) => z.art === 'bereit').map((z) => Number(z.pid));
        assert.equal(pids.length, 2, `${JSON.stringify(zeilen)}\n${fehler}`);
        const los = Date.now();
        p.kill('SIGTERM');
        const code = await new Promise((r) => p.once('exit', (c) => r(c)));
        const dauer = Date.now() - los;
        assert.equal(code, 0);
        assert.ok(dauer < 10_000, `Beenden dauerte ${dauer} ms`);
        assert.ok(dauer >= BEENDEN_MS - 500, `hart erst nach der Frist (${dauer} ms)`);
        assert.deepEqual(
          zeilen
            .filter((z) => z.art === 'haengt')
            .map((z) => z.nr)
            .sort(),
          [1, 2],
          'beide bekamen SIGTERM',
        );
        await new Promise((r) => setTimeout(r, 200));
        // Beendet (ein Zombie, den niemand abholt, zählt als beendet – er läuft nicht mehr).
        const laeuft = (pid: number) => {
          try {
            return !/^\d+ \(.*\) Z/.test(readFileSync(`/proc/${pid}/stat`, 'utf8'));
          } catch {
            return false;
          }
        };
        for (const pid of pids) assert.equal(laeuft(pid), false, `Prozess ${pid} läuft noch`);
      } finally {
        if (p.exitCode === null) p.kill('SIGKILL');
      }
    },
  );
});

/** Verbund zum Mitschreiben: was ein weiterer Prozess an den Leiter schickt. */
function mitschreiber(antworten: Record<string, unknown> = {}) {
  const gemeldet: Array<[string, unknown]> = [];
  const gerufen: Array<[string, unknown[]]> = [];
  const hoerer = new Map<string, (d: unknown) => void>();
  const v: Verbund = {
    mehrere: false,
    anzahl: 2,
    nr: 2,
    leiter: false,
    erster: false,
    konsole: 'k',
    primaer: 1,
    bediene() {},
    hoere(n, f) {
      hoerer.set(n, f);
    },
    async rufe<T>(n: string, a: unknown[] = []) {
      gerufen.push([n, a]);
      return antworten[n] as T;
    },
    melde(n, d) {
      gemeldet.push([n, d]);
    },
    async frageAlle() {
      return [];
    },
    prozesse: () => [],
    neustarts: () => ({ anzahl: 0, letzte: [] }),
    async meldungen() {
      return null;
    },
    absturz() {},
    bereit() {},
    beendeAlle: () => true,
  };
  return { v, gemeldet, gerufen, hoerer };
}

describe('Weitere Prozesse geben Arbeit an den Leiter (#745)', () => {
  it('Texterkennung, Vorschaubilder, Ereignisse, Postfach, Eingang, Sicherung und Wiederherstellung', async () => {
    const lauf = {
      art: 'sicherung',
      titel: 'Sicherung',
      status: 'laeuft',
      schritt: 'x',
      bytes: 0,
      gesamt: 0,
      gestartet: '2026-11-05T00:00:00.000Z',
    };
    const { v, gemeldet, gerufen, hoerer } = mitschreiber({
      'sicherung.starte': lauf,
      spiegel: { sicherung: null, wiederherstellung: null, whLaeuft: false },
      'vorschau.nachholen': 2,
    });
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const lokal = { anstossen: 0, verteilt: 0 };
    const te = {
      anstossen: () => {
        lokal.anstossen++;
      },
    };
    const vs = {
      anstossen: () => {
        lokal.anstossen++;
      },
      einreihen: () => 0,
      ausFassung: () => 0,
      nachholen: async () => 0,
    };
    const si = { aktuellerLauf: () => null, laeuft: () => false, starte: async () => ({}), pruefe: () => ({}) };
    const wh = { aktuellerLauf: () => null, laeuft: () => false, starte: async () => ({}), starteProbe: async () => ({}) };
    const pf = { abrufen: async () => 0 };
    const ein = { pruefe: async () => 0 };
    d.ereignisse.wecke = () => {
      lokal.verteilt++;
    };
    const t = teileArbeit(v, {
      dienst: d,
      texterkennung: te,
      vorschau: vs,
      sicherung: si,
      wiederherstellung: wh,
      postfaecher: pf,
      eingangsordner: ein,
    } as never);
    await t.start();
    (te as { anstossen(): void }).anstossen();
    const doc = { sha256: 'a'.repeat(64), mime: 'application/pdf', groesse: 10, name: 'brief.pdf', mappeId: 'm', id: 'd' };
    assert.equal((vs as unknown as { einreihen(x: unknown[]): number }).einreihen([doc]), 1);
    // Neue Archivfassung (#1216): kommt über die Schnittstelle in jedem Prozess an, das Bild entsteht im Leiter.
    assert.equal(
      (vs as unknown as { ausArchiv(x: unknown[]): number }).ausArchiv([{ ...doc, mime: 'message/rfc822', name: 'Termin.eml' }]),
      1,
    );
    assert.equal(await (vs as unknown as { nachholen(x: unknown[]): Promise<number> }).nachholen([doc]), 2);
    d.ereignisse.wecke();
    assert.equal(await d.ereignisse.verteile(), 0, 'weitere Prozesse verteilen nie selbst');
    await (pf as { abrufen(id: string): Promise<number> }).abrufen('p1');
    await (ein as { pruefe(s?: boolean): Promise<number> }).pruefe(true);
    const s = await (si as unknown as { starte(a: string, v: string): Promise<{ lauf: unknown }> }).starte('manuell', 'lena@example.org');
    assert.deepEqual(s.lauf, lauf);
    assert.equal(lokal.anstossen + lokal.verteilt, 0, 'nichts läuft im eigenen Prozess');
    assert.deepEqual(
      gemeldet.map(([n]) => n),
      ['texterkennung.anstossen', 'vorschau.einreihen', 'vorschau.ausArchiv', 'ereignisse.wecke', 'ereignisse.wecke'],
    );
    assert.deepEqual(
      gemeldet[1][1],
      [{ sha256: doc.sha256, mime: doc.mime, groesse: 10, name: 'brief.pdf' }],
      'nur, was die Vorschau braucht',
    );
    assert.deepEqual(
      gerufen.map(([n]) => n),
      ['spiegel', 'vorschau.nachholen', 'postfach.abrufen', 'eingang.pruefe', 'sicherung.starte'],
    );
    // Spiegel vom Leiter: laeuft()/aktuellerLauf() ohne Warten.
    hoerer.get('spiegel')!({ sicherung: lauf, wiederherstellung: null, whLaeuft: true });
    assert.equal((si as { laeuft(): boolean }).laeuft(), true);
    assert.deepEqual((si as { aktuellerLauf(): unknown }).aktuellerLauf(), lauf);
    assert.equal((wh as { laeuft(): boolean }).laeuft(), true);
    t.stop();
  });

  it('Paket-Läufer aus der Ferne: Schnappschuss, Vektoren, Antworten in Teilen, Erkennen, Aktion', async () => {
    const v = einzeln();
    const leiterDienst = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    leiterDienst.kern.paketKonten = new Map([['konto-1', 'paket.a']]);
    leiterDienst.erkennung.anbieter = {
      pakete: () => [{ id: 'paket.e', name: 'Erkennen', netz: false }],
      erkenne: async () => ({ text: '', ms: 0 }),
    };
    const aufrufe: string[] = [];
    const echt = {
      pid: 4711,
      vektorPaket: () => 'paket.v',
      paketMit: () => ({ id: 'paket.f', name: 'Fragen' }),
      aktion: async (p: string, a: string) => {
        aufrufe.push(`aktion ${p} ${a}`);
        return 'Erledigt.';
      },
      codeGeaendert: async () => {
        aufrufe.push('code');
      },
      ereignis: () => {
        aufrufe.push('ereignis');
      },
      vektorFuer: async () => ({ paket: 'paket.v', modell: 'm', vektor: new Float32Array([0.5, 0.25]), schwelle: 0.3 }),
      schnittstelle: async (_p: string, aktion: string, _e: unknown, o: { teil?: (x: string) => void }) => {
        o.teil?.('Teil 1');
        return { text: aktion, ms: 1 };
      },
      uebersicht: async () => ({ laeuft: true }),
      vektorenNeu: async () => ({ entfernt: 3 }),
      waehleVektorPaket: async (p: string) => {
        aufrufe.push(`vektoren von ${p}`);
      },
      stelleZu: async () => {
        aufrufe.push('zustellen');
      },
      // Paket-Aktionen (#1039): geladene Pakete im Schnappschuss, Schritt mit Zugriff als Daten, Dateien zurück.
      aktionPakete: () => ['paket.a'],
      mappenaktion: async (p: string, _e: unknown, o: { zugang: { mappe: { id: string } } }) => {
        aufrufe.push(`mappenaktion ${p} ${o.zugang.mappe.id}`);
        return {
          ok: true,
          text: '{"ergebnis":{"meldung":"ok"}}',
          fehler: null,
          dateien: [{ kennung: 'd1', name: 'a.txt', typ: 'text/plain', inhalt: Buffer.from('A') }],
        };
      },
    };
    bedieneLaeufer(v, echt as unknown as Paketlaeufer, leiterDienst);
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const f = new Fernlaeufer(v, d);
    await f.start();
    assert.equal(f.pid, 4711);
    assert.deepEqual([...d.kern.paketKonten], [['konto-1', 'paket.a']], 'Dienstkonten der Pakete kennt auch dieser Prozess');
    assert.equal(d.suche.vektorAnbieter!.paket(), 'paket.v');
    assert.deepEqual([...(await d.suche.vektorAnbieter!.vektorFuer('Strom', 1000))!.vektor], [0.5, 0.25]);
    assert.deepEqual(d.fragen.anbieter!.paket(), { id: 'paket.f', name: 'Fragen' });
    const teile: string[] = [];
    assert.deepEqual(await d.fragen.anbieter!.antworte('paket.f', {}, (x) => teile.push(x)), { text: 'dms:antworten', ms: 1 });
    assert.deepEqual(teile, ['Teil 1']);
    assert.deepEqual(d.erkennung.anbieter!.pakete(), [{ id: 'paket.e', name: 'Erkennen', netz: false }]);
    assert.equal((await d.erkennung.anbieter!.erkenne('paket.e', {}, 1000)).text, 'dms:erkennen');
    assert.equal(await f.aktion('paket.a', 'testen', {}), 'Erledigt.');
    assert.equal(d.paketaktionen.laeufer!.geladen('paket.a'), true);
    assert.equal(d.paketaktionen.laeufer!.geladen('paket.x'), false);
    const schritt = await d.paketaktionen.laeufer!.rufe(
      'paket.a',
      { schritt: 1 },
      { ms: 1000, bezeichnung: 'x', zugang: { mappe: { id: 'm1' }, dokumente: {} } },
    );
    assert.equal(schritt.text, '{"ergebnis":{"meldung":"ok"}}');
    assert.equal(Buffer.from(schritt.dateien[0].inhalt).toString(), 'A');
    await f.codeGeaendert();
    assert.deepEqual(await f.vektorenNeu(), { entfernt: 3 });
    // „Vektoren von“ (#1707) wählt der Leiter.
    await f.waehleVektorPaket('paket.v2');
    d.ereignisWecker!();
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(aufrufe, ['aktion paket.a testen', 'mappenaktion paket.a m1', 'code', 'vektoren von paket.v2', 'zustellen']);
  });
});

describe('Zustand über Prozessgrenzen (#745)', () => {
  const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'lena@example.org' };
  const tmp: string[] = [];
  after(async () => {
    for (const t of tmp) await rm(t, { recursive: true, force: true });
  });

  it(
    'Hochgeladenes Paket: bei einem Prozess hochgeladen, beim anderen installiert; nur für den Dienstbenutzer lesbar',
    { skip: NUR_LINUX },
    async () => {
      const ordner = await mkdtemp(join(tmpdir(), 'dms-a745-'));
      tmp.push(ordner);
      const basis = fileURLToPath(new URL('./pakete/basis', import.meta.url));
      const dateien: Array<{ name: string; daten: Buffer }> = [];
      const lies = (p: string, vor = '') => {
        for (const n of readdirSync(p)) {
          const x = join(p, n);
          if (statSync(x).isDirectory()) lies(x, `${vor}${n}/`);
          else dateien.push({ name: `${vor}${n}`, daten: readFileSync(x) });
        }
      };
      lies(basis);
      const zip = zipPuffer(dateien);
      const pv = () =>
        new Paketverwaltung(new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() }), {
          version: () => '0.197.0',
          katalogUrl: 'https://katalog.test/katalog.json',
          abruf: async () => {
            throw new Error('ohne Netz');
          },
          uploadOrdner: join(ordner, 'pakete'),
        });
      const a = pv(),
        b = pv();
      const h = await a.hochladen(zip, ICH);
      const liegt = readdirSync(join(ordner, 'pakete'));
      assert.equal(liegt.length, 2);
      assert.ok(
        liegt.every((n) => !n.includes(h.upload)),
        'die Kennung steht nicht im Dateinamen',
      );
      assert.ok(
        liegt.every((n) => (statSync(join(ordner, 'pakete', n)).mode & 0o077) === 0),
        'nur für den Dienstbenutzer',
      );
      const v = await b.vorschau({ upload: h.upload });
      assert.equal(v.pruefung?.art, 'datei');
      const inst = await b.installiere({ upload: h.upload, bestaetigt: true }, ICH);
      assert.equal(inst.herkunft.art, 'hochgeladen');
      assert.equal(readdirSync(join(ordner, 'pakete')).length, 0, 'nach dem Installieren weg');
      await assert.rejects(
        () => a.installiere({ upload: 'unbekannt', bestaetigt: true }, ICH),
        (e) => e instanceof Fachfehler && e.status === 410,
      );
    },
  );

  it('Eigene Änderungen der Zähler gelten sofort auch in einem anderen Prozess (#742)', async () => {
    let db = 1;
    const quelle = { lies: async () => db, erhoehe: async () => ++db };
    const z = speicherKurzzustand();
    const a = new Haushaltsstand(new Set(), quelle),
      b = new Haushaltsstand(new Set(), quelle);
    a.teileEigene(z);
    b.teileEigene(z);
    const speicherB = new Zaehlerspeicher<number>(b);
    let zaehlungen = 0;
    const zaehle = async () => ({ wert: ++zaehlungen, zeitabhaengig: false });
    await speicherB.hole('k', zaehle, { mindestensMs: MINDESTENS_MS, wer: 'jonas' });
    // Lena ändert etwas in Prozess A …
    await kontext.run({ benutzerId: 'lena' } as never, async () => {
      await a.erhoehe();
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(db, 2);
    // … Jonas sieht in Prozess B noch kurz den alten Wert (Mindestgültigkeit), Lena dort sofort den neuen.
    assert.equal((await speicherB.hole('k', zaehle, { mindestensMs: MINDESTENS_MS, wer: 'jonas' })).art, 'treffer');
    assert.equal((await speicherB.hole('k', zaehle, { mindestensMs: MINDESTENS_MS, wer: 'lena' })).art, 'neu');
  });

  it('Werkbank-Auftrag: in einem Prozess gestartet, im anderen sichtbar, dort abbrechbar; nur einer zugleich', async () => {
    const z = speicherKurzzustand();
    const a = new Auftraege(),
      b = new Auftraege();
    a.teile(z);
    b.teile(z);
    const x = await a.angemeldet(
      a.starte(
        'demo',
        'Lauf in A',
        async (f, signal) => {
          for (let i = 0; !signal!.aborted && i < 500; i++) {
            f(i, 500);
            await new Promise((r) => setTimeout(r, 10));
          }
          return 'ende';
        },
        [],
        { abbrechbar: true },
      ),
    );
    const imB = await b.stand();
    assert.equal(imB?.id, x.id);
    assert.equal(imB?.status, 'laeuft');
    // Zweiter Auftrag in B: abgelehnt mit dem Titel des laufenden.
    const y = await b.angemeldet(b.starte('nummern', 'Lauf in B', async () => 'nie'));
    assert.equal(y.status, 'fehler');
    assert.match(y.fehler!, /Es läuft bereits: Lauf in A/);
    await new Promise((r) => setTimeout(r, 1100));
    assert.ok((await b.stand())!.fertig > 0, 'Fortschritt kommt im anderen Prozess an');
    assert.equal((await b.abbrechen(x.id)).abgebrochen, true);
    const ende = await a.warte();
    assert.equal(ende?.abgebrochen, true);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal((await b.stand())?.status, 'fertig');
    // Stirbt der Prozess mitten im Lauf (Belegung weg), zeigt der andere „unterbrochen“.
    await z.setze('auftrag', 'stand', { ...x, status: 'laeuft' }, null);
    assert.match((await b.stand())!.fehler!, /Unterbrochen/);
  });

  it('Schlüssel in einem Prozess erzeugt: der andere lädt ihn nach (Haushaltsstand lesen)', async () => {
    const o = await mkdtemp(join(tmpdir(), 'dms-a745-t-'));
    tmp.push(o);
    const e = speicherEinstellungen();
    const a = new Tresor(e, join(o, 'dms.schluessel'), () => null),
      b = new Tresor(e, join(o, 'dms.schluessel'), () => null);
    await a.laden();
    await b.laden();
    await a.erzeuge();
    assert.equal(a.bereit, true);
    assert.equal(b.bereit, false);
    assert.equal(await b.nachladen(), true);
    assert.equal(b.bereit, true);
    assert.equal(b.entschluessele(a.verschluessele('geheim')), 'geheim');
  });

  it('Notfallblatt gleich nach dem Erzeugen des Schlüssels im anderen Prozess: lädt ihn sofort nach statt 409 (#1621)', async () => {
    const o = await mkdtemp(join(tmpdir(), 'dms-a1621-'));
    tmp.push(o);
    const e = speicherEinstellungen();
    const a = new Tresor(e, join(o, 'dms.schluessel'), () => null),
      b = new Tresor(e, join(o, 'dms.schluessel'), () => null);
    await a.laden();
    await b.laden();
    await a.erzeuge();
    assert.equal(b.bereit, false, 'der andere Prozess hat noch nicht abgeglichen');
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: e });
    const { notfallblattErzeugen } = notfallHilfen(d, new Konten(speicherKontoRepo(), null, 'http://nas'), {}, () => b);
    const pdf = await notfallblattErzeugen('lena@example.org');
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(b.fingerabdruck, a.fingerabdruck);
  });

  it('Temporäre Uploads: neben anderen Prozessen nur alte löschen', async () => {
    const o = mkdtempSync(join(tmpdir(), 'dms-a745-h-'));
    tmp.push(o);
    writeFileSync(join(o, 'neu.tmp'), 'x');
    writeFileSync(join(o, 'alt.tmp'), 'x');
    const vor = (Date.now() - 7 * 3600_000) / 1000;
    utimesSync(join(o, 'alt.tmp'), vor, vor);
    assert.equal(await raeumeHochladenAuf(o, 6 * 3600_000), 1);
    assert.deepEqual(readdirSync(o), ['neu.tmp']);
    assert.equal(await raeumeHochladenAuf(o), 1, 'allein: alles');
  });
});
