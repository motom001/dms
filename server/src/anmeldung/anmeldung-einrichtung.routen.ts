/**
 * Anmeldung (#1278, aus `anmeldung.routen.ts`): Einrichtungsassistent (#119, #804, #806, #813).
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { eigeneVersion } from '../system/system';
import { paketMitNamen, werText } from '../pakete/index';
import { ok, b, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { DARF_VORGABE, istPaketeGrenze } from '../../../shared/src/darf';
import { istLand } from '../../../shared/src/laender';
import { istVerfuegbar, SPRACHEN_STANDARD } from '../../../shared/src/sprachwahl';

/** Einrichtungsassistent (#119): Code, Sammeln (#804) und Konfigurationsdatei (#806). */
export function einrichtungRouten(k: RoutenKontext): Route[] {
  const { x, konten, einrichtungZugang } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/einrichtung/code',
      zugang: 'offen',
      handler: async (a) => {
        if (!x.einrichtung) throw new Fachfehler(404, t('meldungen.routen.kein-einrichtungsassistent'));
        await x.einrichtung.pruefeCode(a.einrichtungscode);
        // #2265: Im Zeitfenster bekommt dieser Browser einen Ausweis, mit dem er auch danach zu Ende einrichtet.
        return ok({ ok: true, ...x.einrichtung.sitzungAusstellen() });
      },
    },
    // Sammeln vor „Jetzt einrichten“ (#804) und Konfigurationsdatei (#806): mit Code, solange nicht eingerichtet.
    {
      methode: 'POST',
      pfad: '/api/einrichtung/pruefen',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok({ probleme: x.einrichtung!.pruefePlan(b(a).plan, { passwort: b(a).passwort }, await konten.einrichtungNoetig()) });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/einrichtung/datei/lesen',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok(x.einrichtung!.dateiLesen(b(a).text));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/einrichtung/datei/schreiben',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok(x.einrichtung!.dateiSchreiben(b(a).plan));
      },
    },
    // Ablago am PC (#2484): Ablage und Konto gibt es schon – der Assistent setzt Sprache, Name der Ablage und eigenen Namen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/einrichtung/pc',
      zugang: 'admin',
      handler: async (a) => {
        const e = b(a);
        const einrichtung = x.einrichtung;
        if (!x.pc || !einrichtung) throw new Fachfehler(404, t('meldungen.http.diese-schnittstelle-gibt-es'));
        if (!(await einrichtung.stand()).offen) throw new Fachfehler(409, t('meldungen.einrichtung.die-einrichtung-ist-bereits'));
        const profil: { name?: string; sprache?: string } = {};
        if (x.sprachen && istVerfuegbar(e.sprache)) {
          await x.sprachen.speichere({ standard: e.sprache, erlaubt: [...new Set([...SPRACHEN_STANDARD.erlaubt, e.sprache])] });
          profil.sprache = e.sprache;
        }
        if (e.mandant !== undefined) {
          await einrichtung.benenneAmPc(e.mandant);
          // Ohne eigenen Namen bleibt es bei „Ich“, in der gewählten Sprache.
          profil.name = (typeof e.name === 'string' && e.name.trim()) || t('meldungen.pc.konto-name');
        }
        await konten.aendereProfil(ich(a), profil);
        return ok({ ok: true });
      },
    },
  ];
}

/** Einrichtungsassistent: Pakete wählen (#804) und E-Mail-Server finden (#813). */
export function einrichtungPaketeRouten(k: RoutenKontext): Route[] {
  const { pakete, einrichtungZugang, betrieb } = k;
  return [
    // Pakete wählen, bevor es einen Administrator gibt (#804): nur lesend und nur der offizielle Katalog.
    {
      methode: 'GET',
      pfad: '/api/einrichtung/pakete',
      zugang: 'offen',
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok({
          installiert: (await pakete.installierte()).map((p) => paketMitNamen(p, werText([]))),
          dms: eigeneVersion(),
          land: await pakete.land(),
        });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/einrichtung/pakete/katalog',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok(await pakete.abrufen(false));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/einrichtung/pakete/plan',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        const { pakete: liste, darf, land } = b(a) as { pakete?: unknown; darf?: unknown; land?: unknown };
        // Frage 1 aus dem Assistenten (#1591): geplant wird mit der dort gewählten Antwort und dem dort gewählten Land (#2446), gespeichert ist noch nichts.
        return ok(
          await pakete.ablaufPlan(
            { pakete: Array.isArray(liste) ? liste.filter((p): p is string => typeof p === 'string').slice(0, 100) : [] },
            { ...(istPaketeGrenze(darf) ? { grenze: darf } : {}), ...(istLand(land) ? { land } : {}) },
          ),
        );
      },
    },
    // Was Ablago darf (#1566): die Pakete des offiziellen Katalogs nach Frage 1 eingeordnet – nur lesend.
    {
      methode: 'POST',
      pfad: '/api/einrichtung/pakete/stufen',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        const { darf } = b(a) as { darf?: unknown };
        return ok(await pakete.katalogStufen(istPaketeGrenze(darf) ? darf : DARF_VORGABE.pakete));
      },
    },
    // E-Mail-Versand im Assistenten (#813, #804): Server-Suche und Prüfung, nur lesend; gespeichert wird erst mit „Jetzt einrichten“.
    {
      methode: 'POST',
      pfad: '/api/einrichtung/mail/finden',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok(await betrieb().findeServer(b(a)));
      },
    },
    // Anmeldung am Mailserver prüfen (#2532): mit den Werten aus dem Formular, ohne zu senden oder zu speichern.
    {
      methode: 'POST',
      pfad: '/api/einrichtung/mail/pruefen',
      zugang: 'offen',
      lesend: true,
      handler: async (a) => {
        await einrichtungZugang(a);
        return ok(await betrieb().pruefeImAssistenten(b(a)));
      },
    },
  ];
}
