import { HashBusy, hashQueue, SCRYPT_PARAMETERS, scryptPasswords, type ScryptParameters } from '@basis-app/server/sign-in';
import { createHash, randomBytes } from 'node:crypto';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';

/**
 * Passwörter: scrypt aus Node, ohne native Zusatzbibliothek (läuft auf jedem NAS). Gerechnet und geprüft wird mit
 * basis-app; Ablago bleibt bei der Form `scrypt$N$r$p$salz$hash`, damit eine ältere Version und jede Sicherung die Hashes
 * weiter lesen können. Jeder Hash trägt seine Parameter: Schwächere werden beim nächsten erfolgreichen Anmelden neu
 * gespeichert (`hashVeraltet`), stärkere bleiben, wie sie sind. Je Prozess laufen höchstens `GLEICHZEITIG` Durchläufe,
 * `WARTEND_HOECHSTENS` warten; darüber antwortet Ablago sofort mit 503 und `Retry-After` (#1358).
 */
export const SCRYPT: Readonly<ScryptParameters> = SCRYPT_PARAMETERS;
export const WARTEND_HOECHSTENS = 50;
export const GLEICHZEITIG = 2;

/**
 * Parameter für neue Hashes. Nur Tests setzen schnellere (`setzeTestParameter`, über `server/test/schnell.ts` beim Start
 * der Tests); eine Umgebungsvariable wählt nichts – so speichert eine Installation nie versehentlich schwache Hashes.
 */
let aktuell: Readonly<ScryptParameters> = SCRYPT;
let passwoerter = scryptPasswords(aktuell);
export function aktuelleParameter(): Readonly<ScryptParameters> {
  return aktuell;
}
/** Nur für Tests: schnellere Parameter, damit die Testlaufzeit nicht steigt (`server/test/schnell.ts`). */
export function setzeTestParameter(x: Readonly<ScryptParameters> | null) {
  aktuell = x ?? SCRYPT;
  passwoerter = scryptPasswords(aktuell);
}

/** Prüfung abgewiesen, weil die Warteschlange voll ist (503 mit `Retry-After`). */
export const istWarteschlangeVoll = (e: unknown) =>
  e instanceof Fachfehler && e.status === 503 && (e.details as { passwortpruefung?: unknown } | undefined)?.passwortpruefung === true;

/** Für Tests: laufende und wartende Durchläufe dieses Prozesses. */
export function scryptStand() {
  const { running, waiting } = hashQueue();
  return { laufend: running, wartend: waiting };
}

/** Volle Warteschlange als Antwort von Ablago – für bekannte und unbekannte Adressen gleich. */
function abgewiesen(e: unknown): never {
  if (e instanceof HashBusy)
    throw new Fachfehler(503, t('meldungen.anmeldesperre.passwortpruefung-voll'), {
      retryAfter: e.retryAfterSeconds,
      passwortpruefung: true,
    });
  throw e;
}

export async function hashePasswort(passwort: string): Promise<string> {
  return passwoerter.hash(passwort).catch(abgewiesen);
}

/** Ohne lesbaren Hash wird gleich viel gerechnet, damit die Antwortzeit nichts verrät. */
export async function pruefePasswort(passwort: string, gespeichert: string | null | undefined): Promise<boolean> {
  return (await passwoerter.verify(passwort, gespeichert).catch(abgewiesen)).ok;
}

/** Ist der Hash schwächer als die aktuellen Parameter (#1358) – weniger Arbeit `N·r·p` oder ein kürzerer Hash? */
export function hashVeraltet(gespeichert: string | null | undefined): boolean {
  return passwoerter.stale(gespeichert);
}

/** Zufälliger Schlüssel für Sitzungen und Links (256 Bit, URL-tauglich). */
export const neuerSchluessel = () => randomBytes(32).toString('base64url');

/** In der Datenbank liegt nur der Hash eines Schlüssels. */
export const hasheSchluessel = (s: string) => createHash('sha256').update(s).digest('hex');
