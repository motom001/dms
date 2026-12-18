/**
 * E-Rechnung prüfen und lesbar anzeigen über den Zusatzdienst (#2140). Schicht 3 – bekommt den Kern (Einstellungen,
 * Repo, Dateien) und über den Anschluss das Auspacken der E-Rechnung aus einem PDF (im Arbeiter).
 *
 * - Ohne eingetragene Adresse fragt nichts weiter: kein Lesen der Datei, kein Aufruf – wie vor #2140.
 * - Ob ein Dokument eine E-Rechnung ist, merkt sich der Prozess je Datei (SHA-256); das Prüfergebnis je Datei und
 *   Adresse für einen Tag. Beides nur im Arbeitsspeicher und begrenzt.
 * - Das Original bleibt unverändert und das archivierte Dokument; die lesbare Ansicht entsteht bei jedem Öffnen neu.
 */
import { Fachfehler } from '../grundlagen/fehler';
import { ERECHNUNG_PDF_MAX, ERECHNUNG_XML_MAX } from '../grundlagen/grenzen';
import type { Kern } from '../kern';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { erechnungWurzel, istXmlDatei } from '../../../shared/src/erechnung';
import { pruefeAdresse as adressfehler } from '../../../shared/src/paketeinstellungen';
import {
  ansichtOhneSkripte,
  type ERechnungDienstStatus,
  type ERechnungEinstellung,
  type ERechnungStand,
  type Pruefung,
} from '../../../shared/src/erechnung-pruefung';
import { Zusatzdienst, ZusatzdienstFehler } from './zusatzdienst';

const log = protokoll.modul('dokumente');

/** „e-rechnung:8080“ wird zu „http://e-rechnung:8080“; leer = aus. Ohne Zugangsdaten, Abfrage und Anker. */
function pruefeAdresse(e: unknown): string {
  const roh = typeof e === 'string' ? e.trim() : '';
  if (!roh) return '';
  const fehler = adressfehler(/^[a-z]+:\/\//i.test(roh) ? roh : `http://${roh}`);
  if (fehler) throw new Fachfehler(422, fehler);
  const u = new URL(/^[a-z]+:\/\//i.test(roh) ? roh : `http://${roh}`);
  return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
}

/** Einstellung in der Tabelle `einstellungen`. */
const ERECHNUNG_EINSTELLUNG = 'erechnung_dienst';
/** So viele Dateien merkt sich der Prozess (E-Rechnung ja/nein) bzw. so viele Prüfergebnisse. */
const ERKANNT_MAX = 5000;
const PRUEFUNGEN_MAX = 1000;
/** Ein Prüfergebnis gilt einen Tag; neue Prüfregeln kommen mit einem neuen Bau des Dienstes. */
const PRUEFUNG_MS = 24 * 3600_000;

export interface ERechnungAnschluss {
  /** XML der eingebetteten E-Rechnung eines PDFs (ZUGFeRD/Factur-X), sonst null – im Arbeiter. */
  eingebettet(pdf: Uint8Array): Promise<string | null>;
  /** Für Tests: eigener Dienst statt HTTP. */
  dienst?: (adresse: string) => Pick<Zusatzdienst, 'status' | 'pruefe' | 'zeige'>;
}

/** Begrenzte Merkliste: die ältesten Einträge fallen zuerst heraus. */
class Merkliste<T> {
  private readonly m = new Map<string, T>();
  constructor(private readonly max: number) {}
  hole(k: string): T | undefined {
    return this.m.get(k);
  }
  setze(k: string, v: T) {
    this.m.delete(k);
    this.m.set(k, v);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
  }
}

export class ERechnungDienst {
  private readonly erkannt = new Merkliste<boolean>(ERKANNT_MAX);
  private readonly pruefungen = new Merkliste<Pruefung>(PRUEFUNGEN_MAX);

  constructor(
    private readonly kern: Kern,
    private readonly anschluss: ERechnungAnschluss,
  ) {}

  /* ---------- Einstellung (Werkbank → Pakete → E-Rechnung) ---------- */

  async einstellung(): Promise<ERechnungEinstellung> {
    const e = (await this.kern.einstellungen?.lies(ERECHNUNG_EINSTELLUNG)) as Partial<ERechnungEinstellung> | null | undefined;
    return { adresse: typeof e?.adresse === 'string' ? e.adresse : '' };
  }

  /** Adresse speichern (leer = aus). Vorher wird nicht getestet – „Verbindung testen“ ist ein eigener Knopf. */
  async setze(eingabe: unknown): Promise<ERechnungEinstellung> {
    const adresse = pruefeAdresse((eingabe as { adresse?: unknown } | null)?.adresse);
    if (!this.kern.einstellungen) throw new Fachfehler(503, t('meldungen.erkennung.zusatzdienst-ohne-speicher'));
    await this.kern.einstellungen.schreibe(ERECHNUNG_EINSTELLUNG, adresse ? { adresse } : null);
    log.info(adresse ? 'Zusatzdienst E-Rechnung eingetragen' : 'Zusatzdienst E-Rechnung ausgetragen');
    return { adresse };
  }

  /** „Verbindung testen“: die eingegebene (oder gespeicherte) Adresse fragen. */
  async teste(eingabe: unknown): Promise<ERechnungDienstStatus> {
    const roh = (eingabe as { adresse?: unknown } | null)?.adresse;
    const adresse = roh === undefined ? (await this.einstellung()).adresse : pruefeAdresse(roh);
    if (!adresse) throw new Fachfehler(422, t('meldungen.erkennung.zusatzdienst-keine-adresse'));
    try {
      return await this.dienst(adresse).status();
    } catch (e) {
      throw new Fachfehler(502, this.fehlertext(e));
    }
  }

  private dienst(adresse: string) {
    return this.anschluss.dienst ? this.anschluss.dienst(adresse) : new Zusatzdienst(adresse);
  }

  private fehlertext(e: unknown): string {
    if (e instanceof ZusatzdienstFehler) return t(`meldungen.erkennung.zusatzdienst-${e.art}`);
    return t('meldungen.erkennung.zusatzdienst-nicht-erreichbar');
  }

  /* ---------- Dokumente ---------- */

  /** Das XML der E-Rechnung eines Dokuments, sonst null (keine E-Rechnung, zu groß, nicht lesbar). */
  private async xmlVon(id: string): Promise<{ sha256: string; xml: string | null }> {
    const d = await this.kern.repo.holeDokument(id);
    if (!d) throw new Fachfehler(404, t('meldungen.dienst.dieses-dokument-gibt-es'));
    const xml = istXmlDatei(d.name, d.mime);
    const pdf = d.mime === 'application/pdf';
    if (this.erkannt.hole(d.sha256) === false || (!xml && !pdf) || d.groesse > (xml ? ERECHNUNG_XML_MAX : ERECHNUNG_PDF_MAX)) {
      return { sha256: d.sha256, xml: null };
    }
    const s = await this.kern.dateien.lies(d.sha256);
    const inhalt = Buffer.isBuffer(s) ? s : Buffer.concat((await s.toArray()) as Buffer[]);
    const text = xml
      ? inhalt.length <= ERECHNUNG_XML_MAX
        ? inhalt.toString('utf8')
        : null
      : await this.anschluss.eingebettet(inhalt).catch(() => {
          // Kein lesbarer Anhang: dann ist es für Ablago keine E-Rechnung, wie beim Erkennen.
          return null;
        });
    const ist = !!text && erechnungWurzel(text) !== null;
    this.erkannt.setze(d.sha256, ist);
    return { sha256: d.sha256, xml: ist ? text : null };
  }

  /**
   * Stand für die Anzeige eines Dokuments: Ohne Adresse nur `dienst: false`. Sonst, ob es eine E-Rechnung ist, und ihr
   * Prüfergebnis (gemerkt) – oder ein Satz, warum es keins gibt. Rechte prüft die Route.
   */
  async stand(id: string): Promise<ERechnungStand> {
    const { adresse } = await this.einstellung();
    if (!adresse) return { dienst: false, erechnung: false };
    const { sha256, xml } = await this.xmlVon(id);
    if (!xml) return { dienst: true, erechnung: false };
    const schluessel = `${sha256}|${adresse}`;
    const gemerkt = this.pruefungen.hole(schluessel);
    if (gemerkt && Date.now() - Date.parse(gemerkt.am) < PRUEFUNG_MS) return { dienst: true, erechnung: true, pruefung: gemerkt };
    try {
      const pruefung = await this.dienst(adresse).pruefe(xml);
      this.pruefungen.setze(schluessel, pruefung);
      log.info('E-Rechnung geprüft', { dokument: id, ergebnis: pruefung.ergebnis, meldungen: pruefung.meldungen.length });
      return { dienst: true, erechnung: true, pruefung };
    } catch (e) {
      log.warn('Zusatzdienst E-Rechnung: Prüfen ging nicht', { dokument: id, fehler: e instanceof Error ? e.message : String(e) });
      return { dienst: true, erechnung: true, fehler: this.fehlertext(e) };
    }
  }

  /** Lesbare Ansicht (HTML der KoSIT, ohne Skripte) in der Sprache der Person. */
  async ansicht(id: string, sprache: 'de' | 'en'): Promise<{ name: string; html: Buffer }> {
    const { adresse } = await this.einstellung();
    if (!adresse) throw new Fachfehler(404, t('meldungen.erkennung.zusatzdienst-aus'));
    const { xml } = await this.xmlVon(id);
    if (!xml) throw new Fachfehler(422, t('meldungen.erkennung.xml-keine-erechnung'));
    let html: string;
    try {
      html = await this.dienst(adresse).zeige(xml, sprache);
    } catch (e) {
      throw new Fachfehler(502, this.fehlertext(e));
    }
    const d = await this.kern.repo.holeDokument(id);
    const name = `${(d?.name ?? 'e-rechnung').replace(/\.[^.]{1,8}$/, '')} (${t('meldungen.erkennung.zusatzdienst-ansicht-name')}).html`;
    return { name, html: Buffer.from(ansichtOhneSkripte(html), 'utf8') };
  }
}
