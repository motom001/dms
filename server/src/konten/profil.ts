/**
 * Persönliche Einstellungen und eigenes Profil (#1278, Teil von `Konten`).
 */
import { KontenSitzungen } from './sitzungen';
import { type Benutzer, istPerson } from '../../../shared/src/model';
import { ZULETZT_MERKEN, text, pruefeEmail, type Geraet, OHNE_GERAET, pruefePasswortRegeln, log } from './hilfen';
import { Fachfehler } from '../grundlagen/fehler';
import { mitSpracheVon, t } from '../sprache/sprache';
import { hashePasswort } from '../anmeldung/passwort';
import { erlaubteSprachen } from '../../../shared/src/beschriftung';
import { mailtexte } from '../mail/mail';
import { hatEchteEmail } from '../../../shared/src/schutzart';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';

/** Präfix der Konto-Einstellungen, die nur Ablago selbst schreibt (über das Repo, nicht über setzeEinstellung). */
export const NUR_INTERN = 'hinweis:';

/** So lang darf eine Einstellung höchstens sein, die eine Person über die API schreibt (Zeichen als JSON). */
const EINSTELLUNG_ZEICHEN = 4000;

/** Persönliche Einstellungen, Hinweise und eigenes Profil. */
export abstract class KontenProfil extends KontenSitzungen {
  /* ---------- Persönliche Einstellungen ---------- */

  einstellungen(ich: Benutzer) {
    return this.repo.einstellungen(ich.id);
  }

  /**
   * Startseite (#334): zuletzt geöffnete Mappen merken, neueste zuerst, mit Zeitpunkt (#940). Die Liste „Zuletzt
   * geöffnet“ zeigt bis zu {@link ZULETZT_LISTE} lesbare; gemerkt werden mehr, weil Mappen in den Papierkorb wandern
   * oder unlesbar werden können.
   */
  async merkeGeoeffnet(ich: Pick<Benutzer, 'id'>, mappeId: string) {
    await this.repo.merkeVorn(ich.id, 'zuletzt_geoeffnet', mappeId, ZULETZT_MERKEN);
  }

  /** `hoechstens`: Zeichen als JSON. Mehr als die Vorgabe erlaubt nur Ablago selbst, nie die Person über die API. */
  async setzeEinstellung(ich: Benutzer, schluessel: string, wert: unknown, hoechstens = EINSTELLUNG_ZEICHEN) {
    if (!/^[a-z][a-z0-9:_-]{0,80}$/i.test(schluessel)) throw new Fachfehler(422, t('meldungen.konten.ungueltiger-name-der-einstellung'));
    // Schlüssel mit „hinweis:“ schreibt nur Ablago selbst (z. B. angezeigte Passwort-Links), nicht die Person über die API.
    if (schluessel.toLowerCase().startsWith(NUR_INTERN)) throw new Fachfehler(422, t('meldungen.konten.einstellung-nur-intern'));
    if (wert !== null && JSON.stringify(wert ?? null).length > hoechstens)
      throw new Fachfehler(422, t('meldungen.konten.die-einstellung-ist-zu'));
    await this.repo.setzeEinstellung(ich.id, schluessel, wert ?? null);
  }

  /** Hinweise für den Benutzer: Wer hat als er agiert? */
  hinweise(benutzerId: string) {
    return this.repo.ungeseheneVertretungen(benutzerId);
  }
  hinweiseGesehen(benutzerId: string) {
    return this.repo.markiereGesehen(benutzerId);
  }

  /* ---------- Eigenes Profil ---------- */

  private async bestaetige(ich: Benutzer, passwort: unknown) {
    const eintrag = await this.repo.holeHash(ich.email);
    if (!eintrag || !(await this.passwortStimmt(eintrag.benutzer.id, typeof passwort === 'string' ? passwort : '', eintrag.hash))) {
      throw new Fachfehler(403, t('meldungen.konten.das-aktuelle-passwort-stimmt'));
    }
  }

  protected async benachrichtige(an: string, m: { betreff: string; text: string }, log: (m: string) => void) {
    // Konto ohne E-Mail-Adresse (#1963): nichts zu schicken.
    if (!this.mailer || !hatEchteEmail(an)) return;
    try {
      await this.mailer.sende(an, m.betreff, m.text);
    } catch (e) {
      log(`Hinweis-Mail an ${an} fehlgeschlagen: ${(e as Error).message}`);
    }
  }

  async aendereProfil(ich: Benutzer, e: { name?: unknown; entwicklermodus?: unknown; sprache?: unknown; uebersetzen?: unknown }) {
    const d: { name?: string; entwicklermodus?: boolean; sprache?: string | null; uebersetzen?: boolean } = {};
    // Sprache (#729): nur eine erlaubte; leer = wie die Installation.
    if (e.sprache !== undefined) {
      if (e.sprache === null || e.sprache === '') d.sprache = null;
      else if (typeof e.sprache === 'string' && erlaubteSprachen().includes(e.sprache)) d.sprache = e.sprache;
      else throw new Fachfehler(422, t('meldungen.konten.sprache-nicht-erlaubt'));
    }
    if (e.name !== undefined) {
      const name = text(e.name);
      if (!name) throw new Fachfehler(422, t('meldungen.konten.bitte-einen-namen-angeben'));
      d.name = name.slice(0, 120);
    }
    if (e.entwicklermodus !== undefined) d.entwicklermodus = !!e.entwicklermodus;
    // „Übersetzung anzeigen“ anbieten (#732): jede Person für sich, Vorgabe an.
    if (e.uebersetzen !== undefined) d.uebersetzen = e.uebersetzen !== false;
    const neu = await this.repo.aendereBenutzer(ich.id, d);
    return d.name !== undefined ? this.spiegle(neu, ich.id) : neu;
  }

  async aendereEmail(ich: Benutzer, e: { email?: unknown; passwort?: unknown }, log: (m: string) => void = () => {}) {
    const email = pruefeEmail(e.email);
    await this.bestaetige(ich, e.passwort);
    if (email.toLowerCase() === ich.email.toLowerCase()) return ich;
    if (await this.repo.holeHash(email)) throw new Fachfehler(409, t('meldungen.konten.diese-e-mail-adresse'));
    const neu = await this.repo.aendereBenutzer(ich.id, { email });
    await this.spiegle(neu, ich.id);
    await this.benachrichtige(ich.email, mailtexte.emailGeaendert(ich.name, ich.email, email), log);
    return neu;
  }

  /**
   * Hinweis-Mail an die Person (#1352, #1356), wenn ein neuer Weg in ihr Konto dazukommt: Passkey, Code-App oder ein
   * API-Schlüssel „lesen“ bzw. „schreiben“ – wie bei einer geänderten E-Mail-Adresse oder einem neuen Passwort.
   */
  async meldeNeuenZugang(ich: Benutzer, was: 'passkey' | 'zweifaktor' | 'api-schluessel', werte: { name?: string; recht?: string } = {}) {
    await this.benachrichtige(ich.email, mailtexte.neuerZugang(ich.name, ich.email, was, werte), (m) => log.warn(m));
  }

  /** Mail an alle anderen, die verwalten dürfen, je in ihrer Sprache (#729). Ergebnis: wie viele hinausgingen. */
  async meldeVerwaltung(von: Benutzer, m: (von: string) => { betreff: string; text: string }): Promise<number> {
    if (!this.mailer) return 0;
    let n = 0;
    for (const b of await this.repo.listeBenutzer()) {
      if (b.id === von.id || !istPerson(b) || !b.aktiv || !darfVerwalten(b) || !hatEchteEmail(b.email)) continue;
      const x = mitSpracheVon(b, () => m(von.name || von.email));
      try {
        await this.mailer.sende(b.email, x.betreff, x.text);
        n++;
      } catch (e) {
        log.warn('Mail an die Verwaltung nicht verschickt', { an: b.email, fehler: (e as Error).message });
      }
    }
    return n;
  }

  protected async nachNeuemPasswort(ich: Benutzer, aktuelleSitzung: string | undefined, mailLog: (m: string) => void) {
    await this.beendeAndereSitzungen(ich.id, aktuelleSitzung);
    await this.benachrichtige(ich.email, mailtexte.passwortGeaendert(ich.name, ich.email), mailLog);
  }

  /** Neues Passwort; beendet alle Sitzungen und gibt eine frische zurück. */
  async aenderePasswort(
    ich: Benutzer,
    e: { passwortAlt?: unknown; passwortNeu?: unknown },
    log: (m: string) => void = () => {},
    info: Geraet = OHNE_GERAET,
  ) {
    await this.bestaetige(ich, e.passwortAlt);
    const neu = pruefePasswortRegeln(e.passwortNeu);
    await this.repo.setzeHash(ich.id, await hashePasswort(neu));
    await this.hinweisNachPasswort(ich.id, neu);
    await this.repo.loescheSitzungenVon(ich.id);
    await this.benachrichtige(ich.email, mailtexte.passwortGeaendert(ich.name, ich.email), log);
    // Mit dem alten Passwort bestätigt: ohne Zwei-Faktor eine Anmeldung mit allen Faktoren (#819). Den Verwaltungsmodus
    // und den Tagesmerker hebt der Wechsel trotzdem auf – die alten Sitzungen sind weg.
    const voll = !this.zweifaktor || !(await this.zweifaktor.aktiv(ich.id));
    return { benutzer: (await this.repo.holeBenutzer(ich.id))!, schluessel: await this.neueSitzung(ich.id, { ...info, voll }) };
  }
}
