import {
  checkIssuer,
  type FetchPort,
  type FetchPurpose,
  type JsonWebKey,
  OidcClient,
  OidcError,
  type OidcErrorKey,
  providerMessage,
  verifyIdToken,
} from '@basis-app/server/sign-in';
import { holeBild } from './bild-abruf';
import type { Rolle } from '../../../shared/src/model';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { speicherKurzzustand, type Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { alsShortState } from '../zwischenspeicher/kurzzustand-basis';
import { protokoll } from '../protokoll/protokoll';
import { extern } from '../system/externmessung';
import { t } from '../sprache/sprache';

/**
 * Anmeldung über OpenID Connect (#241): Das Gespräch mit dem Anbieter führt basis-app (`OidcClient`: Authorization Code
 * Flow mit PKCE, state und nonce, Prüfung des ID-Tokens gegen die Schlüssel des Anbieters). Hier liegen die Einstellung,
 * wer die Person ist, das Profilbild und die Texte von Ablago.
 */

import { BILD_MAX } from '../../../shared/src/profilbild';
export type { JsonWebKey };
const log = protokoll.modul('konto');

/** Das Nötigste von fetch (ohne DOM-Typen), damit Tests einen Anbieter nachstellen können. */
export type Abruf = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
  arrayBuffer?(): Promise<ArrayBuffer>;
  headers?: { get(name: string): string | null };
}>;

export interface OidcEinstellung {
  aktiv: boolean;
  /** Aussteller (issuer), z. B. https://login.microsoftonline.com/<tenant>/v2.0 */
  aussteller: string;
  clientId: string;
  /** Verschlüsselt mit dem Schlüssel des DMS. */
  clientSecret: string;
  /** Beschriftung des Knopfes auf der Anmeldeseite. */
  knopf: string;
  /** Unbekannte E-Mail-Adressen als neue Benutzer anlegen (sonst nur vorhandene). */
  anlegen: boolean;
  /** Rolle neuer Benutzer. */
  standardrolle: Rolle;
  /** Gruppe beim Anbieter, deren Mitglieder Administratoren sind (leer: Rollen nur im DMS). */
  adminGruppe: string;
  /** Name des Claims mit den Gruppen. */
  gruppenClaim: string;
  /** Anmeldung mit Passwort nur noch für Administratoren (Notzugang). */
  lokalNurAdmins: boolean;
  /** Beim Abmelden auch beim Anbieter abmelden. */
  abmeldenBeimAnbieter: boolean;
  /** Profilbilder des Anbieters verwenden (#431); aus = nicht abrufen, übernommene fallen bei der nächsten Anmeldung weg. */
  bilder: boolean;
  /** Benutzer dieses Anbieters dürfen ihr Bild selbst ändern; aus = es kommt immer vom Anbieter. */
  bildAendern: boolean;
}
export type OidcAnsicht = Omit<OidcEinstellung, 'clientSecret'> & { secretGesetzt: boolean };

export const OIDC_STANDARD: OidcEinstellung = {
  aktiv: false,
  aussteller: '',
  clientId: '',
  clientSecret: '',
  knopf: t('meldungen.oidc.mit-firmenkonto-anmelden'),
  anlegen: false,
  standardrolle: 'mitglied',
  adminGruppe: '',
  gruppenClaim: 'groups',
  lokalNurAdmins: false,
  abmeldenBeimAnbieter: true,
  bilder: true,
  bildAendern: true,
};

export interface AnbieterIdentitaet {
  /** Feste Kennung der Person beim Anbieter; nur sie (mit dem Aussteller) erkennt einen Benutzer wieder. */
  sub: string;
  /** Leer, wenn der Anbieter keine liefert oder sie ausdrücklich als unbestätigt meldet (`ohneEmail`). */
  email: string;
  ohneEmail?: 'fehlt' | 'unbestaetigt';
  /** true: Die Adresse stammt aus dem Anmeldenamen. Den kann man bei manchen Anbietern frei wählen – er beweist nichts. */
  ausAnmeldename?: boolean;
  name: string;
  gruppen: string[];
  /**
   * Profilbild beim Anbieter holen (#431), falls er eines nennt: Claim `picture` (https) oder bei Microsoft Entra das
   * Foto über Microsoft Graph. Läuft auf dem Server; null = keines.
   */
  bild?: () => Promise<Buffer | null>;
}

/** Warum basis-app abgelehnt hat, in den Worten von Ablago. */
const TEXTE: Partial<Record<OidcErrorKey, (w: Record<string, string | number>) => string>> = {
  issuerInvalid: () => t('meldungen.oidc.die-adresse-des-anbieters'),
  issuerHttps: () => t('meldungen.oidc.der-anbieter-muss-ueber'),
  issuerQuery: () => t('meldungen.oidc.die-adresse-des-anbieters-2'),
  tokenInvalid: () => t('meldungen.oidc.ungueltiges-id-token'),
  tokenAlgorithm: (w) => t('meldungen.oidc.id-token-mit-nicht', { wert: w.alg === '(none)' ? t('meldungen.oidc.keins') : w.alg }),
  tokenSignature: () => t('meldungen.oidc.die-signatur-des-id'),
  tokenIssuer: () => t('meldungen.oidc.das-id-token-stammt'),
  tokenAudience: () => t('meldungen.oidc.das-id-token-ist'),
  tokenExpired: () => t('meldungen.oidc.das-id-token-ist-2'),
  tokenFuture: () => t('meldungen.oidc.das-id-token-ist-3'),
  tokenNonce: () => t('meldungen.oidc.das-id-token-gehoert'),
  tokenSubject: () => t('meldungen.oidc.das-id-token-nennt'),
  tokenNoKey: () => t('meldungen.oidc.zum-id-token-passt'),
  unreachable: (w) => t('meldungen.oidc.der-anbieter-ist-nicht', { host: w.host, message: w.message }),
  discoveryMissing: (w) => t('meldungen.oidc.der-anbieter-liefert-keine-2', { status: w.status }),
  discoveryIncomplete: () => t('meldungen.oidc.die-openid-konfiguration-des'),
  discoveryIssuer: (w) => t('meldungen.oidc.der-anbieter-nennt-sich', { issuer: w.issuer }),
  keysMissing: (w) => t('meldungen.oidc.die-schluessel-des-anbieters', { status: w.status }),
  keysUnreadable: () => t('meldungen.oidc.die-schluessel-des-anbieters-2'),
  tooMany: () => t('meldungen.oidc.zu-viele-offene-anmeldungen'),
  expired: () => t('meldungen.oidc.die-anmeldung-ist-abgelaufen'),
  otherBrowser: () => t('meldungen.oidc.die-anmeldung-wurde-in'),
  providerRefused: (w) => t('meldungen.oidc.der-anbieter-hat-die-2', { wert: aufDeutsch(w.value) }),
  noCode: () => t('meldungen.oidc.der-anbieter-hat-keinen'),
  codeNotRedeemed: (w) => t('meldungen.oidc.der-anbieter-hat-den', { wert: aufDeutsch(w.value) }),
  secretUnreadable: () => t('meldungen.oidc.das-client-secret-ist'),
};
/** Der feste Code für die Anmeldeseite, wo es einen gibt. */
const ANMELDEFEHLER: Partial<Record<OidcErrorKey, string>> = {
  expired: 'abgelaufen',
  otherBrowser: 'anderer-browser',
  providerRefused: 'abgelehnt',
  noCode: 'abgelehnt',
};
function alsFachfehler(e: unknown): unknown {
  if (!(e instanceof OidcError)) return e;
  const anmeldefehler = ANMELDEFEHLER[e.key];
  return new Fachfehler(e.status, TEXTE[e.key]?.(e.values) ?? e.message, anmeldefehler && { anmeldefehler });
}
const weiter = (e: unknown): never => {
  throw alsFachfehler(e);
};
/** Ein Code des Anbieters in unerlaubter Form heißt bei Ablago „unbekannt“. */
const aufDeutsch = (wert: string | number) => String(wert).replace(/^unknown(?= \(|$)/, 'unbekannt');

/** Aussteller-Adresse prüfen: https; http nur für localhost und private Netze (#595). */
export function pruefeAussteller(x: unknown): string {
  try {
    return checkIssuer(x);
  } catch (e) {
    return weiter(e);
  }
}

export interface Pruefung {
  aussteller: string;
  clientId: string;
  nonce: string;
  jetzt: number;
}

/** Prüft Signatur und Inhalt eines ID-Tokens; liefert die Claims. */
export function pruefeIdToken(token: string, schluessel: JsonWebKey[], p: Pruefung): Record<string, unknown> {
  try {
    return verifyIdToken(token, schluessel, { issuer: p.aussteller, clientId: p.clientId, nonce: p.nonce, now: p.jetzt });
  } catch (e) {
    return weiter(e);
  }
}

/** Fehler des Anbieters fürs Protokoll (#1263): fester Code, Beschreibung gekürzt und nur druckbar. */
export const anbieterMeldung = (code: unknown, beschreibung?: unknown) => aufDeutsch(providerMessage(code, beschreibung));

/** E-Mail, Name und Gruppen aus den Claims (Entra liefert die Adresse oft nur als preferred_username). */
export function identitaetAus(claims: Record<string, unknown>, gruppenClaim: string): AnbieterIdentitaet {
  const adresse = (x: unknown) => (typeof x === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x) ? x.toLowerCase() : '');
  const unbestaetigt = claims.email_verified === false;
  const echte = unbestaetigt ? '' : adresse(claims.email);
  const ersatz = unbestaetigt || echte ? '' : adresse(claims.preferred_username) || adresse(claims.upn);
  const roh = claims[gruppenClaim || 'groups'];
  const gruppen = Array.isArray(roh) ? roh.map(String) : typeof roh === 'string' ? [roh] : [];
  const name = [claims.name, [claims.given_name, claims.family_name].filter(Boolean).join(' ')].find(
    (x) => typeof x === 'string' && x.trim(),
  ) as string | undefined;
  return {
    sub: String(claims.sub),
    email: echte || ersatz,
    ...(echte || ersatz ? {} : { ohneEmail: unbestaetigt ? ('unbestaetigt' as const) : ('fehlt' as const) }),
    ...(ersatz ? { ausAnmeldename: true } : {}),
    name: name?.trim() ?? '',
    gruppen,
  };
}

/* ---------- Ablauf ---------- */

/**
 * Namen im Kurzzustand (#744): offene Anmeldungen unter dem Hash von state, der Wert mit dem Schlüssel des DMS
 * verschlüsselt; Einlösen löscht (nur einmal).
 */
const ARTEN = { 'oidc-pending': 'oidc-anmeldung', 'oidc-starts': 'oidc-anmeldungen' };
const FUNKTION = { discovery: 'konfiguration', keys: 'schluessel', token: 'token' } as const satisfies Record<FetchPurpose, string>;

export class Oidc {
  private client: OidcClient;
  private stand: OidcEinstellung | null = null;
  private geladen = 0;

  constructor(
    private deps: {
      einstellungen: Einstellungen;
      verschluessele: (k: string) => string;
      entschluessele: (w: string) => string | null;
      abruf?: Abruf;
      jetzt?: () => number;
      zustand?: Kurzzustand;
    },
  ) {
    this.client = new OidcClient({
      short: alsShortState(deps.zustand ?? speicherKurzzustand(() => this.jetzt), ARTEN),
      secrets: { seal: deps.verschluessele, unseal: deps.entschluessele },
      clock: () => this.jetzt,
      fetch: (url, init, wofuer) => this.abruf(url, init, FUNKTION[wofuer ?? 'token']),
    });
  }

  private get jetzt() {
    return this.deps.jetzt?.() ?? Date.now();
  }
  /** Externe Dienste (#565): jeder Abruf beim Anbieter wird gemessen (Dauer bis zur Antwort, Bytes, Ergebnis) – ohne Adresse. */
  private abruf(url: string, init: Parameters<FetchPort>[1], funktion: (typeof FUNKTION)[FetchPurpose]) {
    const f = this.deps.abruf ?? (fetch as unknown as Abruf);
    return extern.messe({ dienst: 'oidc', funktion }, async (m) => {
      const r = await f(url, init);
      m.erste();
      m.bytes(init?.body ? Buffer.byteLength(init.body) : 0, Number(r.headers?.get('content-length')) || 0);
      if (!r.ok) m.ergebnis('fehler');
      return r;
    });
  }

  async einstellung(): Promise<OidcEinstellung> {
    // Kurz zwischenspeichern; mehrere Instanzen sehen Änderungen nach spätestens 30 Sekunden.
    if (!this.stand || this.jetzt - this.geladen > 30_000) {
      this.stand = { ...OIDC_STANDARD, ...(((await this.deps.einstellungen.lies('oidc')) as Partial<OidcEinstellung> | null) ?? {}) };
      this.geladen = this.jetzt;
    }
    return this.stand;
  }
  /** Zwischengespeicherte Einstellung vergessen, z. B. nach dem Schlüsselwechsel (#410: neues Client-Secret). */
  vergiss() {
    this.stand = null;
  }
  async ansicht(): Promise<OidcAnsicht> {
    const { clientSecret, ...rest } = await this.einstellung();
    return { ...rest, secretGesetzt: !!clientSecret };
  }
  /** Für Anmeldeseite und Konten: aktiv und vollständig? */
  async bereit(): Promise<OidcEinstellung | null> {
    const e = await this.einstellung();
    return e.aktiv && e.aussteller && e.clientId ? e : null;
  }

  async speichere(x: unknown, von: string): Promise<OidcAnsicht> {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const alt = await this.einstellung();
    const eintrag = (k: string, max = 500) =>
      o[k] === undefined
        ? undefined
        : String(o[k] ?? '')
            .trim()
            .slice(0, max);
    const neu: OidcEinstellung = {
      aktiv: o.aktiv === undefined ? alt.aktiv : o.aktiv === true,
      aussteller: o.aussteller === undefined ? alt.aussteller : eintrag('aussteller') ? pruefeAussteller(o.aussteller) : '',
      clientId: eintrag('clientId') ?? alt.clientId,
      clientSecret:
        o.clientSecretLoeschen === true
          ? ''
          : typeof o.clientSecret === 'string' && o.clientSecret.trim()
            ? this.deps.verschluessele(o.clientSecret.trim().slice(0, 2000))
            : alt.clientSecret,
      knopf: eintrag('knopf', 60) || alt.knopf || OIDC_STANDARD.knopf,
      anlegen: o.anlegen === undefined ? alt.anlegen : o.anlegen === true,
      standardrolle: o.standardrolle === undefined ? alt.standardrolle : o.standardrolle === 'admin' ? 'admin' : 'mitglied',
      adminGruppe: eintrag('adminGruppe', 300) ?? alt.adminGruppe,
      gruppenClaim: eintrag('gruppenClaim', 100) || alt.gruppenClaim || 'groups',
      lokalNurAdmins: o.lokalNurAdmins === undefined ? alt.lokalNurAdmins : o.lokalNurAdmins === true,
      abmeldenBeimAnbieter: o.abmeldenBeimAnbieter === undefined ? alt.abmeldenBeimAnbieter : o.abmeldenBeimAnbieter === true,
      bilder: o.bilder === undefined ? alt.bilder : o.bilder === true,
      bildAendern: o.bildAendern === undefined ? alt.bildAendern : o.bildAendern === true,
    };
    if (neu.aktiv && (!neu.aussteller || !neu.clientId)) throw new Fachfehler(422, t('meldungen.oidc.zum-einschalten-bitte-adresse'));
    await this.deps.einstellungen.schreibe('oidc', neu);
    this.stand = neu;
    this.geladen = this.jetzt;
    if (neu.aussteller !== alt.aussteller) this.client.forget();
    log.info('Anmeldung über Anbieter (OIDC) geändert', {
      von,
      aktiv: neu.aktiv,
      aussteller: neu.aussteller,
      anlegen: neu.anlegen,
      lokalNurAdmins: neu.lokalNurAdmins,
    });
    return this.ansicht();
  }

  /** Verbindung prüfen (Werkbank). */
  async pruefe(): Promise<{ aussteller: string; abmelden: boolean; schluessel: number }> {
    const e = await this.einstellung();
    if (!e.aussteller) throw new Fachfehler(422, t('meldungen.oidc.bitte-zuerst-die-adresse'));
    const { issuer, logout, keys } = await this.client.test(e.aussteller).catch(weiter);
    return { aussteller: issuer, abmelden: logout, schluessel: keys };
  }

  /** Schritt 1: Adresse beim Anbieter; `bindung` kommt als Cookie in den Browser (gegen untergeschobene Anmeldungen). */
  async start(rueckkehr: string): Promise<{ url: string; bindung: string }> {
    const e = await this.bereit();
    if (!e) throw new Fachfehler(404, t('meldungen.oidc.die-anmeldung-ueber-einen'));
    const { url, binding } = await this.client.start(zugang(e), rueckkehr).catch(weiter);
    return { url, bindung: binding };
  }

  /** Schritt 2: Rückkehr vom Anbieter; liefert die geprüfte Identität. */
  async rueckkehr(q: Record<string, string | undefined>, bindung: string | undefined): Promise<AnbieterIdentitaet> {
    const e = await this.bereit();
    if (!e) throw new Fachfehler(404, t('meldungen.oidc.die-anmeldung-ueber-einen'));
    const { claims, accessToken } = await this.client.redeem(zugang(e), q, bindung).catch(weiter);
    const bild = this.bildQuelle(claims, e.aussteller, accessToken);
    return { ...identitaetAus(claims, e.gruppenClaim), ...(bild ? { bild } : {}) };
  }

  /**
   * Woher das Profilbild kommt (#431): Claim `picture`, wenn es eine https-Adresse ist; bei Microsoft Entra (kein
   * `picture` im Token) das Foto über Microsoft Graph mit dem Zugriffstoken der Anmeldung. Höchstens BILD_MAX Bytes,
   * 10 Sekunden; 404 heißt: keines.
   */
  private bildQuelle(claims: Record<string, unknown>, aussteller: string, zugriff: string | null) {
    const p = typeof claims.picture === 'string' ? claims.picture : '';
    let url: string | null = null;
    let koepfe: Record<string, string> = {};
    if (/^https:\/\//i.test(p)) url = p;
    else if (zugriff && /^https:\/\/login\.microsoftonline\.(com|us)\//i.test(aussteller)) {
      url = 'https://graph.microsoft.com/v1.0/me/photos/240x240/$value';
      koepfe = { authorization: `Bearer ${zugriff}` };
    }
    if (!url) return null;
    const ziel = url;
    return async (): Promise<Buffer | null> => {
      const kopf = { ...koepfe, accept: 'image/png, image/jpeg, image/webp' };
      const f = this.deps.abruf;
      if (!f)
        return extern.messe({ dienst: 'oidc', funktion: 'bild' }, async (m) => {
          const x = await holeBild({ url: ziel, koepfe: kopf, anbieter: new URL(aussteller).hostname });
          m.erste();
          return x;
        });
      const r = await extern.messe({ dienst: 'oidc', funktion: 'bild' }, async (m) => {
        const x = await f(ziel, { headers: kopf, signal: AbortSignal.timeout(10_000) });
        m.erste();
        if (!x.ok) m.ergebnis('fehler');
        return x;
      });
      if (r.status === 404) return null;
      if (!r.ok || !r.arrayBuffer) throw new Error(`HTTP ${r.status}`);
      if (Number(r.headers?.get('content-length')) > BILD_MAX) throw new Error('zu groß');
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > BILD_MAX) throw new Error('zu groß');
      return b;
    };
  }

  /** Abmelde-Adresse beim Anbieter (RP-initiated logout), falls eingeschaltet und angeboten. */
  async abmeldeUrl(zurueck: string): Promise<string | null> {
    const e = await this.bereit();
    if (!e || !e.abmeldenBeimAnbieter) return null;
    return this.client.logoutUrl(zugang(e), zurueck);
  }
}

const zugang = (e: OidcEinstellung) => ({ issuer: e.aussteller, clientId: e.clientId, clientSecret: e.clientSecret });
