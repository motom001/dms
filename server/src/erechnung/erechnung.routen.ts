/**
 * E-Rechnung über den Zusatzdienst (#2140): Prüfergebnis und lesbare Ansicht für jeden, der das Dokument lesen darf;
 * die Adresse des Dienstes unter Werkbank → Pakete → E-Rechnung (Bereich „pakete“, verwaltungsbereiche.ts).
 *
 * Die lesbare Ansicht ist HTML aus dem Dienst: Sie geht als Datei mit der Sandbox der Auslieferung hinaus
 * (http/datei-koepfe.ts: nichts nachladen, nichts ausführen) und ohne Skripte – nie als Teil der Oberfläche.
 */
import { ok, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

export function erechnungRouten(k: RoutenKontext): Route[] {
  const { dienst, darf } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/dokumente/:id/erechnung',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, await dienst.rechtepruefung.mappeVon('dokument', a.params.id), 'R');
        return ok(await dienst.erechnung.stand(a.params.id));
      },
    },
    {
      methode: 'GET',
      pfad: '/api/dokumente/:id/erechnung/ansicht',
      zugang: 'angemeldet',
      handler: async (a) => {
        await darf(a, await dienst.rechtepruefung.mappeVon('dokument', a.params.id), 'R');
        const gewuenscht = a.query.sprache ?? ich(a).sprache ?? 'de';
        const r = await dienst.erechnung.ansicht(a.params.id, String(gewuenscht).startsWith('en') ? 'en' : 'de');
        return {
          datei: {
            inhalt: r.html,
            name: r.name,
            mime: 'text/html; charset=utf-8',
            anzeigen: true,
            groesse: r.html.length,
            koepfe: { 'cache-control': 'no-store' },
          },
        };
      },
    },
    { methode: 'GET', pfad: '/api/werkbank/erechnung', zugang: 'admin', handler: async () => ok(await dienst.erechnung.einstellung()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/erechnung',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erechnung.setze(a.body)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/erechnung/test',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.erechnung.teste(a.body)),
    },
  ];
}
