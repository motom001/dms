/**
 * Wo es unter Last hakt (#874) ohne Datenbank: Werte der Verbindungen für den Lasttest, Rechenzeit von PostgreSQL und
 * Ablago aus /proc.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sumReadings, WAIT_CLASSES_MS, type MeterReading } from '@basis-app/postgres';
import { poolStandAus, sitzungenAus } from '../src/datenbank/poolmessung';
import { liesCpuJeArt, liesCpuSekunden } from '../src/system/systemlast';

describe('Poolmessung (#874)', () => {
  // Gemessen und gezählt wird in @basis-app/postgres; der Lasttest liest die Werte mit diesen Namen.
  it('Lasttest: Werte mehrerer Prozesse zusammen, unter den Namen, die er kennt', () => {
    const klassen = (...n: number[]) => [...n, ...new Array<number>(WAIT_CLASSES_MS.length + 1 - n.length).fill(0)];
    const a: MeterReading = {
      on: true,
      classes: klassen(1, 2),
      count: 3,
      longestMs: 5,
      max: 6,
      open: 6,
      busy: 2,
      busyPeak: 5,
      waitingPeak: 1,
    };
    const b: MeterReading = { ...a, classes: klassen(3, 0, 1), count: 4, longestMs: 30, open: 4, busy: 1, busyPeak: 6, waitingPeak: 0 };
    assert.deepEqual(poolStandAus(sumReadings([a, null, b])), {
      an: true,
      klassen: klassen(4, 2, 1),
      anzahl: 7,
      wartenMax: 30,
      max: 12,
      offen: 10,
      belegt: 3,
      belegtMax: 11,
      warteschlangeMax: 1,
    });
    assert.deepEqual(sitzungenAus({ blocked: 1, blockedMs: 20, active: 2, open: 9 }), { sperren: 1, sperreMs: 20, aktiv: 2, offen: 9 });
  });
});

describe('Rechenzeit je Art aus /proc (#874)', () => {
  // utime 300, stime 100, cutime 50, cstime 50 Takte = 5 s; der Name enthält Klammern und Leerzeichen.
  const stat = (u: number) => `42 (node (x) y) S 1 42 42 0 -1 4194304 1 0 0 0 ${u} 100 50 50 20 0 1 0 1 1 1`;
  const dateien: Record<string, string> = {
    '/proc/10/stat': stat(300),
    '/proc/10/comm': 'node\n',
    '/proc/11/stat': stat(100),
    '/proc/11/comm': 'node\n',
    '/proc/20/stat': stat(500),
    '/proc/20/comm': 'postgres\n',
    '/proc/21/stat': stat(0),
    '/proc/21/comm': 'postgres\n',
    '/sys/fs/cgroup/cpu.stat': 'usage_usec 25000000\n',
    '/sys/fs/cgroup/memory.current': '1',
  };
  const lies = (p: string) => dateien[p] ?? null;

  it('utime + stime + cutime + cstime in Sekunden', () => {
    assert.equal(liesCpuSekunden(lies, 10), 5);
    assert.equal(liesCpuSekunden(lies, 99), null);
  });

  it('PostgreSQL (nur im Container), Ablago (genannte Prozesse), Container', () => {
    assert.deepEqual(liesCpuJeArt(lies, { ablago: [10, 11], postgres: true, pids: () => [10, 11, 20, 21] }), {
      postgres: 9,
      ablago: 8,
      container: 25,
    });
    assert.deepEqual(liesCpuJeArt(lies, { ablago: [10], postgres: false, pids: () => [20] }), { postgres: null, ablago: 5, container: 25 });
    assert.equal(liesCpuJeArt(lies, { ablago: [10, 99], postgres: false }).ablago, null, 'ein Prozess nicht lesbar: keine halbe Summe');
  });
});
