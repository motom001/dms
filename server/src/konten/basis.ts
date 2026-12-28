/**
 * Grundlage der Konten (#1278): Verbindungen (Anmeldesperre, Zwei-Faktor, Passkeys, Anbieter, Kurzzustand), Repo,
 * Mailer, Adressen und Benutzer-Spiegel. `Konten` ist eine Kette von Teil-Klassen, je Aufgabe eine Datei:
 * basis → anmeldung → schutzart → passkeys → verwaltungsmodus → sitzungen → profil → notfall → benutzer → konten. Jede Teil-Klasse
 * ruft nur, was unter ihr steht. Die Rümpfe sind aus konten.ts unverändert übernommen, `this` ist überall dasselbe
 * Konten-Objekt.
 */
import { Anmeldesperre } from '../anmeldung/anmeldesperre';
import type { Zweifaktor } from '../anmeldung/zweifaktor';
import type { Passkeys } from '../anmeldung/passkeys';
import type { OidcEinstellung } from '../anmeldung/oidc';
import { type Kurzzustand, speicherKurzzustand } from '../zwischenspeicher/kurzzustand';
import type { KontoRepo } from './konto-repo';
import type { Mailer } from '../mail/mail';
import type { Benutzerspiegel } from '../mappentypen';
import type { Benutzer, Abwesenheit } from '../../../shared/src/model';
import { hashePasswort, hashVeraltet, istWarteschlangeVoll, pruefePasswort } from '../anmeldung/passwort';
import { log, RUHEZEIT_SCHLUESSEL, SCHUTZART_SCHLUESSEL, SITZUNG_TAGE, TAG, VERTRETUNG_TAGE } from './hilfen';
import { istRuhezeit, RUHEZEIT_VORGABE } from '../../../shared/src/ruhezeit';
import { type Einstellungen, speicherEinstellungen } from '../einstellungen/einstellungen';
import { istSchutzart, type Schutzart } from '../../../shared/src/schutzart';
import { Profilbilder } from './profilbilder';

/** Zustand, Verbindungen und gemeinsame Hilfen. */
export abstract class KontenBasis {
  /** Anmeldeschutz (#240); ohne Verbindung mit Standardwerten im Arbeitsspeicher. */
  sperre = new Anmeldesperre();
  verbindeSperre(s: Anmeldesperre) {
    this.sperre = s;
  }
  /** Zwei-Faktor-Anmeldung (#242); ohne Verbindung gibt es keine. */
  zweifaktor: Zweifaktor | null = null;
  verbindeZweifaktor(z: Zweifaktor) {
    this.zweifaktor = z;
    this.verbindeAlternative();
  }
  /** Passkeys (#811); ohne Verbindung gibt es keine. */
  passkeys: Passkeys | null = null;
  verbindePasskeys(p: Passkeys) {
    this.passkeys = p;
    this.verbindeAlternative();
  }
  /** Ein Passkey erfüllt auch die Zwei-Faktor-Pflicht (Entscheidung 11.11.2026, #811). */
  private verbindeAlternative() {
    // Nur ein Passkey für die gepflegte Adresse zählt (Durchsicht Sicherheit): nie die Adresse der Anfrage.
    if (this.zweifaktor) this.zweifaktor.alternative = async (id) => !!this.passkeys && (await this.passkeys.fuerPflicht(id));
  }
  /** Anmeldung über einen Anbieter (#241): aktive Einstellung, sonst null. */
  protected anbieter: () => Promise<OidcEinstellung | null> = async () => null;
  verbindeAnbieter(f: () => Promise<OidcEinstellung | null>) {
    this.anbieter = f;
  }
  /**
   * Zustand zwischen Anfragen (#744), u. a. der zweite Anmeldeschritt: Nach richtigem Passwort, vor dem Code eine
   * kurzlebige Kennung je Anmeldung – in der Datenbank nur ihr Hash, gültig 5 Minuten, einmal einlösbar.
   */
  protected zustand: Kurzzustand = speicherKurzzustand();
  verbindeZustand(z: Kurzzustand) {
    this.zustand = z;
  }

  /**
   * Schutzart der Anmeldung (#1963, #1964) in den Einstellungen der Installation; ohne Verbindung (Tests) im
   * Arbeitsspeicher. Nichts gespeichert heißt `voll` – so bleibt jede bestehende Installation, wie sie ist.
   */
  private schutzSpeicher: Einstellungen = speicherEinstellungen();
  verbindeSchutzart(e: Einstellungen) {
    this.schutzSpeicher = e;
  }
  /**
   * Zuletzt gelesene Schutzart für die synchronen Prüfungen (frische Anmeldung, #819). Jede Anfrage liest sie in
   * `anmeldungZu` neu – so wirkt eine Änderung auch in anderen Prozessen mit der nächsten Anfrage.
   */
  protected schutzartZuletzt: Schutzart = 'voll';
  async schutzart(): Promise<Schutzart> {
    const w = await this.schutzSpeicher.lies(SCHUTZART_SCHLUESSEL);
    this.schutzartZuletzt = istSchutzart(w) ? w : 'voll';
    return this.schutzartZuletzt;
  }
  /** Abmelden nach Ruhezeit (#2604), ein Wert für alle: Tage seit der letzten Nutzung. */
  async ruhezeit(): Promise<number> {
    const w = await this.schutzSpeicher.lies(RUHEZEIT_SCHLUESSEL);
    return istRuhezeit(w) ? w : RUHEZEIT_VORGABE;
  }
  protected async schreibeRuhezeit(tage: number) {
    await this.schutzSpeicher.schreibe(RUHEZEIT_SCHLUESSEL, tage);
    // Gilt auch für die laufenden Anmeldungen, gerechnet ab ihrer letzten Nutzung.
    await this.repo.setzeRuhezeitDerSitzungen(tage, { sitzung: SITZUNG_TAGE, vertretung: VERTRETUNG_TAGE });
  }
  /** Wann eine jetzt benutzte Sitzung endet: nach der Ruhezeit, spätestens am Höchstalter seit der Anmeldung. */
  protected sitzungsAblauf(ruhezeit: number, vertretung: boolean, erstellt = Date.now()): Date {
    return new Date(Math.min(Date.now() + ruhezeit * TAG, erstellt + (vertretung ? VERTRETUNG_TAGE : SITZUNG_TAGE) * TAG));
  }
  /** Profilbilder (#431): Bilder der Personen und Regeln der Verwaltung, in denselben Einstellungen der Installation. */
  private bilderTeil?: Profilbilder;
  get profilbilder(): Profilbilder {
    return (this.bilderTeil ??= new Profilbilder(
      () => this.repo,
      () => this.schutzSpeicher,
      async (id) => {
        const e = await this.anbieter();
        if (!e?.bilder || e.bildAendern) return false;
        return (await this.repo.holeBenutzer(id))?.anbieter?.aussteller === e.aussteller;
      },
    ));
  }
  protected async schreibeSchutzart(s: Schutzart) {
    await this.schutzSpeicher.schreibe(SCHUTZART_SCHLUESSEL, s);
    this.schutzartZuletzt = s;
  }

  /**
   * `spiegel` hält die Benutzer-Mappen (#26) auf dem Stand der Konten: Das Konto ist führend,
   * die Mappe zeigt Name, E-Mail, Rolle und ob der Benutzer aktiv ist.
   */
  constructor(
    protected repo: KontoRepo,
    /** Mailer oder – seit #37 – eine Funktion, die den gerade eingestellten liefert (Werkbank, ohne Neustart). */
    private mailQuelle: Mailer | null | (() => Mailer | null),
    /** Adresse für Links; als Funktion je Anfrage (gepflegt oder Adresse der Anfrage). */
    private adresse: string | (() => string),
    protected spiegel: Benutzerspiegel | null = null,
  ) {}

  protected get mailer(): Mailer | null {
    return typeof this.mailQuelle === 'function' ? this.mailQuelle() : this.mailQuelle;
  }
  protected get appUrl(): string {
    return typeof this.adresse === 'function' ? this.adresse() : this.adresse;
  }

  /**
   * Adresse für Links **in Mails**: nur die gepflegte Adresse, nie die der Anfrage. Sonst könnte jemand mit einem
   * eigenen Host-Kopf „Passwort vergessen“ aufrufen und Ablago eine echte Mail mit Link auf seinen Server verschicken
   * lassen. Leer: keine Links per Mail – wie ohne Mailversand. Ohne Verbindung (Tests) gilt `adresse`.
   */
  private mailAdresse?: () => string;
  verbindeMailAdresse(f: () => string) {
    this.mailAdresse = f;
  }
  protected get mailUrl(): string {
    return (this.mailAdresse ? this.mailAdresse() : this.appUrl).replace(/\/+$/, '');
  }

  /** Benutzer-Mappe nachziehen; `abwesenheit` (#962), wenn sich die Abwesenheit geändert hat – dann in derselben Transaktion. */
  protected async spiegle(b: Benutzer, von: string | null = null, abwesenheit?: { vorher: Abwesenheit; wegen?: string }) {
    if (this.spiegel) await this.spiegel.aktualisiere(b, von, abwesenheit);
    return b;
  }

  get mailAktiv() {
    return !!this.mailer;
  }

  /**
   * Passwort prüfen (#1358): Stimmt es und trägt der Hash schwächere scrypt-Parameter, speichert Ablago ihn gleich mit den
   * aktuellen neu – ohne dass jemand etwas tun muss. Nur, wenn noch derselbe Hash gespeichert ist (ein gleichzeitiger
   * Passwortwechsel gewinnt). Ein Fehler dabei verhindert die Anmeldung nicht.
   */
  protected async passwortStimmt(
    benutzerId: string | undefined,
    passwort: string,
    hash: string | null | undefined,
    abgewiesen?: () => Promise<void>,
  ): Promise<boolean> {
    let ok: boolean;
    try {
      ok = await pruefePasswort(passwort, hash);
    } catch (e) {
      // Warteschlange voll (503): nicht geprüft – den vorab gezählten Versuch des Anmeldeschutzes zurücknehmen.
      if (abgewiesen && istWarteschlangeVoll(e)) await abgewiesen();
      throw e;
    }
    if (ok && benutzerId && hash && hashVeraltet(hash)) {
      try {
        if (await this.repo.ersetzeHash(benutzerId, hash, await hashePasswort(passwort)))
          log.info('Passwort-Hash mit neuen Parametern gespeichert', { benutzer: benutzerId });
      } catch (e) {
        log.warn('Passwort-Hash nicht neu gespeichert', { benutzer: benutzerId, fehler: (e as Error).message });
      }
    }
    return ok;
  }
}
