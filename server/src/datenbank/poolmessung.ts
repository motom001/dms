/**
 * Wo es unter Last hakt (#874): Gemessen wird mit `PoolMeter` und `sessionCounts` aus `@basis-app/postgres`. Der Lasttest
 * (`GET /api/werkbank/last`) liest die Werte mit deutschen Namen, auch der einer älteren Version – darum heißen sie hier so.
 */
import type { MeterReading, SessionCounts } from '@basis-app/postgres';

const standAus = (m: MeterReading) => ({
  an: m.on,
  klassen: m.classes,
  anzahl: m.count,
  wartenMax: m.longestMs,
  max: m.max,
  offen: m.open,
  belegt: m.busy,
  belegtMax: m.busyPeak,
  warteschlangeMax: m.waitingPeak,
});
export const poolStandAus = (m: MeterReading | null) => m && standAus(m);

export const sitzungenAus = (s: SessionCounts) => ({ sperren: s.blocked, sperreMs: s.blockedMs, aktiv: s.active, offen: s.open });
export type Sitzungsstand = ReturnType<typeof sitzungenAus>;
