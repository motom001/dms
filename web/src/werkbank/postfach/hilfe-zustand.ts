import { useEffect, useRef, useState } from 'react';
import { anbieterFuerServer, domainVon, type MailAnbieter } from '../../../../shared/src/mailanbieter';
import { tagIn } from '../../../../shared/src/region';
import { eingaengeApi, type PostfachEingabe } from '../../api/eingaenge';
import type { MailSuche } from '../../api/einrichtung';
import { t } from '../../sprache';
import { ohneNetz } from '../mail/hilfen';
import { NEU } from './hilfen';

/** „Welche E-Mails darf ich holen?“ (#2495) */
export type Auswahl = 'ordner' | 'absender' | 'alles';
/** Ordner im Postfach: Hierher legt die Person, was Ablago holen soll, bzw. hierher verschiebt Ablago Übernommenes. */
const ORDNER = 'Ablago';

/** Aus der Auswahl in Alltagsworten werden die Felder des Postfachs. */
function auswahlFelder(auswahl: Auswahl, aeltere: boolean): Partial<PostfachEingabe> {
  if (auswahl === 'ordner') return { ordner: ORDNER, absender: '', nachher: 'gelesen', seit: null, ordnerAnlegen: true };
  if (auswahl === 'absender') return { ordner: 'INBOX', nachher: 'gelesen', seit: aeltere ? null : tagIn() };
  return { ordner: 'INBOX', absender: '', nachher: 'verschieben', zielordner: ORDNER, seit: null };
}

/** Passt das Passwort vom Versand zu Adresse und Server (#2535), nimmt die Hilfe es, bis die Person den Haken entfernt. */
function useVersandpasswort({ server, verschluesselung, benutzer }: PostfachEingabe, fragen: boolean) {
  const [versandPasst, setPasst] = useState(false);
  const [gewuenscht, setVomVersand] = useState(true);
  useEffect(() => {
    setPasst(false);
    setVomVersand(true);
    if (!fragen || !server) return;
    let gilt = true;
    eingaengeApi.postfachVersandpasswort({ server, verschluesselung, benutzer }).then(
      (r) => gilt && setPasst(r.passt),
      () => {}, // Ohne Antwort trägt die Person das Passwort selbst ein.
    );
    return () => {
      gilt = false;
    };
  }, [fragen, server, verschluesselung, benutzer]);
  return { versandPasst, vomVersand: versandPasst && gewuenscht, setVomVersand };
}

/** Was noch fehlt, bevor sich speichern oder proben lässt. */
function wasFehlt(x: { e: PostfachEingabe; nurOAuth: boolean; vomVersand: boolean; auswahl: Auswahl }): string | undefined {
  if (!x.e.server) return t('werkbank.postfaecher.hilfe.fehlt-server');
  if (x.nurOAuth) return t('werkbank.postfaecher.hilfe.fehlt-microsoft');
  if (!x.e.passwort && !x.vomVersand) return t('werkbank.postfaecher.hilfe.fehlt-passwort');
  if (x.auswahl === 'absender' && !String(x.e.absender).trim()) return t('werkbank.postfaecher.hilfe.fehlt-absender');
  return undefined;
}

/** Zustand der Hilfe: Adresse, Suche nach dem Server und die Auswahl. Server, Benutzer und Passwort stehen im Postfach `e`. */
export function usePostfachHilfe(e: PostfachEingabe, setE: (e: PostfachEingabe) => void, darfNetz: boolean) {
  const [aktiv, setAktiv] = useState(true);
  const [adresse, setAdresse] = useState('');
  const [suche, setSuche] = useState<MailSuche | null>(null);
  const [offen, setOffen] = useState(false);
  const [sucht, setSucht] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const [auswahl, setAuswahl] = useState<Auswahl>('ordner');
  const [aeltere, setAeltere] = useState(false);
  const gesucht = useRef('');
  const anbieter: MailAnbieter | null = e.server ? anbieterFuerServer(e.server) : null;
  /** Outlook.com und Microsoft 365: Abholen geht dort nur mit einer eigenen App-Registrierung. */
  const nurOAuth = !!anbieter && !anbieter.abholen;

  const { versandPasst, vomVersand, setVomVersand } = useVersandpasswort(e, aktiv && !nurOAuth);

  /** Server ins Postfach übernehmen; ohne Fund ist auch das Passwort weg, denn es galt dem alten Server. */
  const uebernimm = (adr: string, fund: MailSuche['fund']) =>
    setE({
      ...e,
      server: fund?.host ?? '',
      port: fund?.port ?? NEU.port,
      verschluesselung: fund?.verbindung ?? NEU.verschluesselung,
      benutzer: fund?.benutzer === 'lokalteil' ? adr.split('@')[0] : adr,
      passwort: fund && fund.host === e.server ? e.passwort : '',
    });
  /** Aus der Liste gilt ein Fund gleich, aus dem Netz erst nach dem Ja (#2500). */
  const zeige = (adr: string, r: MailSuche) => {
    const fragen = !!r.fund && r.fund.quelle !== 'liste';
    setSuche(r);
    setOffen(fragen);
    uebernimm(adr, fragen ? null : r.fund);
  };
  async function finden(thunderbird = false) {
    const adr = adresse.trim();
    if (!domainVon(adr)) return;
    gesucht.current = adr;
    setFehler(undefined);
    setSucht(true);
    try {
      const r = await eingaengeApi.postfachFinden(adr, thunderbird);
      if (gesucht.current === adr) zeige(adr, r);
    } catch (x) {
      setFehler((x as Error).message);
    } finally {
      setSucht(false);
    }
  }
  /** Adresse fertig (beim Verlassen des Felds): eingebaute Liste, sonst fragen oder, wenn erlaubt, gleich suchen. */
  function adresseFertig() {
    const adr = adresse.trim();
    if (gesucht.current === adr) return;
    const r = ohneNetz(adr, 'imap');
    if (!r) return;
    gesucht.current = adr;
    zeige(adr, r);
    if (r.frage && darfNetz) void finden();
  }
  function bestaetigen() {
    setOffen(false);
    uebernimm(adresse.trim(), suche?.fund ?? null);
  }
  /** Zu den Feldern für Fachleute; ein gefundener Server und die Auswahl kommen mit. */
  function selbst(x: Partial<PostfachEingabe> = {}) {
    const { ordnerAnlegen: _, ...felder } = e.server ? auswahlFelder(auswahl, aeltere) : {};
    setE({ ...e, ...felder, benutzer: e.benutzer || adresse.trim(), name: e.name || adresse.trim(), ...x });
    setAktiv(false);
  }
  /** Was gespeichert und geprobt wird. Den Namen kann man später ändern. */
  const eingabe: PostfachEingabe = {
    ...e,
    name: e.name || adresse.trim(),
    ...auswahlFelder(auswahl, aeltere),
    ...(vomVersand ? { passwort: '', passwortVomVersand: true } : {}),
  };
  const fehlt = wasFehlt({ e, nurOAuth, vomVersand, auswahl });
  function zuruecksetzen() {
    setAktiv(true);
    setAdresse('');
    setSuche(null);
    setOffen(false);
    setFehler(undefined);
    setAuswahl('ordner');
    setAeltere(false);
    gesucht.current = '';
  }
  return {
    aktiv,
    setAktiv,
    adresse,
    setAdresse,
    adresseFertig,
    suche,
    offen,
    sucht,
    fehler,
    finden,
    bestaetigen,
    selbst,
    anbieter,
    nurOAuth,
    versandPasst,
    vomVersand,
    setVomVersand,
    auswahl,
    setAuswahl,
    aeltere,
    setAeltere,
    eingabe,
    fehlt,
    zuruecksetzen,
  };
}
export type PostfachHilfeZustand = ReturnType<typeof usePostfachHilfe>;
