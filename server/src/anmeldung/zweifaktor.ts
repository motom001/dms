import {
  base32,
  checkSecondFactor,
  fromBase32,
  hashRecoveryCode,
  matchStep,
  newRecoveryCodes,
  otpauthUri,
  type RequirementGroup,
  RoleRequirement,
} from '@basis-app/server/sign-in';
import { randomBytes } from 'node:crypto';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import type { Rolle } from '../../../shared/src/model';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { speicherKurzzustand, type Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';

/**
 * Zwei-Faktor-Anmeldung (#242): TOTP (Authenticator-App, RFC 6238) und Wiederherstellungscodes.
 * Die Regeln (Codes, Zeitschritte, Pflicht je Rolle) kommen aus basis-app; hier liegt, wo Ablago alles speichert.
 * Das Geheimnis liegt verschlüsselt mit dem Schlüssel des DMS in den Einstellungen – damit auch in
 * der Sicherung, und ein Schlüsselwechsel schlüsselt es mit um. Wiederherstellungscodes nur als Prüfwert.
 */

export { base32, fromBase32 as ausBase32, totp } from '@basis-app/server/sign-in';

/** Jeder Eintrag mit der Kennzeichnung „Sicherheit“ (#2317). */
const log = protokoll.sicherheit('konto');

interface Gespeichert {
  geheimnis: string;
  seit: string;
  letzterSchritt: number;
  codes: string[];
}
export interface ZweifaktorStatus {
  aktiv: boolean;
  seit: string | null;
  codesUebrig: number;
}
export type Pflicht = Record<Rolle, boolean>;

/** Für die Pflicht zählt das Verwaltungsrecht (#818): Pflicht „admin“ gilt für alle, die verwalten dürfen. */
export type PflichtPerson = { id: string; verwaltung?: string[]; art?: string };
export const pflichtRolle = (b: PflichtPerson): Rolle => (darfVerwalten(b) ? 'admin' : 'mitglied');

const GRUPPE: Record<Rolle, RequirementGroup> = { admin: 'admin', mitglied: 'person' };
const LAGE = { ok: 'ok', pending: 'ausstehend', missing: 'fehlt' } as const;

/**
 * Eine Anmeldeart je Rolle vorschreiben (#242, #416, seit #811 auch für Passkeys): Schalter je Rolle unter `schluessel`,
 * seit wann je Rolle unter `<schluessel>_seit`. Die Pflicht gilt erst für Sitzungen, die nach dem Einschalten beginnen.
 */
export class RollenPflicht {
  private regel: RoleRequirement;

  constructor(
    private speicher: Einstellungen,
    private schluessel: string,
    private logText: string,
    jetzt: () => number = Date.now,
  ) {
    this.regel = new RoleRequirement(
      {
        required: async () => {
          const { admin, mitglied } = await this.pflicht();
          return { admin, person: mitglied };
        },
        since: async () => {
          const s = await this.seit();
          return { ...(s.admin && { admin: Date.parse(s.admin) }), ...(s.mitglied && { person: Date.parse(s.mitglied) }) };
        },
        save: async (pflicht, seit) => {
          const iso = (ms: number) => new Date(ms).toISOString();
          await this.speicher.schreibe(`${this.schluessel}_seit`, {
            ...(seit.admin !== undefined && { admin: iso(seit.admin) }),
            ...(seit.person !== undefined && { mitglied: iso(seit.person) }),
          });
          await this.speicher.schreibe(this.schluessel, { admin: pflicht.admin, mitglied: pflicht.person } satisfies Pflicht);
        },
      },
      jetzt,
    );
  }

  async pflicht(): Promise<Pflicht> {
    return { admin: false, mitglied: false, ...(((await this.speicher.lies(this.schluessel)) as Partial<Pflicht> | null) ?? {}) };
  }
  /** Seit wann die Pflicht je Rolle gilt (#416); fehlt der Zeitpunkt (eingeschaltet vor 0.91.1), gilt sie für alle Sitzungen. */
  private async seit(): Promise<Partial<Record<Rolle, string>>> {
    return ((await this.speicher.lies(`${this.schluessel}_seit`)) as Partial<Record<Rolle, string>> | null) ?? {};
  }
  async setze(x: unknown, von: string): Promise<Pflicht> {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    // #416: Die Pflicht gilt erst für Sitzungen, die nach dem Einschalten beginnen – laufende arbeiten weiter.
    const { after } = await this.regel.set({
      ...(o.admin !== undefined && { admin: o.admin === true }),
      ...(o.mitglied !== undefined && { person: o.mitglied === true }),
    });
    const neu: Pflicht = { admin: after.admin, mitglied: after.person };
    log.info(this.logText, { von, ...neu });
    return neu;
  }
  /** 'fehlt', 'ausstehend' oder 'ok' – siehe `Zweifaktor.lage`; `eingerichtet` fragt erst, wenn die Pflicht gilt. */
  async lage(
    b: PflichtPerson,
    sitzungSeit: Date | undefined,
    eingerichtet: () => Promise<boolean>,
  ): Promise<'ok' | 'ausstehend' | 'fehlt'> {
    const lage = await this.regel.state(GRUPPE[pflichtRolle(b)], sitzungSeit?.getTime(), eingerichtet);
    return LAGE[lage];
  }
}

/** Entwurf beim Einrichten (#744: im Kurzzustand, das Geheimnis mit dem Schlüssel des DMS verschlüsselt). */
const ENTWURF = 'zweifaktor-entwurf';
const ENTWURF_MS = 10 * 60_000;

export class Zweifaktor {
  private zustand: Kurzzustand;

  constructor(
    private speicher: Einstellungen,
    private verschluessele: (k: string) => string,
    private entschluessele: (w: string) => string | null,
    private jetzt: () => number = Date.now,
    zustand?: Kurzzustand,
  ) {
    this.zustand = zustand ?? speicherKurzzustand(jetzt);
    this.vorschrift = new RollenPflicht(speicher, 'zweifaktor_pflicht', 'Pflicht zur Zwei-Faktor-Anmeldung geändert', jetzt);
  }

  private async lies(id: string) {
    return (await this.speicher.lies(`zweifaktor_${id}`)) as Gespeichert | null;
  }
  private async schreibe(id: string, g: Gespeichert | null) {
    await this.speicher.schreibe(`zweifaktor_${id}`, g);
  }
  /**
   * Nur schreiben, wenn noch `alt` gespeichert ist (#744): Derselbe Code bzw. Wiederherstellungscode gilt so auch bei
   * gleichzeitigen Anmeldungen in mehreren Prozessen nur einmal. Ohne `tausche` (Speicher im Arbeitsspeicher) wie bisher.
   */
  private async ersetze(id: string, alt: Gespeichert, neu: Gespeichert): Promise<boolean> {
    if (this.speicher.tausche) return this.speicher.tausche(`zweifaktor_${id}`, alt, neu);
    await this.schreibe(id, neu);
    return true;
  }

  /** Eingerichtet? Je Anfrage aus der Datenbank (#744: kein Zwischenspeicher, sonst sähe ein zweiter Prozess es zu spät). */
  async aktiv(id: string): Promise<boolean> {
    return !!(await this.lies(id));
  }

  async status(id: string): Promise<ZweifaktorStatus> {
    const g = await this.lies(id);
    return { aktiv: !!g, seit: g?.seit ?? null, codesUebrig: g?.codes.filter(Boolean).length ?? 0 };
  }

  /** Pflicht je Rolle (#242, #416); dieselbe Logik nutzt die Passkey-Pflicht (#811). */
  readonly vorschrift: RollenPflicht;
  async pflicht(): Promise<Pflicht> {
    return this.vorschrift.pflicht();
  }
  async setzePflicht(x: unknown, von: string): Promise<Pflicht> {
    return this.vorschrift.setze(x, von);
  }
  /**
   * Muss dieser Benutzer die Zwei-Faktor-Anmeldung noch einrichten?
   * - 'fehlt': ja, und diese Sitzung begann nach dem Einschalten der Pflicht – erst einrichten (#242).
   * - 'ausstehend': ja, aber die Sitzung lief schon vorher – weiterarbeiten, mit Hinweis (#416).
   * - 'ok': nein.
   * Ohne Sitzungsbeginn (z. B. reine Prüfung) zählt jede Pflicht als 'fehlt'.
   */
  async lage(b: PflichtPerson, sitzungSeit?: Date): Promise<'ok' | 'ausstehend' | 'fehlt'> {
    return this.vorschrift.lage(b, sitzungSeit, () => this.erfuellt(b.id));
  }
  /**
   * Erfüllt diese Person die Pflicht? Mit Code-App – oder (Entscheidung 11.11.2026, #811) mit einem Passkey, der hier
   * gilt: `alternative` verbindet `Konten` mit den Passkeys.
   */
  alternative: ((id: string) => Promise<boolean>) | null = null;
  async erfuellt(id: string): Promise<boolean> {
    return (await this.aktiv(id)) || (!!this.alternative && (await this.alternative(id)));
  }
  /** Gilt die Pflicht für die Rolle dieser Person (unabhängig davon, ob sie erfüllt ist)? */
  async pflichtFuer(b: PflichtPerson): Promise<boolean> {
    return (await this.pflicht())[pflichtRolle(b)];
  }
  async fehlt(b: PflichtPerson, sitzungSeit?: Date): Promise<boolean> {
    return (await this.lage(b, sitzungSeit)) === 'fehlt';
  }

  /** Einrichten, Schritt 1: neues Geheimnis (noch nicht gespeichert) und Adresse für den QR-Code. */
  async beginne(b: { id: string; email: string }, aussteller = 'Ablago') {
    const geheimnis = randomBytes(20);
    const uri = otpauthUri(geheimnis, aussteller, b.email);
    const g = base32(geheimnis);
    await this.zustand.setze(ENTWURF, b.id, this.verschluessele(g), this.jetzt() + ENTWURF_MS);
    return { geheimnis: g.replace(/(.{4})/g, '$1 ').trim(), uri };
  }

  /** Einrichten, Schritt 2: Code aus der App bestätigt das Geheimnis; liefert die Wiederherstellungscodes (einmalig). */
  async bestaetige(id: string, code: unknown, von: string): Promise<string[]> {
    const neu = () => new Fachfehler(409, t('meldungen.zweifaktor.bitte-die-einrichtung-neu'));
    const e = await this.zustand.lies(ENTWURF, id);
    const klar = typeof e?.wert === 'string' ? this.entschluessele(e.wert) : null;
    if (!klar) throw neu();
    const schritt = matchStep(fromBase32(klar), String(code ?? ''), this.jetzt(), null);
    if (schritt === null) throw new Fachfehler(422, t('meldungen.zweifaktor.der-code-stimmt-nicht'));
    // Einmal einlösbar: Zwei gleichzeitige Bestätigungen legen nicht zweimal Wiederherstellungscodes an.
    if (!(await this.zustand.nimm(ENTWURF, id))) throw neu();
    const codes = newRecoveryCodes();
    await this.schreibe(id, {
      geheimnis: this.verschluessele(klar),
      seit: new Date(this.jetzt()).toISOString(),
      letzterSchritt: schritt,
      codes: codes.map(hashRecoveryCode),
    });
    log.info('Zwei-Faktor-Anmeldung eingerichtet', { benutzer: id, von });
    return codes;
  }

  /** Code bei der Anmeldung: TOTP oder Wiederherstellungscode (wird verbraucht). */
  async pruefe(id: string, code: unknown): Promise<'totp' | 'wiederherstellung' | null> {
    const g = await this.lies(id);
    if (!g) return null;
    const klar = this.entschluessele(g.geheimnis);
    const wie = await checkSecondFactor(
      {
        secret: klar ? fromBase32(klar) : null,
        lastStep: g.letzterSchritt,
        useStep: (schritt) => this.ersetze(id, g, { ...g, letzterSchritt: schritt }),
        useRecoveryCode: async (h) => {
          const codes = g.codes.map((x) => (x === h ? '' : x));
          if (!g.codes.includes(h) || !(await this.ersetze(id, g, { ...g, codes }))) return false;
          log.warn('Mit Wiederherstellungscode angemeldet', { benutzer: id, uebrig: codes.filter(Boolean).length });
          return true;
        },
      },
      String(code ?? ''),
      this.jetzt(),
    );
    return wie === 'recovery' ? 'wiederherstellung' : wie;
  }

  async neueCodes(id: string, von: string): Promise<string[]> {
    const g = await this.lies(id);
    if (!g) throw new Fachfehler(409, t('meldungen.zweifaktor.die-zwei-faktor-anmeldung'));
    const codes = newRecoveryCodes();
    await this.schreibe(id, { ...g, codes: codes.map(hashRecoveryCode) });
    log.info('Neue Wiederherstellungscodes', { benutzer: id, von });
    return codes;
  }

  async entferne(id: string, von: string) {
    if (!(await this.lies(id))) return false;
    await this.schreibe(id, null);
    log.warn('Zwei-Faktor-Anmeldung entfernt', { benutzer: id, von });
    return true;
  }
}
