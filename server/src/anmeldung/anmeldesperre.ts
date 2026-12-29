import {
  ACCOUNT_OVERALL,
  addressKey,
  type Attempt,
  Blocked,
  type BlockEvent,
  type BlockKind,
  checkExceptions,
  type GuardEntries,
  type GuardSettings,
  ipv6Net64,
  Refused,
  SignInGuard,
  weaker,
} from '@basis-app/server/sign-in';
import { createHash } from 'node:crypto';
import { heuteIn } from '../../../shared/src/sichten';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { speicherEinstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { speicherKurzzustand, type Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { alsShortState } from '../zwischenspeicher/kurzzustand-basis';
import { kontext, protokoll } from '../protokoll/protokoll';
import { fehlanmeldung, nachweis } from '../protokoll/nachweisjournal';
import { kuerzeIp } from '../datenschutz/abruf';
import { t } from '../sprache/sprache';
import { zeitText } from '../../../shared/src/region';

/**
 * Anmeldeschutz (#240): nach zu vielen Fehlversuchen sperren – je E-Mail-Adresse und IP (wie bisher)
 * und zusätzlich je IP über alle Adressen, wahlweise dauerhaft bis zum Entsperren. Werte in der
 * Werkbank einstellbar, Zähler und Sperren in der Datenbank (überstehen einen Neustart und gelten seit #744 für alle
 * Prozesse), Ausnahmen für eigene Netze. Gezählt und gesperrt wird mit basis-app (`SignInGuard`); hier liegen die
 * Einstellung, die Einträge im Kurzzustand, Texte, Protokoll, Nachweise und Meldungen von Ablago.
 *
 * Mails (#368): Angriffsversuche aus dem Internet sind normal, darum im Standard keine Mail. Eingeschaltet
 * kommt höchstens eine Sammelmeldung am Tag (über die Sperren des Vortags), wahlweise zusätzlich sofort
 * eine Mail, wenn ein bestehendes Benutzerkonto gesperrt wird (je Konto höchstens einmal am Tag).
 */

export interface Grenze {
  versuche: number;
  /** 0 = dauerhaft, bis entsperrt (nur IP). */ minuten: number;
}
export interface SperrEinstellung {
  konto: Grenze;
  ip: Grenze;
  ausnahmen: string[];
  /** Tägliche Sammelmeldung über die Sperren (#368; bis 0.84.7 eine Mail je gesperrter IP, im Standard an). */
  mail: boolean;
  /** Zusätzlich sofort melden, wenn ein bestehendes Benutzerkonto gesperrt wird (#368). */
  mailKonto: boolean;
}
export const SPERRE_STANDARD: SperrEinstellung = {
  konto: { versuche: 5, minuten: 1 },
  ip: { versuche: 30, minuten: 60 },
  ausnahmen: [],
  mail: false,
  mailKonto: false,
};

/**
 * So liegt die Einstellung in der Datenbank. `mailGewaehlt` steht nur dort, wo ein Administrator den
 * Mail-Schalter selbst umgelegt hat (ab 0.84.8). Bis 0.84.7 schrieb die Werkbank beim Speichern immer den
 * ganzen Satz mit – ein gespeichertes `mail: true` heißt dort nur „Standard übernommen“. Ohne Kennzeichen
 * gilt darum der aktuelle Standard; so braucht es keine Migration.
 */
type GespeicherteEinstellung = Partial<SperrEinstellung> & { mailGewaehlt?: boolean };

/** Wirksame Einstellung aus dem gespeicherten Wert (#368). */
export function leseSperrEinstellung(roh: unknown): { e: SperrEinstellung; mailGewaehlt: boolean } {
  const g = (roh && typeof roh === 'object' ? roh : {}) as GespeicherteEinstellung;
  const { mailGewaehlt, ...rest } = g;
  const gewaehlt = mailGewaehlt === true;
  return {
    e: { ...SPERRE_STANDARD, ...rest, mail: gewaehlt ? rest.mail === true : SPERRE_STANDARD.mail, mailKonto: rest.mailKonto === true },
    mailGewaehlt: gewaehlt,
  };
}

/** Eine Sperre für die Sammelmeldung; `tag` als JJJJ-MM-TT (Zeitzone der Region). */
export interface Meldung {
  tag: string;
  art: 'ip' | 'konto';
  wer: string;
  versuche: number;
}
interface Meldestand {
  offen: Meldung[];
  zuletzt?: string;
}
const MELDUNGEN_HOECHSTENS = 2000;

const datum = (tag: string) => tag.split('-').reverse().join('.');

/** Text der Sammelmeldung über die Sperren vor heute (#368). */
export function sammelText(meldungen: Meldung[]): { betreff: string; text: string } {
  const tage = [...new Set(meldungen.map((m) => m.tag))].sort();
  const zeitraum = t('meldungen.anmeldesperre.vom-bis', {
    anzahl: tage.length,
    datum: datum(tage[0]),
    datum2: datum(tage[tage.length - 1]),
  });
  const ips = meldungen.filter((m) => m.art === 'ip');
  const konten = meldungen.filter((m) => m.art === 'konto');
  const teile: string[] = [];
  if (ips.length) teile.push(t('meldungen.anmeldesperre.ip-adressen', { anzahl: ips.length }));
  const kontenAnzahl = new Set(konten.map((m) => m.wer)).size;
  if (kontenAnzahl) teile.push(t('meldungen.anmeldesperre.benutzerkonten', { anzahl: kontenAnzahl }));
  const zeilen = [
    t('meldungen.anmeldesperre.hat-der-anmeldeschutz-nach', { zeitraum, teile: teile.join(' und ') }),
    '',
    t('meldungen.anmeldesperre.angriffsversuche-aus-dem-internet'),
  ];
  if (ips.length) {
    const top = [...ips].sort((a, b) => b.versuche - a.versuche).slice(0, 5);
    zeilen.push(
      '',
      ips.length > 5 ? t('meldungen.anmeldesperre.die-fuenf-mit-den') : t('meldungen.anmeldesperre.gesperrte-adressen'),
      ...top.map((m) => `- ${m.wer}: ${m.versuche} Fehlversuche (${datum(m.tag)})`),
    );
  }
  if (konten.length) {
    const je = new Map<string, number>();
    for (const m of konten) je.set(m.wer, (je.get(m.wer) ?? 0) + 1);
    zeilen.push(
      '',
      t('meldungen.anmeldesperre.gesperrte-benutzerkonten-je-e'),
      ...[...je].slice(0, 10).map(([wer, n]) => `- ${wer}${n > 1 ? ` (${n}×)` : ''}`),
    );
  }
  zeilen.push('', t('meldungen.anmeldesperre.gesperrte-adressen-entsperren'));
  return { betreff: t('meldungen.anmeldesperre.ablago-anmeldeschutz-gesperrt', { teile: teile.join(' und ') }), text: zeilen.join('\n') };
}

/** Ein vorab gezählter Anmeldeversuch (#956), siehe `Anmeldesperre.versuch`. */
export interface Versuch {
  konto: number;
  ip: number;
  ausgenommen: boolean;
  gesamt: number;
}
const ausAttempt = (a: Attempt): Versuch => ({ konto: a.pair, ip: a.address, ausgenommen: a.excepted, gesamt: a.overall });
const alsAttempt = (v: Versuch): Attempt => ({ pair: v.konto, address: v.ip, excepted: v.ausgenommen, overall: v.gesamt });

export interface IpSperre {
  ip: string;
  seit: string;
  bis: string | null;
  grund: string;
}

/**
 * Aktive Sperre für die Werkbank (#1481): je Konto über alle Adressen (#1295), je E-Mail-Adresse und IP, je IP. Nur für
 * Personen mit Verwaltungsrecht Anmeldeschutz – sie enthält E-Mail-Adressen und Adressen.
 */
export type SperrArt = 'konto' | 'konto-ip' | 'ip';
export interface AktiveSperre {
  art: SperrArt;
  /** E-Mail-Adresse, wie sie gezählt wird (konto, konto-ip). */
  email: string | null;
  /** Adresse bzw. /64-Netz (konto-ip, ip). */
  ip: string | null;
  /** Zahl der Fehlversuche; null bei IP-Sperren von vor #1481 (dann steht sie im Grund). */
  versuche: number | null;
  seit: string | null;
  /** null = bis entsperrt (nur IP). */
  bis: string | null;
  /** Nur IP: Grund wie bisher. */
  grund?: string;
}

const log = protokoll.modul('konto');
/** Mit der Kennzeichnung „Sicherheit“ (#2317). */
const sicherheitslog = protokoll.sicherheit('konto');
const MIN = 60_000;

/** Adresse bzw. /64-Netz für den Nachweis gekürzt (IPv4 /24, IPv6 /48), wie bei Fehlanmeldungen. */
const netzKurz = (a: string) => kuerzeIp(a.replace(/\/\d+$/, ''));

/** Schlüssel einer Adresse für Zähler und Sperren: IPv4 wie sie ist, IPv6 je /64 (#1295). */
const norm = addressKey;
export { ipv6Net64 as ipv6Netz64 };

/**
 * Bremse je Konto (#1295), unabhängig von der Adresse: Kommen von vielen Adressen zusammen so viele Fehlversuche für
 * dasselbe Konto, nimmt Ablago für dieses Konto bis zum Ende des Fensters keine Passwörter mehr an (außer aus den
 * Ausnahmen). Gezählt je E-Mail-Adresse, ob es das Konto gibt oder nicht – die Antwort verrät also nichts.
 */
export const KONTO_GESAMT = { versuche: ACCOUNT_OVERALL.attempts, minuten: ACCOUNT_OVERALL.minutes };

/** Ausnahmen prüfen: einzelne Adressen oder Netze wie 192.168.0.0/16. */
export function pruefeAusnahmen(liste: unknown): string[] {
  try {
    return checkExceptions(liste);
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    throw new Fachfehler(422, t('meldungen.anmeldesperre.ausnahmen-ist-keine-ip', { schlecht: e.message.replace(/^exceptions: /, '') }));
  }
}

/** Die Einstellung, wie basis-app sie kennt, und zurück. */
const alsGuard = (e: SperrEinstellung): GuardSettings => ({
  account: { attempts: e.konto.versuche, minutes: e.konto.minuten },
  address: { attempts: e.ip.versuche, minutes: e.ip.minuten },
  exceptions: e.ausnahmen,
  dailyDigest: e.mail,
  notifyAccountBlock: e.mailKonto,
});
const ausGuard = (g: GuardSettings): SperrEinstellung => ({
  konto: { versuche: g.account.attempts, minuten: g.account.minutes },
  ip: { versuche: g.address.attempts, minuten: g.address.minutes },
  ausnahmen: g.exceptions,
  mail: g.dailyDigest,
  mailKonto: g.notifyAccountBlock,
});

export function pruefeSperrEinstellung(x: unknown, alt: SperrEinstellung): SperrEinstellung {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const grenze = (g: unknown, a: Grenze, name: string, dauerhaft: boolean): Grenze => {
    const v = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
    const versuche = v.versuche === undefined ? a.versuche : Math.round(Number(v.versuche));
    const minuten = v.minuten === undefined ? a.minuten : Math.round(Number(v.minuten));
    if (!Number.isInteger(versuche) || versuche < 1 || versuche > 1000) throw new Fachfehler(422, `${name}: 1 bis 1000 Fehlversuche.`);
    if (!Number.isInteger(minuten) || minuten < (dauerhaft ? 0 : 1) || minuten > 525_600)
      throw new Fachfehler(422, `${name}: Sperrdauer ${dauerhaft ? t('meldungen.anmeldesperre.0-dauerhaft') : '1 '}bis 525.600 Minuten.`);
    return { versuche, minuten };
  };
  return {
    konto: grenze(o.konto, alt.konto, t('meldungen.anmeldesperre.je-konto-und-ip'), false),
    ip: grenze(o.ip, alt.ip, 'Je IP', true),
    ausnahmen: o.ausnahmen === undefined ? alt.ausnahmen : pruefeAusnahmen(o.ausnahmen),
    mail: o.mail === undefined ? alt.mail : o.mail === true,
    mailKonto: o.mailKonto === undefined ? alt.mailKonto : o.mailKonto === true,
  };
}

/**
 * Schwächt `neu` den Anmeldeschutz gegenüber `alt` ab? Mehr Fehlversuche, kürzere Sperre (0 = dauerhaft zählt als
 * längste), eine neue Ausnahme oder eine abgeschaltete Meldung. Dann braucht das Speichern eine frische Anmeldung
 * (Entscheidung Thomas 30.11.2026): Wer kurz an einer fremden Sitzung sitzt, soll den Schutz nicht lockern können.
 * Verschärfen und Entsperren gehen ohne.
 */
export function schwaecher(alt: SperrEinstellung, neu: SperrEinstellung): boolean {
  return weaker(alsGuard(alt), alsGuard(neu));
}

/** Arten im Kurzzustand (#744). Schlüssel der Konten: „IP|E-Mail“, damit Entsperren einer IP alle ihre Konten trifft. */
const KONTO = 'anmeldung-konto';
const KONTO_GESAMT_ART = 'anmeldung-konto-gesamt';
const IP_ZAEHLER = 'anmeldung-ip';
const IP_SPERRE = 'anmeldung-ip-sperre';
const MELDUNG = 'anmeldung-meldung';
const SAMMEL = 'anmeldung-sammelmeldung';
/** Von welchen Adressen eine Person schon verwaltet hat (#2317): Schlüssel „Person|Hash der Adresse“. */
const VERWALTUNG_VON = 'verwaltung-adresse';
const VERWALTUNG_VON_TAGE = 90;
/** Ab so vielen Fehlversuchen je Konto über alle Adressen gilt der Verwaltungsmodus als auffällig; einzelne vertippt man. */
const FEHLVERSUCHE_AUFFAELLIG = 3;
const SOFORT = 'anmeldung-sofortmeldung';
/** Beginn der Sperre je Konto (#1481), nur für die Anzeige; das Fenster selbst sagt nur, wann es endet. */
const KONTO_GESAMT_SEIT = 'anmeldung-konto-gesamt-seit';
const TAG_MS = 24 * 60 * MIN;

/** So liegen Zähler, Sperren und vorgemerkte Meldungen im Kurzzustand – unverändert seit #744 und #1481. */
const EINTRAEGE: GuardEntries = {
  kinds: {
    pair: KONTO,
    overall: KONTO_GESAMT_ART,
    overallSince: KONTO_GESAMT_SEIT,
    address: IP_ZAEHLER,
    addressBlock: IP_SPERRE,
    report: MELDUNG,
  },
  addressBlock: {
    write: ({ since, attempts, email }) => ({
      seit: new Date(since).toISOString(),
      grund: t('meldungen.anmeldesperre.fehlgeschlagene-anmeldungen-zuletzt', {
        m: attempts,
        wert: email || t('meldungen.anmeldesperre.ohne-e-mail-adresse'),
      }),
      versuche: attempts,
    }),
    read: (wert) => {
      const w = (wert ?? {}) as { seit?: string; versuche?: number };
      return { since: w.seit ? Date.parse(w.seit) : null, attempts: typeof w.versuche === 'number' ? w.versuche : null };
    },
  },
  overallSince: {
    write: (since) => ({ seit: new Date(since).toISOString() }),
    read: (wert) => {
      const seit = (wert as { seit?: string } | null)?.seit;
      return seit ? Date.parse(seit) : null;
    },
  },
  report: {
    write: (r) => ({ tag: r.day, art: r.kind === 'address' ? 'ip' : 'konto', wer: r.who, versuche: r.attempts }) satisfies Meldung,
    read: (wert) => {
      const m = wert as Meldung;
      return { day: m.tag, kind: m.art === 'ip' ? 'address' : 'account', who: m.wer, attempts: m.versuche };
    },
  },
};
const ART: Record<BlockKind, SperrArt> = { account: 'konto', pair: 'konto-ip', address: 'ip' };

/** Hat Ablago oder ein genannter Proxy die Adresse selbst gesehen (#2599)? Eine bloß gemeldete zählt nicht als Ausnahme. */
function selbstGesehen(ip: string): boolean {
  const gesehen = kontext.getStore()?.gesehen;
  return gesehen === undefined || (gesehen !== null && ohneMapping(gesehen) === ohneMapping(ip));
}
/** IPv4 in IPv6 (::ffff:1.2.3.4) wie IPv4 behandeln. */
const ohneMapping = (ip: string) =>
  ip
    .replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1')
    .trim()
    .toLowerCase();

/**
 * Seit #744 liegen Zähler, Sperren und Meldungen im Kurzzustand (Datenbank): Mit mehreren Prozessen oder Servern zählt
 * jeder Fehlversuch für alle, und gezählt wird atomar (keine parallelen Anfragen an der Sperre vorbei).
 */
export class Anmeldesperre {
  private mailGewaehlt = false;
  private guard: SignInGuard;
  private zustand: Kurzzustand;

  /** Wird ein bestehendes Konto gesperrt, meldet der Start das als Ereignis (#670). */
  beiKontosperre?: (e: { email: string; ip: string; versuche: number; bis: string }) => Promise<void>;

  constructor(
    private speicher: Einstellungen = speicherEinstellungen(),
    private anAdmins?: (betreff: import('../mail/mail').MailText, text: import('../mail/mail').MailText) => Promise<void>,
    private jetzt: () => number = Date.now,
    zustand?: Kurzzustand,
  ) {
    this.zustand = zustand ?? speicherKurzzustand(jetzt);
    this.guard = new SignInGuard(
      {
        short: alsShortState(this.zustand),
        settings: {
          get: async <T>() => {
            const { e, mailGewaehlt } = leseSperrEinstellung(await this.speicher.lies('anmeldesperre'));
            this.mailGewaehlt = mailGewaehlt;
            return alsGuard(e) as T;
          },
          // Gespeichert wird in `speichere`, mit den Prüfungen und Texten von Ablago.
          set: async () => undefined,
        },
        accounts: { findByEmail: async () => null },
      },
      // Protokoll und Nachweise schreibt Ablago selbst, in seinen Worten.
      { record: async () => undefined },
      jetzt,
      { blocked: (x) => this.gesperrtVermerken(x) },
      { entries: EINTRAEGE, seen: selbstGesehen, day: (ms) => heuteIn(new Date(ms)) },
    );
  }

  async einstellung(): Promise<SperrEinstellung> {
    return ausGuard(await this.guard.settings());
  }
  /** `frisch`: wirft, wenn die Anmeldung nicht frisch ist – nur aufgerufen, wenn die Änderung den Schutz abschwächt. */
  async speichere(x: unknown, von: string, frisch?: () => void): Promise<SperrEinstellung> {
    this.guard.forget();
    const alt = await this.einstellung();
    const e = pruefeSperrEinstellung(x, alt);
    if (frisch && schwaecher(alt, e)) frisch();
    // Nur ein umgelegter Schalter zählt als eigene Wahl; wer den Standard bloß mitspeichert, behält den Standard (#368).
    const gewaehlt = this.mailGewaehlt || e.mail !== alt.mail;
    await this.speicher.schreibe('anmeldesperre', (gewaehlt ? { ...e, mailGewaehlt: true } : e) satisfies GespeicherteEinstellung);
    this.guard.forget();
    if (!e.mail) {
      await this.speicher.schreibe('anmeldesperre_meldung', null);
      await this.zustand.loesche(MELDUNG);
    }
    sicherheitslog.info('Anmeldeschutz eingestellt', {
      von,
      konto: `${e.konto.versuche}×/${e.konto.minuten} min`,
      ip: `${e.ip.versuche}×/${e.ip.minuten || 'dauerhaft'}`,
      ausnahmen: e.ausnahmen.join(' ') || '–',
      mail: e.mail ? 'täglich' : 'aus',
      mailKonto: e.mailKonto ? 'sofort' : 'aus',
    });
    return e;
  }

  /** Gerade gesperrte IPs (abgelaufene fallen heraus). */
  async gesperrt(): Promise<IpSperre[]> {
    return (await this.zustand.liste(IP_SPERRE))
      .map((x) => {
        const w = (x.wert ?? {}) as { seit?: string; grund?: string };
        return { ip: x.schluessel, seit: w.seit ?? '', bis: x.bis === null ? null : new Date(x.bis).toISOString(), grund: w.grund ?? '' };
      })
      .sort((a, b) => a.seit.localeCompare(b.seit));
  }

  async entsperre(ip: string, von: string): Promise<boolean> {
    const a = norm(ip);
    const war = (await this.zustand.loesche(IP_SPERRE, a)) > 0;
    await this.guard.unlockAddress(a, von);
    if (war) {
      sicherheitslog.info('IP-Adresse entsperrt', { ip: a, von });
      void nachweis('zugang.entsperrt', { art: 'ip', netz: netzKurz(a), von });
    }
    return war;
  }

  /**
   * Alle aktiven Sperren der drei Ebenen (#1481), aus dem Kurzzustand – also für alle Prozesse gleich. Eine Sperre je
   * E-Mail-Adresse und IP ist ein Zähler, der die Grenze erreicht hat; ihr Beginn ist der letzte gezählte Fehlversuch
   * (danach zählt nichts mehr, bis sie endet).
   */
  async aktiveSperren(): Promise<AktiveSperre[]> {
    const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
    const gruende = new Map((await this.gesperrt()).map((x) => [x.ip, x.grund]));
    return (await this.guard.active()).map((x) => ({
      art: ART[x.kind],
      email: x.email,
      ip: x.address,
      versuche: x.attempts,
      seit: iso(x.since),
      bis: iso(x.until),
      ...(x.kind === 'address' ? { grund: gruende.get(x.address ?? '') ?? '' } : {}),
    }));
  }

  /**
   * Sperren eines Kontos aufheben (#1481): die Sperre je Konto und alle Sperren je E-Mail-Adresse und IP dieser Adresse.
   * `bekannt`: Die Adresse gehört zu einem Konto – nur dann steht sie im Nachweis (wie bei Fehlanmeldungen).
   */
  async entsperreKonto(email: string, von: string, bekannt: boolean): Promise<boolean> {
    const war = await this.guard.unlockAccount(email, von);
    if (war) this.entsperrtVermerken('konto', email, null, von, bekannt);
    return war;
  }

  /** Eine Sperre je E-Mail-Adresse und IP aufheben (#1481). */
  async entsperreKontoIp(email: string, ip: string, von: string, bekannt: boolean): Promise<boolean> {
    const war = await this.guard.unlockPair(email, ip, von);
    if (war) this.entsperrtVermerken('konto-ip', email, norm(ip), von, bekannt);
    return war;
  }

  /** Protokoll und Nachweis (#1481): wer was entsperrt hat; im Nachweis die Adresse gekürzt, ein unbekanntes Konto nicht. */
  private entsperrtVermerken(art: SperrArt, email: string, ip: string | null, von: string, bekannt: boolean) {
    sicherheitslog.info(art === 'konto' ? 'Konto entsperrt' : 'Anmeldung entsperrt (Konto und IP)', { email, ...(ip ? { ip } : {}), von });
    void nachweis('zugang.entsperrt', {
      art,
      ...(bekannt ? { konto: email } : {}),
      ...(ip ? { netz: netzKurz(ip) } : {}),
      von,
    });
  }

  /** Vor der Anmeldung: wirft 429, wenn IP oder Konto gesperrt sind. */
  async pruefe(email: string, ip: string, o: { kontoBremse?: boolean } = {}) {
    await this.guard.check(email, ip, { account: o.kontoBremse }).catch((e) => this.abgewiesen(e));
  }

  /** Eine Sperre als Antwort von Ablago (429); `minutes` ist null nur bei einer dauerhaft gesperrten Adresse. */
  private abgewiesen(e: unknown): never {
    if (!(e instanceof Blocked)) throw e;
    const text = () => {
      if (e.kind === 'pair') return t('meldungen.anmeldesperre.zu-viele-fehlversuche-bitte', { anzahl: e.minutes ?? 1 });
      if (e.kind === 'account') return t('meldungen.anmeldesperre.konto-gebremst', { anzahl: e.minutes ?? KONTO_GESAMT.minuten });
      if (e.until === null) return t('meldungen.anmeldesperre.von-dieser-adresse-kamen-2');
      return t('meldungen.anmeldesperre.von-dieser-adresse-kamen', {
        wert: zeitText(new Date(e.until), { timeStyle: 'short', dateStyle: 'short' }),
      });
    };
    throw new Fachfehler(429, text());
  }

  /**
   * Vor der Prüfung von Passwort oder Code (#956): den Versuch vorab als Fehlversuch zählen – atomar, bevor scrypt
   * oder der Code läuft. Vorher wurde erst nach der Prüfung gezählt; viele gleichzeitige Anfragen kamen so alle an der
   * Grenze vorbei. Wirft 429 wie `pruefe`. Stimmt alles, nimmt `erfolg` den Versuch zurück, sonst
   * `fehlschlag(…, versuch)` (zählt dann nicht noch einmal, sperrt aber wie bisher).
   */
  async versuch(email: string, ip: string): Promise<Versuch> {
    try {
      return ausAttempt(await this.guard.attempt(email, ip));
    } catch (e) {
      // Zu viele zugleich, aber noch keine Sperre der Adresse angelegt: der Text nennt nur die Wartezeit.
      if (e instanceof Blocked && e.kind === 'address' && !(await this.zustand.lies(IP_SPERRE, norm(ip))))
        throw new Fachfehler(429, t('meldungen.anmeldesperre.zu-viele-fehlversuche-bitte', { anzahl: e.minutes ?? 60 }));
      return this.abgewiesen(e);
    }
  }

  private heute() {
    return heuteIn(new Date(this.jetzt()));
  }

  /**
   * Regelmäßig aufgerufen (#368): höchstens eine Sammelmeldung am Tag, über die Sperren vor heute.
   * Liefert true, wenn eine Mail verschickt wurde.
   */
  async meldeTaeglich(trocken = false): Promise<boolean> {
    if (!this.anAdmins) return false;
    const heute = this.heute();
    const alt = (await this.speicher.lies('anmeldesperre_meldung')) as Meldestand | null;
    if (alt?.zuletzt === heute || (await this.zustand.lies(SAMMEL, heute))) return false;
    const eintraege = (await this.zustand.liste(MELDUNG, '', MELDUNGEN_HOECHSTENS)).filter((x) => (x.wert as Meldung).tag < heute);
    // Vorgemerkt vor 0.196 (#744): noch in den Einstellungen.
    const frueher = (alt?.offen ?? []).filter((m) => m.tag < heute);
    const faellig = [...frueher, ...eintraege.map((x) => x.wert as Meldung)];
    if (!faellig.length) return false;
    if (trocken) return true;
    // Nur ein Prozess meldet den Tag (#744).
    if (!(await this.zustand.belege(SAMMEL, heute, 2 * TAG_MS))) return false;
    for (const x of eintraege) await this.zustand.loesche(MELDUNG, x.schluessel);
    if (alt?.offen?.length)
      await this.speicher.schreibe('anmeldesperre_meldung', {
        offen: alt.offen.filter((m) => m.tag >= heute),
        zuletzt: heute,
      } satisfies Meldestand);
    await this.anAdmins(
      () => sammelText(faellig).betreff,
      () => sammelText(faellig).text,
    ).catch((e) => log.warn('Sammelmeldung Anmeldeschutz nicht verschickt', { fehler: (e as Error).message }));
    return true;
  }

  /**
   * Nach einem falschen Passwort: zählen und gegebenenfalls sperren. `bekannt`: Die E-Mail-Adresse
   * gehört zu einem bestehenden Benutzerkonto (nur dann kommt die Sofortmeldung, #368).
   */
  async fehlschlag(email: string, ip: string, bekannt = false, v?: Versuch) {
    // Nachweise (#1053): jede Fehlanmeldung, auch aus Ausnahmen – Konto nur, wenn es das Konto gibt; Adresse gekürzt.
    void fehlanmeldung(email, norm(ip), bekannt);
    await this.guard.failure(email, ip, bekannt, v && alsAttempt(v));
  }

  /** Eine Sperre hat begonnen: Protokoll und, bei einem bestehenden Konto, das Ereignis „Benutzerkonto gesperrt“ (#670). */
  private async gesperrtVermerken(x: BlockEvent) {
    const bis = x.until === null ? null : new Date(x.until).toISOString();
    if (x.email === null) {
      sicherheitslog.warn('IP-Adresse gesperrt', { ip: x.address, versuche: x.attempts, bis: bis ?? 'bis entsperrt' });
      return;
    }
    const { konto } = await this.einstellung();
    if (x.kind === 'pair')
      sicherheitslog.warn('Anmeldung gesperrt (Konto und IP)', {
        email: x.email,
        ip: x.address,
        versuche: x.attempts,
        minuten: konto.minuten,
      });
    else
      sicherheitslog.warn('Anmeldung für ein Konto gebremst (Fehlversuche von mehreren Adressen)', {
        email: x.email,
        versuche: x.attempts,
        minuten: KONTO_GESAMT.minuten,
      });
    if (!x.known) return;
    // Jede Sperre, unabhängig von der Sofortmeldung; die macht seit #678 die Automatisierung „Kontosperre melden“.
    try {
      await this.beiKontosperre?.({ email: x.email, ip: x.address, versuche: x.attempts, bis: bis ?? '' });
    } catch (e) {
      log.warn('Ereignis zur Kontosperre nicht gespeichert', { fehler: (e as Error).message });
    }
  }

  /**
   * Dann-Karte „Kontosperre an die Verwaltung melden“ (#678): Mail wie bisher die Sofortmeldung (#368), je Konto
   * höchstens einmal am Tag. Liefert false, wenn heute zu diesem Konto schon gemeldet wurde oder niemand da ist.
   */
  async kontoMelden(email: string, ip: string, versuche: number, trocken = false): Promise<boolean> {
    if (!this.anAdmins) return false;
    const heute = this.heute();
    const schluessel = `${heute}|${email}`;
    if (trocken) return !(await this.zustand.lies(SOFORT, schluessel));
    if (!(await this.zustand.belege(SOFORT, schluessel, 2 * TAG_MS))) return false;
    const { konto } = await this.einstellung();
    await this.anAdmins(
      () => t('meldungen.anmeldesperre.ablago-benutzerkonto-nach'),
      () => t('meldungen.anmeldesperre.fuer-kamen-von-falsche', { anzahl: konto.minuten, email, ip, versuche }),
    );
    return true;
  }

  /**
   * Vorab gezählten Versuch zurücknehmen, ohne dass geprüft wurde (#1358: Warteschlange der Passwortprüfungen voll,
   * 503). Anders als `erfolg` löscht das keine Zähler – es nimmt nur genau diesen einen Versuch zurück.
   */
  async zurueck(email: string, ip: string, v: Versuch) {
    await this.guard.undo(email, ip, alsAttempt(v));
  }

  /**
   * Fehlversuche, die beim Einstieg in die Verwaltung auffallen (#2317): von dieser Adresse seit der letzten geglückten
   * Anmeldung, oder mehrere in der letzten Stunde für dieses Konto von irgendwo. 0 = unauffällig.
   */
  async fehlversuche(email: string, ip: string): Promise<number> {
    const hier = (await this.zustand.lies(KONTO, `${norm(ip)}|${email}`))?.anzahl ?? 0;
    const gesamt = (await this.zustand.lies(KONTO_GESAMT_ART, email))?.anzahl ?? 0;
    return Math.max(hier, gesamt >= FEHLVERSUCHE_AUFFAELLIG ? gesamt : 0);
  }

  /**
   * Verwaltet die Person von einer Adresse, die Ablago dafür noch nicht kennt (#2317)? Merkt sie sich zugleich für
   * 90 Tage seit dem letzten Mal, nur als Hash. Bei der allerersten Adresse einer Person fehlt der Vergleich: nicht neu.
   */
  async neueVerwaltungsadresse(benutzerId: string, ip: string): Promise<boolean> {
    const kennung = `${benutzerId}|${createHash('sha256').update(norm(ip)).digest('base64url').slice(0, 22)}`;
    const bekannt = await this.zustand.liste(VERWALTUNG_VON, `${benutzerId}|`);
    await this.zustand.setze(VERWALTUNG_VON, kennung, null, this.jetzt() + VERWALTUNG_VON_TAGE * TAG_MS);
    return bekannt.length > 0 && !bekannt.some((x) => x.schluessel === kennung);
  }

  /** Nach erfolgreicher Anmeldung: Zähler für Konto und IP zurücksetzen. */
  async erfolg(email: string, ip: string, v?: Versuch) {
    // Auch aus einer Ausnahme: Zähler von vorher räumt die geglückte Anmeldung weg.
    await this.guard.success(email, ip, v && !v.ausgenommen ? alsAttempt(v) : undefined);
  }
}
