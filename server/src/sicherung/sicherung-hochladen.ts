/**
 * Sicherung im Browser hochladen (#2270): Wer keinen Zugriff auf die Dateien des Servers hat (Container beim
 * Hosting-Anbieter ohne Shell und ohne Datei-Upload), gibt Ablago die Sicherung über die Oberfläche – im
 * Einrichtungsassistenten („Aus Sicherung wiederherstellen“, mit dem Einrichtungscode) und unter Werkbank → Sicherung →
 * Wiederherstellen (Administrator im Verwaltungsmodus).
 *
 * Erlaubt sind genau die Dateien, die Ablago selbst zum Wiederherstellen liest: `<name>.dms-sicherung`, die `<name>.json`
 * daneben und die heruntergeladene `<name>.zip`. Sie kommen in Stücken bis 8 MB (`STUECK_MAX`) – so passen auch große
 * Sicherungen durch einen Reverse Proxy –, lückenlos ab dem bisherigen Ende in eine Teildatei im Sicherungsordner. Je Stück
 * kann die Oberfläche die SHA-256 mitschicken (`x-dms-sha256`); Ablago rechnet nach. Erst beim Abschluss prüft Ablago
 * Größe und Art der Datei (Kopf einer Sicherung, ZIP, JSON), vergleicht die SHA-256 der Sicherung mit der `.json`
 * daneben (falls da) und legt sie unter ihrem Namen ab. Vorhandenes überschreibt es nie.
 *
 * Der Stand liegt als Datei im Sicherungsordner (`.hochladen-<datei>.json` und `.teil`) – so geht es auch weiter, wenn
 * ein anderer Prozess das nächste Stück annimmt, oder nach einem Abbruch an der Stelle, an der die Teildatei endet.
 * Liegengebliebenes räumt Ablago nach einem Tag weg.
 */
import { createHash } from 'node:crypto';
import { mkdir, open, readdir, readFile, stat, statfs, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { rename, rm } from '../grundlagen/dateisystem';
import { Fachfehler } from '../grundlagen/fehler';
import { STUECK_MAX } from '../grundlagen/grenzen';
import { t } from '../sprache/sprache';
import { liesKopf, sha256Von } from './sicherungsformat';
import { log } from './sicherung-hilfen';
import { leise } from '../protokoll/protokoll';

/** Dateiname: Buchstaben, Ziffern, _ . -, nicht mit Punkt am Anfang, eine der drei Endungen. */
const DATEI = /^(?!\.)([\w.-]{1,120})\.(dms-sicherung|json|zip)$/i;
/** Die .json daneben ist klein (schlanke oder volle Metadaten). */
const JSON_MAX = 1024 * 1024;
/** Liegengebliebene Teildateien räumt Ablago nach dieser Zeit weg. */
const LIEGEN_MS = 24 * 60 * 60_000;
const VORSILBE = '.hochladen-';

type Art = 'sicherung' | 'json' | 'zip';
type Stand = { datei: string; art: Art; groesse: number; von: string; seit: string };
export interface Hochladestand {
  datei: string;
  versatz: number;
  groesse: number;
}

/** Was das Hochladen vom Sicherungsdienst braucht. */
interface Quelle {
  readonly ordner: string;
}

/** Angaben zu einer Datei – null, wenn es sie nicht gibt. */
async function angaben(pfad: string) {
  try {
    return await stat(pfad);
  } catch {
    // Fehlt (oder nicht lesbar): für Hochladen dasselbe – es gibt sie nicht.
    return null;
  }
}
/** Inhalt einer Textdatei als JSON – null, wenn sie fehlt oder kein JSON ist. */
async function jsonVon(pfad: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(pfad, 'utf8'));
  } catch {
    // Fehlt oder unlesbar: wie „keine Angaben“.
    return null;
  }
}

function art(datei: unknown): { datei: string; name: string; art: Art } {
  const m = typeof datei === 'string' ? DATEI.exec(datei) : null;
  if (!m || m[1].includes('..')) throw new Fachfehler(422, t('meldungen.sicherung.hochladen.datei-ungueltig'));
  const endung = m[2].toLowerCase();
  return {
    datei: `${m[1]}.${endung}`,
    name: m[1],
    art: endung === 'dms-sicherung' ? 'sicherung' : endung === 'json' ? 'json' : 'zip',
  };
}

export class SicherungHochladen {
  /** SHA-256 der Teildatei, solange dieser Prozess sie Stück für Stück bekommt (sonst rechnet der Abschluss neu). */
  private laufend = new Map<string, { hash: ReturnType<typeof createHash>; bis: number }>();

  constructor(private readonly s: Quelle) {}

  private pfade(datei: string) {
    return {
      ziel: join(this.s.ordner, datei),
      teil: join(this.s.ordner, `${VORSILBE}${datei}.teil`),
      stand: join(this.s.ordner, `${VORSILBE}${datei}.json`),
    };
  }

  private async stand(datei: string): Promise<Stand | null> {
    const p = this.pfade(datei);
    const s = (await jsonVon(p.stand)) as Stand | null;
    return s && s.datei === datei && Number.isSafeInteger(s.groesse) ? s : null;
  }

  /** Liegengebliebenes (älter als ein Tag) wegräumen. */
  private async aufraeumen(): Promise<void> {
    const namen = await readdir(this.s.ordner).catch((e: unknown) => {
      leise('Sicherungsordner nicht lesbar', 'sicherung')(e);
      return [] as string[];
    });
    const grenze = Date.now() - LIEGEN_MS;
    for (const n of namen.filter((x) => x.startsWith(VORSILBE))) {
      const s = await angaben(join(this.s.ordner, n));
      if (s && s.mtimeMs < grenze)
        await rm(join(this.s.ordner, n), { force: true }).catch(leise('Liegengebliebene Teildatei nicht weggeräumt', 'sicherung'));
    }
  }

  /**
   * Hochladen beginnen oder fortsetzen: gleiche Datei und gleiche Größe → weiter am Ende der Teildatei; sonst von vorn.
   * Liefert die Stelle, ab der die Oberfläche schickt.
   */
  async beginne(datei: unknown, groesse: unknown, von: string): Promise<Hochladestand> {
    const d = art(datei);
    const g = typeof groesse === 'number' ? groesse : Number.NaN;
    if (!Number.isSafeInteger(g) || g < 1 || (d.art === 'json' && g > JSON_MAX))
      throw new Fachfehler(422, t('meldungen.sicherung.hochladen.groesse-ungueltig'));
    await mkdir(this.s.ordner, { recursive: true });
    await this.aufraeumen();
    const p = this.pfade(d.datei);
    if (await angaben(p.ziel)) throw new Fachfehler(409, t('meldungen.sicherung.hochladen.schon-da', { datei: d.datei }));
    const alt = await this.stand(d.datei);
    const bisher = alt && alt.groesse === g ? ((await angaben(p.teil))?.size ?? null) : null;
    if (bisher !== null && bisher <= g) {
      log.info('Sicherung hochladen: fortgesetzt', { datei: d.datei, versatz: bisher, bytes: g, von });
      return { datei: d.datei, versatz: bisher, groesse: g };
    }
    const platz = await statfs(this.s.ordner).catch((e: unknown) => {
      leise('Freier Platz im Sicherungsordner nicht lesbar', 'sicherung')(e);
      return null;
    });
    if (platz && platz.bavail * platz.bsize < g) throw new Fachfehler(409, t('meldungen.sicherung.hochladen.platz'));
    const stand: Stand = { datei: d.datei, art: d.art, groesse: g, von, seit: new Date().toISOString() };
    await writeFile(p.teil, Buffer.alloc(0));
    await writeFile(p.stand, JSON.stringify(stand));
    this.laufend.set(d.datei, { hash: createHash('sha256'), bis: 0 });
    log.info('Sicherung wird hochgeladen', { datei: d.datei, bytes: g, von });
    return { datei: d.datei, versatz: 0, groesse: g };
  }

  /** Ein Stück: lückenlos ab dem bisherigen Ende, nie über die Größe hinaus; mit `sha256` prüft Ablago das Stück. */
  async nimm(datei: unknown, versatz: unknown, inhalt: unknown, sha256?: string): Promise<Hochladestand> {
    const d = art(datei);
    const p = this.pfade(d.datei);
    const s = await this.stand(d.datei);
    const bisher = (await angaben(p.teil))?.size;
    if (!s || bisher === undefined) throw new Fachfehler(404, t('meldungen.sicherung.hochladen.nicht-begonnen'));
    if (!Buffer.isBuffer(inhalt) || !inhalt.length || inhalt.length > STUECK_MAX)
      throw new Fachfehler(422, t('meldungen.sicherung.laenge-1-bis-bytes', { STUECK_MAX }));
    const ab = versatz === undefined || versatz === '' ? Number.NaN : Number(versatz);
    if (ab !== bisher) throw new Fachfehler(409, t('meldungen.sicherung.entfernt.versatz', { versatz: bisher }), { versatz: bisher });
    if (bisher + inhalt.length > s.groesse) throw new Fachfehler(422, t('meldungen.sicherung.entfernt.zu-gross', { groesse: s.groesse }));
    if (sha256 && createHash('sha256').update(inhalt).digest('hex') !== sha256.toLowerCase())
      throw new Fachfehler(422, t('meldungen.sicherung.hochladen.stueck-beschaedigt'));
    const f = await open(p.teil, 'a');
    try {
      await f.write(inhalt);
    } finally {
      await f.close();
    }
    const h = this.laufend.get(d.datei);
    if (h && h.bis === bisher) {
      h.hash.update(inhalt);
      h.bis += inhalt.length;
    } else this.laufend.delete(d.datei);
    return { datei: d.datei, versatz: bisher + inhalt.length, groesse: s.groesse };
  }

  /**
   * Abschluss: Größe, Art der Datei und – für eine Sicherung mit .json daneben – die SHA-256 prüfen, dann unter ihrem
   * Namen in den Sicherungsordner legen. Passt etwas nicht, ist die Teildatei weg und der Grund steht im Fehler.
   */
  async schliesseAb(datei: unknown, von: string): Promise<{ datei: string; sha256: string }> {
    const d = art(datei);
    const p = this.pfade(d.datei);
    const s = await this.stand(d.datei);
    const groesse = (await angaben(p.teil))?.size;
    if (!s || groesse === undefined) throw new Fachfehler(404, t('meldungen.sicherung.hochladen.nicht-begonnen'));
    if (groesse !== s.groesse)
      throw new Fachfehler(409, t('meldungen.sicherung.entfernt.versatz', { versatz: groesse }), { versatz: groesse });
    const h = this.laufend.get(d.datei);
    this.laufend.delete(d.datei);
    const sha = h && h.bis === groesse ? h.hash.digest('hex') : await sha256Von(p.teil);
    try {
      await this.pruefeInhalt(d, p.teil, sha);
      if (await angaben(p.ziel)) throw new Fachfehler(409, t('meldungen.sicherung.hochladen.schon-da', { datei: d.datei }));
      await rename(p.teil, p.ziel);
    } catch (e) {
      await this.verwirf(d.datei);
      log.warn('Sicherung nicht hochgeladen', { datei: d.datei, von, fehler: (e as Error).message });
      throw e;
    }
    await rm(p.stand, { force: true });
    log.info('Sicherung hochgeladen', { datei: d.datei, bytes: groesse, sha256: sha, von });
    return { datei: d.datei, sha256: sha };
  }

  /** Abbrechen: Teildatei und Stand weg. */
  async verwirf(datei: unknown): Promise<void> {
    const d = art(datei);
    const p = this.pfade(d.datei);
    this.laufend.delete(d.datei);
    await rm(p.teil, { force: true });
    await rm(p.stand, { force: true });
  }

  /** Ist es die Datei, die der Name verspricht? Für eine Sicherung: passt sie zur .json daneben? */
  private async pruefeInhalt(d: { name: string; art: Art }, pfad: string, sha: string) {
    if (d.art === 'json') {
      const j = await jsonVon(pfad);
      if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Fachfehler(422, t('meldungen.sicherung.hochladen.json-ungueltig'));
      return;
    }
    if (d.art === 'zip') {
      const f = await open(pfad, 'r');
      const anfang = Buffer.alloc(4);
      try {
        await f.read(anfang, 0, 4, 0);
      } finally {
        await f.close();
      }
      if (!anfang.equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new Fachfehler(422, t('meldungen.sicherung.hochladen.keine-zip'));
      return;
    }
    try {
      await liesKopf(pfad);
    } catch {
      throw new Fachfehler(422, t('meldungen.sicherung.hochladen.keine-sicherung'));
    }
    const daneben = (await jsonVon(join(this.s.ordner, `${d.name}.json`))) as { sha256?: unknown } | null;
    if (daneben && typeof daneben.sha256 === 'string' && daneben.sha256 !== sha)
      throw new Fachfehler(422, t('meldungen.sicherung.hochladen.pruefsumme'));
  }
}
