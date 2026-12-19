import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const hash = (s: string) => createHash('sha256').update(norm(s)).digest();
/** Ein gespeicherter oder eingegebener Code hat die Länge des zufälligen (12) oder eines eigenen (#1593). */
const gueltigeLaenge = (s: string) => norm(s).length >= 12 && norm(s).length <= 64;

/**
 * Einrichtungscode (#119): schützt den Assistenten, solange das DMS nicht eingerichtet ist –
 * sonst könnte ein Fremder im Netz die Einrichtung übernehmen oder über den Datenbanktest
 * Rechner im Netz abfragen. Er steht im Container-Protokoll und in /data/geheim/EINRICHTUNGSCODE
 * und wird nach dem Anlegen des Administrators gelöscht.
 *
 * App-Stores (#176): Mit ABLAGO_EINRICHTUNGSCODE=aus entfällt der Code. Die Umbrel-Vorlage schaltet die
 * Umbrel-Anmeldung vor der App ab (PROXY_AUTH_ADD: "false"), weil Familienmitglieder sich mit eigenem
 * DMS-Konto anmelden; dort wie auf ZimaOS/CasaOS gilt das Heimnetz bis zur Einrichtung als
 * vertrauenswürdig. Der Code ließe sich dort nur über Protokoll oder Kommandozeile finden. Durchgesetzt wird das
 * (#1359): Ohne Code geht die Einrichtung nur aus dem Heimnetz (dieselbe Prüfung wie beim Notfallzugang, mit
 * ABLAGO_TRUST_PROXY); Anfragen von außen bekommen 403 mit Hinweis.
 *
 * Vorgabe für Docker und NAS (#1965): aus dem Heimnetz kein Code, von außerhalb weiterhin Pflicht – dieselbe Prüfung
 * mit ABLAGO_TRUST_PROXY. Der Code wird trotzdem erzeugt und ins Protokoll geschrieben, für die Einrichtung von unterwegs.
 * Mit ABLAGO_EINRICHTUNGSCODE=immer verlangt Ablago ihn wie früher auch im Heimnetz (etwa in einem geteilten Netz).
 *
 * Ohne Suchen im Protokoll (#1593): In den ersten 5 Minuten nach jedem Start geht die Einrichtung ohne Code
 * (ABLAGO_EINRICHTUNGSFENSTER, 0 = aus). Ein eigener Code steht in ABLAGO_EINRICHTUNGSCODE (mindestens 12 Buchstaben und
 * Ziffern) oder vorab in der Datei EINRICHTUNGSCODE, etwa von einem Hoster. Oder man schickt den Link
 * `<Adresse>/#einrichtungscode=<Code>`: Das Fragment geht nie an Server oder Proxy, die Oberfläche übernimmt den Code
 * und nimmt ihn sofort aus der Adresse.
 */
export const CODE_DATEI = 'EINRICHTUNGSCODE';
/**
 * Wann der Code verlangt wird (#1965): `heimnetz` (Vorgabe) nur von außerhalb, `immer` auch im Heimnetz,
 * `aus` nie – dann geht die Einrichtung nur aus dem Heimnetz (#1359).
 */
export type CodeArt = 'heimnetz' | 'immer' | 'aus';
/**
 * ABLAGO_EINRICHTUNGSCODE lesen: `aus` und `immer` wörtlich, alles andere (auch leer) ist die Vorgabe `heimnetz` – ein
 * anderer Wert ist dazu ein eigener Code (#1593, `eigenerCode`).
 */
export const codeArtAus = (wert: string | undefined): CodeArt => {
  const w = wert?.trim().toLowerCase();
  return w === 'aus' || w === 'immer' ? w : 'heimnetz';
};
/** Ohne leicht verwechselbare Zeichen (0/O, 1/I/L). */
const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_FEHLVERSUCHE = 10;
const SPERRE_MS = 10 * 60_000;
/** Art im Kurzzustand für die Fehlversuche (#956). */
const FEHLER = 'einrichtungscode-fehler';
const log = protokoll.modul('system');

/**
 * Was eine Anfrage zur Einrichtung mitbringt (#1359): Kopf X-Einrichtungscode und ob sie aus dem Heimnetz kommt.
 * Ein bloßer Text (Tests, ältere Aufrufer) gilt als Code von außerhalb des Heimnetzes.
 */
export interface EinrichtungsAngabe {
  code?: string;
  heimnetz: boolean;
}
const angabe = (e: unknown): { eingabe: unknown; heimnetz: boolean } =>
  e && typeof e === 'object' && 'heimnetz' in e
    ? { eingabe: (e as EinrichtungsAngabe).code, heimnetz: (e as EinrichtungsAngabe).heimnetz === true }
    : { eingabe: e, heimnetz: false };

/**
 * Einrichtungs-Sitzung (#2265): Wer im Zeitfenster anfängt, darf zu Ende einrichten. Das Fenster gilt für den Beginn,
 * nicht für das Ende – der Browser bekommt beim ersten Schritt einen Ausweis, den er statt des Codes mitschickt (Kopf
 * X-Einrichtungscode, nur in sessionStorage: diese Browser-Sitzung). Er gilt höchstens zwei Stunden und nur, solange es
 * den Code gibt. Signiert mit dem Code selbst (HMAC): Alle Prozesse kennen ihn aus der Datei, nichts muss gespeichert
 * werden, und nach der Einrichtung (Code gelöscht) ist jeder Ausweis wertlos.
 */
const SITZUNG_MS = 2 * 60 * 60_000;
const SITZUNG_PRAEFIX = 'sitzung.';
/** Ein Ausweis statt eines Codes – abgelaufen oder nicht, zählt er nie als Fehlversuch. */
const istSitzung = (e: unknown) => typeof e === 'string' && e.startsWith(SITZUNG_PRAEFIX);
/**
 * 403 „Code fehlt oder stimmt nicht“ (#2265): `einrichtungscode: true` in den Details sagt der Oberfläche, dass sie das
 * Feld für den Code im aktuellen Schritt einblenden soll – ohne die Eingaben zu verlieren.
 */
const codeFehlt = (falsch: boolean) =>
  new Fachfehler(
    403,
    falsch
      ? t('meldungen.einrichtungscode.der-einrichtungscode-stimmt-nicht')
      : t('meldungen.einrichtungscode.bitte-den-einrichtungscode-eingeben'),
    { einrichtungscode: true },
  );
const sitzungsZeichen = (code: string, bis: number) =>
  createHmac('sha256', norm(code)).update(`ablago-einrichtung-sitzung:${bis}`).digest();

/** Minuten ohne Code nach dem Start (#1593): Vorgabe, Höchstwert. */
const FENSTER_VORGABE = 5;
const FENSTER_MAX = 60;
/** ABLAGO_EINRICHTUNGSFENSTER lesen (#1593): Minuten 0–60; leer = 5, bei `immer` (geteiltes Netz) = 0. */
export function fensterAus(wert: string | undefined, art: CodeArt): number {
  const n = Number.parseInt(wert?.trim() ?? '', 10);
  if (Number.isFinite(n) && n >= 0) return Math.min(n, FENSTER_MAX);
  return art === 'immer' ? 0 : FENSTER_VORGABE;
}

/** Ein eigener Code (#1593) braucht so viele Buchstaben und Ziffern – wie der zufällige – und so viele verschiedene. */
const EIGENER_CODE_MIN = 12;
const EIGENER_CODE_MAX = 64;
const EIGENER_CODE_VERSCHIEDEN = 6;

/**
 * Eigener Einrichtungscode aus ABLAGO_EINRICHTUNGSCODE (#1593, jeder Wert außer `aus` und `immer`): für jemanden, der den Container für eine andere
 * Person aufsetzt, die von außen einrichtet. Zählen nur Buchstaben und Ziffern (wie bei der Eingabe); mindestens 12,
 * davon 6 verschiedene, damit „AAAAAAAAAAAA“ oder „123412341234“ nicht durchgehen. Ungültig: `fehler` sagt warum.
 */
export function eigenerCode(wert: string | undefined): { code: string } | { fehler: string } | null {
  const w = wert?.trim();
  if (!w || codeArtAus(w) !== 'heimnetz') return null;
  const n = norm(w);
  if (n.length < EIGENER_CODE_MIN) return { fehler: `mindestens ${EIGENER_CODE_MIN} Buchstaben und Ziffern` };
  if (n.length > EIGENER_CODE_MAX) return { fehler: `höchstens ${EIGENER_CODE_MAX} Buchstaben und Ziffern` };
  if (new Set(n).size < EIGENER_CODE_VERSCHIEDEN) return { fehler: `mindestens ${EIGENER_CODE_VERSCHIEDEN} verschiedene Zeichen` };
  return { code: w };
}

export function neuerCode(): string {
  const z = () => Array.from({ length: 4 }, () => ZEICHEN[randomInt(ZEICHEN.length)]).join('');
  return `${z()}-${z()}-${z()}`;
}

export class Einrichtungscode {
  private code: string | null = null;
  private fehlversuche = 0;
  private gesperrtBis = 0;
  /** Mehrere Prozesse (#956): Fehlversuche in der Datenbank, für alle zusammen; ohne nur in diesem Prozess. */
  private zustand: Kurzzustand | null = null;

  constructor(
    readonly ordner: string,
    private jetzt: () => number = Date.now,
    readonly art: CodeArt = 'immer',
    /** Eigener Code (#1593, ABLAGO_EINRICHTUNGSCODE, schon geprüft mit `eigenerCode`); sonst zufällig. */
    private readonly eigener: string | null = null,
    /** Zeitfenster nach dem Start ohne Code (#1593), in Minuten; 0 = keins. */
    readonly fensterMinuten = 0,
  ) {
    this.fensterBis = this.jetzt() + fensterMinuten * 60_000;
  }
  private readonly fensterBis: number;
  /**
   * Zeitfenster (#1593): In den ersten Minuten nach jedem Start geht die Einrichtung auch von außen ohne Code. Wer
   * Ablago gerade startet, ruft es meist gleich auf; wer später kommt, startet den Container neu. Abgewogen: Fremde
   * finden eine neue Adresse zwar oft binnen Minuten, klicken aber keinen Assistenten durch – und käme doch jemand
   * zuvor, sähe man es sofort und würfe den noch leeren Container weg.
   */
  imFenster() {
    return this.jetzt() < this.fensterBis;
  }
  /**
   * Ausweis für diese Browser-Sitzung (#2265): nur im Zeitfenster und nur, wenn diese Herkunft danach einen Code bräuchte
   * – sonst null (im Heimnetz geht es ohnehin ohne Code).
   */
  sitzungAusstellen(heimnetz: boolean): string | null {
    if (!this.code || !this.imFenster()) return null;
    if (!(this.art === 'immer' || (this.art === 'heimnetz' && !heimnetz))) return null;
    const bis = this.jetzt() + SITZUNG_MS;
    return `${SITZUNG_PRAEFIX}${bis}.${sitzungsZeichen(this.code, bis).toString('base64url')}`;
  }
  /** Gilt der Ausweis (#2265)? Echt (mit dem aktuellen Code signiert), nicht abgelaufen, nicht weiter als die Obergrenze. */
  private sitzungGilt(eingabe: unknown): boolean {
    if (!this.code || typeof eingabe !== 'string' || !eingabe.startsWith(SITZUNG_PRAEFIX)) return false;
    const [roh, zeichen] = eingabe.slice(SITZUNG_PRAEFIX.length).split('.');
    const bis = Number(roh);
    const jetzt = this.jetzt();
    if (!Number.isSafeInteger(bis) || bis <= jetzt || bis > jetzt + SITZUNG_MS || !zeichen) return false;
    const soll = sitzungsZeichen(this.code, bis);
    const ist = Buffer.from(zeichen, 'base64url');
    return ist.length === soll.length && timingSafeEqual(ist, soll);
  }
  /** Ganz ohne Code (ABLAGO_EINRICHTUNGSCODE=aus): nur aus dem Heimnetz. */
  get abgeschaltet() {
    return this.art === 'aus';
  }
  get datei() {
    return join(this.ordner, CODE_DATEI);
  }
  get aktiv() {
    return this.code !== null;
  }
  /** Verlangt der Assistent von dieser Herkunft einen Code (#1965)? */
  noetigFuer(heimnetz: boolean) {
    if (this.imFenster()) return false;
    return this.art === 'immer' || (this.art === 'heimnetz' && !heimnetz);
  }

  /** Vorhandenen Code übernehmen (bleibt über Neustarts gleich) oder neu erzeugen; ins Protokoll schreiben. */
  async bereitstellen(): Promise<string> {
    if (this.abgeschaltet) {
      log.warn(
        'Ablago ist noch nicht eingerichtet – ohne Einrichtungscode – nur aus dem Heimnetz (ABLAGO_EINRICHTUNGSCODE=aus). Richte es gleich im Browser ein.',
      );
      return '';
    }
    if (!this.code) {
      let alt: string | null = null;
      try {
        alt = (await readFile(this.datei, 'utf8')).trim();
      } catch {
        /* neu */
      }
      this.code = this.eigener ?? (alt && gueltigeLaenge(alt) ? alt : neuerCode());
      if (this.code !== alt) await writeFile(this.datei, `${this.code}\n`, { mode: 0o600 });
    }
    const zeile = '='.repeat(64);
    const wann =
      this.art === 'heimnetz'
        ? '  Aus dem Heimnetz geht die Einrichtung ohne Code;\n  nur von außerhalb fragt Ablago danach.'
        : '  Öffne Ablago im Browser und gib den Code dort ein.';
    const fenster = this.imFenster()
      ? `\n  In den ersten ${this.fensterMinuten} Minuten nach dem Start geht es auch von\n  außerhalb ohne Code – danach Ablago neu starten.`
      : '';
    // Eigener Code (#1593): nicht ins Protokoll – wer ihn gesetzt hat, kennt ihn.
    const welcher = this.eigener ? 'der eigene Wert aus ABLAGO_EINRICHTUNGSCODE' : this.code;
    // Link zum Weitergeben (#1593): der Code im Fragment (#…) – Browser schicken ihn nie an Server oder Proxy.
    const link = this.eigener ? '' : `\n  Link zum Weitergeben:  <Adresse von Ablago>/#einrichtungscode=${this.code}`;
    // Bewusst als eigene, auffällige Zeilen: so findet man den Code im Protokoll des Containers.
    console.log(
      `\n${zeile}\n  Einrichtungscode für Ablago:  ${welcher}\n${wann}${fenster}${link}\n  (Steht auch in der Datei ${this.datei})\n${zeile}\n`,
    );
    log.warn('Ablago ist noch nicht eingerichtet – Einrichtungscode siehe oben bzw. in der Datei', { datei: this.datei });
    return this.code;
  }

  /**
   * Weitere Prozesse (#745): den Code, den der Leiter bereitgestellt hat, still aus der Datei übernehmen – ohne ihn neu
   * zu erzeugen oder ins Protokoll zu schreiben. Die Fehlversuche zählen alle Prozesse zusammen, sobald `teileZaehler` die Datenbank gibt (#956).
   */
  async uebernimm(): Promise<void> {
    if (this.abgeschaltet || this.code) return;
    try {
      const alt = (await readFile(this.datei, 'utf8')).trim();
      if (gueltigeLaenge(alt)) this.code = alt;
    } catch {
      /* kein Code bereitgestellt */
    }
  }

  /** Stimmt der Code? Ohne Zählen der Fehlversuche – nur, um Angaben im Status mitzuliefern. */
  stimmt(roh: unknown): boolean {
    const { eingabe, heimnetz } = angabe(roh);
    if (this.abgeschaltet) return heimnetz;
    if (!!this.code && (this.imFenster() || (this.art === 'heimnetz' && heimnetz))) return true;
    if (this.sitzungGilt(eingabe)) return true;
    return (
      !!this.code &&
      typeof eingabe === 'string' &&
      gueltigeLaenge(eingabe) &&
      this.gesperrtBis <= this.jetzt() &&
      timingSafeEqual(hash(eingabe), hash(this.code))
    );
  }

  /** Wirft 403, wenn der Code fehlt oder falsch ist; nach 10 Fehlversuchen 10 Minuten Sperre. */
  pruefe(roh: unknown) {
    const { eingabe, heimnetz } = angabe(roh);
    if (this.abgeschaltet) return this.nurHeimnetz(heimnetz);
    if (!this.code) throw new Fachfehler(409, t('meldungen.einrichtungscode.die-einrichtung-ist-bereits'));
    if (!this.noetigFuer(heimnetz) || this.sitzungGilt(eingabe)) return;
    if (istSitzung(eingabe)) throw codeFehlt(false);
    if (this.gesperrtBis > this.jetzt()) throw new Fachfehler(429, t('meldungen.einrichtungscode.zu-viele-falsche-einrichtungscodes'));
    const ok = typeof eingabe === 'string' && gueltigeLaenge(eingabe) && timingSafeEqual(hash(eingabe), hash(this.code));
    if (!ok) {
      if (++this.fehlversuche >= MAX_FEHLVERSUCHE) {
        this.gesperrtBis = this.jetzt() + SPERRE_MS;
        this.fehlversuche = 0;
        log.warn('Einrichtungscode: zu viele Fehlversuche, 10 Minuten gesperrt');
      }
      throw codeFehlt(typeof eingabe === 'string' && !!eingabe);
    }
    this.fehlversuche = 0;
  }

  /** Ohne Code (#1359): nur aus dem Heimnetz – sonst 403 mit Hinweis. */
  private nurHeimnetz(heimnetz: boolean) {
    if (!heimnetz) throw new Fachfehler(403, t('meldungen.einrichtungscode.nur-heimnetz'), { heimnetz: false });
  }

  /** Fehlversuche ab jetzt über alle Prozesse zählen (#956) – sobald die Datenbank da ist. */
  teileZaehler(z: Kurzzustand) {
    this.zustand = z;
  }

  /**
   * Wie `pruefe`, aber mit Zählern für alle Prozesse (#956), wenn `teileZaehler` aufgerufen wurde: Der Versuch wird
   * vorab gezählt, ein richtiger Code nimmt die Zähler zurück. 10 Fehlversuche in 10 Minuten sperren bis zum Ende
   * dieses Fensters. Ohne Datenbank (Einrichtungsmodus) wie `pruefe`.
   */
  async pruefeGeteilt(roh: unknown) {
    if (!this.zustand) return this.pruefe(roh);
    const { eingabe, heimnetz } = angabe(roh);
    if (this.abgeschaltet) return this.nurHeimnetz(heimnetz);
    if (!this.code) throw new Fachfehler(409, t('meldungen.einrichtungscode.die-einrichtung-ist-bereits'));
    if (!this.noetigFuer(heimnetz) || this.sitzungGilt(eingabe)) return;
    if (istSitzung(eingabe)) throw codeFehlt(false);
    const { anzahl } = await this.zustand.zaehle(FEHLER, 'code', SPERRE_MS);
    if (anzahl > MAX_FEHLVERSUCHE) {
      await this.zustand.erhoehe(FEHLER, 'code', -1);
      throw new Fachfehler(429, t('meldungen.einrichtungscode.zu-viele-falsche-einrichtungscodes'));
    }
    const ok = typeof eingabe === 'string' && gueltigeLaenge(eingabe) && timingSafeEqual(hash(eingabe), hash(this.code));
    if (!ok) {
      if (anzahl === MAX_FEHLVERSUCHE) log.warn('Einrichtungscode: zu viele Fehlversuche, gesperrt bis 10 Minuten nach dem ersten');
      throw codeFehlt(typeof eingabe === 'string' && !!eingabe);
    }
    await this.zustand.loesche(FEHLER, 'code');
  }

  /** Nach dem Anlegen des Administrators: Code ist wertlos, Datei weg. */
  async entfernen() {
    this.code = null;
    await rm(this.datei, { force: true });
    log.info('Einrichtungscode gelöscht – die Einrichtung ist abgeschlossen');
  }
}
