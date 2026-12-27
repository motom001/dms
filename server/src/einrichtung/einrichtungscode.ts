import {
  ownSetupCode,
  setupCodeWindow,
  SetupCode,
  type OwnSetupCodeProblem,
  type SetupCodeCheck,
  type SetupCodeMode,
  type ShortState,
} from '@basis-app/server/setup';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';

/**
 * Einrichtungscode (#119): schützt den Assistenten, solange das DMS nicht eingerichtet ist –
 * sonst könnte ein Fremder im Netz die Einrichtung übernehmen oder über den Datenbanktest
 * Rechner im Netz abfragen. Er steht im Container-Protokoll und in /data/geheim/EINRICHTUNGSCODE
 * und wird nach dem Anlegen des Administrators gelöscht.
 *
 * App-Stores (#176): Mit ABLAGO_EINRICHTUNGSCODE=aus entfällt der Code, etwa auf ZimaOS/CasaOS. Dort gilt das Heimnetz
 * bis zur Einrichtung als vertrauenswürdig; der Code ließe sich nur über Protokoll oder Kommandozeile finden.
 * Durchgesetzt wird das (#1359): Ohne Code geht die Einrichtung nur aus dem Heimnetz (dieselbe Prüfung wie beim
 * Notfallzugang, mit ABLAGO_TRUST_PROXY), auch in den ersten Minuten; Anfragen von außen bekommen 403 mit Hinweis.
 * Umbrel nutzt seit #2032 die Vorgabe `heimnetz`, damit die Einrichtung im Zeitfenster auch über Tailscale geht.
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
 *
 * Einrichtungs-Sitzung (#2265): Wer im Zeitfenster anfängt, darf zu Ende einrichten. Der Browser bekommt beim ersten
 * Schritt einen Ausweis, den er statt des Codes mitschickt (Kopf X-Einrichtungscode, nur in sessionStorage).
 *
 * Code, Zeitfenster, Ausweis und Fehlversuche kommen aus basis-app (`SetupCode`, #2561). Hier stehen Ablagos Datei,
 * Einstellungen, Protokollzeilen und Meldungen.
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
const MODUS: Record<CodeArt, SetupCodeMode> = { heimnetz: 'outside', immer: 'always', aus: 'never' };
const GESPERRT_MS = 10 * 60_000;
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

/** ABLAGO_EINRICHTUNGSFENSTER lesen (#1593): Minuten 0–60; leer = 5, bei `immer` (geteiltes Netz) = 0. */
export const fensterAus = (wert: string | undefined, art: CodeArt): number => setupCodeWindow(wert, MODUS[art]);

const ZU_SCHWACH: Record<OwnSetupCodeProblem, string> = {
  'too-short': 'mindestens 12 Buchstaben und Ziffern',
  'too-long': 'höchstens 64 Buchstaben und Ziffern',
  'too-simple': 'mindestens 6 verschiedene Zeichen',
};
/**
 * Eigener Einrichtungscode aus ABLAGO_EINRICHTUNGSCODE (#1593, jeder Wert außer `aus` und `immer`): für jemanden, der den
 * Container für eine andere Person aufsetzt, die von außen einrichtet. Ungültig: `fehler` sagt warum.
 */
export function eigenerCode(wert: string | undefined): { code: string } | { fehler: string } | null {
  if (codeArtAus(wert) !== 'heimnetz') return null;
  const r = ownSetupCode(wert);
  return r && 'problem' in r ? { fehler: ZU_SCHWACH[r.problem] } : r;
}

/** Fehlversuche in Ablagos Kurzzustand (#956); mehr braucht der Code nicht. */
const zaehler = (z: Kurzzustand): Pick<ShortState, 'count' | 'add' | 'delete'> => ({
  count: async (art, schluessel, fensterMs) => {
    const { anzahl, bis } = await z.zaehle(art, schluessel, fensterMs);
    return { count: anzahl, until: bis };
  },
  add: (art, schluessel, um) => z.erhoehe(art, schluessel, um),
  delete: (art, schluessel) => z.loesche(art, schluessel),
});

export class Einrichtungscode {
  private readonly code: SetupCode;
  private gemeldetBis = 0;

  constructor(
    readonly ordner: string,
    private readonly jetzt: () => number = Date.now,
    readonly art: CodeArt = 'immer',
    /** Eigener Code (#1593, ABLAGO_EINRICHTUNGSCODE, schon geprüft mit `eigenerCode`); sonst zufällig. */
    private readonly eigener: string | null = null,
    /**
     * Zeitfenster nach dem Start ohne Code (#1593), in Minuten; 0 = keins. Abgewogen: Fremde finden eine neue Adresse
     * zwar oft binnen Minuten, klicken aber keinen Assistenten durch – und käme doch jemand zuvor, sähe man es sofort
     * und würfe den noch leeren Container weg. Wer später kommt, startet den Container neu.
     */
    readonly fensterMinuten = 0,
  ) {
    this.code = new SetupCode({
      folder: ordner,
      file: CODE_DATEI,
      mode: MODUS[art],
      own: eigener,
      windowMinutes: fensterMinuten,
      now: jetzt,
    });
  }

  /** In den ersten Minuten nach jedem Start geht die Einrichtung auch von außen ohne Code (#1593). */
  imFenster() {
    return this.code.inWindow;
  }
  /**
   * Ausweis für diese Browser-Sitzung (#2265): nur im Zeitfenster und nur, wenn diese Herkunft danach einen Code bräuchte
   * – sonst null (im Heimnetz geht es ohnehin ohne Code).
   */
  sitzungAusstellen(heimnetz: boolean): string | null {
    return this.code.issuePass(heimnetz);
  }
  /** Ganz ohne Code (ABLAGO_EINRICHTUNGSCODE=aus): nur aus dem Heimnetz. */
  get abgeschaltet() {
    return this.art === 'aus';
  }
  get datei() {
    return this.code.file;
  }
  get aktiv() {
    return this.code.active;
  }
  /** Verlangt der Assistent von dieser Herkunft einen Code (#1965)? */
  noetigFuer(heimnetz: boolean) {
    return this.code.neededFrom(heimnetz);
  }

  /** Vorhandenen Code übernehmen (bleibt über Neustarts gleich) oder neu erzeugen; ins Protokoll schreiben. */
  async bereitstellen(): Promise<string> {
    const code = await this.code.provide();
    if (this.abgeschaltet) {
      log.warn(
        'Ablago ist noch nicht eingerichtet – ohne Einrichtungscode – nur aus dem Heimnetz (ABLAGO_EINRICHTUNGSCODE=aus). Richte es gleich im Browser ein.',
      );
      return code;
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
    const welcher = this.eigener ? 'der eigene Wert aus ABLAGO_EINRICHTUNGSCODE' : code;
    // Link zum Weitergeben (#1593): der Code im Fragment (#…) – Browser schicken ihn nie an Server oder Proxy.
    const link = this.eigener ? '' : `\n  Link zum Weitergeben:  <Adresse von Ablago>/#einrichtungscode=${code}`;
    // Bewusst als eigene, auffällige Zeilen: so findet man den Code im Protokoll des Containers.
    console.log(
      `\n${zeile}\n  Einrichtungscode für Ablago:  ${welcher}\n${wann}${fenster}${link}\n  (Steht auch in der Datei ${this.datei})\n${zeile}\n`,
    );
    log.warn('Ablago ist noch nicht eingerichtet – Einrichtungscode siehe oben bzw. in der Datei', { datei: this.datei });
    return code;
  }

  /**
   * Weitere Prozesse (#745): den Code, den der Leiter bereitgestellt hat, still aus der Datei übernehmen – ohne ihn neu
   * zu erzeugen oder ins Protokoll zu schreiben.
   */
  uebernimm(): Promise<void> {
    return this.code.adopt();
  }

  /** Stimmt der Code? Ohne Zählen der Fehlversuche – nur, um Angaben im Status mitzuliefern. */
  stimmt(roh: unknown): boolean {
    const { eingabe, heimnetz } = angabe(roh);
    return this.code.matches(eingabe, heimnetz);
  }

  /** Wirft 403, wenn der Code fehlt oder falsch ist; nach 10 Fehlversuchen 10 Minuten Sperre. */
  pruefe(roh: unknown) {
    const { eingabe, heimnetz } = angabe(roh);
    this.melde(this.code.check(eingabe, heimnetz));
  }

  /** Fehlversuche ab jetzt über alle Prozesse zählen (#956) – sobald die Datenbank da ist. */
  teileZaehler(z: Kurzzustand) {
    this.code.shareCounter(zaehler(z) as ShortState);
  }

  /** Wie `pruefe`, aber mit Zählern für alle Prozesse (#956), wenn `teileZaehler` aufgerufen wurde. */
  async pruefeGeteilt(roh: unknown) {
    const { eingabe, heimnetz } = angabe(roh);
    this.melde(await this.code.checkShared(eingabe, heimnetz));
  }

  /** Was die Prüfung ergab, als Meldung für die Oberfläche. */
  private melde(ergebnis: SetupCodeCheck) {
    switch (ergebnis) {
      case 'ok':
        return;
      case 'not-local':
        throw new Fachfehler(403, t('meldungen.einrichtungscode.nur-heimnetz'), { heimnetz: false });
      case 'done':
        throw new Fachfehler(409, t('meldungen.einrichtungscode.die-einrichtung-ist-bereits'));
      case 'locked':
        // Einmal je Sperre, nicht bei jeder weiteren Anfrage.
        if (this.gemeldetBis <= this.jetzt()) {
          this.gemeldetBis = this.jetzt() + GESPERRT_MS;
          log.warn('Einrichtungscode: zu viele Fehlversuche, 10 Minuten gesperrt');
        }
        throw new Fachfehler(429, t('meldungen.einrichtungscode.zu-viele-falsche-einrichtungscodes'));
      default:
        throw codeFehlt(ergebnis === 'wrong');
    }
  }

  /** Nach dem Anlegen des Administrators: Code ist wertlos, Datei weg. */
  async entfernen() {
    await this.code.remove();
    log.info('Einrichtungscode gelöscht – die Einrichtung ist abgeschlossen');
  }
}
