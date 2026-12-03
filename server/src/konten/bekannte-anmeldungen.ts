/**
 * Geprüfte Anmeldungsangaben für den Überlastschutz (#1870): Der Überlastschutz zählt im `onRequest`, bevor die Route
 * Cookie oder Schlüssel prüft. Damit ungeprüfte Angaben nicht die Plätze für Angemeldete belegen, merkt sich jeder
 * Prozess hier, welche Sitzungs-Cookies und `Authorization`-Köpfe zuletzt gültig waren – nur als Hash, höchstens
 * 24 Stunden und in begrenzter Zahl. Das entscheidet nur, wie eine Anfrage gezählt wird, nie über den Zugang: Sperren,
 * Abmelden und Löschen prüft die Route weiter mit jeder Anfrage. Unbekannte Angaben (neuer Prozess, abgelaufen,
 * gefälscht) zählen wie Anfragen ohne Anmeldung.
 */
import { hasheSchluessel } from '../anmeldung/passwort';

/** So lange gilt eine geprüfte Angabe als bekannt; jede Prüfung verlängert (danach prüft der Eingang sie wieder). */
export const BEKANNT_MS = 24 * 60 * 60_000;
/** Höchstens so viele je Prozess; darüber fallen die ältesten heraus. */
export const BEKANNT_MAX = 20_000;

export class BekannteAnmeldungen {
  private bis = new Map<string, number>();
  constructor(private uhr: () => number = Date.now) {}

  /** Nach erfolgreicher Prüfung durch die Route. */
  merke(wert: string | undefined) {
    if (!wert) return;
    const h = hasheSchluessel(wert);
    this.bis.delete(h);
    this.bis.set(h, this.uhr() + BEKANNT_MS);
    if (this.bis.size > BEKANNT_MAX) this.bis.delete(this.bis.keys().next().value!);
  }

  kennt(wert: string | undefined): boolean {
    if (!wert) return false;
    const h = hasheSchluessel(wert);
    const b = this.bis.get(h);
    if (b === undefined) return false;
    if (b < this.uhr()) {
      this.bis.delete(h);
      return false;
    }
    return true;
  }
}

/** Eine je Prozess. */
export const bekannteAnmeldungen = new BekannteAnmeldungen();
