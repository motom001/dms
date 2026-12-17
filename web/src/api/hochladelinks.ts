/** Schnittstelle: Hochlade-Links (#2004, „Dokumente anfordern“) – nur die eigenen. */
import type { HochladeLink } from '../../../shared/src/hochladelinks';
import { anfrage } from './anfrage';

export const hochladeLinksApi = {
  /** Die eigenen Links und die eingestellte Adresse von Ablago (sonst null). */
  liste: () => anfrage<{ links: HochladeLink[]; adresse: string | null }>('GET', '/api/hochladelinks'),
  /** Neuer Link: Der Schlüssel steht nur in dieser Antwort. */
  anlegen: (e: { titel: string; text: string; an: string; tage: number; maxDateien: number; passwort: string }) =>
    anfrage<{ link: HochladeLink; schluessel: string; url: string | null }>('POST', '/api/hochladelinks', e),
  widerrufen: (id: string) => anfrage<HochladeLink>('POST', `/api/hochladelinks/${encodeURIComponent(id)}/widerrufen`),
};
