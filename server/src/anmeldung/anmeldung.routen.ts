/**
 * Anmeldung (#960: aus routen.ts): Gesundheit, Wartung und Sprache ohne Anmeldung, Konto-Status, Verwaltungsmodus,
 * Einrichtungsassistent, Anmelden, Anbieter (OIDC), Befehl dms, Zwei-Faktor, Passwort-Links und Notfallzugang.
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { anmeldefehlerCode, type Anmeldefehler } from '../../../shared/src/anmeldefehler';
import { eigeneVersion } from '../system/system';
import type { EinrichtungStand } from '../einrichtung/einrichtung';
import { formate, tagIn, zeitzone } from '../../../shared/src/region';
import { istVerfuegbar, SPRACHEN_STANDARD } from '../../../shared/src/sprachwahl';
import {
  L,
  SITZUNG_SEKUNDEN,
  ok,
  leer,
  b,
  info,
  ich,
  leseCookie,
  BINDUNG_COOKIE,
  ANBIETER_COOKIE,
  kurzCookie,
  zweifaktorStatus,
  passkeyStatus,
} from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { anmeldungOffenRouten, verwaltungsmodusRouten } from './anmeldung-konto.routen';
import { einrichtungRouten, einrichtungPaketeRouten } from './anmeldung-einrichtung.routen';
import { zweifaktorRouten, passkeyAnmeldenRouten, eigenePasskeysRouten, anmeldeschutzRouten } from './anmeldung-schutz.routen';
import { schutzartRouten } from './anmeldung-schutzart.routen';

/**
 * Fehler der Anmeldung über einen Anbieter (#1263) als fester Code für die Adresse – nie der Text des Fehlers (der steht
 * nur im Protokoll). Was keinen eigenen Code trägt, ordnet der Status ein.
 */
export function anbieterFehlerCode(e: unknown): Anmeldefehler {
  if (!(e instanceof Fachfehler)) return 'unbekannt';
  const code = (e.details as { anmeldefehler?: unknown } | undefined)?.anmeldefehler;
  if (code !== undefined) return anmeldefehlerCode(code);
  if (e.status === 503) return 'wartung';
  if (e.status === 502) return 'anbieter-nicht-erreichbar';
  if (e.status === 404) return 'nicht-eingerichtet';
  if (e.status === 401) return 'token-ungueltig';
  return 'unbekannt';
}

export function anmeldungRouten(k: RoutenKontext): Route[] {
  return [
    ...anmeldungOffenRouten(k),
    ...kontoStatusRouten(k),
    ...verwaltungsmodusRouten(k),
    ...einrichtungRouten(k),
    ...einrichtungPaketeRouten(k),
    ...anmeldenRouten(k),
    ...anbieterRouten(k),
    ...konsoleRouten(k),
    ...zweifaktorRouten(k),
    ...passkeyAnmeldenRouten(k),
    ...eigenePasskeysRouten(k),
    ...anmeldeschutzRouten(k),
    ...schutzartRouten(k),
    ...abmeldenRouten(k),
  ];
}

/**
 * Assistent offen? `sammeln` (#2484): Am PC gibt es Ablage und Konto schon, bevor jemand etwas gewählt hat – solange kein
 * Schritt erledigt ist, beginnt der Assistent vorn statt beim Abschluss.
 */
const assistentStand = (s: EinrichtungStand | null, pc: boolean) => ({
  assistent: !!s?.offen,
  ...(pc && s?.offen && !s.erledigt.length && !s.uebersprungen.length ? { sammeln: true } : {}),
});

/** Konto-Status für die Oberfläche. */
function kontoStatusRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, x, spracheFuer, verwaltungHinweis, whStand } = k;
  return [
    /* ---------- Konto ---------- */
    {
      methode: 'GET',
      pfad: '/api/konto/status',
      zugang: 'offen',
      handler: async (a) =>
        ok({
          // Sprache (#729): wirksame Sprache, erlaubte Sprachen, Sprache der Installation.
          sprachen: await spracheFuer(a),
          einrichtungNoetig: await konten.einrichtungNoetig(),
          // Schutzart der Anmeldung (#1963, #1964) und – nicht angemeldet, nur in einer leichten Schutzart – die Kacheln der
          // Anmeldeseite (Id und Name; bei genau einem Konto ein Eintrag ohne Namen: nur das Passwortfeld).
          schutzart: await konten.wirksameSchutzart(),
          anmeldeKonten: a.benutzer ? null : await konten.anmeldeKonten(),
          // Einrichtungsassistent (#119): Code nötig? Weitere Schritte für den Administrator offen?
          // #818: für Personen mit „Gesamte Verwaltung“; die Schritte selbst brauchen den Verwaltungsmodus.
          einrichtung: x.einrichtung
            ? {
                phase: 'konto',
                // #1965: im Heimnetz meist ohne Code.
                code: x.einrichtung.codeNoetig(typeof a.einrichtungscode === 'object' && a.einrichtungscode.heimnetz),
                ...assistentStand(hatGesamt(a.benutzer) && !a.sitzungsDaten?.vertretungId ? await x.einrichtung.stand() : null, !!x.pc),
              }
            : null,
          mail: konten.mailAktiv,
          benutzer: a.benutzer ?? null,
          // Profilbild (#431): Regeln und Stand des eigenen Bilds (in Vertretung das der vertretenen Person).
          profilbild: a.benutzer ? await konten.profilbilder.stand(a.benutzer.id) : null,
          // Am PC (#1960): In Stufe 1 meldet man sich nur über das Ablago-Symbol an – die Anmeldeseite sagt das.
          pc: x.pc ? { stufe: x.pc.stufe } : null,
          // Anmeldung über einen Anbieter (#241): Knopf auf der Anmeldeseite.
          anbieter:
            !a.benutzer && x.oidc
              ? await x.oidc.bereit().then((e) => (e ? { knopf: e.knopf, lokalNurAdmins: e.lokalNurAdmins } : null))
              : null,
          // Zwei-Faktor (#242): eingerichtet? Für die Rolle vorgeschrieben, aber noch nicht eingerichtet?
          // #416: ausstehend = vorgeschrieben, aber diese Sitzung lief schon vorher – Hinweis statt Sperre.
          zweifaktor: a.benutzer && konten.zweifaktor ? await zweifaktorStatus(konten.zweifaktor, a.benutzer, a.sitzungsDaten) : null,
          // Passkeys (#811): Gehen sie über diese Adresse (HTTPS)? Angemeldet: eigener vorhanden, Pflicht offen.
          passkey: konten.passkeys ? await passkeyStatus(konten.passkeys, a.benutzer, a.sitzungsDaten) : null,
          // Ohne Schlüssel (Werkbank → Verschlüsselung) lassen sich keine Passwörter speichern (#39, #46).
          passwoerterMoeglich: dienst.passwortfelder.passwoerterMoeglich,
          // Logo und Schriftzug des Standard-Designs für die Anmeldeseite (#72).
          marke: x.designs ? await x.designs.marke() : null,
          // Zeitzone der Region (#726): die Oberfläche rechnet „heute“ und Uhrzeiten wie der Server.
          zeitzone: zeitzone(),
          // Formate der Region (#1610): Datum, Zahlen, Telefon, Wochenbeginn wie auf dem Server.
          formate: formate(),
          // Wartungsmodus (#102): Hinweis auf der Anmeldeseite.
          wartung: x.wartung?.oeffentlich() ?? null,
          // Version der Installation für Hilfe-Links ins passende Handbuch (#110, #111); nur angemeldet.
          version: a.benutzer ? eigeneVersion() : null,
          // Wiederherstellung (#107): läuft eine, oder gibt es eine Abschlussmeldung?
          wiederherstellung: await (async () => {
            const s = await whStand();
            return { laeuft: !!s.lauf && s.lauf.status !== 'fehler', abschluss: !!s.abschluss };
          })(),
          // Ein Administrator agiert gerade als dieser Benutzer:
          vertretung: await konten.vertretungZu(a.sitzungsDaten),
          // Hinweise für den Benutzer selbst (nicht, solange jemand als er agiert):
          hinweise: a.benutzer && !a.sitzungsDaten?.vertretungId ? await konten.hinweise(a.benutzer.id) : [],
          // Für das eigene Konto wurde der Verwaltung ein Passwort-Link angezeigt: linkHinweise noch nicht gesehen,
          // linkVerlauf alle der letzten Zeit, auch bestätigte (Mein Konto → Sicherheit).
          ...(a.benutzer && !a.sitzungsDaten?.vertretungId ? await konten.linkStand(a.benutzer.id) : { linkHinweise: [], linkVerlauf: [] }),
          // Favoriten benachrichtigen (#506): von der Werkbank für diesen Benutzer erlaubt? Sonst kein Schalter.
          favoritenBenachrichtigung: a.benutzer ? await dienst.ohneEmpfaenger.favoritenBenachrichtigungErlaubt(a.benutzer.id) : null,
          // Laufwerk (#720): eingeschaltet? Nur dann zeigt die Oberfläche „Als Laufwerk einbinden“.
          laufwerk: a.benutzer && x.webdav ? (await x.webdav.einstellung()).aktiv : false,
          // Inhalte übersetzen (#732): Knopf „Übersetzung anzeigen“ – Paket, Zielsprache, wohin der Text ggf. geht.
          uebersetzen: a.benutzer ? await dienst.uebersetzung.angebot(a.benutzer, (await spracheFuer(a)).sprache) : null,
          // Aufgaben ohne Empfänger (#719): Sieht dieser Benutzer sie (Administrator oder gewählter Alltags-Benutzer)?
          aufgabenOhneEmpfaenger: a.benutzer ? await dienst.ohneEmpfaenger.siehtOhneEmpfaenger(a.benutzer) : false,
          // Technische Aufgaben (#719): nur außerhalb des Verwaltungsmodus, nur ja/nein – nie, was genau anliegt.
          verwaltung: await verwaltungHinweis(a),
          // Verwaltungsmodus (#819): darf die Person verwalten, läuft er, bis wann, Wiedereinstieg mit einem Klick?
          verwaltungsmodus: a.benutzer ? await konten.verwaltungsstand(a.benutzer, a.sitzungsDaten) : null,
        }),
    },
  ];
}

/** Konto einrichten und anmelden (auch mit Code). */
function anmeldenRouten(k: RoutenKontext): Route[] {
  const { konten, x, nurAdminsInWartung } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/konto/einrichten',
      zugang: 'offen',
      handler: async (a) => {
        const r = x.einrichtung
          ? await x.einrichtung.einrichten(b(a), a.einrichtungscode, info(a))
          : await konten.einrichten(b(a), info(a));
        L.konto.info('Erste Person mit „Gesamte Verwaltung“ eingerichtet', {
          email: r.benutzer.email,
          schutzart: b(a).schutzart ?? 'voll',
        });
        // Sprache aus dem ersten Schritt des Assistenten (#729): Sprache der Installation und der Person, die einrichtet.
        let benutzer = r.benutzer;
        const spr = b(a).sprache;
        if (x.sprachen && istVerfuegbar(spr)) {
          await x.sprachen.speichere({ standard: spr, erlaubt: [...new Set([...SPRACHEN_STANDARD.erlaubt, spr])] });
          benutzer = await konten.aendereProfil(benutzer, { sprache: spr });
        }
        return { status: 201, body: { benutzer }, sitzungSetzen: r.schluessel };
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/anmelden',
      zugang: 'offen',
      handler: async (a) => {
        let r;
        try {
          r = await konten.anmelden(b(a), a.ip, a.geraet);
        } catch (e) {
          L.konto.warn('Anmeldung fehlgeschlagen', { email: String(b(a).email ?? ''), ip: a.ip, grund: (e as Error).message });
          throw e;
        }
        // Zwei-Faktor (#242): Passwort stimmt, jetzt der Code – oder ein Passkey (#811).
        if ('zweiterSchritt' in r && r.zweiterSchritt) return ok({ zweiterSchritt: r.zweiterSchritt, wege: r.wege });
        if (!r.benutzer || !r.schluessel) throw new Fachfehler(500, t('anmeldung.fehler.unvollstaendig'));
        await nurAdminsInWartung({ benutzer: r.benutzer, schluessel: r.schluessel });
        L.konto.info('Angemeldet', { email: r.benutzer.email, ip: a.ip, geraet: a.geraet });
        return { body: { benutzer: r.benutzer }, sitzungSetzen: r.schluessel };
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/anmelden/code',
      zugang: 'offen',
      handler: async (a) => {
        let r;
        try {
          r = await konten.anmeldenMitCode(b(a), a.ip);
        } catch (e) {
          L.konto.warn('Zweiter Faktor falsch', { ip: a.ip, grund: (e as Error).message });
          throw e;
        }
        await nurAdminsInWartung(r);
        L.konto.info(r.wiederherstellung ? 'Angemeldet mit Wiederherstellungscode' : 'Angemeldet (zwei Faktoren)', {
          email: r.benutzer.email,
          ip: a.ip,
          geraet: a.geraet,
        });
        return { body: { benutzer: r.benutzer, wiederherstellung: r.wiederherstellung }, sitzungSetzen: r.schluessel };
      },
    },
  ];
}

/** Anmeldung über einen Anbieter, OpenID Connect (#241). */
function anbieterRouten(k: RoutenKontext): Route[] {
  const { konten, oidc, adresse, nurAdminsInWartung } = k;
  return [
    /* ---------- Anmeldung über einen Anbieter, OpenID Connect (#241) ---------- */
    {
      methode: 'GET',
      pfad: '/api/konto/anbieter/start',
      zugang: 'offen',
      handler: async () => {
        try {
          const s = await oidc().start(`${adresse()}/api/konto/anbieter/rueckkehr`);
          return { weiterleiten: s.url, cookies: [kurzCookie(BINDUNG_COOKIE, s.bindung, 600, '/api/konto/anbieter')] };
        } catch (e) {
          L.konto.warn('Anmeldung über den Anbieter nicht begonnen', { fehler: (e as Error).message });
          return { weiterleiten: `/?anmeldefehler=${anbieterFehlerCode(e)}` };
        }
      },
    },
    {
      methode: 'GET',
      pfad: '/api/konto/anbieter/rueckkehr',
      zugang: 'offen',
      handler: async (a) => {
        const raus = [kurzCookie(BINDUNG_COOKIE, '', 0, '/api/konto/anbieter')];
        try {
          const id = await oidc().rueckkehr(a.query, leseCookie(a.cookieKopf, BINDUNG_COOKIE));
          const r = await konten.anmeldenMitAnbieter(id, (await oidc().bereit())!, { ip: a.ip, geraet: a.geraet ?? '' });
          raus.push(kurzCookie(ANBIETER_COOKIE, '1', SITZUNG_SEKUNDEN, '/'));
          if ('verknuepfen' in r) {
            L.konto.info('Anbieter bestätigt, das vorhandene Konto wird mit Passwort verknüpft', { email: id.email, ip: a.ip });
            return { weiterleiten: `/anmelden/verknuepfen#${r.verknuepfen}`, cookies: raus };
          }
          if ('zweiterSchritt' in r && r.zweiterSchritt) {
            L.konto.info('Anbieter bestätigt, Zwei-Faktor folgt', { email: id.email, ip: a.ip });
            // Wege im Anker (#811): c = Code, p = Passkey – die Oberfläche zeigt nur, was geht.
            const w = `${r.wege.code ? 'c' : ''}${r.wege.passkey ? 'p' : ''}`;
            return { weiterleiten: `/anmelden/code#${r.zweiterSchritt}.${w}`, cookies: raus };
          }
          if (!r.benutzer || !r.schluessel) throw new Fachfehler(500, t('anmeldung.fehler.unvollstaendig'));
          await nurAdminsInWartung({ benutzer: r.benutzer, schluessel: r.schluessel });
          L.konto.info('Angemeldet über den Anbieter', { email: r.benutzer.email, ip: a.ip, geraet: a.geraet });
          return { weiterleiten: '/', sitzungSetzen: r.schluessel, cookies: raus };
        } catch (e) {
          L.konto.warn('Anmeldung über den Anbieter fehlgeschlagen', { ip: a.ip, grund: (e as Error).message });
          return { weiterleiten: `/?anmeldefehler=${anbieterFehlerCode(e)}`, cookies: raus };
        }
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/anbieter/verknuepfen',
      zugang: 'offen',
      handler: async (a) => {
        let r;
        try {
          r = await konten.verknuepfeMitPasswort(b(a), { ip: a.ip, geraet: a.geraet ?? '' });
        } catch (e) {
          L.konto.warn('Verknüpfen mit dem Anbieter fehlgeschlagen', { ip: a.ip, grund: (e as Error).message });
          throw e;
        }
        if ('zweiterSchritt' in r && r.zweiterSchritt) return ok({ zweiterSchritt: r.zweiterSchritt, wege: r.wege });
        if (!r.benutzer || !r.schluessel) throw new Fachfehler(500, t('anmeldung.fehler.unvollstaendig'));
        await nurAdminsInWartung({ benutzer: r.benutzer, schluessel: r.schluessel });
        L.konto.info('Angemeldet über den Anbieter', { email: r.benutzer.email, ip: a.ip, geraet: a.geraet });
        return { body: { benutzer: r.benutzer }, sitzungSetzen: r.schluessel };
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/anbieter',
      zugang: 'admin',
      handler: async () =>
        ok({ ...(await oidc().ansicht()), rueckkehr: `${adresse()}/api/konto/anbieter/rueckkehr`, abmeldenZurueck: `${adresse()}/` }),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/anbieter',
      zugang: 'admin',
      handler: async (a) =>
        ok({
          ...(await oidc().speichere(a.body, ich(a).email)),
          rueckkehr: `${adresse()}/api/konto/anbieter/rueckkehr`,
          abmeldenZurueck: `${adresse()}/`,
        }),
    },
    { methode: 'POST', pfad: '/api/werkbank/anbieter/pruefen', zugang: 'admin', handler: async () => ok(await oidc().pruefe()) },
  ];
}

/** Befehl dms im Container (#244). */
function konsoleRouten(k: RoutenKontext): Route[] {
  const { konten } = k;
  return [
    /* ---------- Befehl dms im Container (#244) ---------- */
    {
      methode: 'POST',
      pfad: '/api/konsole/passwort',
      zugang: 'offen',
      konsole: true,
      handler: async (a) => {
        const z = await konten.setzePasswortDirekt(b(a).email, b(a).passwort);
        L.konto.warn('Passwort über die Konsole gesetzt, alle Sitzungen beendet', { email: z.email, aktiv: z.aktiv });
        return ok({
          email: z.email,
          name: z.name,
          verwaltung: z.verwaltung ?? [],
          aktiv: z.aktiv,
          zweifaktor: konten.zweifaktor ? await konten.zweifaktor.aktiv(z.id) : false,
        });
      },
    },
    {
      methode: 'GET',
      pfad: '/api/konsole/ich',
      zugang: 'offen',
      konsole: true,
      handler: async (a) => ok({ als: a.benutzer?.email ?? null, version: eigeneVersion() }),
    },
  ];
}

/** Abmelden und Passwort-Links. */
function abmeldenRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, x, log, adresse, nurAdminsInWartung } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/konto/abmelden',
      zugang: 'offen',
      handler: async (a) => {
        // Papierkorb beim Abmelden leeren, wenn im Profil so eingestellt (#43) – nicht, solange ein Administrator vertritt.
        if (a.benutzer && !a.sitzungsDaten?.vertretungId && (await konten.einstellungen(a.benutzer)).papierkorb_beim_abmelden === true) {
          await dienst.papierkorbVerwaltung
            .leerePapierkorb(a.benutzer, false, { weg: 'abmelden' })
            .catch((e) => L.ablage.warn('Papierkorb beim Abmelden nicht geleert', { fehler: (e as Error).message }));
        }
        await konten.abmelden(a.sitzung);
        if (a.benutzer) L.konto.info('Abgemeldet', { email: a.benutzer.email });
        // Über einen Anbieter angemeldet (#241): auch dort abmelden, wenn eingestellt.
        const beimAnbieter = leseCookie(a.cookieKopf, ANBIETER_COOKIE) === '1' && x.oidc ? await x.oidc.abmeldeUrl(`${adresse()}/`) : null;
        return {
          status: beimAnbieter ? 200 : 204,
          body: beimAnbieter ? { abmelden: beimAnbieter } : undefined,
          sitzungSetzen: null,
          cookies: [kurzCookie(ANBIETER_COOKIE, '', 0, '/')],
        };
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/passwort-vergessen',
      zugang: 'offen',
      handler: async (a) => {
        await konten.passwortVergessen(b(a), log);
        L.konto.info('Passwort vergessen angefordert', { email: String(b(a).email ?? '') });
        return leer;
      },
    },
    {
      methode: 'GET',
      pfad: '/api/konto/link/:schluessel',
      zugang: 'offen',
      handler: async (a) => ok(await konten.linkPruefen(a.params.schluessel)),
    },
    {
      methode: 'POST',
      pfad: '/api/konto/passwort-setzen',
      zugang: 'offen',
      handler: async (a) => {
        const r = await konten.passwortSetzen(b(a), info(a));
        L.konto.info('Passwort über Link gesetzt', { email: r.benutzer.email });
        if ('zweiterSchritt' in r && r.zweiterSchritt) return ok({ zweiterSchritt: r.zweiterSchritt, wege: r.wege });
        if (!r.schluessel) throw new Fachfehler(500, t('anmeldung.fehler.unvollstaendig'));
        await nurAdminsInWartung({ benutzer: r.benutzer, schluessel: r.schluessel });
        return { body: { benutzer: r.benutzer }, sitzungSetzen: r.schluessel };
      },
    },
  ];
}

export function notfallRouten(k: RoutenKontext): Route[] {
  const { notfallblattErzeugen, nf } = k;
  return [
    /*
     * Notfallzugang mit dem Notfallcode vom Notfallblatt (#815) – ohne Anmeldung, auf /notfall. Erst der richtige Code
     * zeigt die Konten zur Wahl; jede Fehleingabe sperrt den Adressbereich 30 Sekunden (notfallcode.ts).
     */
    { methode: 'GET', pfad: '/api/notfall', zugang: 'offen', handler: async (a) => ok(await nf().stand(a)) },
    { methode: 'POST', pfad: '/api/notfall/pruefen', zugang: 'offen', handler: async (a) => ok(await nf().pruefe(a, b(a).code)) },
    { methode: 'POST', pfad: '/api/notfall/einloesen', zugang: 'offen', handler: async (a) => ok(await nf().einloesen(a, b(a))) },
    {
      methode: 'GET',
      pfad: '/api/notfall/blatt',
      zugang: 'offen',
      ohneHead: true,
      handler: async (a) => {
        const inhalt = await nf().blatt(a.query.schluessel, notfallblattErzeugen);
        return {
          datei: {
            inhalt,
            name: `Ablago-Notfallblatt-${tagIn(new Date())}.pdf`,
            mime: 'application/pdf',
            anzeigen: false,
            groesse: inhalt.length,
            koepfe: { 'cache-control': 'no-store' },
          },
        };
      },
    },
    // Anrede (#474): Die Abrufseite fragt nur ab, ob sie „du“ oder „Sie“ schreibt – sonst nichts über das DMS.
  ];
}
