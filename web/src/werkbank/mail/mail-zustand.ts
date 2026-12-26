import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { absenderVorschlag, anbieterFuerAdresse, domainVon, OAUTH_VERSAND_SERVER } from '../../../../shared/src/mailanbieter';
import { betriebApi, type BetriebAnsicht, type MailEingabe } from '../../api/betrieb';
import { einrichtungApi, type MailSuche } from '../../api/einrichtung';
import { useEntwurf } from '../../Speicherleiste';
import { t } from '../../sprache';
import { useRueckkehr, type Meldung } from '../Postfaecher';
import type { BetriebZustand } from '../betriebZustand';
import { adresseAus, type Feld, type MailGriff, type Weg } from './hilfen';
import type { Probe } from '../../api/betrieb';

/** Zustand des Formulars: Eingaben, Vorschläge, Suche, Probe, Meldung, Entwurf für die Speicherleiste. */
export function useMailZustand(
  s: BetriebAnsicht,
  email: string,
  sammeln?: { griff: MutableRefObject<MailGriff | null>; passwort: string },
) {
  const assistent = !!sammeln;
  const start = (): MailEingabe & { passwort: string } => ({
    aktiv: s.mail.aktiv,
    host: s.mail.host,
    port: s.mail.port,
    verbindung: s.mail.verbindung,
    benutzer: s.mail.benutzer,
    absender: s.mail.absender,
    selbstsigniert: s.mail.selbstsigniert,
    anmeldung: s.mail.anmeldung ?? 'passwort',
    anbieter: s.mail.anbieter,
    passwort: sammeln?.passwort ?? '',
  });
  const [m, setM] = useState(start);
  const [adresse, setAdresse] = useState(() => adresseAus(s.mail.absender, s.mail.benutzer) || email);
  const [vorgeschlagen, setVorgeschlagen] = useState<Set<Feld>>(new Set());
  const [loeschen, setLoeschen] = useState(false);
  const [an, setAn] = useState(email);
  const [suche, setSuche] = useState<MailSuche | null>(null);
  const [sucht, setSucht] = useState(false);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [probe, setProbe] = useState<Probe & { was: string }>();
  // Rückkehr von der Anmeldung beim Anbieter (?oauth=angemeldet bzw. ?oauthfehler=…).
  const rueckkehr = useRueckkehr(t('werkbank.mail.oauth.angemeldet'));
  const [meldung, setMeldung] = useState<Meldung | undefined>(rueckkehr);
  const [erweitert, setErweitert] = useState(!!s.mail.host && !assistent);
  // Wer schon einen Server eingetragen hat, sieht seine Angaben; sonst hilft Ablago (#2500).
  const [weg, setWeg] = useState<Weg>(s.mail.host ? 'selbst' : 'hilfe');
  /** Ein Fund, den die Person noch nicht bestätigt hat: Er steht erst nach dem Ja im Formular. */
  const [offen, setOffen] = useState(false);
  const gesucht = useRef('');
  const ent = useEntwurf(
    { ...start(), loeschen: false },
    { ...m, loeschen },
    {
      aus: assistent,
      zuruecksetzen: () => {
        setM(start());
        setLoeschen(false);
        setMeldung(undefined);
        setVorgeschlagen(new Set());
        // Auch die Suche beginnt von vorn, sonst stünde ein Fund da, der nicht mehr im Formular steht (#2500).
        const r = s.mail.host ? null : ohneNetz(adresse);
        gesucht.current = '';
        setSuche(r?.frage ? r : null);
        setOffen(false);
        setWeg(s.mail.host ? 'selbst' : 'hilfe');
      },
    },
  );
  const eingabe = (): MailEingabe => ({ ...m, passwortLoeschen: loeschen || undefined });
  return {
    assistent,
    start,
    m,
    setM,
    adresse,
    setAdresse,
    vorgeschlagen,
    setVorgeschlagen,
    loeschen,
    setLoeschen,
    an,
    setAn,
    suche,
    setSuche,
    sucht,
    setSucht,
    laeuft,
    setLaeuft,
    probe,
    setProbe,
    meldung,
    setMeldung,
    erweitert,
    setErweitert,
    weg,
    setWeg,
    offen,
    setOffen,
    rueckkehr,
    gesucht,
    ent,
    eingabe,
  };
}
export type MailZustand = ReturnType<typeof useMailZustand>;

/** Eingabe von Hand und Vorschläge aus Adresse und Fund. */
export function mailVorschlaege(x: MailZustand, s: BetriebAnsicht, email: string) {
  const { m, setM, setMeldung, setProbe, vorgeschlagen, setVorgeschlagen, an, setAn } = x;
  /** Eingabe von Hand: ist kein Vorschlag mehr. */
  const setze = (p: Partial<typeof m>) => {
    setM((x) => ({ ...x, ...p }));
    setMeldung(undefined);
    setProbe(undefined);
    setVorgeschlagen((v) => {
      const n = new Set(v);
      for (const k of Object.keys(p)) n.delete(k as Feld);
      return n;
    });
  };

  /** Vorschläge aus Adresse und Fund – nur in leere oder selbst vorgeschlagene Felder; ein bestätigter Server immer. */
  function schlageVor(adr: string, fund: MailSuche['fund'], bestaetigt = false) {
    if (!domainVon(adr)) return;
    setProbe(undefined);
    const n = { ...m };
    const neu = new Set(vorgeschlagen);
    const vor = (f: Feld, wert: unknown, setz: () => void) => {
      if (!wert || vorgeschlagen.has(f)) {
        setz();
        neu.add(f);
      }
    };
    vor('benutzer', m.benutzer, () => {
      n.benutzer = fund?.benutzer === 'lokalteil' ? adr.split('@')[0] : adr;
    });
    vor('absender', m.absender, () => {
      n.absender = absenderVorschlag(adr, s.ablage);
    });
    if (fund) {
      vor('host', bestaetigt ? '' : m.host, () => {
        n.host = fund.host;
      });
      if (neu.has('host')) {
        n.port = fund.port;
        n.verbindung = fund.verbindung;
        neu.add('port');
        neu.add('verbindung');
      }
    } else if (vorgeschlagen.has('host')) {
      // Nichts gefunden: ein früherer Vorschlag (andere Domain) passt nicht mehr.
      n.host = '';
      n.port = 587;
      n.verbindung = 'starttls';
      for (const f of ['host', 'port', 'verbindung'] as Feld[]) neu.delete(f);
    }
    if (!m.aktiv && !s.mail.host && fund) {
      n.aktiv = true;
      neu.add('aktiv');
    }
    if (!an || an === email || vorgeschlagen.has('an')) {
      setAn(adr);
      neu.add('an');
    }
    setM(n);
    setVorgeschlagen(neu);
  }
  return { setze, schlageVor };
}

/** Was Ablago ohne Netzaufruf weiß: der Anbieter aus der eingebauten Liste, sonst die Frage, ob es nachsehen darf. */
function ohneNetz(adresse: string): MailSuche | null {
  const domain = domainVon(adresse);
  if (!domain) return null;
  const a = anbieterFuerAdresse(adresse);
  if (!a) return { domain, gefragt: [], fund: null, frage: true };
  const { host, port, verbindung, id } = a;
  return { domain, gefragt: [], fund: { host, port, verbindung, quelle: 'liste', anbieter: id, benutzer: 'adresse', bei: null } };
}

/** Beim Öffnen: Vorschlag aus der eingebauten Liste – ohne Netzaufruf. */
export function useStartVorschlag(x: MailZustand, s: BetriebAnsicht, schlageVor: ReturnType<typeof mailVorschlaege>['schlageVor']) {
  const { adresse, setSuche, gesucht } = x;
  useEffect(() => {
    if (s.mail.host) return;
    const r = ohneNetz(adresse);
    if (!r) return;
    gesucht.current = adresse.trim();
    setSuche(r);
    schlageVor(adresse, r.fund);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- Vorschlag nur beim ersten Anzeigen, spätere Eingaben nicht überschreiben
}

/** Server finden, Anmeldung wählen, speichern, prüfen und Testmail. */
export function mailAktionen(
  x: MailZustand,
  o: {
    b?: BetriebZustand;
    aktualisieren?: () => Promise<void>;
    oauthAnbieter: 'microsoft' | 'google' | undefined;
    setze: (p: Partial<MailZustand['m']>) => void;
    schlageVor: ReturnType<typeof mailVorschlaege>['schlageVor'];
    /** „Was Ablago darf“ steht auf „Auch im Netz“: Ablago darf ohne Rückfrage nachsehen (#2500). */
    darfNetz: boolean;
  },
) {
  const { adresse, gesucht, setSucht, assistent, setSuche, setErweitert, setMeldung, m, setM, setLaeuft, setLoeschen } = x;
  const { vorgeschlagen, setOffen, setVorgeschlagen, eingabe, setProbe, an } = x;
  const { b, aktualisieren, oauthAnbieter, setze, schlageVor, darfNetz } = o;
  /** Einen Fund zeigen. Aus dem Netz, oder wenn schon ein anderer Server dasteht, gilt er erst nach dem Ja (#2500). */
  function zeige(adr: string, r: MailSuche) {
    const anderer = !!m.host && !vorgeschlagen.has('host') && m.host.toLowerCase() !== r.fund?.host;
    const fragen = !!r.fund && (r.fund.quelle !== 'liste' || anderer);
    setSuche(r);
    setOffen(fragen);
    schlageVor(adr, fragen ? null : r.fund);
  }
  /** Im Netz suchen – nur nach einem Ja (Knopf) oder wenn „Was Ablago darf“ es erlaubt; Thunderbird nur auf Knopfdruck. */
  async function finden(thunderbird = false) {
    const adr = adresse.trim();
    if (!domainVon(adr)) return;
    gesucht.current = adr;
    setSucht(true);
    try {
      // Vor der Einrichtung mit Einrichtungscode statt Anmeldung (#804).
      const r = await (assistent ? einrichtungApi.einrichtungMailFinden : betriebApi.mailFinden)(adr, thunderbird);
      if (gesucht.current !== adr) return; // inzwischen eine andere Adresse oder selbst eingetragen
      zeige(adr, r);
      if (!r.fund && !thunderbird) setErweitert(true);
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setSucht(false);
    }
  }
  /** Neue Adresse (beim Verlassen des Felds) oder „Hilf mir dabei“: eingebaute Liste, sonst fragen oder, wenn erlaubt, gleich suchen. */
  function adresseFertig(weg: Weg = x.weg) {
    const adr = adresse.trim();
    if (gesucht.current === adr) return;
    const r = ohneNetz(adr);
    if (!r) return;
    gesucht.current = adr;
    if (weg === 'selbst') return schlageVor(adr, r.fund);
    // Auch vor der Suche: Ein Vorschlag zur alten Adresse verschwindet, bevor jemand sein Passwort dorthin schickt.
    zeige(adr, r);
    if (r.frage && darfNetz) void finden();
  }
  /** „Stimmt das?“ – Ja: Der gefundene Server kommt ins Formular. */
  function uebernehmen() {
    setOffen(false);
    schlageVor(adresse.trim(), x.suche?.fund ?? null, true);
  }
  function wegWaehlen(weg: Weg) {
    x.setWeg(weg);
    setOffen(false);
    setErweitert(weg === 'selbst');
    gesucht.current = '';
    if (weg === 'hilfe') adresseFertig(weg);
    else setSuche(null);
  }
  function anmeldungWaehlen(art: 'passwort' | 'oauth') {
    if (art === 'oauth' && oauthAnbieter) {
      const host = OAUTH_VERSAND_SERVER[oauthAnbieter].includes(m.host.toLowerCase()) ? m.host : OAUTH_VERSAND_SERVER[oauthAnbieter][0];
      setze({
        anmeldung: 'oauth',
        anbieter: oauthAnbieter,
        host,
        verbindung: m.verbindung === 'keine' ? 'starttls' : m.verbindung,
        benutzer: m.benutzer.includes('@') ? m.benutzer : adresse,
        selbstsigniert: false,
      });
    } else setze({ anmeldung: 'passwort', anbieter: undefined });
  }

  async function speichern(ev?: FormEvent) {
    ev?.preventDefault();
    setLaeuft('speichern');
    try {
      b!.setStand({ ...b!.stand!, ...(await betriebApi.mailSpeichern(eingabe())) });
      setM((x) => ({ ...x, passwort: '' }));
      setLoeschen(false);
      setVorgeschlagen(new Set());
      await aktualisieren?.();
      setMeldung({ art: 'gut', text: t('werkbank.mail.gespeichert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setLaeuft(null);
    }
  }
  async function teste(was: 'pruefen' | 'testmail') {
    setLaeuft(was);
    setProbe(undefined);
    try {
      const p = was === 'pruefen' ? await betriebApi.mailPruefen(eingabe(), assistent) : await betriebApi.testmail(eingabe(), an);
      setProbe({ ...p, was });
    } catch (x) {
      setProbe({ ok: false, meldung: (x as Error).message, was });
    } finally {
      setLaeuft(null);
    }
  }

  return { finden, adresseFertig, uebernehmen, wegWaehlen, anmeldungWaehlen, speichern, teste };
}
