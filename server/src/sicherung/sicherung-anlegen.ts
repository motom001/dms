/**
 * Sicherung (#1278 aus sicherung.ts): Sicherung anlegen (#103), prüfen und aufräumen (#104) – die Arbeit macht der Baustein
 * aus basis-app (sicherung-baustein.ts, #2556); hier stehen Protokoll, Nachweis-Journal und die Kopie außer Haus dazu.
 */
import { SicherungBasis } from './sicherung-basis';
import {
  type Metadaten,
  type Sicherungsart,
  type Lauf,
  log,
  type ExternAnbindung,
  fehlgrundVon,
  vermerkeFehlschlag,
  type Fehlgrund,
} from './sicherung-hilfen';
import type { OffsiteNotice } from '@basis-app/server/backup';
import { AusserHaus } from './sicherung-ausserhaus';
import { alsFachfehler, Sicherungsbaustein, wer, type Anbindung } from './sicherung-baustein';
import { ABLAGO_FORMAT, alsMetadaten } from './sicherung-dateiformat';
import { Fachfehler } from '../grundlagen/fehler';
import { MB } from '../grundlagen/grenzen';

/** Zusätze einer Sicherung: „Wozu?“ (#1529, nur von Hand) und „nachgeholt“ (#1531, nur automatisch). */
export interface Zusaetze {
  wozu?: unknown;
  nachgeholt?: boolean;
}

const KIND = { manuell: 'manual', automatisch: 'automatic', 'vor-wiederherstellung': 'before-restore' } as const;
const GRUND: Record<string, Fehlgrund> = { space: 'platz', key: 'schluessel', error: 'fehler' };

export abstract class SicherungAnlegen extends SicherungBasis {
  /** Steht weiter oben in der Kette (sicherung-extern.ts, sicherung.ts). */
  abstract extern: ExternAnbindung | null;
  abstract melde(): Promise<string | null>;
  protected abstract mailAusserHaus(art: OffsiteNotice['kind']): Promise<void>;

  /** Zeigt der Lauf das Zurückholen vom Ziel (#976) oder den Baustein? Es gilt, was zuletzt begann. */
  private holt = false;
  private kopien?: AusserHaus;
  private teil?: Sicherungsbaustein;
  /** Einträge ins Nachweis-Journal; der Lauf ist erst fertig, wenn sie stehen. */
  private vermerke: Promise<unknown> = Promise.resolve();
  /** Liegt die Sicherung des Laufs schon fertig im Ordner? Scheitert danach nur eine Nacharbeit, fehlt keine (#1308). */
  private abgelegt = false;

  /** Der Baustein aus basis-app; er liest Einstellungen und Ordner erst, wenn er gebraucht wird. */
  protected get baustein(): Sicherungsbaustein {
    return (this.teil ??= new Sicherungsbaustein({
      ordner: this.ordner,
      dateiOrdner: this.dateiOrdner,
      haushaltId: this.haushaltId,
      q: this.q,
      jetzt: () => this.jetzt(),
      pruefeFrei: (vorher) => this.pruefeFrei(vorher),
      beginnt: () => {
        this.holt = false;
      },
      ereignis: (e) => this.ereignis(e),
      ausserHaus: this.anschlussAusserHaus(),
    }));
  }

  /** Kopien außer Haus (#585, #976) mit dem Baustein aus basis-app (#2558). */
  protected get ausserHaus(): AusserHaus {
    return (this.kopien ??= new AusserHaus({
      ordner: this.ordner,
      einstellungen: this.q.einstellungen,
      extern: () => this.extern,
      jetzt: () => this.jetzt(),
      belege: () => {
        this.holt = false;
        this.pruefeFrei();
        this.holt = true;
      },
      geholt: (name) => this.merkePruefung(name, true),
      melde: () => this.melde(),
      mail: (art) => this.mailAusserHaus(art),
    }));
  }

  /** Was beim Anlegen und Aufräumen dazukommt: das Journal und ein Hinweis im Protokoll. */
  private anschlussAusserHaus(): Anbindung['ausserHaus'] {
    const b = this.ausserHaus;
    return {
      backupCreated: (name, m) => {
        this.abgelegt = true;
        return b.backupCreated(name, m);
      },
      inTransit: (name) => b.inTransit(name),
      keepOnlyNewestPossible: async () => {
        const moeglich = await b.keepOnlyNewestPossible();
        if (!moeglich)
          log.warn('„Lokal nur die neueste“ wirkt nicht: keine erfolgreiche Kopie außer Haus – es gilt die normale Aufbewahrung');
        return moeglich;
      },
      backupsRemoved: (weg) => b.backupsRemoved(weg),
    };
  }

  protected bausteinLauf() {
    return (this.holt ? this.kopien : this.teil)?.lauf() ?? null;
  }

  /* ---------- Sicherung anlegen (#103) ---------- */

  /**
   * Startet eine Sicherung im Hintergrund. `fertig` ist erfüllt, wenn der Lauf zu Ende ist – samt Ankündigung außer Haus
   * und Aufbewahrung (#1378); null, wenn er scheiterte.
   */
  async starte(art: Sicherungsart, von: string, zusaetze: Zusaetze = {}): Promise<{ lauf: Lauf; fertig: Promise<Metadaten | null> }> {
    try {
      this.pruefeFrei(art === 'vor-wiederherstellung');
      this.abgelegt = false;
      const { finished } = await this.baustein.create(KIND[art], wer(von), {
        reason: zusaetze.wozu,
        caughtUp: zusaetze.nachgeholt === true,
      });
      const fertig = finished.then(async (m) => {
        await this.vermerke;
        return m && alsMetadaten(m);
      });
      return { lauf: this.bausteinLauf()!, fertig };
    } catch (e) {
      const f = alsFachfehler(e);
      // Was der Baustein selbst meldet (kein Schlüssel, zu wenig Platz), steht schon im Journal.
      if (!(f instanceof Fachfehler)) await vermerkeFehlschlag({ art, ort: 'lokal', grund: fehlgrundVon(e) });
      else if (f.status === 507) log.error('Sicherung fehlgeschlagen', { art, grund: f.message });
      await this.vermerke;
      throw f;
    }
  }

  /** Aufbewahrung (#104): ältere automatische Sicherungen entfernen; liefert ihre Namen. */
  raeumeAuf(): Promise<string[]> {
    return this.baustein.cleanUp();
  }

  /** Ereignisse des Bausteins im Protokoll und, wenn eine Sicherung fehlschlägt, im Nachweis-Journal (#1308). */
  private ereignis({ action, actor, details = {} }: Parameters<Anbindung['ereignis']>[0]) {
    const { name, kind } = details as { name?: string; kind?: keyof typeof ABLAGO_FORMAT.kinds };
    const art = kind ? (ABLAGO_FORMAT.kinds[kind] as Sicherungsart) : null;
    const von = actor ?? null;
    if (action === 'backup.started') log.info('Sicherung begonnen', { name, art, von, ...(details.caughtUp ? { nachgeholt: true } : {}) });
    if (action === 'backup.finished')
      log.info('Sicherung fertig', { name, art, mb: Math.round(Number(details.bytes) / MB), sekunden: details.seconds });
    if (action === 'backup.retention_removed') {
      const namen = details.names as string[];
      log.info('Ältere automatische Sicherungen entfernt (Aufbewahrung)', { anzahl: namen.length, namen });
    }
    if (action === 'backup.retention_failed')
      log.warn('Ältere Sicherungen bleiben liegen: Der Speicher lässt das Löschen nicht zu', { namen: details.names });
    if (action === 'backup.checked') {
      if (details.ok) log.info('Prüfsumme in Ordnung', { name, von });
      else if (details.decrypt === 'failed') log.error('Die Sicherung lässt sich nicht entschlüsseln', { name, von });
      else log.error('Prüfsumme weicht ab – die Sicherungsdatei wurde verändert oder ist beschädigt', { name, von });
    }
    if (action === 'backup.failed') {
      const lauf = this.bausteinLauf();
      if (lauf?.status === 'laeuft') log.error('Sicherung fehlgeschlagen', { art, grund: lauf.fehler });
      // Ins Journal nur der feste Grund – der Fehlertext kann Pfade enthalten.
      if (!this.abgelegt) this.vermerke = vermerkeFehlschlag({ art, ort: 'lokal', grund: GRUND[String(details.cause)] ?? 'fehler' });
    }
  }
}
