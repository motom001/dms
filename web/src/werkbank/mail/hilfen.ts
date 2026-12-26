import { anbieterFuerAdresse, domainVon, IMAP_PORT } from '../../../../shared/src/mailanbieter';
import type { MailEingabe } from '../../api/betrieb';
import type { MailSuche, Verbindung } from '../../api/einrichtung';

/** Angaben, wie sie im Formular stehen – das Passwort nur im Speicher des Assistenten, nie in sessionStorage. */
export type MailAngaben = Pick<MailEingabe, 'aktiv' | 'host' | 'port' | 'verbindung' | 'benutzer' | 'absender' | 'selbstsigniert'> & {
  passwort: string;
};
export interface MailGriff {
  /** Die sichtbaren Angaben für den Sammelstand (#804) – speichert nichts. */
  sammle(): MailAngaben;
}

/** „Kennst du die technischen Daten?“ (#2500): selbst eintragen oder mit Hilfe suchen. */
export type Weg = 'selbst' | 'hilfe';

export type Feld = 'host' | 'port' | 'verbindung' | 'benutzer' | 'absender' | 'an' | 'aktiv';
export const portFuer = (v: Verbindung) => (v === 'ssl' ? 465 : v === 'starttls' ? 587 : 25);
export const adresseAus = (absender: string, benutzer: string) =>
  /<([^>]+)>\s*$/.exec(absender)?.[1] ?? (benutzer.includes('@') ? benutzer : absender.includes('@') ? absender.trim() : '');
export const QUELLE: Record<NonNullable<MailSuche['fund']>['quelle'], string> = {
  liste: 'werkbank.mail.quelle.liste',
  dns: 'werkbank.mail.quelle.dns',
  mx: 'werkbank.mail.quelle.mx',
  autoconfig: 'werkbank.mail.quelle.autoconfig',
  hoster: 'werkbank.mail.quelle.hoster',
  mxserver: 'werkbank.mail.quelle.mxserver',
  thunderbird: 'werkbank.mail.quelle.thunderbird',
};

/**
 * Was Ablago ohne Netzaufruf weiß: der Server zum Versenden oder Abholen aus der eingebauten Liste, sonst die Frage, ob
 * es nachsehen darf.
 */
export function ohneNetz(adresse: string, dienst: 'smtp' | 'imap' = 'smtp'): MailSuche | null {
  const domain = domainVon(adresse);
  if (!domain) return null;
  const a = anbieterFuerAdresse(adresse);
  if (!a) return { domain, gefragt: [], fund: null, frage: true };
  const server =
    dienst === 'imap'
      ? { host: a.imap, port: IMAP_PORT, verbindung: 'ssl' as const }
      : { host: a.host, port: a.port, verbindung: a.verbindung };
  return { domain, gefragt: [], fund: { ...server, quelle: 'liste', anbieter: a.id, benutzer: 'adresse', bei: null } };
}
