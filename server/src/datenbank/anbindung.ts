import {
  authMethod,
  checkConnection,
  ConnectionFile,
  createDatabase,
  explainError,
  invalidFields,
  isDatabaseName,
  settingsFromUrl,
  urlFromSettings,
  type AuthMethod,
  type ConnectionProblem,
  type ConnectionSettings,
  type InvalidField,
  type OpenConnection,
} from '@basis-app/postgres';
import { join } from 'node:path';
import type postgres from 'postgres';
import { Fachfehler } from '../grundlagen/fehler';
import { fehlerText, protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { aufVolume } from '../geheimnisse/tresor';

/**
 * Anbindung an die Datenbank (#119): eine Datei unter /data/geheim, führend vor ABLAGO_DATABASE_URL.
 *
 *   { "host": "db", "port": 5432, "datenbank": "dms", "benutzer": "dms", "passwort": "…", "mandant": "<uuid>" }
 *
 * Gibt es die Datei nicht, aber ABLAGO_DATABASE_URL, übernimmt das DMS den Wert beim ersten Start.
 * Gibt es beides nicht, fragt der Einrichtungsassistent.
 * „mandant“ ist die interne Id des Mandanten (früher HAUSHALT_ID).
 */
export interface Anbindung {
  host: string;
  port: number;
  datenbank: string;
  benutzer: string;
  passwort: string;
  mandant?: string;
}
/** Für die Oberfläche: nie mit Passwort. */
export interface AnbindungAnsicht {
  host: string;
  port: number;
  datenbank: string;
  benutzer: string;
  passwortGesetzt: boolean;
}

export const ANBINDUNG_DATEI = 'datenbank.json';
export const STANDARD_ANBINDUNG: Omit<Anbindung, 'passwort'> = { host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms' };

/** Die Angaben mit den Namen von `@basis-app/postgres` und zurück; Datei und Schnittstelle behalten die deutschen. */
const alsVerbindung = (a: Anbindung): ConnectionSettings => ({
  host: a.host,
  port: a.port,
  database: a.datenbank,
  user: a.benutzer,
  password: a.passwort,
});
const ausVerbindung = (v: ConnectionSettings): Anbindung => ({
  host: v.host,
  port: v.port,
  datenbank: v.database,
  benutzer: v.user,
  passwort: v.password,
});

export function ausUrl(url: string | undefined): Anbindung | null {
  const v = settingsFromUrl(url);
  return v && ausVerbindung(v);
}

/**
 * ABLAGO_DATABASE_URL aus der Compose-Datei (#805): Bei dms-komplett setzt das Start-Skript die Variable selbst und
 * kennzeichnet das mit ABLAGO_DATENBANK_VOM_IMAGE=1. Dann ist sie kein Rest aus der Compose-Datei, und kein
 * Hinweis („nicht mehr nötig“, „weicht ab“) soll dazu raten, sie zu entfernen. Steht sie wirklich in der
 * Compose-Datei, fehlt die Kennzeichnung, und alles bleibt wie bisher. Unter Windows setzt sie der Starter mit der
 * mitgelieferten Datenbank und kennzeichnet das mit ABLAGO_DATENBANK_VOM_STARTER=1 (#2484).
 */
export function datenbankVomImage(env: Record<string, string | undefined>): boolean {
  return (env.ABLAGO_VARIANTE === 'komplett' && env.ABLAGO_DATENBANK_VOM_IMAGE === '1') || env.ABLAGO_DATENBANK_VOM_STARTER === '1';
}

/**
 * Mitgelieferte Datenbank unter Windows (#2484): Ist ihr Port belegt, weicht der Starter auf einen anderen aus. Die Datei
 * der Anbindung nennt dann noch den alten, und Ablago fände seine Datenbank nicht. Gemeint ist dieselbe, solange alles
 * außer dem Port gleich ist (das Passwort ist zufällig); eine von Hand eingetragene andere Datenbank bleibt unberührt.
 */
export function mitPortDesStarters(datei: Anbindung, umgebung: Anbindung | null, env: Record<string, string | undefined>): Anbindung {
  if (env.ABLAGO_DATENBANK_VOM_STARTER !== '1' || !umgebung || !gleicheVerbindung({ ...datei, port: umgebung.port }, umgebung))
    return datei;
  return { ...datei, port: umgebung.port };
}

/** Ordner der Datenbank in dms-komplett (deploy/komplett/start.sh). */
export const DATENBANK_ORDNER = '/data/postgres';
/** Anleitung: Daten aus dem Container retten, bevor man ihn neu anlegt (Handbuch Installation, dms-komplett). */
export const DATENBANK_RETTEN = 'https://help.ablago.app/installieren/aktuell/komplett/#datenbank-retten';

/**
 * dms-komplett ohne eigenes Volume für /data/postgres (#943): Die Datenbank liegt dann nur im Container. Ein Neustart
 * schadet nicht, aber beim Neuanlegen des Containers (docker compose down, Update) ist sie weg. Geprüft wie bei der
 * Schlüsseldatei, der Sicherung und den Exporten (`aufVolume`); nicht feststellbar (kein Container) = keine Warnung.
 */
export function datenbankOhneVolume(env: Record<string, string | undefined>, volume: (p: string) => boolean | null = aufVolume): boolean {
  return env.ABLAGO_VARIANTE === 'komplett' && volume(DATENBANK_ORDNER) === false;
}

/** Die Anbindung aus Umgebungsvariablen, soweit sie aus der Compose-Datei stammt; null, wenn das Image sie setzt. */
export function umgebungAusCompose(env: Record<string, string | undefined>, umgebung: Anbindung | null): Anbindung | null {
  return datenbankVomImage(env) ? null : umgebung;
}

/**
 * Ohne ABLAGO_DATABASE_URL (#184): ABLAGO_DB_PASSWORT (und optional ABLAGO_DB_HOST, ABLAGO_DB_PORT) für Vorlagen, in denen
 * das Passwort nur einmal steht – ohne Sonderzeichen in einer URL maskieren zu müssen.
 */
export function ausVariablen(env: Record<string, string | undefined>): Anbindung | null {
  if (!env.ABLAGO_DB_PASSWORT) return null;
  const port = Number(env.ABLAGO_DB_PORT) || STANDARD_ANBINDUNG.port;
  return { ...STANDARD_ANBINDUNG, host: env.ABLAGO_DB_HOST || STANDARD_ANBINDUNG.host, port, passwort: env.ABLAGO_DB_PASSWORT };
}

/**
 * Datenbank im Container (dms-komplett, #1354): Die Rolle `dms` meldet sich über 127.0.0.1 mit einem Passwort an, das
 * das Start-Skript bei jedem Start neu setzt und nur Ablago mitgibt (ABLAGO_DB_KOMPLETT_PASSWORT). So erreichen andere
 * Benutzer im Container – etwa die Dokumentwerkzeuge – die Datenbank nicht. In der Datei der Anbindung steht es nie;
 * dort bleibt die Anbindung ohne Passwort wie bisher.
 */
export function passwortZumVerbinden(a: Anbindung, env: Record<string, string | undefined> = process.env): string {
  if (a.passwort || env.ABLAGO_VARIANTE !== 'komplett' || !env.ABLAGO_DB_KOMPLETT_PASSWORT) return a.passwort;
  const imContainer = (a.host === '127.0.0.1' || a.host === 'localhost') && a.port === 5432 && a.benutzer === 'dms';
  return imContainer ? env.ABLAGO_DB_KOMPLETT_PASSWORT : a.passwort;
}

export const alsUrl = (a: Anbindung, datenbank = a.datenbank): string =>
  urlFromSettings({ ...alsVerbindung(a), password: passwortZumVerbinden(a) }, datenbank);

export const ansicht = (a: Anbindung | null): AnbindungAnsicht | null =>
  a ? { host: a.host, port: a.port, datenbank: a.datenbank, benutzer: a.benutzer, passwortGesetzt: !!a.passwort } : null;

/** Gleiche Verbindung (ohne Mandant)? */
export const gleicheVerbindung = (a: Anbindung, b: Anbindung) =>
  a.host === b.host && a.port === b.port && a.datenbank === b.datenbank && a.benutzer === b.benutzer && a.passwort === b.passwort;

/** Feld im Formular und Meldung dazu. */
const FELDFEHLER = {
  host: ['host', 'meldungen.anbindung.rechnername-oder-ip-adresse'],
  port: ['port', 'meldungen.anbindung.port-zwischen-1-und'],
  database: ['datenbank', 'meldungen.anbindung.name-der-datenbank-angeben'],
  user: ['benutzer', 'meldungen.anbindung.benutzer-der-datenbank-angeben'],
} as const satisfies Record<InvalidField, readonly [feld: string, meldung: string]>;

/** Eingabe aus dem Formular prüfen; ein leeres Passwort heißt „wie bisher“. */
export function anbindungAus(x: unknown, bisher: Anbindung | null): Anbindung {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const eintrag = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const a: Anbindung = {
    host: eintrag(o.host),
    port: Number(o.port ?? 5432),
    datenbank: eintrag(o.datenbank),
    benutzer: eintrag(o.benutzer),
    passwort: typeof o.passwort === 'string' && o.passwort !== '' ? o.passwort : (bisher?.passwort ?? ''),
    ...(bisher?.mandant ? { mandant: bisher.mandant } : {}),
  };
  const falsch = invalidFields(alsVerbindung(a)).map((f) => FELDFEHLER[f]);
  if (falsch.length)
    throw new Fachfehler(422, t('meldungen.anbindung.bitte-die-markierten-angaben'), {
      felder: Object.fromEntries(falsch.map(([feld, meldung]) => [feld, t(meldung)])),
    });
  return a;
}

const datei = (ordner: string) =>
  new ConnectionFile({
    path: join(ordner, ANBINDUNG_DATEI),
    fields: { database: 'datenbank', user: 'benutzer', password: 'passwort' },
    extra: ['mandant'],
    onOpenToOthers: (e) => protokoll.modul('datenbank').warn('Anbindungsdatei: Rechte 600 nicht gesetzt', { fehler: fehlerText(e) }),
  });

export async function liesAnbindung(ordner: string): Promise<Anbindung | null> {
  const d = await datei(ordner).read();
  return d && { ...ausVerbindung(d.settings), ...(d.extra.mandant ? { mandant: d.extra.mandant } : {}) };
}

/** Schreibt die Datei erst vollständig, dann sichtbar; nur für den Besitzer lesbar. */
export const schreibeAnbindung = (ordner: string, a: Anbindung): Promise<void> =>
  datei(ordner).write(alsVerbindung(a), a.mandant ? { mandant: a.mandant } : {});

/* ---------- Verbindung prüfen ---------- */

export type Fehlerart = 'nicht_erreichbar' | 'anmeldung' | 'datenbank_fehlt' | 'sonst';
export type Pruefung =
  | { ok: true; postgres: string; eingerichtet: boolean; benutzer: number }
  | { ok: false; art: Fehlerart; text: string; anlegenMoeglich?: boolean; technisch: string };

/** Art und Meldung zu dem, was `@basis-app/postgres` als Grund nennt. */
const GRUND = {
  'unknown-host': ['nicht_erreichbar', 'meldungen.anbindung.den-rechner-gibt-es'],
  'no-answer': ['nicht_erreichbar', 'meldungen.anbindung.der-datenbank-server-ist'],
  password: ['anmeldung', 'meldungen.anbindung.das-passwort-fuer-den'],
  'not-allowed': ['anmeldung', 'meldungen.anbindung.der-benutzer-darf-sich'],
  'no-database': ['datenbank_fehlt', 'meldungen.anbindung.die-datenbank-gibt-es'],
  other: ['sonst', 'meldungen.anbindung.die-verbindung-ist-fehlgeschlagen'],
} as const satisfies Record<ConnectionProblem, readonly [art: Fehlerart, meldung: string]>;
type Ziel = Pick<Anbindung, 'host' | 'port' | 'datenbank' | 'benutzer'>;

function meldungZu(g: ReturnType<typeof explainError>, a: Ziel): { art: Fehlerart; text: string; technisch: string } {
  const [art, meldung] = GRUND[g.problem];
  const { host, port, datenbank, benutzer } = a;
  return { art, text: t(meldung, { host, port, datenbank, benutzer, wert: g.message }), technisch: g.technical };
}

/** Verständliche Meldung zu einem Verbindungsfehler. */
export const deute = (e: unknown, a: Ziel) => meldungZu(explainError(e), a);

/**
 * Benutzer, die Menschen sind (#2203): Dienstkonten der Pakete und Systemkonten wie „Automatisierung“ zählen nicht mit –
 * sonst nannte die Prüfung „18 Benutzer“, wo die Werkbank zwei zeigt. Ältere Datenbanken ohne Spalte `art` (vor #338)
 * kennen nur Personen.
 */
async function zaehlePersonen(sql: postgres.Sql): Promise<number> {
  const [{ mitArt }] = await sql`
    SELECT EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'benutzer' AND column_name = 'art') AS "mitArt"`;
  const [{ n }] = mitArt
    ? await sql`SELECT count(*)::int AS n FROM benutzer WHERE art = 'person'`
    : await sql`SELECT count(*)::int AS n FROM benutzer`;
  return Number(n);
}

const zumVerbinden = (a: Anbindung): ConnectionSettings => ({ ...alsVerbindung(a), password: passwortZumVerbinden(a) });

export async function pruefeAnbindung(a: Anbindung, oeffne?: OpenConnection): Promise<Pruefung> {
  const p = await checkConnection(
    zumVerbinden(a),
    async (sql) => {
      const [{ hat }] = await sql`SELECT to_regclass('public.benutzer') IS NOT NULL AS hat`;
      return { eingerichtet: !!hat, benutzer: hat ? await zaehlePersonen(sql) : 0 };
    },
    oeffne,
  );
  if (p.ok) return { ok: true, postgres: p.version, ...p.found };
  return { ok: false, ...meldungZu(p, a), ...(p.canCreate === undefined ? {} : { anlegenMoeglich: p.canCreate }) };
}

export async function legeDatenbankAn(a: Anbindung, oeffne?: OpenConnection) {
  if (!isDatabaseName(a.datenbank)) throw new Error('Der Name der Datenbank darf nur Buchstaben, Ziffern, _ und - enthalten.');
  await createDatabase(zumVerbinden(a), oeffne).catch((e: Error) => {
    throw new Error(`Die Datenbank ließ sich nicht anlegen: ${e.message}`);
  });
}

/* ---------- Werkbank: Anbindung ansehen und ändern ---------- */

/** Wie sich Ablago an PostgreSQL anmeldet (#1612); die Werkbank weist auf das abgekündigte MD5 hin. */
export type Anmeldeverfahren = 'md5' | 'scram' | 'ohne' | 'klartext' | 'andere';
const VERFAHREN: Record<AuthMethod, Anmeldeverfahren> = { md5: 'md5', scram: 'scram', none: 'ohne', plain: 'klartext', other: 'andere' };
async function anmeldeverfahren(a: Anbindung): Promise<Anmeldeverfahren | null> {
  const m = await authMethod(alsVerbindung(a));
  return m && VERFAHREN[m];
}

export interface AnbindungStand {
  anbindung: AnbindungAnsicht;
  datei: string;
  /** ABLAGO_DATABASE_URL: nicht gesetzt, gleich (überflüssig) oder abweichend (wird ignoriert). */
  umgebung: 'fehlt' | 'gleich' | 'abweichend';
  /** Die Datei wurde geändert und gilt erst nach einem Neustart. */
  neustartNoetig: boolean;
  /** dms-komplett (#208): PostgreSQL läuft im Container, das Start-Skript setzt ABLAGO_DATABASE_URL. */
  imContainer: boolean;
  /** dms-komplett (#943): /data/postgres liegt nicht auf einem eigenen Volume – die Datenbank ginge beim Update verloren. */
  ohneVolume: boolean;
  /** Wie sich Ablago gerade an PostgreSQL anmeldet (#1612); null, wenn PostgreSQL es nicht verrät. */
  anmeldung: Anmeldeverfahren | null;
}

/** Das Anmeldeverfahren ändert sich selten: zehn Minuten gemerkt, damit nicht jede Übersicht eine Verbindung öffnet. */
const VERFAHREN_MERKEN_MS = 10 * 60_000;

export class AnbindungVerwaltung {
  constructor(
    readonly ordner: string,
    private laufend: Anbindung,
    private umgebung: Anbindung | null,
    private neustartFn: () => void,
    private pruefer: (a: Anbindung) => Promise<Pruefung> = (a) => pruefeAnbindung(a),
    private ohneVolume = datenbankOhneVolume(process.env),
    private verfahrenFn: (a: Anbindung) => Promise<Anmeldeverfahren | null> = (a) => anmeldeverfahren(a),
  ) {}

  private verfahren: { zeit: number; wert: Promise<Anmeldeverfahren | null> } | null = null;
  /** Anmeldeverfahren der laufenden Verbindung (#1612), gemerkt. */
  private anmeldung(): Promise<Anmeldeverfahren | null> {
    if (!this.verfahren || Date.now() - this.verfahren.zeit > VERFAHREN_MERKEN_MS)
      this.verfahren = { zeit: Date.now(), wert: this.verfahrenFn(this.laufend).catch(() => null) };
    return this.verfahren.wert;
  }

  /**
   * Gespeicherte Anbindung (#1341): aus der Datei, nicht aus dem Speicher des Prozesses, der gespeichert hat – so zeigen
   * alle Prozesse (und weitere Server mit demselben Ordner) dasselbe „Neustart nötig“. Ohne (lesbare) Datei: die laufende.
   */
  private async gespeichert(): Promise<Anbindung> {
    return (await liesAnbindung(this.ordner).catch(() => null)) ?? this.laufend;
  }

  async stand(): Promise<AnbindungStand> {
    const gespeichert = await this.gespeichert();
    return {
      anbindung: ansicht(gespeichert)!,
      datei: join(this.ordner, ANBINDUNG_DATEI),
      umgebung: !this.umgebung ? 'fehlt' : gleicheVerbindung(this.umgebung, this.laufend) ? 'gleich' : 'abweichend',
      neustartNoetig: !gleicheVerbindung(gespeichert, this.laufend),
      imContainer: process.env.ABLAGO_VARIANTE === 'komplett',
      ohneVolume: this.ohneVolume,
      anmeldung: await this.anmeldung(),
    };
  }

  private async eingabe(x: unknown): Promise<Anbindung> {
    return anbindungAus(x, await this.gespeichert());
  }

  async pruefe(x: unknown): Promise<Pruefung> {
    return this.pruefer(await this.eingabe(x));
  }

  /** Erst testen, dann übernehmen; eine leere Datenbank nur mit ausdrücklicher Bestätigung. */
  async speichere(x: unknown, von: string): Promise<AnbindungStand & { pruefung: Pruefung }> {
    const a = await this.eingabe(x);
    const p = await this.pruefer(a);
    if (!p.ok) throw new Fachfehler(422, p.text, { pruefung: p });
    const leer = !p.eingerichtet || p.benutzer === 0;
    if (leer && (x as { leerBestaetigt?: unknown })?.leerBestaetigt !== true) {
      throw new Fachfehler(409, t('meldungen.anbindung.in-dieser-datenbank-gibt'), { pruefung: p, leer: true });
    }
    await schreibeAnbindung(this.ordner, { ...a, mandant: leer ? undefined : this.laufend.mandant });
    protokoll.modul('system').warn('Datenbank-Anbindung geändert – gilt nach dem Neustart', {
      von,
      host: a.host,
      port: a.port,
      datenbank: a.datenbank,
      benutzer: a.benutzer,
    });
    return { ...(await this.stand()), pruefung: p };
  }

  neustart(von: string) {
    protokoll.modul('system').warn('Neustart aus der Werkbank', { von });
    setTimeout(() => this.neustartFn(), 800).unref?.();
  }
}
