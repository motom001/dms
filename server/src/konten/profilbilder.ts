/**
 * Profilbilder (#431): eigenes Bild, Bild vom Anmelde-Anbieter, Regeln der Verwaltung.
 *
 * Regeln (Werkbank → Benutzer und Zusammenarbeit → Benutzerprofile, Einstellung `profilbilder`):
 * - **Profilbilder verwenden** (Vorgabe an): aus = überall nur Initialen; gespeicherte Bilder werden nicht ausgeliefert.
 *   Beim Ausschalten fragt die Werkbank, ob die vorhandenen gelöscht werden sollen.
 * - **Benutzer dürfen ihr Bild selbst ändern** (Vorgabe an): aus = nur die Verwaltung oder der Anbieter setzt es.
 *
 * - Bei der Anmeldung über einen Anbieter lassen sich dessen Bilder abschalten oder für seine Benutzer fest vorgeben.
 *
 * Vom Anbieter: bei jeder Anmeldung neu geholt, außer die Verwaltung hat eines gesetzt oder die Person hat ein eigenes
 * und darf es selbst ändern – dann bleibt dieses. Das Bild wird auf dem Server geladen und gespeichert; der Browser lädt nie von fremden Servern.
 */
import { randomBytes } from 'node:crypto';
import {
  liesRegeln,
  ohneMetadaten,
  pruefeBild,
  type BildQuelle,
  type ProfilbildRegeln,
  type ProfilbildStand,
} from '../../../shared/src/profilbild';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import type { Einstellungen } from '../einstellungen/einstellungen';
import type { GespeichertesBild, KontoRepo } from './konto-repo';
import { log } from './hilfen';

const PROFILBILD_SCHLUESSEL = 'profilbilder';

/** Ein Bild prüfen und ohne Metadaten zum Speichern vorbereiten; wirft mit einem Grund, den die Oberfläche zeigt. */
function bildZumSpeichern(inhalt: unknown, quelle: BildQuelle): GespeichertesBild {
  if (!Buffer.isBuffer(inhalt)) throw new Fachfehler(422, t('meldungen.profilbild.leer'));
  const p = pruefeBild(inhalt);
  if ('fehler' in p) throw new Fachfehler(p.fehler === 'gross' ? 413 : 422, t(`meldungen.profilbild.${p.fehler}`));
  return { bild: Buffer.from(ohneMetadaten(inhalt, p.art)), art: p.art, quelle, stand: randomBytes(6).toString('base64url') };
}

export class Profilbilder {
  constructor(
    private repo: () => KontoRepo,
    private einstellungen: () => Einstellungen,
    /** Bild dieser Person kommt immer vom Anbieter (Einstellung der Anmeldung über einen Anbieter, nur für dessen Benutzer). */
    private immerVomAnbieter: (benutzerId: string) => Promise<boolean> = async () => false,
  ) {}

  async regeln(): Promise<ProfilbildRegeln> {
    return liesRegeln(await this.einstellungen().lies(PROFILBILD_SCHLUESSEL));
  }

  /** Regeln für eine Person: „selbst ändern“ gilt nicht, wenn ihr Bild immer vom Anbieter kommt. */
  private async regelnFuer(benutzerId: string): Promise<ProfilbildRegeln> {
    const r = await this.regeln();
    return r.selbst && (await this.immerVomAnbieter(benutzerId)) ? { ...r, selbst: false } : r;
  }

  /**
   * Regeln setzen; `loeschen` beim Ausschalten löscht alle vorhandenen Bilder endgültig. Liefert die Regeln und wie
   * viele Bilder gelöscht wurden.
   */
  async setzeRegeln(e: unknown, von: string): Promise<ProfilbildRegeln & { geloescht: number }> {
    const x = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>;
    if ((x.an !== undefined && typeof x.an !== 'boolean') || (x.selbst !== undefined && typeof x.selbst !== 'boolean'))
      throw new Fachfehler(422, t('meldungen.profilbild.regeln'));
    const alt = await this.regeln();
    const neu = { an: (x.an as boolean | undefined) ?? alt.an, selbst: (x.selbst as boolean | undefined) ?? alt.selbst };
    await this.einstellungen().schreibe(PROFILBILD_SCHLUESSEL, neu.an && neu.selbst ? null : neu);
    const geloescht = !neu.an && x.loeschen === true ? await this.repo().loescheAlleProfilbilder() : 0;
    if (neu.an !== alt.an || neu.selbst !== alt.selbst || geloescht)
      log.info('Profilbilder: Regeln geändert', { von, an: neu.an, selbst: neu.selbst, geloescht });
    return { ...neu, geloescht };
  }

  /** Stand für eine Person: Regeln, Stand und Quelle ihres Bilds (ohne Bild, wenn Profilbilder aus sind). */
  async stand(benutzerId: string): Promise<ProfilbildStand> {
    const r = await this.regelnFuer(benutzerId);
    const b = r.an ? (await this.repo().profilbildStaende()).get(benutzerId) : undefined;
    return { ...r, bild: b?.stand ?? null, quelle: b?.quelle ?? null };
  }

  /** Stände aller Bilder (für Listen); leer, wenn Profilbilder aus sind. */
  async staende(): Promise<Map<string, { stand: string; quelle: BildQuelle }>> {
    return (await this.regeln()).an ? this.repo().profilbildStaende() : new Map();
  }

  /** Das Bild zum Ausliefern; 404, wenn es keines gibt oder Profilbilder aus sind. */
  async bild(benutzerId: string): Promise<GespeichertesBild> {
    const b = (await this.regeln()).an ? await this.repo().profilbild(benutzerId) : undefined;
    if (!b) throw new Fachfehler(404, t('meldungen.profilbild.keines'));
    return b;
  }

  /** Gespeichertes Bild, auch wenn Profilbilder aus sind (Auskunft über die eigenen Daten, #389). */
  async gespeichert(benutzerId: string): Promise<GespeichertesBild | undefined> {
    return this.repo().profilbild(benutzerId);
  }

  /** Eigenes Bild setzen oder entfernen (null) – nur, wenn Bilder an sind und Benutzer selbst ändern dürfen. */
  async setzeEigenes(benutzerId: string, inhalt: unknown | null): Promise<ProfilbildStand> {
    const r = await this.regelnFuer(benutzerId);
    if (!r.an) throw new Fachfehler(403, t('meldungen.profilbild.aus'));
    if (!r.selbst) throw new Fachfehler(403, t('meldungen.profilbild.nicht-selbst'));
    await this.repo().setzeProfilbild(benutzerId, inhalt === null ? null : bildZumSpeichern(inhalt, 'eigen'));
    return this.stand(benutzerId);
  }

  /** Die Verwaltung setzt oder entfernt das Bild einer Person (Werkbank → Benutzer). Entfernen geht immer. */
  async setzeVonVerwaltung(benutzerId: string, inhalt: unknown | null, von: string): Promise<ProfilbildStand> {
    if (inhalt !== null && !(await this.regeln()).an) throw new Fachfehler(403, t('meldungen.profilbild.aus'));
    await this.repo().setzeProfilbild(benutzerId, inhalt === null ? null : bildZumSpeichern(inhalt, 'verwaltung'));
    log.info(inhalt === null ? 'Profilbild einer Person entfernt' : 'Profilbild einer Person gesetzt', { von, person: benutzerId });
    return this.stand(benutzerId);
  }

  /** Bilder des Anbieters sind ausgeschaltet: ein früher von dort übernommenes Bild entfernen. */
  async ohneAnbieter(benutzerId: string): Promise<void> {
    if ((await this.repo().profilbild(benutzerId))?.quelle === 'anbieter') await this.repo().setzeProfilbild(benutzerId, null);
  }

  /**
   * Bild vom Anmelde-Anbieter übernehmen (bei jeder Anmeldung). Ein Bild der Verwaltung bleibt, ein eigenes, solange die
   * Person es selbst ändern darf. Fehler beim Holen oder ein unpassendes Bild ändern nichts und stehen nur im Protokoll.
   */
  async vomAnbieter(benutzerId: string, holen: (() => Promise<Buffer | null>) | undefined): Promise<void> {
    if (!holen) return;
    const r = await this.regelnFuer(benutzerId);
    if (!r.an) return;
    const alt = await this.repo().profilbild(benutzerId);
    if (alt?.quelle === 'verwaltung' || (alt?.quelle === 'eigen' && r.selbst)) return;
    try {
      const roh = await holen();
      if (!roh) return;
      const neu = bildZumSpeichern(roh, 'anbieter');
      if (alt?.quelle === 'anbieter' && alt.bild.equals(neu.bild)) return;
      await this.repo().setzeProfilbild(benutzerId, neu);
    } catch (e) {
      log.warn('Profilbild vom Anbieter nicht übernommen', { person: benutzerId, grund: (e as Error).message });
    }
  }
}
