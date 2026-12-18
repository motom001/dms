import { randomUUID } from 'node:crypto';
import { MELDUNG_MAX, type ExternAufruf } from '../../../shared/src/extern';
import { protokoll } from '../protokoll/protokoll';

const log = protokoll.modul('system');

/** Ein Aufruf, wie er gespeichert wird (#565): Zeiten nicht negativ, Texte gekürzt; Meldung nur bei einem Fehler (#2205). */
export function bereinigt(a: ExternAufruf): ExternAufruf {
  const fehler = a.ergebnis !== 'ok';
  return {
    ...a,
    ms: Math.max(0, a.ms),
    ersteMs: a.ersteMs === null ? null : Math.max(0, a.ersteMs),
    funktion: a.funktion?.slice(0, 60) || null,
    paket: a.paket?.slice(0, 100) || null,
    meldung: (fehler && a.meldung?.slice(0, MELDUNG_MAX)) || null,
    bezug: a.bezug?.slice(0, 120) || null,
  };
}

/**
 * #2205: Jeder Fehler eines externen Dienstes steht mit einer Kennung im Protokoll (in der Anfrage, die ihn auslöste) –
 * die Fehlerliste der Werkbank springt mit „Im Protokoll“ dorthin. Liefert die Kennung, bei Erfolg null.
 */
export function fehlerInsProtokoll(x: ExternAufruf): string | null {
  if (x.ergebnis === 'ok') return null;
  const kennung = randomUUID().slice(0, 8);
  const daten: Record<string, unknown> = { dienst: x.dienst, paket: x.paket, funktion: x.funktion, ergebnis: x.ergebnis };
  if (x.meldung) daten.meldung = x.meldung;
  if (x.bezug) daten.bezug = x.bezug;
  log.warn('Externer Dienst: Aufruf fehlgeschlagen', { ...daten, kennung });
  return kennung;
}
