/** Paket-Läufer: Netzaufrufe eines Aufrufs fürs Protokoll (#807), aus prozess.ts. */

/**
 * Netzaufrufe eines Aufrufs fürs Protokoll (#807): je Methode, Host, Status und ob abgelehnt zusammengefasst – mit
 * Anzahl und Bytes hin und zurück. Nur der Host (mit Port), nie Pfad, Query, Zugangsdaten, Köpfe oder Inhalte.
 * status null: keine Antwort (abgelehnt, Netzfehler, Zeitgrenze).
 */
export interface NetzEintrag {
  zeit: string;
  bis: string;
  methode: string;
  host: string;
  status: number | null;
  anzahl: number;
  hin: number;
  zurueck: number;
  abgelehnt?: true;
  /** Aufruf für diesen Benutzer (#2164): seine Id, nie Pfad oder Adresse. */
  benutzer?: string;
}
/** Erfasst einen Netzaufruf; liefert den Eintrag, damit eine Antwort Stück für Stück ihre Bytes nachtragen kann. */
export type NetzLog = (x: {
  methode: string;
  url: string;
  status: number | null;
  hin: number;
  zurueck: number;
  abgelehnt?: boolean;
}) => NetzEintrag;

/** Host einer Adresse fürs Protokoll – ohne Pfad, Query und Zugangsdaten; bei ungültiger Adresse ein Platzhalter. */
export function netzHost(url: string): string {
  try {
    return new URL(url).host || '?';
  } catch {
    return '?';
  }
}

/** Methode eines Netzaufrufs (Standard GET): nur `^[A-Z]{1,10}$` nach Großschreibung, sonst null (abgelehnt). */
export function netzMethode(m: unknown): string | null {
  const x = m === undefined || m === null ? 'GET' : typeof m === 'string' ? m.toUpperCase() : '';
  return /^[A-Z]{1,10}$/.test(x) ? x : null;
}

/** Verschiedene Einträge je Aufruf, gelungene und abgelehnte je für sich; was darüber geht, zählt in einen Sammeleintrag. */
export const NETZ_EINTRAEGE_MAX = 50;
/** Zeichen eines Hosts im Protokoll (ein DNS-Name hat höchstens 253, dazu der Port). */
const HOST_MAX = 260;

/** Netzaufrufe eines Aufrufs sammeln (#807): gleiche (Methode, Host, Status, abgelehnt) zählen in einen Eintrag. */
export function netzSammler(): { log: NetzLog; liste(): NetzEintrag[] } {
  const m = new Map<string, NetzEintrag>();
  const verschiedene = { ja: 0, nein: 0 };
  return {
    log: (x) => {
      const jetzt = new Date().toISOString();
      const art = x.abgelehnt ? 'nein' : 'ja';
      let methode = /^[A-Z]{1,10}$/.test(x.methode) ? x.methode : '?';
      let host = netzHost(x.url).slice(0, HOST_MAX);
      let status = x.status;
      let k = `${methode}|${host}|${status}|${art}`;
      if (!m.has(k) && verschiedene[art]++ >= NETZ_EINTRAEGE_MAX) {
        [methode, host, status] = ['*', '…', null];
        k = art;
      }
      let e = m.get(k);
      if (!e) {
        e = {
          zeit: jetzt,
          bis: jetzt,
          methode,
          host,
          status,
          anzahl: 0,
          hin: 0,
          zurueck: 0,
          ...(x.abgelehnt ? { abgelehnt: true as const } : {}),
        };
        m.set(k, e);
      }
      e.anzahl++;
      e.hin += x.hin;
      e.zurueck += x.zurueck;
      e.bis = jetzt;
      return e;
    },
    liste: () => [...m.values()],
  };
}
