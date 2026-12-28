import { BUNDESLAENDER } from '../../../shared/src/feiertage';
import { istLand } from '../../../shared/src/laender';
import {
  beruflichBei,
  istFaehigkeit,
  istNutzung,
  istVerweis,
  liesPlanOrganisation,
  PAKET_ORGANISATION,
  type Nutzung,
  PLAN_VERBINDUNGEN,
  type DateiFehler,
  type Einrichtungsplan,
  type PlanDatenbank,
  type Planprobleme,
  type PlanDarf,
} from '../../../shared/src/einrichtungsplan';
import { pruefeAdresse } from '../einstellungen/betrieb';
import { liesEinrichtungsdatei, schreibeEinrichtungsdatei } from './einrichtungsdatei';
import type { Einstellungen } from '../einstellungen/einstellungen';
import type { Einrichtungscode } from './einrichtungscode';
import { Fachfehler } from '../grundlagen/fehler';
import { pruefeEmail, pruefeHinweis, pruefePasswortRegeln, type Konten } from '../konten';
import { PAKET_ID } from '../../../shared/src/kennungen';
import { schutzartAus } from '../../../shared/src/schutzart';
import { merkeRegionspaket } from '../pakete';
import { KI_ALLE, ZUORDNEN_ALLE, ZUORDNEN_EINSTELLUNG } from '../mappentypen';
import { leise, protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { liesMerkmale, MERKMALE_EINSTELLUNG } from '../../../shared/src/merkmale';
import { istVorlage, vorlageFuer } from '../../../shared/src/werkbankansicht';
import { DARF_EINSTELLUNG, DARF_VORGABE, istPaketeGrenze, istSelbstStufe, ueberHoechstwert } from '../../../shared/src/darf';

/**
 * Einrichtungsassistent (#119), sobald die Datenbank steht. Seit #804 sammelt der Assistent erst alles (Ablage,
 * Dein Konto, Pakete, Optionales) und legt nichts an; erst „Jetzt einrichten“ legt Ablage und das eigene Konto mit
 * „Gesamte Verwaltung“ an (mit Einrichtungscode) und führt danach – angemeldet und im Verwaltungsmodus – den Rest aus.
 * Seit #821 gibt es nur dieses eine Konto: kein Administrator und kein „erster Benutzer“ daneben. Der Stand der
 * Schritte nach dem Anlegen liegt in den Einstellungen („einrichtung“).
 *
 * Konfigurationsdatei (#806): Lesen, Prüfen und Schreiben nur mit gültigem Einrichtungscode und nur, solange Ablago
 * noch nicht eingerichtet ist (bzw. für „Gesamte Verwaltung“, solange der Assistent offen ist).
 */

const log = protokoll.modul('system');
export const SCHRITTE = ['schluessel', 'pakete', 'optional', 'fertig'] as const;
export type Schritt = (typeof SCHRITTE)[number];
export interface EinrichtungStand {
  offen: boolean;
  erledigt: Schritt[];
  uebersprungen: Schritt[];
  mandant: string | null;
}

export interface EinrichtungDeps {
  konten: Pick<Konten, 'einrichten' | 'einrichtungNoetig' | 'einrichtenAmPc'>;
  code: Einrichtungscode | null;
  einstellungen: Einstellungen;
  /** Name des Mandanten setzen (Tabelle haushalte) und lesen. */
  mandant: { name(): Promise<string | null>; umbenennen(name: string): Promise<void> };
  /** Schriftzug des Standard-Designs (#72). */
  schriftzug?: (text: string) => Promise<void>;
  /** Die Datenbank, mit der Ablago gerade verbunden ist (ohne Passwort) – für die Konfigurationsdatei (#806). */
  datenbank?: () => Omit<PlanDatenbank, 'passwort'> | null;
  /** Notfallblatt zum aktuellen Schlüssel heruntergeladen? Ohne geht „Einrichtung abschließen“ nicht (#804). */
  notfallblattAktuell?: () => Promise<boolean>;
  /** Nach „Einrichtung abschließen“ (#1509): Sicherung einschalten, erste Sicherung und Probe anstoßen. Scheitert nie nach außen. */
  nachAbschluss?: (von: string) => Promise<void>;
}

export const MANDANT_MAX = 30;
export const EINRICHTUNGSDATEI_NAME = 'ablago-einrichtung.yaml';

const text = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ja = (v: unknown) => v === true;

/** #1045: Die Antwort auf „Wofür nutzt du Ablago?“ bestimmt das Merkmal – ohne Antwort zählt es wie bisher (#1032). */
function nutzungAus(n: unknown, beruflich: unknown): { nutzung?: Nutzung; beruflich: boolean } {
  return istNutzung(n) ? { nutzung: n, beruflich: beruflichBei(n) } : { beruflich: ja(beruflich) };
}

/** Paketliste aus der Oberfläche: höchstens 100, nur gültige Kennungen und Automatisierungen mit ja/nein. */
function paketeAus(v: unknown): Einrichtungsplan['pakete'] {
  if (!Array.isArray(v)) return null;
  return v.slice(0, 100).flatMap((p) => {
    const q = (p ?? {}) as Record<string, unknown>;
    const id = text(q.id, 64);
    if (!PAKET_ID.test(id)) return [];
    const auto =
      q.automatisierungen && typeof q.automatisierungen === 'object'
        ? Object.entries(q.automatisierungen as Record<string, unknown>).filter(
            ([k, w]) => /^[a-z0-9][a-z0-9_-]{0,63}$/.test(k) && typeof w === 'boolean',
          )
        : [];
    return [{ id, beispiele: ja(q.beispiele), automatisierungen: Object.fromEntries(auto) as Record<string, boolean> }];
  });
}

/** Passwörter nur als Verweis; alles andere fällt weg. */
const verweis = (v: unknown) => (istVerweis(v) ? { passwort: v } : {});

/** Port aus der Eingabe, sonst der übliche. */
function portAus(v: unknown, standard: number): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 65535 ? n : standard;
}

/** E-Mail-Versand aus der Oberfläche; ohne Angaben null. */
function mailAus(v: unknown): Einrichtungsplan['optional']['mail'] {
  if (!v || typeof v !== 'object') return null;
  const m = v as Record<string, unknown>;
  const verbindung = PLAN_VERBINDUNGEN.find((x) => x === m.verbindung) ?? 'starttls';
  return {
    aktiv: m.aktiv !== false,
    host: text(m.host, 200),
    port: portAus(m.port, verbindung === 'ssl' ? 465 : 587),
    verbindung,
    benutzer: text(m.benutzer, 200),
    absender: text(m.absender, 200),
    selbstsigniert: ja(m.selbstsigniert),
    ...verweis(m.passwort),
  };
}

/** Ein Plan aus der Oberfläche (JSON) in fester Form; Unbekanntes fällt weg, Passwörter nur als Verweis. */
export function planAusEingabe(x: unknown): Einrichtungsplan {
  const o = (x ?? {}) as Record<string, unknown>;
  const db = o.datenbank as Record<string, unknown> | null | undefined;
  // Bis 0.192 hieß „Dein Konto“ (#821) im Plan „administrator“.
  const ko = (o.konto ?? o.administrator ?? {}) as Record<string, unknown>;
  const op = (o.optional ?? {}) as Record<string, unknown>;
  const { nutzung, beruflich } = nutzungAus(o.nutzung, op.beruflich);
  const organisation = liesPlanOrganisation(o.organisation);
  return {
    datenbank:
      db && typeof db === 'object'
        ? {
            host: text(db.host, 255),
            port: portAus(db.port, 5432),
            datenbank: text(db.datenbank, 63),
            benutzer: text(db.benutzer, 63),
            ...verweis(db.passwort),
          }
        : null,
    ablage: text(o.ablage, 100).replace(/\s+/g, ' '),
    konto: { name: text(ko.name, 100), email: text(ko.email, 254), ...verweis(ko.passwort), ...schutzartAus(ko) },
    pakete: paketeAus(o.pakete),
    ...(Array.isArray(o.faehigkeiten) ? { faehigkeiten: [...new Set(o.faehigkeiten.filter(istFaehigkeit))] } : {}),
    optional: {
      adresse: text(op.adresse) || null,
      ...(istLand(op.land) && op.land !== 'DE' ? { land: op.land } : {}),
      bundesland: typeof op.bundesland === 'string' && op.bundesland in BUNDESLAENDER ? op.bundesland : null,
      beispiele: ja(op.beispiele),
      ...(beruflich ? { beruflich: true } : {}),
      ...(ja(op.hilfeOnline) ? { hilfeOnline: true } : {}),
      mail: mailAus(op.mail),
    },
    ...(nutzung ? { nutzung } : {}),
    ...(organisation ? { organisation } : {}),
    // Stufe der Werkbank (#1319) und Was Ablago darf (#1562): nur bekannte Werte.
    ...(istVorlage(o.werkbank) ? { werkbank: o.werkbank } : {}),
    ...darfAus(o.darf),
  };
}

/** Was Ablago darf aus der Eingabe (#1562): nur bekannte Antworten; nichts davon = keine Angabe. */
function darfAus(x: unknown): { darf?: PlanDarf } {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const h = (o.hoechstens && typeof o.hoechstens === 'object' ? o.hoechstens : {}) as Record<string, unknown>;
  const hoechstens = {
    ...(istPaketeGrenze(h.pakete) ? { pakete: h.pakete } : {}),
    ...(istSelbstStufe(h.selbst) ? { selbst: h.selbst } : {}),
  };
  const darf: PlanDarf = {
    ...(istPaketeGrenze(o.pakete) ? { pakete: o.pakete } : {}),
    ...(istSelbstStufe(o.selbst) ? { selbst: o.selbst } : {}),
    ...(Object.keys(hoechstens).length ? { hoechstens } : {}),
  };
  return Object.keys(darf).length ? { darf } : {};
}

/** Was Ablago darf (#1566): nie über den Höchstwerten des Anbieters aus der Einrichtungsdatei. */
const darfProblem = (d: PlanDarf | undefined) =>
  d?.hoechstens && ueberHoechstwert(d.hoechstens, d) ? t('werkbank.darf.fehler.anbieter') : null;

/** Fehlermeldung einer Prüfung oder null. */
const meldung = (f: () => unknown): string | null => {
  try {
    f();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

/**
 * Gründe im Schritt „Dein Konto“ (#806). „Nur ein Passwort“ (#1963): die E-Mail-Adresse ist freiwillig, der
 * Kennworthinweis darf das Passwort nicht verraten.
 */
function kontoProbleme(konto: Einrichtungsplan['konto'], passwort: unknown): Array<string | null> {
  const leicht = konto.schutzart === 'passwort';
  const pw = typeof passwort === 'string' && passwort ? passwort : null;
  return [
    leicht && !konto.email ? null : meldung(() => pruefeEmail(konto.email)),
    pw ? meldung(() => pruefePasswortRegeln(pw)) : t('einrichtung.plan.passwort.fehlt'),
    leicht && pw ? meldung(() => pruefeHinweis(konto.hinweis, pw)) : null,
  ];
}

/** Name der Ablage: Pflicht, höchstens so lang, wie er in den Kopf passt. */
function mandantAus(v: unknown): string {
  const mandant = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (!mandant) throw new Fachfehler(422, t('meldungen.einrichtung.bitte-einen-namen-angeben'));
  if (mandant.length > MANDANT_MAX) throw new Fachfehler(422, t('meldungen.einrichtung.der-name-darf-hoechstens', { MANDANT_MAX }));
  return mandant;
}

export class Einrichtung {
  /**
   * Vor dem Anlegen der Ablage (#2270): Was der Assistent „Aus Sicherung wiederherstellen“ nur vorübergehend installiert
   * hat (ein Sicherungsziel zum Zurückholen), wieder entfernen – wer neu einrichtet, behält davon nichts. Scheitert nie.
   */
  vorEinrichten?: () => Promise<unknown>;

  constructor(private d: EinrichtungDeps) {}

  /** Solange niemand eingerichtet ist: Code nötig (falls ein Code bereitsteht). */
  async pruefeCode(code: unknown) {
    if (!(await this.d.konten.einrichtungNoetig())) throw new Fachfehler(409, t('meldungen.einrichtung.die-einrichtung-ist-bereits'));
    await this.d.code?.pruefeGeteilt(code);
  }
  /** Ausweis für diese Browser-Sitzung (#2265), wenn der Code nur dank des Zeitfensters entfällt; sonst nichts. */
  sitzungAusstellen(): { sitzung: string } | Record<string, never> {
    const sitzung = this.d.code?.sitzungAusstellen();
    return sitzung ? { sitzung } : {};
  }
  /** Verlangt der Assistent gerade einen Code? */
  codeNoetig() {
    return !!this.d.code?.aktiv && this.d.code.noetig;
  }

  /**
   * Zugang zu den Hilfen des Assistenten (Datei, Prüfung, Paketkatalog): vor der Einrichtung mit Code; danach nur mit
   * „Gesamte Verwaltung“, solange der Assistent offen ist (etwa „Ändern“, wenn beim Einrichten etwas nicht klappte).
   */
  async pruefeZugang(code: unknown, admin: boolean) {
    if (admin && !(await this.d.konten.einrichtungNoetig()) && (await this.stand()).offen) return;
    await this.pruefeCode(code);
  }

  /** Ablage und „Dein Konto“ (bei „Jetzt einrichten“, #804, #821); meldet die Person an. */
  async einrichten(e: Record<string, unknown>, code: unknown, info: { ip: string; geraet: string }) {
    await this.pruefeCode(code);
    const mandant = mandantAus(e.mandant);
    await this.vorEinrichten?.().catch(leise('vorübergehendes Sicherungsziel aufräumen', 'sicherung'));
    const r = await this.d.konten.einrichten(e, info);
    await this.richteAblageEin(mandant);
    await this.d.code?.entfernen();
    log.info('Einrichtung: Ablage und eigenes Konto mit „Gesamte Verwaltung“ angelegt', { mandant, email: r.benutzer.email });
    return r;
  }

  /**
   * Ablago am PC (#1960): beim ersten Start ohne Assistent-Schritt „Dein Konto“ – Ablage „Meine Ablage“ und Konto „Ich“
   * ohne Passwort. Die übrigen Schritte (Schlüssel, Pakete …) zeigt der Assistent danach wie sonst.
   */
  async einrichtenAmPc(mandant: string, name: string) {
    const benutzer = await this.d.konten.einrichtenAmPc(name);
    await this.richteAblageEin(mandant);
    log.info('Einrichtung am PC: Ablage und Konto mit „Gesamte Verwaltung“ angelegt', { mandant, konto: benutzer.name });
    return benutzer;
  }

  /** Am PC gibt es die Ablage schon: Der Assistent gibt ihr bei „Jetzt einrichten“ den gewählten Namen (#2484). */
  async benenneAmPc(name: unknown) {
    if (!(await this.stand()).offen) throw new Fachfehler(409, t('meldungen.einrichtung.die-einrichtung-ist-bereits'));
    await this.benenne(mandantAus(name));
  }

  private async benenne(mandant: string) {
    await this.d.mandant.umbenennen(mandant);
    try {
      await this.d.schriftzug?.(mandant);
    } catch (x) {
      log.warn('Schriftzug nicht gesetzt', { fehler: (x as Error).message });
    }
  }

  /** Was nach dem ersten Konto zu jeder neuen Ablage gehört: Name, Schriftzug, Stand des Assistenten und Vorgaben. */
  private async richteAblageEin(mandant: string) {
    await this.benenne(mandant);
    await this.d.einstellungen.schreibe('einrichtung', { offen: true, erledigt: [], uebersprungen: [] });
    // Neue Installationen bekommen die schlanke Werkbank (#281); bestehende behalten alles. Die Vorlage folgt dem
    // Merkmal „beruflich genutzt“ (#1032, #987): beruflich → Selbständig, sonst Einsteiger. „Jetzt einrichten“ setzt
    // danach die im Assistenten gewählte Stufe.
    await this.d.einstellungen.schreibe('werkbank_ansicht', {
      vorlage: vorlageFuer(liesMerkmale(await this.d.einstellungen.lies(MERKMALE_EINSTELLUNG))),
      ein: [],
      aus: [],
    });
    // Was Ablago darf (#1562): neue Installationen bekommen die Vorgabe; „Jetzt einrichten“ setzt danach die Antworten
    // aus dem Assistenten bzw. der Einrichtungsdatei. Bestehende leitet der Server beim ersten Lesen ab (pakete/darf.ts).
    await this.d.einstellungen.schreibe(DARF_EINSTELLUNG, { ...DARF_VORGABE, hoechstens: {}, herkunft: 'neu' });
    // Region Deutschland (#2333) wählt der Assistent vor; danach bietet die Übersicht das Paket nicht noch einmal an.
    await merkeRegionspaket(this.d.einstellungen, 'einrichtung');
    // Dienste im Netz (#1635): Eine Entscheidung reicht – neue Installationen geben alle Bereiche frei; einzelne nimmt
    // die Feinabstimmung unter „Was Ablago darf“ aus. Ob Pakete mit Netz überhaupt laufen, entscheidet Frage 1.
    await this.d.einstellungen.schreibe('ki_typen', KI_ALLE);
    // Post automatisch zuordnen (#1639): Auch hier entscheidet „Was Ablago darf“ für alle Mappentypen; am Mappentyp
    // nur die Ausnahme „Hier nie automatisch zuordnen“.
    await this.d.einstellungen.schreibe(ZUORDNEN_EINSTELLUNG, ZUORDNEN_ALLE);
  }

  async stand(): Promise<EinrichtungStand> {
    const g = (await this.d.einstellungen.lies('einrichtung')) as Partial<EinrichtungStand> | null;
    return { offen: !!g?.offen, erledigt: g?.erledigt ?? [], uebersprungen: g?.uebersprungen ?? [], mandant: await this.d.mandant.name() };
  }

  /** Einen Schritt als erledigt oder übersprungen merken; „fertig“ schließt den Assistenten – erst mit Notfallblatt. */
  async merke(schritt: unknown, uebersprungen: boolean, von: string): Promise<EinrichtungStand> {
    if (!SCHRITTE.includes(schritt as Schritt)) throw new Fachfehler(422, t('meldungen.einrichtung.unbekannter-schritt'));
    const x = schritt as Schritt;
    if (x === 'fertig' && this.d.notfallblattAktuell && !(await this.d.notfallblattAktuell()))
      throw new Fachfehler(409, t('einrichtung.abschluss.fehlt'));
    const s = await this.stand();
    const erledigt = uebersprungen ? s.erledigt.filter((y) => y !== x) : [...new Set([...s.erledigt, x])];
    const ueber = uebersprungen ? [...new Set([...s.uebersprungen, x])] : s.uebersprungen.filter((y) => y !== x);
    const offen = x !== 'fertig';
    await this.d.einstellungen.schreibe('einrichtung', { offen, erledigt, uebersprungen: ueber });
    log.info(offen ? `Einrichtung: Schritt „${x}“ ${uebersprungen ? 'übersprungen' : 'erledigt'}` : 'Einrichtungsassistent abgeschlossen', {
      von,
    });
    // #1509: erst nach dem Abschluss (also mit Notfallblatt) – und nur beim ersten Mal.
    if (!offen && s.offen)
      await this.d
        .nachAbschluss?.(von)
        .catch((e: unknown) => log.warn('Erste Sicherung nicht vorgemerkt', { fehler: (e as Error).message }));
    return { ...s, offen, erledigt, uebersprungen: ueber };
  }

  /**
   * Prüft einen gesammelten Plan, ohne etwas anzulegen (#804, #806): je Schritt, was nicht passt. Das Passwort für
   * „Dein Konto“ kommt nur zum Prüfen mit und wird nicht gespeichert; fehlt es, ist das ein Grund im Schritt. Gibt es das
   * Konto schon (am PC, #2484), fällt dieser Schritt weg (`mitKonto: false`).
   */
  pruefePlan(eingabe: unknown, geheim: { passwort?: unknown } = {}, mitKonto = true): Planprobleme {
    const p = planAusEingabe(eingabe);
    const probleme: Planprobleme = {};
    const dazu = (s: keyof Planprobleme, m: string | null) => {
      if (m) (probleme[s] ??= []).push(m);
    };
    dazu(
      'ablage',
      !p.ablage
        ? t('einrichtung.plan.ablage.fehlt')
        : p.ablage.length > MANDANT_MAX
          ? t('einrichtung.plan.ablage.lang', { max: MANDANT_MAX })
          : null,
    );
    if (mitKonto) for (const m of kontoProbleme(p.konto, geheim.passwort)) dazu('konto', m);
    dazu('optional', p.optional.adresse ? meldung(() => pruefeAdresse(p.optional.adresse)) : null);
    if (p.optional.mail?.aktiv && !p.optional.mail.host) dazu('optional', t('einrichtung.plan.mail.server'));
    dazu('darf', darfProblem(p.darf));
    // „Deine Organisation“ (#1045): nur bei beruflicher Nutzung, Name Pflicht, E-Mail gültig – und Paket Basis dabei.
    const o = p.organisation;
    if (o) {
      if (!p.optional.beruflich) dazu('nutzung', t('einrichtung.plan.organisation.privat'));
      dazu('nutzung', o.name ? null : t('einrichtung.plan.organisation.name'));
      dazu('nutzung', o.email ? meldung(() => pruefeEmail(o.email)) : null);
      if (!p.pakete?.some((x) => x.id === PAKET_ORGANISATION)) dazu('pakete', t('einrichtung.plan.organisation.basis'));
    }
    return probleme;
  }

  /** Konfigurationsdatei lesen (#806); dazu Hinweise, etwa wenn die Datei eine andere Datenbank nennt. */
  dateiLesen(text: unknown): { plan: Einrichtungsplan | null; fehler: DateiFehler[]; hinweise: string[] } {
    const r = liesEinrichtungsdatei(text);
    const hinweise: string[] = [...r.hinweise];
    const jetzt = this.d.datenbank?.();
    const db = r.plan?.datenbank;
    if (
      db &&
      jetzt &&
      (db.host !== jetzt.host || db.port !== jetzt.port || db.datenbank !== jetzt.datenbank || db.benutzer !== jetzt.benutzer)
    ) {
      hinweise.push(
        t('einrichtung.datei.hinweis.datenbank', {
          datei: `${db.benutzer}@${db.host}:${db.port}/${db.datenbank}`,
          jetzt: `${jetzt.benutzer}@${jetzt.host}:${jetzt.port}/${jetzt.datenbank}`,
        }),
      );
    }
    log.info(r.plan ? 'Einrichtung: Konfigurationsdatei geladen' : 'Einrichtung: Konfigurationsdatei abgelehnt', {
      fehler: r.fehler.length,
    });
    return { ...r, hinweise };
  }

  /** Konfigurationsdatei schreiben (#806): mit der verbundenen Datenbank, ohne Passwörter und ohne Schlüssel. */
  dateiSchreiben(eingabe: unknown): { text: string; name: string } {
    const p = planAusEingabe(eingabe);
    const jetzt = this.d.datenbank?.();
    if (jetzt) p.datenbank = { ...jetzt, ...(p.datenbank?.passwort ? { passwort: p.datenbank.passwort } : {}) };
    return { text: schreibeEinrichtungsdatei(p), name: EINRICHTUNGSDATEI_NAME };
  }
}
