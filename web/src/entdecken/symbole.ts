import type { TippBereich } from '../../../shared/src/entdecken';

/**
 * Symbole im Karteikasten „Ablago entdecken“ (#2405): Lucide-Namen aus der Auswahl der Ansichtssymbole
 * (`ansichtsymbol-formen.ts`), dazu „suche“ aus Symbol.tsx. Ein Tipp ohne eigenes Symbol (Pakete, eigene) trägt das seines Themas; für Ablagos eigene
 * Tipps meldet ein Test fehlende.
 */
export const THEMA_SYMBOLE: Readonly<Record<TippBereich, string>> = {
  suche: 'suche',
  post: 'mail',
  fristen: 'list-checks',
  mappen: 'folder',
  konto: 'user',
  verwalten: 'wrench',
};

export const TIPP_SYMBOLE: Readonly<Record<string, string>> = {
  zum_nachsehen: 'clipboard-check',
  suche_in_dokumenten: 'scan-text',
  archivnummer: 'tag',
  erweiterte_suche: 'list-checks',
  meintest_auch_bei_treffern: 'message-circle-question-mark',
  klingt_aehnlich: 'ear',
  frag_deine_ablage: 'message-circle-question-mark',
  fragen_oder_suchen: 'suche',
  favoriten: 'star',
  knoepfe: 'palette',
  zu_erledigen_monat: 'calendar',
  erinnern: 'bell',
  abwesenheit: 'luggage',
  zusammenfassung: 'mail',
  neue_post_zuordnen: 'inbox',
  post_ablegen: 'camera',
  neue_post_gruende: 'message-circle-question-mark',
  mail_original: 'mail',
  mail_ins_fenster: 'mails',
  teilen_an_ablago: 'smartphone',
  meine_geraete: 'tablet-smartphone',
  mailserver_finden: 'mail',
  postfach_hilfe: 'mail',
  pakete_mehrere: 'boxes',
  auftraege_assistent: 'list-checks',
  paket_wuenschen: 'hand-helping',
  schriftgroesse: 'glasses',
  startseite_kachel: 'house',
  laufwerk: 'hard-drive',
  laufwerk_aufbau: 'network',
  frist_aufheben: 'calendar-clock',
  ruhezeit: 'timer',
  dynamische_ansicht: 'folder-open',
  ansicht_neue_mappe: 'clipboard-list',
  liste_sortierung: 'list-checks',
  rundgang: 'map',
  pakete: 'boxes',
  demodaten: 'presentation',
  benutzer_einladen: 'users',
  sicherung: 'archive',
  eigene_ansicht: 'files',
  mitgeliefert_umzug: 'boxes',
  ablago_system: 'activity',
  trefferquote: 'gauge',
  selbsttest: 'clipboard-check',
  archivfassungen_neu: 'file-clock',
  auskunftsanfrage_melden: 'file-user',
  auskunft_benutzer: 'user-check',
  dokumentname_vorschlag: 'file-pen',
  gegenseite: 'handshake',
  feldname_je_art: 'receipt-text',
};

export const RUNDGANG_SYMBOLE: Readonly<Record<string, string>> = {
  ablago: 'folder-open',
  werkbank: 'wrench',
  mappe: 'folder',
  konto: 'user',
  dienste_im_netz: 'shield-check',
  eigene_ansicht: 'files',
};

/** Symbol eines Tipps; Tipps aus Paketen tragen einen Schlüssel, der hier nicht steht. */
export const tippSymbol = (x: { schluessel: string; bereich: TippBereich }) => TIPP_SYMBOLE[x.schluessel] ?? THEMA_SYMBOLE[x.bereich];
export const rundgangSymbol = (schluessel: string) => RUNDGANG_SYMBOLE[schluessel] ?? 'map';
