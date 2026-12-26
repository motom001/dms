import { LockConnection, ownLockSession, type OpenLockSession } from '@basis-app/postgres';
import { protokoll } from '../protokoll/protokoll';

/** Unter diesem Namen steht die Verbindung für Sperren in `pg_stat_activity`. */
const NAME = 'Ablago Sperren';

/**
 * Eine Verbindung nur für Sperren zwischen Prozessen (#1198), außerhalb des Pools der Anfragen: So kann der Pool sich
 * nicht selbst verklemmen. Wie sie arbeitet, steht bei `LockConnection` in `@basis-app/postgres`; hier kommen nur die
 * Zeilen für das Protokoll dazu.
 */
export function sperrverbindung(quelle: string | OpenLockSession, o: { wiederMs?: number } = {}): LockConnection {
  const log = protokoll.modul('datenbank');
  return new LockConnection(typeof quelle === 'string' ? ownLockSession(quelle, NAME) : quelle, {
    ...(o.wiederMs === undefined ? {} : { againMs: o.wiederMs }),
    onLost: (grund, sperren) =>
      log.warn('Verbindung für Sperren abgebrochen – die Sperren dieses Prozesses sind frei geworden; laufende Arbeit läuft weiter', {
        grund,
        sperren: sperren.join(', '),
      }),
    onFailed: (sperre, e) => log.warn('Sperre nicht geholt', { sperre, fehler: e.message }),
    onBack: (sperre) => log.info('Lebenszeichen nach Abbruch wieder gesetzt', { sperre }),
  });
}
