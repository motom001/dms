import { t } from '../sprache/sprache';

/** Fehler der Verbindung in verständlichen Worten. */
export function verstaendlich(e: unknown, oauth = false): string {
  const x = e as { authenticationFailed?: boolean; mailboxMissing?: boolean; code?: string; message?: string; responseText?: string };
  const m = `${x.message ?? ''} ${x.responseText ?? ''}`;
  if (oauth && (x.authenticationFailed || /AUTHENTICATIONFAILED|authentication failed|invalid credentials|AUTHENTICATE failed/i.test(m)))
    return t('meldungen.postfach.anmeldung-per-oauth-abgelehnt');
  if (x.authenticationFailed || /AUTHENTICATIONFAILED|authentication failed|invalid credentials|LOGIN failed/i.test(m))
    return t('meldungen.postfach.anmeldung-abgelehnt-benutzername');
  if (
    ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'ECONNRESET'].includes(x.code ?? '') ||
    /timeout|getaddrinfo|connect/i.test(m)
  )
    return t('meldungen.postfach.server-nicht-erreichbar-adresse', { wert: x.code ?? t('meldungen.postfach.keine-antwort') });
  if (/CERT|certificate|self[- ]signed|SSL|TLS/i.test(`${x.code ?? ''} ${m}`))
    return t('meldungen.postfach.zertifikat-ungueltig-oder', { wert: String(x.code ?? x.message) });
  if (x.mailboxMissing || /mailbox|NONEXISTENT|doesn.t exist/i.test(m))
    return t('meldungen.postfach.ordner-nicht-gefunden', { message: String(x.responseText || x.message) });
  return x.message || t('meldungen.postfach.unbekannter-fehler-beim-abruf');
}
