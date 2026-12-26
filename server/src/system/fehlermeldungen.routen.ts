/** Melden (#70, #1331, #2494): Fehler, Bitten um ein Paket und Wünsche – unter „Mein Konto“ und in der Werkbank. */
import { Fachfehler } from '../grundlagen/fehler';
import { FEHLERMELDUNG_KOERPER_MAX } from '../grundlagen/grenzen';
import { b, ich, leer, ok } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { t } from '../sprache/sprache';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { eigeneVersion } from './system';

type Anfrage = Parameters<Route['handler']>[0];

export function fehlermeldungRouten(k: RoutenKontext): Route[] {
  return [...kontoRouten(k), ...werkbankRouten(k)];
}

/** Mein Konto → Melden: Angaben fürs Nachstellen, Senden, Pakete zur Auswahl und die eigenen Meldungen. */
function kontoRouten(k: RoutenKontext): Route[] {
  const { x, system, meldungen, dienst } = k;
  return [
    // Fehler melden (#70): technische Angaben des Servers für jeden angemeldeten Benutzer – ohne Betriebsgeheimnisse.
    {
      methode: 'GET',
      pfad: '/api/konto/diagnose',
      zugang: 'angemeldet',
      handler: async (a) => {
        const i = ich(a);
        let postgresVersion: string | null = null;
        try {
          postgresVersion = system ? (await system.datenbank()).version : null;
        } catch {
          /* ohne */
        }
        let ocr: boolean | null = null;
        try {
          ocr = x.texterkennung ? (await x.texterkennung.status()).einstellungen.aktiv !== false : null;
        } catch {
          /* ohne */
        }
        return ok({
          dms: { version: eigeneVersion(), commit: process.env.ABLAGO_COMMIT || null, gebaut: process.env.ABLAGO_GEBAUT || null },
          serverzeit: new Date().toISOString(),
          zeitzone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          node: process.versions.node,
          postgres: postgresVersion,
          texterkennung: ocr,
          mail: !!x.betrieb?.mailer(),
          benutzer: { name: i.name, rolle: i.rolle },
          sitzung: a.sitzungsDaten?.id ? String(a.sitzungsDaten.id).slice(0, 8) : null,
          vertretung: !!a.sitzungsDaten?.vertretungId,
        });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/fehlermeldung',
      zugang: 'angemeldet',
      roh: FEHLERMELDUNG_KOERPER_MAX,
      handler: async (a) => ok(await meldungen().melde(ich(a).id, b(a)), 201),
    },
    // Paket beim Melden auswählen (#2494): aus dem zuletzt abgerufenen Katalog, ohne eigenen Abruf.
    {
      methode: 'GET',
      pfad: '/api/konto/melden/pakete',
      zugang: 'angemeldet',
      handler: async () => ok(await dienst.erkennung.fehlendePakete.meldePakete()),
    },
    // „Meinst du das Paket Fahrzeuge?“ (#2494): Vorschlag aus den eigenen Worten, ohne KI und ohne Netz.
    {
      methode: 'POST',
      pfad: '/api/konto/melden/vorschlag',
      zugang: 'angemeldet',
      lesend: true,
      handler: async (a) => ok({ paket: await dienst.erkennung.fehlendePakete.ausWorten(String((b(a) as { text?: unknown }).text ?? '')) }),
    },
    // „Meine Meldungen“ (#1331): nur die eigenen – Datum, Anfang des Textes, offen oder erledigt; gelöschte als erledigt.
    {
      methode: 'GET',
      pfad: '/api/konto/fehlermeldungen',
      zugang: 'angemeldet',
      handler: async (a) => ok(await meldungen().meine(ich(a).id)),
    },
  ];
}

/** Werkbank → Meldungen: Liste, Einzelansicht, erledigen, „Jetzt nicht“ und löschen. */
function werkbankRouten(k: RoutenKontext): Route[] {
  const { meldungen } = k;
  // Wer nur die Pakete verwaltet, sieht nur die Bitten um Pakete (#2494), nie Fehler mit Screenshots und Angaben.
  const nurPakete = (a: Anfrage) => !darfBereich(ich(a), 'fehlermeldungen');
  const holeSichtbar = async (a: Anfrage) => {
    const m = await meldungen().hole(a.params.id);
    if (nurPakete(a) && m.anlass !== 'paket') throw new Fachfehler(404, t('meldungen.fehlermeldungen.diese-fehlermeldung-gibt-es'));
    return m;
  };
  return [
    {
      methode: 'GET',
      pfad: '/api/werkbank/fehlermeldungen',
      zugang: 'admin',
      handler: async (a) => ok(await meldungen().liste(a.query.erledigt !== undefined, nurPakete(a))),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/fehlermeldungen/:id',
      zugang: 'admin',
      handler: async (a) => ok(await holeSichtbar(a)),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/fehlermeldungen/:id/bilder/:nr',
      zugang: 'admin',
      handler: async (a) => {
        await holeSichtbar(a);
        const { bild, inhalt } = await meldungen().bild(a.params.id, Number(a.params.nr));
        return { datei: { inhalt, name: bild.name, mime: bild.mime, anzeigen: true, groesse: bild.groesse } };
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/fehlermeldungen/:id/erledigt',
      zugang: 'admin',
      handler: async (a) => {
        await holeSichtbar(a);
        return ok(await meldungen().erledigt(a.params.id, b(a).erledigt !== false, ich(a).id));
      },
    },
    // Bitte um ein Paket: „Jetzt nicht“ (#2494), auf Wunsch mit einem Satz für die, die gebeten haben.
    {
      methode: 'POST',
      pfad: '/api/werkbank/fehlermeldungen/:id/jetzt-nicht',
      zugang: 'admin',
      handler: async (a) => {
        await holeSichtbar(a);
        return ok(await meldungen().jetztNicht(a.params.id, b(a).antwort, ich(a).id));
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/fehlermeldungen/:id',
      zugang: 'admin',
      handler: async (a) => {
        await holeSichtbar(a);
        await meldungen().loesche(a.params.id);
        return leer;
      },
    },
  ];
}
