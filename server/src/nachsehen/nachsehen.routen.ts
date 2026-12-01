/**
 * „Zum Nachsehen“ (#1568): Liste, Bewerten und Rückgängig – für alle Angemeldeten, je Eintrag nur, was sie lesen dürfen;
 * Rückgängig braucht Bearbeiten an der Mappe (der normale Änderungsweg prüft es).
 */
import { b, ich, ok } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

export function nachsehenRouten(k: RoutenKontext): Route[] {
  const { dienst, zg } = k;
  const wer = async (a: Parameters<Route['handler']>[0]) => ({ ich: ich(a), z: await zg(a) });
  return [
    {
      methode: 'GET',
      pfad: '/api/nachsehen',
      zugang: 'angemeldet',
      lesend: true,
      handler: async (a) => {
        const mappe = typeof a.query.mappe === 'string' && a.query.mappe ? a.query.mappe : undefined;
        return ok(await dienst.nachsehen.liste(await wer(a), { offen: a.query.offen === '1', ...(mappe ? { mappe } : {}) }));
      },
    },
    // Für Startseite und Seitenleiste: nur die Zahl der offenen Einträge.
    {
      methode: 'GET',
      pfad: '/api/nachsehen/anzahl',
      zugang: 'angemeldet',
      lesend: true,
      handler: async (a) => ok({ offen: await dienst.nachsehen.offene(await wer(a)) }),
    },
    {
      methode: 'POST',
      pfad: '/api/nachsehen/:id/bewertung',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.nachsehen.bewerte(a.params.id, b(a).wert, await wer(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/nachsehen/:id/rueckgaengig',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.nachsehen.rueckgaengig(a.params.id, await wer(a))),
    },
  ];
}
