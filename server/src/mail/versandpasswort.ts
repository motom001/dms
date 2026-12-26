import { registrableDomain } from '@basis-app/packages/public-suffix';
import { anbieterFuerServer } from '../../../shared/src/mailanbieter';

/** Zugang, für den das Passwort gelten soll – ohne das Passwort selbst. */
export interface AbrufZiel {
  server: string;
  verschluesselung: string;
  benutzer: string;
}

/** Gehören zwei Server demselben Betreiber? Gleicher Name, gleicher bekannter Anbieter oder gleiche Domain. */
function gleicherBetreiber(a: string, b: string): boolean {
  if (a === b) return true;
  const anbieter = anbieterFuerServer(a);
  if (anbieter && anbieter === anbieterFuerServer(b)) return true;
  const domain = registrableDomain(a);
  return !!domain && domain === registrableDomain(b);
}

/**
 * Darf ein neues Postfach das gespeicherte Passwort des Versands übernehmen (#2535)? Nur für dieselbe E-Mail-Adresse,
 * nur verschlüsselt und nur bei demselben Betreiber: Sonst ließe sich das gespeicherte Passwort an einen beliebigen
 * Server schicken (#358).
 */
export function versandPasswortPasst(
  versand: { host: string; benutzer: string; absender: string; anmeldung: string },
  ziel: AbrufZiel,
): boolean {
  if (versand.anmeldung !== 'passwort' || !['ssl', 'starttls'].includes(ziel.verschluesselung)) return false;
  const benutzer = ziel.benutzer.trim().toLowerCase();
  const adresse = (/<([^>]+)>\s*$/.exec(versand.absender)?.[1] ?? versand.absender).trim().toLowerCase();
  const eigene = [versand.benutzer.trim().toLowerCase(), adresse, adresse.split('@')[0]].filter(Boolean);
  return eigene.includes(benutzer) && gleicherBetreiber(versand.host.toLowerCase(), ziel.server.trim().toLowerCase());
}
