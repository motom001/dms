/** Netz in Aufrufen für einen Benutzer (#2164): welche Adressen ein Paket für ihn abrufen darf. */
import { registrierbareDomain } from '../grundlagen/public-suffix';

/**
 * Aufruf für einen Benutzer (#2164): Netz zusätzlich zur Adresse, die er selbst eingetragen hat – nur `https://`, nur
 * öffentliche Ziele (außer der Admin hat den Host fürs Heimnetz freigegeben), Host mit Port oder ein Host derselben
 * registrierbaren Domain. Dienst-Adressen der Verwaltung gelten in solchen Aufrufen nicht.
 */
export interface BenutzerNetz {
  id: string;
  adresse: string | null;
  heimnetz: boolean;
}
/** Host mit Port (https: Vorgabe 443) – so vergleicht der Läufer Benutzer-Adressen. */
const hostPort = (u: URL) => `${u.hostname.toLowerCase()}:${u.port || (u.protocol === 'https:' ? '443' : '80')}`;

/**
 * Darf ein Aufruf für einen Benutzer diese Adresse abrufen (#2164)? `genau`: Host und Port der eingetragenen Adresse
 * (CalDAV braucht die Wurzel, nicht nur den Pfad darunter). `domain`: ein anderer Host derselben registrierbaren Domain
 * mit demselben Port (iCloud leitet auf `p42-caldav.icloud.com` weiter) – nicht bei IP-Adressen und nicht unter einer
 * Endung aus dem privaten Teil der Public Suffix List. Nur `https://`, keine Zugangsdaten, keine kodierten Schrägstriche.
 */
export function benutzerZiel(url: string, adresse: string | null): 'genau' | 'domain' | null {
  if (!adresse) return null;
  let u: URL, a: URL;
  try {
    u = new URL(url);
    a = new URL(adresse);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || a.protocol !== 'https:' || u.username || u.password || /%2f|%5c/i.test(u.pathname)) return null;
  if (hostPort(u) === hostPort(a)) return 'genau';
  const d = registrierbareDomain(a.hostname);
  if (!d || (u.port || '443') !== (a.port || '443')) return null;
  return registrierbareDomain(u.hostname) === d ? 'domain' : null;
}
