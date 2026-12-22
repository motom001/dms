/** Protokoll und Debug-Modus der Werkbank: lesen, filtern, Debug-Modus schalten. */
import { MODULE, STUFEN, type Stufe } from '../protokoll/protokoll';
import { protokollStand, setzeDebugAlle } from '../protokoll/alleprozesse';
import { debugAbgleich, debugWerkbank } from '../protokoll/debugmodus';
import { zeitText } from '../../../shared/src/region';
import { L, ok, b, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

/** Protokoll und Debug-Modus. */
export function protokollRouten(k: RoutenKontext): Route[] {
  const { dienst, x } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/werkbank/protokoll',
      zugang: 'admin',
      handler: async (a) => {
        const q = a.query;
        const stufe = (STUFEN as readonly string[]).includes(q.stufe ?? '') ? (q.stufe as Stufe) : undefined;
        // Alle Prozesse (#1490): mit mehreren nach Zeit gemischt, jeder Eintrag mit seinem Prozess.
        const s = await protokollStand(
          x.verbund,
          {
            stufe,
            modul: q.modul || undefined,
            benutzer: q.benutzer || undefined,
            anfrage: q.anfrage || undefined,
            suche: q.suche?.slice(0, 200) || undefined,
            sicherheit: q.sicherheit === 'ja' || undefined,
            max: Math.min(2000, Number(q.max) || 500),
          },
          q.seit?.slice(0, 2000) || undefined,
        );
        return ok({
          eintraege: s.eintraege,
          letzte: s.letzte,
          gespeichert: s.gespeichert,
          debug: s.debug,
          module: MODULE,
          jeModul: s.jeModul,
        });
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/debug',
      zugang: 'admin',
      handler: async (a) => {
        const an = !!b(a).an;
        // Mit Zeitpunkt in der Datenbank (#1528): gilt auch für Prozesse, die danach neu starten, und endet nach 24 Stunden.
        if (dienst.kern.einstellungen) await debugWerkbank(dienst.kern.einstellungen, an, ich(a).email);
        // Für alle laufenden Prozesse sofort (#1490); „aus“ beendet hier auch ABLAGO_LOG_LEVEL=debug, die anderen folgen beim Abgleich.
        let r = await setzeDebugAlle(x.verbund, an);
        if (dienst.kern.einstellungen && !an) r = await debugAbgleich(dienst.kern.einstellungen);
        L.system.warn(an ? `Debug-Modus eingeschaltet bis ${zeitText(new Date(r.bis!), {}, 'de-DE')}` : 'Debug-Modus ausgeschaltet');
        return ok(r);
      },
    },
  ];
}
