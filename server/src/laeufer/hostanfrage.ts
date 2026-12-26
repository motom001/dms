/** Anfragen eines Pakets an den Läufer (#338) und die Übersetzung aus `@basis-app/packages` (#2499). */
import type { HostAnswer, HostRequest } from '@basis-app/packages/call';

/** Anfrage des Moduls an den Läufer; die Antwort kommt als { status, body } zurück. */
export type Hostanfrage =
  | { art: 'api'; json: string; body?: Uint8Array }
  | { art: 'netz'; json: string; body?: Uint8Array; strom?: boolean }
  /** Nächstes Stück einer mit netz_strom geöffneten Antwort (#444). */
  | { art: 'netz_weiter' }
  | { art: 'datei'; name: string }
  | { art: 'speicher_lesen'; schluessel: string }
  | { art: 'speicher_schreiben'; schluessel: string; wert: Uint8Array };
export type Hostantwort = HostAnswer;

/** null: eine Anfrage, die Ablago nicht anbietet (`ladeModul` lehnt solche Module schon beim Laden ab). */
export function alsHostanfrage(q: HostRequest): Hostanfrage | null {
  switch (q.kind) {
    case 'api':
      return { art: 'api', json: q.json, ...(q.body ? { body: q.body } : {}) };
    case 'net':
      return { art: 'netz', json: q.json, ...(q.body ? { body: q.body } : {}), ...(q.stream ? { strom: true } : {}) };
    case 'net_next':
      return { art: 'netz_weiter' };
    case 'file':
      return { art: 'datei', name: q.name };
    case 'store_read':
      return { art: 'speicher_lesen', schluessel: q.key };
    case 'store_write':
      return { art: 'speicher_schreiben', schluessel: q.key, wert: q.value };
    default:
      return null;
  }
}
