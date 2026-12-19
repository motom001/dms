/**
 * Aus einem Ziel außer Haus holen (#2270): Auf einem frischen System (leeres Volume, z. B. ein neuer Container beim
 * Hoster) holt der Assistent „Aus Sicherung wiederherstellen“ eine Sicherung von einem Sicherungsziel zurück, bevor
 * es irgendetwas anderes gibt.
 *
 * Ablauf: Das offizielle Sicherungsziel-Paket (WebDAV, S3) kommt aus dem signierten offiziellen Katalog – geprüft wie
 * bei jeder Installation; ohne gültige Signatur bricht es ab. Die Person trägt Adresse und Zugang einmal ein (die
 * Adresse gilt damit als bestätigt: nur dorthin darf das Paket ins Netz). Danach gehen Auflisten und Zurückholen wie in
 * der Werkbank (#976, EntfernteSicherungen): Ablago prüft Größe und SHA-256 und legt die Sicherung in den
 * Sicherungsordner – von dort geht es wie mit jeder lokalen Sicherung weiter.
 *
 * Nur vorübergehend: Das Paket steht in der Datenbank des frischen Systems, die das Wiederherstellen ersetzt – danach
 * entscheidet die wiederhergestellte Datenbank, was installiert ist. Bricht die Person ab oder richtet sie stattdessen
 * neu ein, entfernt Ablago das Paket samt Einstellungen (also auch die Zugangsdaten) wieder.
 *
 * Nur auf dem frischen System und nur mit dem Einrichtungscode (wie das Wiederherstellen selbst); im laufenden System
 * gibt es dafür Werkbank → Sicherung.
 */
import { abschnittsfelder, beschreibungInSprache, vorgaben, type Einstellungsbeschreibung } from '../../../shared/src/paketeinstellungen';
import { hatSchnittstelle, type InstalliertesPaket } from '../../../shared/src/pakete';
import { Fachfehler } from '../grundlagen/fehler';
import { leise, protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import type { EntferntStand } from './sicherung-entfernt';
import type { Lauf } from './sicherung-hilfen';

const log = protokoll.modul('sicherung');

/** Die offiziellen Sicherungsziele, die zurückholen können (dms:sicherung-holen). */
export const ZIEL_PAKETE = ['sicherung_webdav', 'sicherung_s3'] as const;
export type ZielPaketId = (typeof ZIEL_PAKETE)[number];
/** Hier merkt sich Ablago, welche Pakete nur für das Zurückholen installiert sind. */
export const ZIEL_EINSTELLUNG = 'wiederherstellung_ziel';
/** So lange wartet Ablago, bis der Paket-Läufer das frisch installierte Paket geladen hat. */
const BEREIT_MS = 30_000;
/** Wer auf dem frischen System handelt (noch ohne Konto). */
const NIEMAND = { id: null, email: null };

export interface ZielAuswahl {
  id: ZielPaketId;
  name: string;
  version: string | null;
  /** Rechte, die das Paket beim Installieren bekommt (zum Bestätigen). */
  rechte: string[];
  /** Grund, warum es (gerade) nicht geht, z. B. Katalog nicht erreichbar. */
  fehler?: string;
}

export interface ZielVorbereitet {
  id: ZielPaketId;
  name: string;
  version: string;
  felder: ReturnType<typeof abschnittsfelder>;
  werte: Record<string, unknown>;
}

export interface ZielListe {
  ziel: string | null;
  sicherungen: Array<{ name: string; groesse: number | null; beginn: string | null; holbar: boolean; grund?: string }>;
}

/** Was das Zurückholen von der Paketverwaltung, der Sicherung und dem Läufer braucht. */
export interface ZielDeps {
  pakete: {
    vorschau(e: { id: string }): Promise<{ paket: { name: string; version: string }; laeufer: { rechte: Array<{ text: string }> } | null }>;
    installiere(e: { id: string; rechteBestaetigt: boolean }, von: { id: null; email: null }): Promise<InstalliertesPaket>;
    entferne(id: string, von: { id: null; email: null }): Promise<unknown>;
    einstellungen(id: string): Promise<{ beschreibung: Einstellungsbeschreibung }>;
    speichereEinstellungen(id: string, eingabe: unknown, von: { id: null; email: null }): Promise<unknown>;
    installierte(): Promise<InstalliertesPaket[]>;
  };
  einstellungen: { lies(k: string): Promise<unknown>; schreibe(k: string, v: unknown): Promise<void> };
  entfernt: () => {
    stand(lokal: string[], frisch?: boolean): Promise<EntferntStand | null>;
    hole(name: string, paket: unknown, von: string): Promise<Lauf>;
  };
  /** Hat der Paket-Läufer das Paket geladen? */
  bereit: (paket: string) => boolean;
  sprache?: () => string | undefined;
  warte?: (ms: number) => Promise<void>;
}

const istZiel = (x: unknown): x is ZielPaketId => typeof x === 'string' && (ZIEL_PAKETE as readonly string[]).includes(x);

export class WiederherstellungsZiel {
  constructor(private d: ZielDeps) {}

  private warte(ms: number) {
    return this.d.warte ? this.d.warte(ms) : new Promise<void>((ok) => setTimeout(ok, ms));
  }

  /** Pakete, die nur fürs Zurückholen installiert sind. */
  private async vorlaeufige(): Promise<string[]> {
    const v = await this.d.einstellungen.lies(ZIEL_EINSTELLUNG);
    return Array.isArray(v) ? v.filter(istZiel) : [];
  }

  /** Welche Ziele zur Wahl stehen – mit Version und Rechten aus dem offiziellen Katalog. */
  async auswahl(): Promise<ZielAuswahl[]> {
    return Promise.all(
      ZIEL_PAKETE.map(async (id) => {
        try {
          const v = await this.d.pakete.vorschau({ id });
          return { id, name: v.paket.name, version: v.paket.version, rechte: (v.laeufer?.rechte ?? []).map((r) => r.text) };
        } catch (e) {
          return { id, name: id, version: null, rechte: [], fehler: (e as Error).message };
        }
      }),
    );
  }

  /**
   * Das Paket aus dem offiziellen, signierten Katalog installieren (nur vorübergehend) und seine Einstellungen zum
   * Ausfüllen zurückgeben. Ist es schon da (ein zweiter Versuch), bleibt es.
   */
  async vorbereiten(paket: unknown): Promise<ZielVorbereitet> {
    if (!istZiel(paket)) throw new Fachfehler(422, t('meldungen.wiederherstellung.ziel.unbekannt'));
    const da = (await this.d.pakete.installierte()).find((p) => p.id === paket);
    let p = da;
    if (!p) {
      // Ohne `bestaetigt`: Nur ein Paket mit gültiger Signatur des offiziellen Katalogs geht durch.
      p = await this.d.pakete.installiere({ id: paket, rechteBestaetigt: true }, NIEMAND);
      await this.d.einstellungen.schreibe(ZIEL_EINSTELLUNG, [...new Set([...(await this.vorlaeufige()), paket])]);
      log.info('Sicherungsziel fürs Zurückholen installiert (vorübergehend)', { paket, version: p.version });
    }
    if (!hatSchnittstelle(p.laeufer, 'dms:sicherung-holen')) {
      if (!da) await this.entferne(paket);
      throw new Fachfehler(409, t('meldungen.wiederherstellung.ziel.kann-nicht', { name: p.name, version: p.version }));
    }
    const b = beschreibungInSprache((await this.d.pakete.einstellungen(paket)).beschreibung, this.d.sprache?.());
    return { id: paket, name: p.name, version: p.version, felder: abschnittsfelder(b), werte: vorgaben(b) };
  }

  /**
   * Einstellungen speichern (die eingetragene Adresse gilt als bestätigt – nur dorthin darf das Paket) und die
   * Sicherungen am Ziel auflisten.
   */
  async auflisten(paket: unknown, werte: unknown): Promise<ZielListe> {
    if (!istZiel(paket) || !(await this.vorlaeufige()).includes(paket))
      throw new Fachfehler(409, t('meldungen.wiederherstellung.ziel.nicht-vorbereitet'));
    if (werte !== undefined) await this.d.pakete.speichereEinstellungen(paket, { werte, adresseBestaetigt: true }, NIEMAND);
    await this.wartenBisBereit(paket);
    const stand = await this.d.entfernt().stand([], true);
    const fehler = stand?.fehler.find((f) => f.paket === paket);
    if (fehler) throw new Fachfehler(502, fehler.grund);
    const nur = (stand?.nur ?? []).filter((e) => e.paket === paket);
    return {
      ziel: nur[0]?.ziel ?? null,
      sicherungen: nur.map((e) => ({
        name: e.name,
        groesse: e.groesse,
        beginn: e.beginn,
        holbar: e.holbar,
        ...(e.grund ? { grund: t(`meldungen.sicherung.entfernt.grund.${e.grund}`) } : {}),
      })),
    };
  }

  /** Die gewählte Sicherung zurückholen (Lauf wie in der Werkbank: Größe und SHA-256 geprüft, dann im Sicherungsordner). */
  async hole(paket: unknown, name: unknown): Promise<Lauf> {
    if (!istZiel(paket) || !(await this.vorlaeufige()).includes(paket))
      throw new Fachfehler(409, t('meldungen.wiederherstellung.ziel.nicht-vorbereitet'));
    if (typeof name !== 'string') throw new Fachfehler(422, t('meldungen.sicherung.diese-sicherung-gibt-es'));
    await this.wartenBisBereit(paket);
    return this.d.entfernt().hole(name, paket, t('meldungen.wiederherstellung.einrichtung-frisches-system'));
  }

  /** Vorübergehend installierte Pakete wieder entfernen (Abbrechen, Neu einrichten); scheitert nie nach außen. */
  async aufraeumen(): Promise<string[]> {
    const weg: string[] = [];
    for (const id of await this.vorlaeufige()) if (await this.entferne(id)) weg.push(id);
    await this.d.einstellungen.schreibe(ZIEL_EINSTELLUNG, null).catch(leise('Merker des vorübergehenden Sicherungsziels', 'sicherung'));
    return weg;
  }

  private async entferne(id: string): Promise<boolean> {
    try {
      if ((await this.d.pakete.installierte()).some((p) => p.id === id)) await this.d.pakete.entferne(id, NIEMAND);
      log.info('Vorübergehendes Sicherungsziel entfernt', { paket: id });
      return true;
    } catch (e) {
      log.warn('Vorübergehendes Sicherungsziel nicht entfernt', { paket: id, fehler: (e as Error).message });
      return false;
    }
  }

  /** Nach dem Installieren bzw. Speichern lädt der Läufer das Paket (neu) – bis dahin geht kein Auftrag. */
  private async wartenBisBereit(paket: string) {
    const bis = Date.now() + BEREIT_MS;
    while (!this.d.bereit(paket)) {
      if (Date.now() > bis) throw new Fachfehler(503, t('meldungen.sicherung.entfernt.laeufer'));
      await this.warte(250);
    }
  }
}
