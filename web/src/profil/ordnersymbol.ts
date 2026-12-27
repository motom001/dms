/**
 * Datei für das Ordnersymbol unter Windows (#2582): Seit den Updates vom Juni 2026 zeigt Windows eine Verknüpfung auf einem
 * Netzlaufwerk als leeres Blatt, bis der PC dem Laufwerk vertraut. Der Eintrag (Zone 2, „Vertrauenswürdige Sites“) gilt nur
 * für das Schema `file` und den Servernamen des Laufwerks (`host@SSL`) – nicht für die Webseite von Ablago und nur für die
 * Person, die am PC angemeldet ist. Bewusst nicht „Lokales Intranet“: Dort meldet Windows sich von selbst an.
 */
const ZONEN = 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings\\ZoneMap\\Domains';

/** Servername, wie ihn Windows für das Laufwerk bildet; null ohne https oder ohne Namen (IP-Adressen kennt Windows dort nicht). */
export function laufwerkServer(adresse: string): string | null {
  if (!URL.canParse(adresse)) return null;
  const u = new URL(adresse);
  const name = /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/i.test(u.hostname) && !/^[\d.]+$/.test(u.hostname);
  if (u.protocol !== 'https:' || !name) return null;
  return `${u.hostname}@SSL${u.port ? `@${u.port}` : ''}`;
}

/** Inhalt der Registrierungsdatei: Eintrag setzen oder (`zurueck`) genau diesen Eintrag wieder entfernen. */
export function ordnersymbolDatei(adresse: string, zurueck = false): string | null {
  const server = laufwerkServer(adresse);
  if (!server) return null;
  const zeilen = zurueck ? [`[-${ZONEN}\\${server}]`] : [`[${ZONEN}\\${server}]`, '"file"=dword:00000002'];
  return ['Windows Registry Editor Version 5.00', '', ...zeilen, ''].join('\r\n');
}
