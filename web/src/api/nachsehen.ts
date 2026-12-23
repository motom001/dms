/** Schnittstelle „Zum Nachsehen“ (#1568): was Ablago von sich aus übernommen hat – Liste, Bewerten, Rückgängig. */
import type { Bewertung, NachsehenAnsicht, NachsehenEintrag } from '../../../shared/src/nachsehen';
import { anfrage } from './anfrage';

type Antwort = { eintrag: NachsehenEintrag; hinweis?: string };

export const nachsehenApi = {
  /** `alles`: auch Erledigtes, Älteres und was nur Von, Datum oder Betreff eines Briefs betrifft (#2392). */
  liste: (alles = false) => anfrage<NachsehenAnsicht[]>('GET', `/api/nachsehen${alles ? '?alles=1' : ''}`),
  allesPasst: (ids: string[]) => anfrage<{ ids: string[] }>('POST', '/api/nachsehen/passt', { ids }),
  wiederOffen: (ids: string[]) => anfrage<{ ids: string[] }>('POST', '/api/nachsehen/wieder-offen', { ids }),
  anzahl: () => anfrage<{ offen: number }>('GET', '/api/nachsehen/anzahl'),
  bewerte: (id: string, wert: Bewertung) => anfrage<Antwort>('POST', `/api/nachsehen/${id}/bewertung`, { wert }),
  rueckgaengig: (id: string) => anfrage<Antwort>('POST', `/api/nachsehen/${id}/rueckgaengig`),
};
