/**
 * Notfallcode vom Notfallblatt (#815) und Links per Mail (Einladung, Passwort setzen) – #1278, Teil von `Konten`.
 */
import { randomInt, randomUUID } from 'node:crypto';
import { KontenProfil, NUR_INTERN } from './profil';
import { NOTFALLCODE_LAENGE, NOTFALLCODE_ZEICHEN, normiereNotfallcode } from '../../../shared/src/notfallcode';
import { hashePasswort, pruefePasswort, neuerSchluessel, hasheSchluessel } from '../anmeldung/passwort';
import { type Benutzer, istPerson } from '../../../shared/src/model';
import { darfVerwalten, GESAMT } from '../../../shared/src/verwaltungsrecht';
import { pruefePasswortRegeln, type Ergebnis, EINLADUNG_TAGE, TAG, ZURUECKSETZEN_STUNDEN, QR_LINK_STUNDEN } from './hilfen';
import { Fachfehler } from '../grundlagen/fehler';
import { t, mitSpracheVon } from '../sprache/sprache';
import { zeitzone } from '../../../shared/src/region';
import type { Zweck } from './konto-repo';
import { mailtexte } from '../mail/mail';
import { hatEchteEmail } from '../../../shared/src/schutzart';

/** Einstellung der Person mit den ungesehenen Hinweisen auf angezeigte Passwort-Links. */
const LINK_HINWEISE = `${NUR_INTERN}passwort-links`;
const LINK_HINWEISE_MAX = 10;

/** Ein Passwort-Link für das eigene Konto wurde der Verwaltung angezeigt: wann, von wem, schon bestätigt? */
export interface LinkHinweis {
  am: string;
  von: string;
  gesehen?: boolean;
}

/**
 * Konto schon benutzt: mit Passwort oder schon einmal angemeldet (Passkey, Anmeldung über einen Anbieter). Ein Link für
 * so ein Konto meldet als diese Person an – angezeigt also nur mit frischer Anmeldung und mit Hinweis an die Person.
 */
const kontoBenutzt = (b: Benutzer) => b.hatPasswort || !!b.letzteAnmeldung;

/** Von der Verwaltung angestoßen: frische Anmeldung verlangen (wirft sonst) und wer es war. */
export interface LinkAnzeigen {
  frisch: () => void;
  von: string;
}

/** Notfallcode und Links per Mail. */
export abstract class KontenNotfall extends KontenProfil {
  /* ---------- Notfallcode vom Notfallblatt (#815) ---------- */

  /**
   * Neuer Notfallcode für ein neues Notfallblatt: zufällig (140 Bit), gespeichert nur als Hash (scrypt wie beim
   * Abrufcode). Der bisherige gilt damit nicht mehr. Den Code selbst gibt es nur in diesem Rückgabewert – er steht
   * danach nur auf dem Blatt.
   */
  async neuerNotfallcode(): Promise<string> {
    let c = '';
    for (let i = 0; i < NOTFALLCODE_LAENGE; i++) c += NOTFALLCODE_ZEICHEN[randomInt(NOTFALLCODE_ZEICHEN.length)];
    await this.repo.setzeNotfallcode(await hashePasswort(c));
    return c;
  }

  /** Gibt es einen gültigen Notfallcode, und seit wann? */
  async notfallcodeStand(): Promise<{ vorhanden: boolean; erstellt: string | null }> {
    const n = await this.repo.notfallcode();
    return { vorhanden: !!n, erstellt: n?.erstellt.toISOString() ?? null };
  }

  /**
   * Notfallcode prüfen: immer ein scrypt-Durchlauf – auch ohne gespeicherten Code und bei falscher Schreibweise –,
   * damit die Antwortzeit nichts verrät. Liefert den Hash, gegen den er passte (fürs Einlösen), sonst null.
   */
  async pruefeNotfallcode(eingabe: unknown): Promise<string | null> {
    const code = normiereNotfallcode(eingabe);
    const n = await this.repo.notfallcode();
    const ok = await pruefePasswort(code ?? 'kein-notfallcode', code ? n?.hash : null);
    return ok && n ? n.hash : null;
  }

  /** Wählbar beim Notfallzugang: aktive Personen mit Verwaltungsrecht (#810: führt zu einer Person mit Verwaltungsrecht). */
  async notfallKonten(): Promise<Benutzer[]> {
    return (await this.repo.listeBenutzer()).filter((b) => istPerson(b) && b.aktiv && darfVerwalten(b));
  }

  /**
   * Notfallcode einlösen (#815): Code ungültig, neues Passwort, alle Sitzungen und Links weg – in einer Transaktion
   * (nur eine von zwei gleichzeitigen Anfragen gewinnt). Danach Zwei-Faktor zurücksetzen und Modus, Tagesmerker und
   * frische Anmeldung vergessen: Verwalten geht erst wieder nach einer neuen Anmeldung. Liefert die Person oder null,
   * wenn der Code inzwischen benutzt oder ersetzt ist.
   */
  async loeseNotfallcodeEin(hash: string, benutzerId: string, passwort: unknown): Promise<Benutzer | null> {
    const pw = pruefePasswortRegeln(passwort);
    const b = (await this.notfallKonten()).find((x) => x.id === benutzerId);
    if (!b) throw new Fachfehler(404, t('konten.notfall.fehler.konto'));
    if (!(await this.repo.loeseNotfallcodeEin(hash, b.id, await hashePasswort(pw)))) return null;
    if (this.zweifaktor) await this.zweifaktor.entferne(b.id, 'Notfallzugang');
    // Passkeys (#811) ebenso: Wer den Notfallzugang braucht, hat womöglich auch das Gerät nicht mehr.
    if (this.passkeys) await this.passkeys.entferneAlle(b.id, b.email, 'Notfallzugang');
    await this.repo.vergissVerwaltungVon(b.id);
    return (await this.repo.holeBenutzer(b.id)) ?? b;
  }

  /** Admin: neuen Link schicken (Einladung, wenn noch kein Passwort gesetzt ist, sonst Zurücksetzen). */
  /**
   * Notfallzugang (#108): neue Person mit „Gesamte Verwaltung“ (#818) ohne Passwort und ein Einmal-Link, der nur
   * `minuten` gilt; beim Öffnen legt man ein eigenes Passwort fest. Der Link wird nicht verschickt.
   */
  async notfallzugang(minuten: number, jetzt = new Date()): Promise<{ benutzer: Benutzer; link: string; ablauf: Date }> {
    const teile = Object.fromEntries(
      new Intl.DateTimeFormat('de-DE', {
        timeZone: zeitzone(),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
        .formatToParts(jetzt)
        .map((x) => [x.type, x.value]),
    );
    const name = t('meldungen.konten.notfall-admin', {
      day: teile.day,
      month: teile.month,
      year: teile.year,
      hour: teile.hour,
      minute: teile.minute,
    });
    const email = `notfall-${teile.year}${teile.month}${teile.day}-${teile.hour}${teile.minute}${teile.second}@notfall.invalid`;
    const benutzer = await this.repo.legeBenutzerAn({ id: randomUUID(), email, name, verwaltung: [GESAMT], passwortHash: null });
    await this.spiegle(benutzer);
    // Ein zweites Konto (#1964): Ist das Passwort abgeschaltet, gilt es ab jetzt wieder.
    await this.wirksameSchutzart();
    const schluessel = neuerSchluessel();
    const ablauf = new Date(jetzt.getTime() + minuten * 60_000);
    await this.repo.legeLinkAn(hasheSchluessel(schluessel), benutzer.id, 'einladung', ablauf);
    return { benutzer, link: `${this.appUrl.replace(/\/$/, '')}/passwort/${schluessel}`, ablauf };
  }

  /**
   * Neuer Link für eine Person, von der Verwaltung angestoßen. Wird ein Passwort-Link für ein bestehendes Konto
   * angezeigt statt verschickt (ohne Mailversand, ohne Adresse oder nach einem Mailfehler), verlangt `anzeigen.frisch`
   * vorher eine frische Anmeldung; die Person sieht beim nächsten Anmelden einen Hinweis darauf.
   */
  async neuerLink(id: string, anzeigen?: LinkAnzeigen): Promise<Ergebnis> {
    const b = await this.person(id);
    if (!b) throw new Fachfehler(404, t('meldungen.konten.diesen-benutzer-gibt-es'));
    return this.verschickeLink(b, b.hatPasswort ? 'zuruecksetzen' : 'einladung', anzeigen);
  }

  /**
   * Für das eigene Konto angezeigte Passwort-Links, die letzten {@link LINK_HINWEISE_MAX}: Sie bleiben unter Mein Konto →
   * Sicherheit stehen, auch wenn der Hinweis beim Anmelden bestätigt ist (das könnte auch, wer den Link benutzt hat).
   */
  async linkVerlauf(benutzerId: string): Promise<LinkHinweis[]> {
    const w = (await this.repo.einstellungen(benutzerId))[LINK_HINWEISE];
    return Array.isArray(w) ? (w as LinkHinweis[]) : [];
  }
  /** Hinweise für die Person selbst: Für ihr Konto wurde ein Passwort-Link angezeigt (noch nicht bestätigt). */
  async linkHinweise(benutzerId: string): Promise<LinkHinweis[]> {
    return (await this.linkVerlauf(benutzerId)).filter((h) => !h.gesehen).map(({ am, von }) => ({ am, von }));
  }
  /** Beides für den Status der Person: noch nicht bestätigte Hinweise und alle der letzten Zeit. */
  async linkStand(benutzerId: string): Promise<{ linkHinweise: LinkHinweis[]; linkVerlauf: LinkHinweis[] }> {
    const linkVerlauf = (await this.linkVerlauf(benutzerId)).map(({ am, von }) => ({ am, von }));
    return { linkHinweise: await this.linkHinweise(benutzerId), linkVerlauf };
  }
  async linkHinweiseGesehen(benutzerId: string) {
    const bisher = await this.linkVerlauf(benutzerId);
    if (!bisher.some((h) => !h.gesehen)) return;
    await this.repo.setzeEinstellung(
      benutzerId,
      LINK_HINWEISE,
      bisher.map((h) => ({ ...h, gesehen: true })),
    );
  }

  /**
   * Der Link wird gleich der Verwaltung angezeigt: Bei einem schon benutzten Konto nur mit frischer Anmeldung (sonst gilt
   * der gerade erzeugte Link nicht und es bleibt bei der Ablehnung), und die Person bekommt einen Hinweis.
   */
  private async linkAnzeigen(b: Benutzer, anzeigen: LinkAnzeigen | undefined) {
    if (!anzeigen || !kontoBenutzt(b)) return;
    try {
      anzeigen.frisch();
    } catch (e) {
      await this.repo.loescheLinksVon(b.id);
      throw e;
    }
    const bisher = await this.linkVerlauf(b.id);
    const neu: LinkHinweis = { am: new Date().toISOString(), von: anzeigen.von };
    await this.repo.setzeEinstellung(b.id, LINK_HINWEISE, [...bisher, neu].slice(-LINK_HINWEISE_MAX));
  }

  /**
   * Link als QR-Code zeigen (#1478): Den Code erzeugt der Browser; hier gilt der gerade erzeugte Link der Person ab jetzt
   * höchstens {@link QR_LINK_STUNDEN} Stunde. Bei einem bestehenden Konto (Passwort-Link) bekommt die Person eine Mail
   * ohne Link; vorher verlangt `frisch` eine frische Anmeldung (wirft sonst). Ohne gültigen Link 410 – dann zuerst einen
   * neuen erzeugen.
   */
  async linkAlsQrCode(
    id: string,
    { frisch, mailFehler }: { frisch: () => void; mailFehler: (m: string) => void },
  ): Promise<{ benutzer: Benutzer; zweck: Zweck }> {
    const b = await this.person(id);
    if (!b) throw new Fachfehler(404, t('meldungen.konten.diesen-benutzer-gibt-es'));
    if (kontoBenutzt(b)) frisch();
    const n = await this.repo.kuerzeLinksVon(b.id, new Date(Date.now() + QR_LINK_STUNDEN * 60 * 60 * 1000));
    if (!n) throw new Fachfehler(410, t('meldungen.konten.qr-link-abgelaufen'));
    const zweck: Zweck = b.hatPasswort ? 'zuruecksetzen' : 'einladung';
    if (kontoBenutzt(b) && this.mailer) {
      const m = mitSpracheVon(b, () => mailtexte.passwortLinkGezeigt(b.name, b.email));
      await this.mailer.sende(b.email, m.betreff, m.text).catch((e: Error) => mailFehler(e.message));
    }
    return { benutzer: b, zweck };
  }

  protected async verschickeLink(b: Benutzer, zweck: Zweck, anzeigen?: LinkAnzeigen): Promise<Ergebnis> {
    // Steht schon fest, dass der Link angezeigt wird (kein Mailversand, keine Adresse), zuerst die frische Anmeldung –
    // sonst wäre ohne sie der bisher gültige Link der Person weg. Nur nach einem Mailfehler prüft linkAnzeigen danach.
    if (anzeigen && kontoBenutzt(b) && (!this.mailer || !this.mailUrl)) anzeigen.frisch();
    await this.repo.loescheLinksVon(b.id);
    const schluessel = neuerSchluessel();
    const dauer = zweck === 'einladung' ? EINLADUNG_TAGE * TAG : ZURUECKSETZEN_STUNDEN * 60 * 60 * 1000;
    await this.repo.legeLinkAn(hasheSchluessel(schluessel), b.id, zweck, new Date(Date.now() + dauer));
    const link = `${this.appUrl.replace(/\/$/, '')}/passwort/${schluessel}`;
    // Konto ohne E-Mail-Adresse (#1963): der Link wird angezeigt wie ohne Mailversand.
    if (!this.mailer || !hatEchteEmail(b.email)) {
      await this.linkAnzeigen(b, anzeigen);
      return { benutzer: b, mailVerschickt: false, link };
    }
    // Ohne gepflegte Adresse kein Link per Mail: Die Verwaltung bekommt ihn angezeigt wie ohne Mailversand.
    const basis = this.mailUrl;
    if (!basis) {
      await this.linkAnzeigen(b, anzeigen);
      return { benutzer: b, mailVerschickt: false, link, mailFehler: t('meldungen.konten.link-ohne-adresse') };
    }
    const mailLink = `${basis}/passwort/${schluessel}`;
    // In der Sprache der Person (#729); eine neue Person hat noch keine Wahl – dann die der Installation.
    const m = mitSpracheVon(b, () =>
      zweck === 'einladung'
        ? mailtexte.einladung(b.name, b.email, mailLink, EINLADUNG_TAGE)
        : mailtexte.zuruecksetzen(b.name, b.email, mailLink, ZURUECKSETZEN_STUNDEN),
    );
    try {
      await this.mailer.sende(b.email, m.betreff, m.text);
      return { benutzer: b, mailVerschickt: true };
    } catch (err) {
      await this.linkAnzeigen(b, anzeigen);
      return { benutzer: b, mailVerschickt: false, link, mailFehler: (err as Error).message };
    }
  }
}
