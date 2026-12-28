import { EMAIL_PATTERN, reference, SetupFile, type SetupFileProblem, type SetupSchema } from '@basis-app/server/setup';
import { BUNDESLAENDER } from '../../../shared/src/feiertage';
import { HANDBUCH_BASIS } from '../../../shared/src/hilfe';
import { istLand } from '../../../shared/src/laender';
import {
  beruflichBei,
  EINRICHTUNG_FORMAT,
  FAEHIGKEITEN,
  istFaehigkeit,
  NUTZUNGEN,
  ORGANISATION_ANGABEN,
  ORGANISATION_MAX,
  PLAN_VERBINDUNGEN,
  type DateiFehler,
  type Einrichtungsplan,
  type Nutzung,
  type PlanMail,
  type PlanOrganisation,
} from '../../../shared/src/einrichtungsplan';
import { PAKET_ID } from '../../../shared/src/kennungen';
import { STUFEN, type Vorlage } from '../../../shared/src/werkbankansicht';
import { PAKETE_GRENZEN, SELBST_STUFEN, ueberHoechstwert, type Darf } from '../../../shared/src/darf';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { sprache } from '../../../shared/src/sprache';
import { EINRICHTUNGSDATEI_MAX as DATEI_MAX, KB } from '../grundlagen/grenzen';
import { HINWEIS_MAX, schutzartAus } from '../../../shared/src/schutzart';

/**
 * Einrichtung als Konfigurationsdatei (#806): YAML (JSON geht auch – gültiges JSON ist gültiges YAML), geprüft gegen
 * ein veröffentlichtes JSON Schema. Die Datei enthält keine Geheimnisse: Passwörter höchstens als Verweis auf eine
 * Umgebungsvariable, nie den Schlüssel. Speichern und Laden ergeben dieselbe Datei (Hin und Zurück).
 *
 * Lesen, Prüfen und Schreiben macht `SetupFile` aus basis-app (#2561); hier stehen Ablagos Felder, Plan und Worte.
 *
 * Seit #821 heißt der Abschnitt der Person, die einrichtet, `konto` („Dein Konto“). Dateien aus 0.191 und 0.192 mit
 * `administrator` lädt Ablago weiter (als `konto`); einen Abschnitt `erster-benutzer` übergeht es mit einem Hinweis –
 * weitere Personen lädt man nach der Einrichtung ein.
 */

export { DATEI_MAX };
export const SCHEMA_DATEI = `ablago-einrichtung-${EINRICHTUNG_FORMAT}.schema.json`;

const verweis = (wofuer: string): SetupSchema =>
  reference(
    `Nie das Passwort selbst: höchstens ein Verweis auf eine Umgebungsvariable, z. B. \${ABLAGO_${wofuer}}. Fehlt das Feld, fragt der Assistent das Passwort ab.`,
  );
const EMAIL: SetupSchema = { type: 'string', minLength: 3, maxLength: 254, pattern: EMAIL_PATTERN };

/** JSON Schema (2020-12) der Formatversion 1 – veröffentlicht im Administrator- und im Entwicklerhandbuch. */
const SCHEMA: SetupSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: `${HANDBUCH_BASIS}/admin/aktuell/einrichtungsdatei/${SCHEMA_DATEI}`,
  title: t('meldungen.einrichtungsdatei.einrichtung-von-ablago'),
  description: t('meldungen.einrichtungsdatei.was-der-einrichtungsassistent'),
  type: 'object',
  additionalProperties: false,
  required: ['ablago-einrichtung', 'ablage', 'konto'],
  properties: {
    'ablago-einrichtung': { const: EINRICHTUNG_FORMAT, description: t('meldungen.einrichtungsdatei.formatversion-dieser-datei') },
    datenbank: {
      type: 'object',
      additionalProperties: false,
      required: ['rechner', 'port', 'name', 'benutzer'],
      description: t('meldungen.einrichtungsdatei.verbindung-zu-postgresql-gilt'),
      properties: {
        rechner: { type: 'string', minLength: 1, maxLength: 255 },
        port: { type: 'integer', minimum: 1, maximum: 65535 },
        name: { type: 'string', minLength: 1, maxLength: 63 },
        benutzer: { type: 'string', minLength: 1, maxLength: 63 },
        passwort: verweis('DB_PASSWORT'),
      },
    },
    ablage: { type: 'string', minLength: 1, maxLength: 30, description: t('meldungen.einrichtungsdatei.name-der-ablage-z') },
    konto: {
      type: 'object',
      additionalProperties: false,
      description: t('meldungen.einrichtungsdatei.dein-konto-die-person'),
      properties: {
        name: { type: 'string', maxLength: 100 },
        email: EMAIL,
        passwort: verweis('KONTO_PASSWORT'),
        // „Nur ein Passwort“ (#1963): dann ist die E-Mail-Adresse freiwillig; sonst verlangt sie die Prüfung des Plans.
        schutzart: { enum: ['voll', 'passwort'], description: t('meldungen.einrichtungsdatei.schutzart') },
        hinweis: { type: 'string', maxLength: HINWEIS_MAX, description: t('meldungen.einrichtungsdatei.hinweis') },
      },
      // Ohne „Nur ein Passwort“ bleibt die E-Mail-Adresse Pflicht.
      if: { type: 'object', additionalProperties: true, required: ['schutzart'], properties: { schutzart: { const: 'passwort' } } },
      else: { type: 'object', required: ['email'] },
    },
    // „Wofür nutzt du Ablago?“ (#1045) und „Deine Organisation“ – nur der Name ist Pflicht.
    nutzung: { enum: NUTZUNGEN, description: t('meldungen.einrichtungsdatei.nutzung') },
    organisation: {
      type: 'object',
      additionalProperties: false,
      required: ['name'],
      description: t('meldungen.einrichtungsdatei.organisation'),
      properties: {
        name: { type: 'string', minLength: 1, maxLength: ORGANISATION_MAX.name },
        strasse: { type: 'string', maxLength: ORGANISATION_MAX.strasse },
        hausnummer: { type: 'string', maxLength: ORGANISATION_MAX.hausnummer },
        plz: { type: 'string', maxLength: ORGANISATION_MAX.plz },
        ort: { type: 'string', maxLength: ORGANISATION_MAX.ort },
        email: { ...EMAIL, maxLength: ORGANISATION_MAX.email },
        telefon: { type: 'string', maxLength: ORGANISATION_MAX.telefon },
      },
    },
    // Stufe der Werkbank (#1319): Fehlt sie, gilt die Vorgabe zur Nutzung.
    werkbank: { enum: STUFEN, description: t('meldungen.einrichtungsdatei.werkbank') },
    // Was Ablago darf (#1562): beide Antworten; Höchstwerte legt ein Anbieter fest, der Server setzt sie durch.
    darf: {
      type: 'object',
      additionalProperties: false,
      description: t('meldungen.einrichtungsdatei.darf'),
      properties: {
        pakete: { enum: PAKETE_GRENZEN },
        selbst: { enum: SELBST_STUFEN },
        hoechstens: {
          type: 'object',
          additionalProperties: false,
          description: t('meldungen.einrichtungsdatei.darf.hoechstens'),
          properties: { pakete: { enum: PAKETE_GRENZEN }, selbst: { enum: SELBST_STUFEN } },
        },
      },
    },
    // Was Ablago im Hintergrund kann (#2635), statt einer eigenen Paketliste.
    faehigkeiten: {
      type: 'array',
      maxItems: FAEHIGKEITEN.length,
      description: t('meldungen.einrichtungsdatei.faehigkeiten'),
      items: { enum: FAEHIGKEITEN },
    },
    pakete: {
      type: 'array',
      maxItems: 100,
      description: t('meldungen.einrichtungsdatei.pakete-aus-dem-offiziellen'),
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id'],
        properties: {
          // Paket-Id wie im Manifest (#1084, kennungen.ts) – bis 0.x stand hier ein Muster ohne „_“.
          id: { type: 'string', minLength: 2, maxLength: 64, pattern: PAKET_ID.source },
          beispiele: { type: 'boolean', description: t('meldungen.einrichtungsdatei.beispiel-mappen-des-pakets') },
          automatisierungen: {
            type: 'object',
            description: t('meldungen.einrichtungsdatei.mitgelieferte-automatisierungen'),
            propertyNames: { pattern: '^[a-z0-9][a-z0-9_-]*$', maxLength: 64 },
            additionalProperties: { type: 'boolean' },
          },
        },
      },
    },
    optionales: {
      type: 'object',
      additionalProperties: false,
      properties: {
        adresse: {
          type: 'string',
          minLength: 1,
          maxLength: 300,
          pattern: '^https?://',
          description: t('meldungen.einrichtungsdatei.adresse-von-ablago-fuer'),
        },
        land: { type: 'string', pattern: '^[A-Z]{2}$', description: t('meldungen.einrichtungsdatei.land') },
        bundesland: { enum: Object.keys(BUNDESLAENDER), description: t('meldungen.einrichtungsdatei.fuer-die-feiertage-werkbank') },
        beispiele: { type: 'boolean', description: t('meldungen.einrichtungsdatei.beispiel-mappentypen-laden') },
        beruflich: { type: 'boolean', description: t('meldungen.einrichtungsdatei.beruflich') },
        'hilfe-online': { type: 'boolean', description: t('meldungen.einrichtungsdatei.hilfe-online') },
        'e-mail': {
          type: 'object',
          additionalProperties: false,
          required: ['server'],
          properties: {
            aktiv: { type: 'boolean' },
            server: { type: 'string', minLength: 1, maxLength: 200 },
            port: { type: 'integer', minimum: 1, maximum: 65535 },
            verbindung: { enum: PLAN_VERBINDUNGEN },
            benutzer: { type: 'string', maxLength: 200 },
            absender: { type: 'string', maxLength: 200 },
            selbstsigniert: { type: 'boolean' },
            passwort: verweis('MAIL_PASSWORT'),
          },
        },
      },
    },
  },
};

/* ---------- Datei ⇄ Plan ---------- */

type Roh = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** „Deine Organisation“ aus der Datei: fehlende Angaben leer. */
const organisationAus = (x: Roh): PlanOrganisation =>
  Object.fromEntries(ORGANISATION_ANGABEN.map((k) => [k, str(x[k]).trim()])) as unknown as PlanOrganisation;

/** E-Mail-Versand aus `optionales.e-mail`; ohne Port der übliche zur Verbindung. */
const mailAus = (m: Roh | undefined): PlanMail | null =>
  m
    ? {
        aktiv: m.aktiv !== false,
        host: str(m.server),
        port: typeof m.port === 'number' ? m.port : m.verbindung === 'ssl' ? 465 : m.verbindung === 'keine' ? 25 : 587,
        verbindung: (m.verbindung as PlanMail['verbindung']) ?? 'starttls',
        benutzer: str(m.benutzer),
        absender: str(m.absender),
        selbstsigniert: m.selbstsigniert === true,
        ...(typeof m.passwort === 'string' ? { passwort: m.passwort } : {}),
      }
    : null;

function planAus(o: Roh): Einrichtungsplan {
  const db = o.datenbank as Roh | undefined;
  const konto = o.konto as Roh;
  const opt = (o.optionales ?? {}) as Roh;
  const mail = mailAus(opt['e-mail'] as Roh | undefined);
  // #1045: Mit `nutzung` folgt das Merkmal der Antwort; ältere Dateien setzen es mit `optionales.beruflich` direkt.
  const nutzung = o.nutzung as Nutzung | undefined;
  const beruflich = nutzung ? beruflichBei(nutzung) : opt.beruflich === true;
  return {
    datenbank: db
      ? {
          host: str(db.rechner),
          port: db.port as number,
          datenbank: str(db.name),
          benutzer: str(db.benutzer),
          ...(typeof db.passwort === 'string' ? { passwort: db.passwort } : {}),
        }
      : null,
    ablage: str(o.ablage).replace(/\s+/g, ' ').trim(),
    konto: {
      name: str(konto.name),
      email: str(konto.email),
      ...(typeof konto.passwort === 'string' ? { passwort: konto.passwort } : {}),
      ...schutzartAus(konto),
    },
    pakete: Array.isArray(o.pakete)
      ? (o.pakete as Roh[]).map((p) => ({
          id: str(p.id),
          beispiele: p.beispiele === true,
          automatisierungen: { ...((p.automatisierungen ?? {}) as Record<string, boolean>) },
        }))
      : null,
    ...(Array.isArray(o.faehigkeiten) ? { faehigkeiten: [...new Set(o.faehigkeiten.filter(istFaehigkeit))] } : {}),
    optional: {
      adresse: typeof opt.adresse === 'string' ? opt.adresse : null,
      ...(istLand(opt.land) && opt.land !== 'DE' ? { land: opt.land } : {}),
      bundesland: typeof opt.bundesland === 'string' ? opt.bundesland : null,
      beispiele: opt.beispiele === true,
      mail,
      ...(beruflich ? { beruflich: true } : {}),
      ...(opt['hilfe-online'] === true ? { hilfeOnline: true } : {}),
    },
    ...(nutzung ? { nutzung } : {}),
    ...(o.organisation ? { organisation: organisationAus(o.organisation as Roh) } : {}),
    ...(o.werkbank ? { werkbank: o.werkbank as Vorlage } : {}),
    ...(o.darf ? { darf: o.darf as NonNullable<Einrichtungsplan['darf']> } : {}),
  };
}

/**
 * Was das Schema allein nicht prüfen kann (#1045): `optionales.beruflich` neben `nutzung` muss zur Antwort passen, und
 * eine eigene Organisation gibt es nur bei beruflicher Nutzung.
 */
function widersprueche(o: Roh): SetupFileProblem[] {
  const aus: SetupFileProblem[] = [];
  const nutzung = o.nutzung as Nutzung | undefined;
  const opt = (o.optionales ?? {}) as Roh;
  if (nutzung && typeof opt.beruflich === 'boolean' && opt.beruflich !== beruflichBei(nutzung))
    aus.push({ path: ['optionales', 'beruflich'], text: t('einrichtung.datei.fehler.beruflich', { nutzung }) });
  const beruflich = nutzung ? beruflichBei(nutzung) : opt.beruflich === true;
  if (o.organisation && !beruflich) aus.push({ path: ['organisation'], text: t('einrichtung.datei.fehler.organisation'), at: 'name' });
  if (o.faehigkeiten && o.pakete) aus.push({ path: ['faehigkeiten'], text: t('einrichtung.datei.fehler.faehigkeiten') });
  // Was Ablago darf (#1562): keine Antwort über dem Höchstwert des Anbieters.
  const darf = (o.darf ?? {}) as Partial<Darf> & { hoechstens?: Partial<Darf> };
  for (const k of ['pakete', 'selbst'] as const)
    if (darf.hoechstens && ueberHoechstwert(darf.hoechstens, { [k]: darf[k] }))
      aus.push({ path: ['darf', k], text: t('einrichtung.datei.fehler.darf') });
  return aus;
}

/**
 * Ältere Dateien (0.191, 0.192): `administrator` gilt als `konto` (Fehler nennen den Namen aus der Datei),
 * `erster-benutzer` fällt mit Hinweis weg. Entfällt mit Ablago 1.0.0 (uebergaenge.ts, #902).
 */
function aelter(o: Roh): { file: Roh; renamed: Roh; notes: string[] } {
  const notes: string[] = [];
  const renamed: Roh = {};
  if (!('konto' in o) && 'administrator' in o) {
    o.konto = o.administrator;
    delete o.administrator;
    renamed.konto = 'administrator';
  }
  if ('erster-benutzer' in o) {
    const e = o['erster-benutzer'] as Roh | null;
    const wer = e && typeof e === 'object' ? str(e.name) || str(e.email) : '';
    notes.push(t('einrichtung.datei.hinweis.benutzer', { wer: wer || '–' }));
    delete o['erster-benutzer'];
  }
  return { file: o, renamed, notes };
}

/** Stufe der Werkbank (#1319) und Was Ablago darf (#1562) für die Datei: nur, was gesetzt ist. */
function werkbankUndDarf(plan: Einrichtungsplan): Roh {
  const o: Roh = {};
  if (plan.werkbank) o.werkbank = plan.werkbank;
  const d = plan.darf;
  if (!d || !Object.keys(d).length) return o;
  o.darf = {
    ...(d.pakete ? { pakete: d.pakete } : {}),
    ...(d.selbst ? { selbst: d.selbst } : {}),
    ...(d.hoechstens && Object.keys(d.hoechstens).length ? { hoechstens: { ...d.hoechstens } } : {}),
  };
  return o;
}

/** Der Plan als Felder der Datei, in ihrer Reihenfolge. */
function felderAus(plan: Einrichtungsplan): Roh {
  const o: Roh = { 'ablago-einrichtung': EINRICHTUNG_FORMAT };
  if (plan.datenbank) {
    const d = plan.datenbank;
    o.datenbank = {
      rechner: d.host,
      port: d.port,
      name: d.datenbank,
      benutzer: d.benutzer,
      ...(d.passwort ? { passwort: d.passwort } : {}),
    };
  }
  o.ablage = plan.ablage;
  // Nur, was ausgefüllt ist; Schutzart und Kennworthinweis (#1963) ebenso.
  o.konto = Object.fromEntries(
    (['name', 'email', 'passwort', 'schutzart', 'hinweis'] as const).filter((k) => plan.konto[k]).map((k) => [k, plan.konto[k]]),
  );
  if (plan.nutzung) o.nutzung = plan.nutzung;
  Object.assign(o, werkbankUndDarf(plan));
  // Nur, was ausgefüllt ist; der Name immer (Pflicht).
  if (plan.organisation)
    o.organisation = Object.fromEntries(
      ORGANISATION_ANGABEN.filter((k) => k === 'name' || plan.organisation![k]).map((k) => [k, plan.organisation![k]]),
    );
  if (plan.faehigkeiten) o.faehigkeiten = [...plan.faehigkeiten];
  if (plan.pakete) {
    o.pakete = plan.pakete.map((p) => ({
      id: p.id,
      ...(p.beispiele ? { beispiele: true } : {}),
      ...(Object.keys(p.automatisierungen).length
        ? { automatisierungen: Object.fromEntries(Object.entries(p.automatisierungen).sort(([a], [b]) => a.localeCompare(b))) }
        : {}),
    }));
  }
  const opt: Roh = {};
  if (plan.optional.adresse) opt.adresse = plan.optional.adresse;
  // Land (#2446): nur ein anderes als Deutschland – das ist die Vorgabe.
  if (plan.optional.land) opt.land = plan.optional.land;
  if (plan.optional.bundesland) opt.bundesland = plan.optional.bundesland;
  opt.beispiele = plan.optional.beispiele;
  // Merkmal der Ablage (#1032): nur, wenn an – Vorgabe ist nein. Mit `nutzung` (#1045) steht es dort.
  if (plan.optional.beruflich && !plan.nutzung) opt.beruflich = true;
  // „Hilfe online öffnen“ (#1783): nur, wenn an – Vorgabe ist aus.
  if (plan.optional.hilfeOnline) opt['hilfe-online'] = true;
  const m = plan.optional.mail;
  if (m)
    opt['e-mail'] = {
      aktiv: m.aktiv,
      server: m.host,
      port: m.port,
      verbindung: m.verbindung,
      benutzer: m.benutzer,
      absender: m.absender,
      selbstsigniert: m.selbstsigniert,
      ...(m.passwort ? { passwort: m.passwort } : {}),
    };
  o.optionales = opt;
  return o;
}

const dateiSprache = () => (sprache().startsWith('de') ? 'de' : 'en');

const DATEI = new SetupFile<Einrichtungsplan>({
  app: 'Ablago',
  schema: SCHEMA,
  maxBytes: DATEI_MAX,
  referenceExample: '${ABLAGO_KONTO_PASSWORT}',
  toPlan: planAus,
  toFile: felderAus,
  problems: widersprueche,
  upgrade: aelter,
  wording: () => ({ 'error.const': t('einrichtung.datei.fehler.version', { version: EINRICHTUNG_FORMAT }) }),
  comments: () => ({
    head: [
      t('einrichtung.datei.kommentar.kopf'),
      t('einrichtung.datei.kommentar.geheim'),
      t('einrichtung.datei.kommentar.schema', { url: SCHEMA.$id! }),
    ],
    fields: {
      datenbank: t('einrichtung.datei.kommentar.datenbank'),
      ablage: t('einrichtung.datei.kommentar.ablage'),
      konto: t('einrichtung.datei.kommentar.konto'),
      nutzung: t('einrichtung.datei.kommentar.nutzung'),
      organisation: t('einrichtung.datei.kommentar.organisation'),
      werkbank: t('einrichtung.datei.kommentar.werkbank'),
      darf: t('einrichtung.datei.kommentar.darf'),
      faehigkeiten: t('einrichtung.datei.kommentar.faehigkeiten'),
      pakete: t('einrichtung.datei.kommentar.pakete'),
      optionales: t('einrichtung.datei.kommentar.optionales'),
      // Wer die Datei weitergibt, sieht am Schalter, was er bedeutet – mit dem Satz zur IP-Adresse aus der Werkbank.
      'optionales.hilfe-online': t('einrichtung.datei.kommentar.hilfe-online'),
    },
  }),
});

/** Liest eine Konfigurationsdatei; bei Fehlern kein Plan, sondern die Fehler mit Zeile und Feld. */
export function liesEinrichtungsdatei(text: unknown): { plan: Einrichtungsplan | null; fehler: DateiFehler[]; hinweise: string[] } {
  if (typeof text === 'string' && Buffer.byteLength(text) > DATEI_MAX)
    throw new Fachfehler(413, t('einrichtung.datei.fehler.gross', { kb: DATEI_MAX / KB }));
  const r = DATEI.read(text, dateiSprache());
  return { plan: r.plan, fehler: r.errors.map((f) => ({ zeile: f.line, feld: f.field, text: f.text })), hinweise: r.notes };
}

/** Schreibt einen Plan als YAML – mit kurzen Kommentaren, ohne Passwörter und ohne Schlüssel. */
export const schreibeEinrichtungsdatei = (plan: Einrichtungsplan): string => DATEI.write(plan, dateiSprache());

/** Das veröffentlichte Schema als Datei (Handbücher). */
export const schemaText = () => DATEI.schemaText();
