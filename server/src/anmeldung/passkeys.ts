import { randomUUID } from 'node:crypto';
import {
  accountFromAnswer,
  cleanPasskeyName,
  PasskeyCeremony,
  type PasskeyChallenge,
  type PasskeyKey,
  type PasskeyReason,
  PasskeyRefused,
  type PasskeyWarning,
  type RelyingParty,
  relyingParty as relyingPartyVon,
} from '@basis-app/server/sign-in';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { speicherKurzzustand, type Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { alsShortState } from '../zwischenspeicher/kurzzustand-basis';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { RollenPflicht, type Pflicht, type PflichtPerson } from './zweifaktor';
import { PASSKEY_NAME_MAX, PASSKEYS_HOECHSTENS } from '../../../shared/src/passkey';

export { PASSKEY_NAME_MAX, PASSKEYS_HOECHSTENS };

/**
 * Passkeys (#811, WebAuthn): Anmeldung mit Fingerabdruck, Gesicht oder Geräte-PIN – als eigener Weg, als zweiter Faktor
 * und für die erneute Anmeldung im Verwaltungsmodus. Herausforderungen und Antworten der Geräte prüft basis-app
 * (`PasskeyCeremony`, darunter die Bibliothek `@simplewebauthn/server`); hier liegt, was Ablago dazu festlegt:
 *
 * - **Gebunden an die Adresse:** RP-ID und erwarteter Origin kommen aus der Adresse von Ablago (Werkbank → Betrieb,
 *   sonst die Adresse der Anfrage). Nur über HTTPS mit einem Namen (keine IP-Adresse) oder auf `localhost`. Jeder
 *   Passkey merkt sich seine RP-ID: Ändert sich die Adresse, passen vorhandene Passkeys nicht mehr (die Oberfläche
 *   sagt das), sie gelten dann einfach nicht.
 * - **Herausforderung einmalig und kurz** (5 Minuten) im Kurzzustand (#744) – so geht es mit mehreren Prozessen, und
 *   `nimm` löst sie genau einmal ein, auch bei gleichzeitigen Anfragen.
 * - **Nutzer-Verifizierung** (PIN, Biometrie) ist immer verlangt; ein bloßes Antippen eines Schlüssels genügt nicht.
 * - **Zähler:** Meldet ein Passkey einen Zähler, der nicht steigt, ist er womöglich kopiert – abgelehnt, mit Warnung
 *   im Protokoll. Gespeichert wird nur mit Vergleich (`tausche`), damit zwei Prozesse den Zähler nicht zurückdrehen.
 * - **Gespeichert** in den Einstellungen (`passkeys_<Konto>`), wie die Zwei-Faktor-Anmeldung: nur öffentliche Schlüssel,
 *   nichts Geheimes. Damit sind sie in der Sicherung; im Vollexport und in der Einrichtungsdatei nicht.
 * - **Protokoll** nur mit Konto und Name des Passkeys – keine Kennungen, keine Schlüssel, keine Herausforderungen.
 */

/** Jeder Eintrag mit der Kennzeichnung „Sicherheit“ (#2317). */
const log = protokoll.sicherheit('konto');

/** Namen im Kurzzustand: Herausforderungen und Zähler. */
const ARTEN = {
  'passkeys.new': 'passkey-neu',
  'passkeys.bound': 'passkey-anmeldung',
  'passkeys.open': 'passkey-anmeldung-offen',
  'passkeys.per-address': 'passkey-optionen-adresse',
  'passkeys.open-total': 'passkey-optionen-gesamt',
};

/**
 * RP aus einer Adresse wie `https://ablago.example.org` oder `http://localhost:8080`. null, wenn Passkeys dort nicht
 * gehen: ohne HTTPS (außer `localhost`) oder mit einer IP-Adresse (eine RP-ID muss ein Name sein).
 */
export function relyingParty(adresse: string, name = 'Ablago'): RelyingParty | null {
  return relyingPartyVon(adresse, name || 'Ablago');
}

/** So liegt ein Passkey in den Einstellungen – nur Öffentliches. */
interface Eintrag {
  /** Eigene Kennung für Oberfläche und Routen (nicht die des Authenticators). */
  nr: string;
  /** Kennung des Authenticators (base64url). */
  id: string;
  /** Öffentlicher Schlüssel (COSE, base64url). */
  oeffentlich: string;
  zaehler: number;
  name: string;
  rpId: string;
  erstellt: string;
  zuletzt: string | null;
  transports: string[];
  /** Auf mehrere Geräte übertragbar (z. B. in einem Passwortmanager oder der Cloud des Handys). */
  mehrgeraete: boolean;
}
interface Gespeichert {
  liste: Eintrag[];
}

/** Für die Oberfläche (Mein Konto → Sicherheit). */
export interface PasskeyAnsicht {
  nr: string;
  name: string;
  erstellt: string;
  zuletzt: string | null;
  mehrgeraete: boolean;
  passt: boolean;
  rpId: string;
}

/** Wozu eine Anmelde-Herausforderung ausgegeben wurde. */
/** Wofür: Anmelden, zweiter Schritt, erneute Anmeldung (#819) oder Bestätigung für „Passwörter für Dokumente“ (#827). */
export type PasskeyZweck = 'anmelden' | 'zweiter-schritt' | 'bestaetigen' | 'dokumentpasswoerter';
/** Ein Passkey, wie basis-app ihn prüft, dazu der gelesene Stand für den Vergleich beim Speichern. */
interface Gefunden extends PasskeyKey {
  nr: string;
  stand: Gespeichert & { roh: unknown };
}
const alsKey = (e: Eintrag) => ({
  credentialId: e.id,
  publicKey: e.oeffentlich,
  counter: e.zaehler,
  name: e.name,
  rpId: e.rpId,
  transports: e.transports,
});

/** Optionen für `navigator.credentials.create()`. */
type PasskeyOptionen = Awaited<ReturnType<PasskeyCeremony['beginRegistration']>>;

/** Was eine geprüfte Anmeldung liefert. */
export interface PasskeyTreffer {
  benutzerId: string;
  name: string;
  zweck: PasskeyZweck;
  bezug: string | null;
}

const istUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
/** Warum basis-app eine Antwort oder Optionen ablehnt – als Antwort von Ablago. */
const ABLEHNUNG: Partial<Record<PasskeyReason, () => Fachfehler>> = {
  'too-large': () => new Fachfehler(413, t('anmeldung.passkey.fehler.antwort')),
  'busy-address': () => new Fachfehler(429, t('anmeldung.passkey.fehler.viele-adresse')),
  busy: () => new Fachfehler(429, t('anmeldung.passkey.fehler.viele')),
  'none-here': () => new Fachfehler(409, t('anmeldung.passkey.fehler.keiner')),
  invalid: () => new Fachfehler(422, t('anmeldung.passkey.fehler.ungueltig')),
  // Allgemeine Ablehnung – den Grund schreibt nur das Protokoll.
  wrong: () => new Fachfehler(401, t('anmeldung.passkey.fehler.falsch')),
};
/** `abgelaufen`: Status einer unbekannten oder verbrauchten Herausforderung (409 beim Hinzufügen, 401 beim Anmelden). */
const abgelehnt = (abgelaufen: number) => (e: unknown) => {
  if (!(e instanceof PasskeyRefused)) throw e;
  if (e.reason === 'expired') throw new Fachfehler(abgelaufen, t('anmeldung.passkey.fehler.abgelaufen'));
  throw ABLEHNUNG[e.reason]?.() ?? e;
};

export class Passkeys {
  private zeremonie: PasskeyCeremony<Gefunden, PasskeyZweck>;
  /** Passkey für alle bzw. je Rolle vorschreiben (wie die Zwei-Faktor-Anmeldung, #242). */
  readonly vorschrift: RollenPflicht;

  /**
   * @param adresse Adresse von Ablago je Anfrage (gepflegt oder die der Anfrage).
   * @param name Name, den das Gerät beim Anlegen zeigt (Schriftzug des Designs).
   * @param gepflegt Nur die gepflegte Adresse (Werkbank → E-Mail und Adresse), leer = keine. Daran hängen alle
   *   Entscheidungen über Pflichten (Durchsicht Sicherheit #811): nie an der Adresse der Anfrage – sonst ließe sich eine
   *   Pflicht über eine IP-Adresse oder einen zweiten Namen umgehen.
   */
  private jetzt: () => number;
  private name: () => Promise<string>;
  private gepflegt: () => string;

  constructor(
    private speicher: Einstellungen,
    private adresse: () => string,
    o: { zustand?: Kurzzustand; jetzt?: () => number; name?: () => Promise<string>; gepflegt?: () => string } = {},
  ) {
    this.jetzt = o.jetzt ?? Date.now;
    this.name = o.name ?? (async () => 'Ablago');
    this.gepflegt = o.gepflegt ?? adresse;
    this.zeremonie = new PasskeyCeremony<Gefunden, PasskeyZweck>({
      short: alsShortState(o.zustand ?? speicherKurzzustand(this.jetzt), ARTEN),
      clock: this.jetzt,
      records: {
        find: (id, benutzerId) => this.finde(id, benutzerId),
        use: (p, zaehler, wann) => this.merkeBenutzung(p, zaehler, wann),
      },
      warn: (w) => this.warne(w),
    });
    this.vorschrift = new RollenPflicht(speicher, 'passkey_pflicht', 'Pflicht zum Passkey geändert', this.jetzt);
  }

  /** RP der aktuellen Anfrage; null = Passkeys gehen hier nicht (kein HTTPS). */
  rp(): RelyingParty | null {
    return relyingParty(this.adresse());
  }
  private async rpMitName(): Promise<RelyingParty> {
    const rp = this.rp();
    if (!rp) throw new Fachfehler(409, t('anmeldung.passkey.fehler.https'), { https: false });
    return { ...rp, name: (await this.name()) || 'Ablago' };
  }

  private schluessel(id: string) {
    return `passkeys_${id}`;
  }
  /** Gespeicherter Stand; `roh` ist der Wert, wie er in der Datenbank steht (für den Vergleich beim Schreiben). */
  private async lies(id: string): Promise<Gespeichert & { roh: unknown }> {
    const roh = await this.speicher.lies(this.schluessel(id));
    const g = roh as Gespeichert | null;
    return { roh, liste: Array.isArray(g?.liste) ? g.liste : [] };
  }
  /**
   * Nur schreiben, wenn noch `alt.roh` drinsteht (wie bei der Zwei-Faktor-Anmeldung, #744): Zwei Prozesse überschreiben
   * sich so nie gegenseitig – etwa einen Zähler, den der andere gerade hochgesetzt hat.
   */
  private async ersetze(id: string, alt: { roh: unknown }, neu: Gespeichert): Promise<boolean> {
    if (this.speicher.tausche) return this.speicher.tausche(this.schluessel(id), alt.roh ?? null, { liste: neu.liste });
    await this.speicher.schreibe(this.schluessel(id), { liste: neu.liste });
    return true;
  }

  /** Passkeys einer Person, die zur aktuellen Adresse passen. */
  private passende(g: Gespeichert, rp: RelyingParty | null) {
    return rp ? g.liste.filter((e) => e.rpId === rp.rpId) : [];
  }

  /** Hat die Person einen Passkey, der hier (bei dieser Adresse, über HTTPS) gilt? */
  async nutzbar(id: string): Promise<boolean> {
    return this.passende(await this.lies(id), this.rp()).length > 0;
  }
  /** Hat die Person überhaupt einen Passkey (auch für eine andere Adresse)? */
  async anzahl(id: string): Promise<number> {
    return (await this.lies(id)).liste.length;
  }

  async liste(id: string): Promise<PasskeyAnsicht[]> {
    const rp = this.rp();
    return (await this.lies(id)).liste.map((e) => ({
      nr: e.nr,
      name: e.name,
      erstellt: e.erstellt,
      zuletzt: e.zuletzt,
      mehrgeraete: e.mehrgeraete,
      passt: !!rp && e.rpId === rp.rpId,
      rpId: e.rpId,
    }));
  }

  /* ---------- Pflicht ---------- */

  /**
   * RP der **gepflegten** Adresse – Grundlage jeder Entscheidung über eine Pflicht. null: keine gepflegte Adresse oder
   * keine, unter der Passkeys gehen (ohne HTTPS).
   */
  pflichtRp(): RelyingParty | null {
    return relyingParty(this.gepflegt());
  }
  /** Hat die Person einen Passkey für die gepflegte Adresse? Nur der erfüllt eine Pflicht. */
  async fuerPflicht(id: string): Promise<boolean> {
    return this.passende(await this.lies(id), this.pflichtRp()).length > 0;
  }

  async pflicht(): Promise<Pflicht> {
    return this.vorschrift.pflicht();
  }
  /**
   * Einschalten nur mit gepflegter HTTPS-Adresse (409 sonst); ausschalten geht immer. Ist die Pflicht schon an und die
   * Adresse wird entfernt, gilt sie weiter (geschlossen) – die Werkbank warnt.
   */
  async setzePflicht(x: unknown, von: string): Promise<Pflicht> {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const alt = await this.pflicht();
    const ein = (['admin', 'mitglied'] as const).some((r) => o[r] === true && !alt[r]);
    if (ein && !this.pflichtRp()) throw new Fachfehler(409, t('anmeldung.passkey.fehler.pflicht-adresse'), { adresse: false });
    return this.vorschrift.setze(x, von);
  }
  /** Gilt die Pflicht für die Rolle dieser Person (unabhängig davon, ob sie erfüllt ist)? Auch ohne Adresse (geschlossen). */
  async pflichtGilt(b: PflichtPerson): Promise<boolean> {
    return (await this.vorschrift.lage(b, undefined, async () => false)) !== 'ok';
  }
  /**
   * 'fehlt' / 'ausstehend' / 'ok' wie bei der Zwei-Faktor-Anmeldung (#242, #416) – erfüllt nur mit einem Passkey für die
   * gepflegte Adresse. Fehlt sie (entfernt, während die Pflicht an ist), bleibt es bei 'fehlt': nur das eigene Konto und
   * die Pflicht selbst sind erreichbar, bis jemand sie ausschaltet oder die Adresse wieder pflegt.
   */
  async lage(b: PflichtPerson, sitzungSeit?: Date): Promise<'ok' | 'ausstehend' | 'fehlt'> {
    return this.vorschrift.lage(b, sitzungSeit, () => this.fuerPflicht(b.id));
  }
  async fehlt(b: PflichtPerson, sitzungSeit?: Date): Promise<boolean> {
    return (await this.lage(b, sitzungSeit)) === 'fehlt';
  }

  /* ---------- Hinzufügen ---------- */

  /** Schritt 1: Optionen für `navigator.credentials.create()`; die Herausforderung gilt 5 Minuten und einmal. */
  async beginneRegistrierung(b: { id: string; email: string; name: string }): Promise<PasskeyOptionen> {
    const rp = await this.rpMitName();
    const g = await this.lies(b.id);
    if (g.liste.length >= PASSKEYS_HOECHSTENS)
      throw new Fachfehler(409, t('anmeldung.passkey.fehler.zu-viele', { anzahl: PASSKEYS_HOECHSTENS }));
    return this.zeremonie.beginRegistration(rp, b, g.liste.map(alsKey));
  }

  /** Schritt 2: Antwort des Geräts prüfen und speichern. Die Herausforderung ist danach verbraucht – auch bei Fehlern. */
  async bestaetigeRegistrierung(b: { id: string; email: string }, antwort: unknown, name: unknown): Promise<PasskeyAnsicht> {
    const neu = await this.zeremonie.finishRegistration(b.id, antwort).catch((e) => {
      if (e instanceof PasskeyRefused && e.reason === 'invalid')
        log.warn('Passkey nicht hinzugefügt: Antwort des Geräts ungültig', { benutzer: b.email, grund: e.detail });
      return abgelehnt(409)(e);
    });
    for (let i = 0; i < 3; i++) {
      const g = await this.lies(b.id);
      if (g.liste.some((e) => e.id === neu.credentialId)) throw new Fachfehler(409, t('anmeldung.passkey.fehler.doppelt'));
      if (g.liste.length >= PASSKEYS_HOECHSTENS)
        throw new Fachfehler(409, t('anmeldung.passkey.fehler.zu-viele', { anzahl: PASSKEYS_HOECHSTENS }));
      const e: Eintrag = {
        nr: randomUUID(),
        id: neu.credentialId,
        oeffentlich: neu.publicKey,
        zaehler: neu.counter,
        name: cleanPasskeyName(name, t('anmeldung.passkey.name.standard', { nr: g.liste.length + 1 })),
        rpId: neu.rpId,
        erstellt: new Date(this.jetzt()).toISOString(),
        zuletzt: null,
        transports: neu.transports,
        mehrgeraete: neu.multiDevice,
      };
      if (await this.ersetze(b.id, g, { liste: [...g.liste, e] })) {
        log.info('Passkey hinzugefügt', { benutzer: b.email, name: e.name, mehrgeraete: e.mehrgeraete });
        return { nr: e.nr, name: e.name, erstellt: e.erstellt, zuletzt: null, mehrgeraete: e.mehrgeraete, passt: true, rpId: e.rpId };
      }
    }
    throw new Fachfehler(409, t('anmeldung.passkey.fehler.gleichzeitig'));
  }

  /* ---------- Benennen und entfernen ---------- */

  async benenne(b: { id: string; email: string }, nr: string, name: unknown): Promise<PasskeyAnsicht[]> {
    for (let i = 0; i < 3; i++) {
      const g = await this.lies(b.id);
      const e = g.liste.find((x) => x.nr === nr);
      if (!e) throw new Fachfehler(404, t('anmeldung.passkey.fehler.unbekannt'));
      const neu = cleanPasskeyName(name, e.name);
      if (await this.ersetze(b.id, g, { liste: g.liste.map((x) => (x.nr === nr ? { ...x, name: neu } : x)) })) {
        log.info('Passkey umbenannt', { benutzer: b.email, vorher: e.name, nachher: neu });
        return this.liste(b.id);
      }
    }
    throw new Fachfehler(409, t('anmeldung.passkey.fehler.gleichzeitig'));
  }

  /** Einen Passkey entfernen. Die frische Anmeldung prüft die Route. */
  async entferne(b: { id: string; email: string }, nr: string, von: string): Promise<PasskeyAnsicht[]> {
    for (let i = 0; i < 3; i++) {
      const g = await this.lies(b.id);
      const e = g.liste.find((x) => x.nr === nr);
      if (!e) throw new Fachfehler(404, t('anmeldung.passkey.fehler.unbekannt'));
      if (await this.ersetze(b.id, g, { liste: g.liste.filter((x) => x.nr !== nr) })) {
        log.warn('Passkey entfernt', { benutzer: b.email, name: e.name, von });
        return this.liste(b.id);
      }
    }
    throw new Fachfehler(409, t('anmeldung.passkey.fehler.gleichzeitig'));
  }

  /** Alle Passkeys einer Person entfernen (Verwaltung, Notfallzugang, Befehl dms). Liefert die Anzahl. */
  async entferneAlle(id: string, wer: string, von: string): Promise<number> {
    const n = (await this.lies(id)).liste.length;
    if (!n) return 0;
    await this.speicher.schreibe(this.schluessel(id), null);
    log.warn('Alle Passkeys entfernt', { benutzer: wer, anzahl: n, von });
    return n;
  }

  /* ---------- Anmelden ---------- */

  /**
   * Optionen für `navigator.credentials.get()` und eine Kennung, unter der die Herausforderung liegt (nur ihr Hash steht
   * im Kurzzustand). Mit `benutzerId` nur deren Passkeys (zweiter Schritt, erneute Anmeldung); ohne fragt das Gerät,
   * welcher Passkey (Anmeldung ohne E-Mail-Adresse).
   */
  async beginneAnmeldung(
    zweck: PasskeyZweck,
    benutzerId: string | null = null,
    bezug: string | null = null,
    ip = '',
  ): Promise<{ kennung: string; optionen: PasskeyChallenge['options'] }> {
    const rp = await this.rpMitName();
    // Nur die offene Anmeldung ist je Adressbereich und insgesamt begrenzt (Durchsicht Sicherheit).
    const { challenge, options } = await (
      benutzerId
        ? this.zeremonie.begin(rp, { purpose: zweck, accountId: benutzerId, bound: bezug }, (await this.lies(benutzerId)).liste.map(alsKey))
        : this.zeremonie.beginOpen(rp, zweck, ip)
    ).catch(abgelehnt(401));
    return { kennung: challenge, optionen: options };
  }

  /**
   * Für den Anmeldeschutz vor der Prüfung: Welches Konto nennt die Anfrage? Die Herausforderung (zweiter Schritt,
   * erneute Anmeldung) oder sonst die Kennung des Kontos, die das Gerät mitschickt. Nur ein Hinweis – geprüft wird in
   * `pruefeAnmeldung`.
   */
  async vermutlich(
    kennung: unknown,
    antwort: unknown,
  ): Promise<{ benutzerId: string | null; zweck: PasskeyZweck | null; bezug: string | null }> {
    const h = await this.zeremonie.peek(kennung);
    if (h?.accountId) return { benutzerId: h.accountId, zweck: h.purpose, bezug: h.bound };
    return { benutzerId: benutzerAusAntwort(antwort), zweck: h?.purpose ?? null, bezug: h?.bound ?? null };
  }

  /**
   * Antwort des Geräts prüfen: Herausforderung einmal einlösen, Passkey suchen (bei gebundener Herausforderung nur unter
   * diesem Konto), Signatur, Origin, RP-ID, Nutzer-Verifizierung und Zähler prüfen, Zähler speichern.
   * Wirft 401 mit einer allgemeinen Meldung; den Grund schreibt nur das Protokoll.
   */
  async pruefeAnmeldung(
    kennung: unknown,
    antwort: unknown,
    erwartet: { zweck: PasskeyZweck; benutzerId?: string },
  ): Promise<PasskeyTreffer> {
    const { accountId, passkey, bound } = await this.zeremonie
      .check(
        { challenge: typeof kennung === 'string' ? kennung : '', response: antwort },
        { purpose: erwartet.zweck, ...(erwartet.benutzerId && { accountId: erwartet.benutzerId }) },
      )
      .catch(abgelehnt(401));
    return { benutzerId: accountId, name: passkey.name, zweck: erwartet.zweck, bezug: bound };
  }

  /** Passkey suchen: nur unter dem Konto der Herausforderung oder dem, das das Gerät nennt. */
  private async finde(id: string, genannt: string | null): Promise<Gefunden | null> {
    if (!genannt || !istUuid(genannt)) return null;
    const benutzerId = genannt.toLowerCase();
    const stand = await this.lies(benutzerId);
    const e = stand.liste.find((x) => x.id === id);
    return e ? { ...alsKey(e), accountId: benutzerId, nr: e.nr, stand } : null;
  }

  /** Abgelehnte Antworten im Protokoll – ohne Kennungen, Schlüssel und Herausforderungen. */
  private warne(w: PasskeyWarning<PasskeyZweck>) {
    const wo = { ...(w.name !== null && { passkey: w.name }), zweck: w.purpose };
    if (w.kind === 'unknown') log.warn('Anmeldung mit Passkey abgelehnt: Passkey unbekannt', wo);
    else if (w.kind === 'counter') log.warn('Passkey abgelehnt: Zähler nicht gestiegen – womöglich kopiert', wo);
    else log.warn('Anmeldung mit Passkey abgelehnt', { ...wo, grund: w.reason });
  }

  /**
   * Zähler und „zuletzt benutzt“ speichern – nur mit Vergleich: Holt ein anderer Prozess denselben Zähler, verliert einer.
   * Ist der Zähler inzwischen nicht mehr kleiner als der neue, war es eine Wiederholung oder eine Kopie: false.
   */
  private async merkeBenutzung(p: Gefunden, neuerZaehler: number, wann: number): Promise<boolean> {
    const zuletzt = new Date(wann).toISOString();
    for (let i = 0; i < 3; i++) {
      const akt = i === 0 ? p.stand : await this.lies(p.accountId);
      const x = akt.liste.find((y) => y.nr === p.nr);
      if (!x) return false;
      if ((neuerZaehler > 0 || x.zaehler > 0) && neuerZaehler <= x.zaehler) return false;
      const liste = akt.liste.map((y) => (y.nr === p.nr ? { ...y, zaehler: neuerZaehler, zuletzt } : y));
      if (await this.ersetze(p.accountId, akt, { liste })) return true;
    }
    return false;
  }
}

/** Konto-Id aus der Antwort des Geräts – nur, wenn es eine Id sein kann. */
export function benutzerAusAntwort(antwort: unknown): string | null {
  const id = accountFromAnswer(antwort);
  return id && istUuid(id) ? id.toLowerCase() : null;
}
