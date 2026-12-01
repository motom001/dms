/** Schnittstelle „Zum Nachsehen“ (#1568): was Ablago von sich aus übernommen hat – Liste, Bewerten, Rückgängig. */
import type { Bewertung, NachsehenAnsicht, NachsehenEintrag } from '../../../shared/src/nachsehen';
import { anfrage } from './anfrage';

type Antwort = { eintrag: NachsehenEintrag; hinweis?: string };

export const nachsehenApi = {
  liste: (offen = false) => anfrage<NachsehenAnsicht[]>('GET', `/api/nachsehen${offen ? '?offen=1' : ''}`),
  anzahl: () => anfrage<{ offen: number }>('GET', '/api/nachsehen/anzahl'),
  bewerte: (id: string, wert: Bewertung) => anfrage<Antwort>('POST', `/api/nachsehen/${id}/bewertung`, { wert }),
  rueckgaengig: (id: string) => anfrage<Antwort>('POST', `/api/nachsehen/${id}/rueckgaengig`),
};
