import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, readFileSync, statSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { FastifyReply } from 'fastify';
import { rm } from '../grundlagen/dateisystem';
import { Fachfehler } from '../grundlagen/fehler';
import {
  HILFE_BILDER_ARCHIV_MAX,
  HILFE_BILDER_DATEI_MAX,
  HILFE_BILDER_EINTRAEGE_MAX,
  HILFE_BILDER_ENTPACKT_MAX,
  KB,
} from '../grundlagen/grenzen';
import { leise, protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { type Datei, eintragZurAdresse, leseDateien, sendeEintrag } from './auslieferer';
import { entpackeTarGz, TarFehler } from './tar';

/**
 * Handbuch mit Bildern (#2115). Das Image bringt die Handbücher ohne Bildschirmfotos mit (#219), damit es klein bleibt.
 * Jedes Release hängt dieselbe Fassung mit Bildern als `hilfe-mit-bildern.tar.gz` an (handbuch.yml, image.yml). Ein
 * Admin lädt sie in der Werkbank nach – Ablago holt sie selbst vom Release, oder der Admin lädt die Datei hoch (Netze
 * ohne Internet). Danach zeigt `/hilfe/` die Bilder, für alle Arbeitsplätze, ohne dass einer ins Internet muss.
 *
 * Ablage im Datenordner, nicht im Image (das ist schreibgeschützt): `files/hilfe/` – außerhalb des Haushaltsordners,
 * also nicht in der Sicherung (die Datei lässt sich jederzeit neu laden).
 *
 *   files/hilfe/aktiv/        entpackte Fassung, mit ablago-hilfe.json (Version)
 *   files/hilfe/stand.json    Version, Herkunft, Zeitpunkt, Größe – geändert erst, wenn aktiv/ fertig ist
 *   files/hilfe/.laeuft/      Sperre, solange ein Prozess lädt oder entpackt (mehrere Prozesse, #745)
 *   files/hilfe/fehler.json   warum das letzte Herunterladen scheiterte (läuft im Hintergrund, jeder Prozess zeigt es)
 *
 * Ausgeliefert wird nur, wenn die Version zur laufenden passt; nach einem Update gilt wieder die eingebaute Fassung, bis
 * die neue nachgeladen ist. Wurde sie heruntergeladen (nicht hochgeladen), holt der Leiter die neue Fassung von selbst.
 */

const HILFE_BILDER_DATEI = 'hilfe-mit-bildern.tar.gz';
const KENNZEICHEN = 'ablago-hilfe.json';
const REPO = 'motom001/dms';
/** Sperre gilt als verwaist nach dieser Zeit (Absturz beim Laden). */
const SPERRE_MS = 30 * 60_000;
/** Nach einem Update: so oft nachsehen, ob die neue Fassung schon am Release hängt (die Bilder kommen nach dem Image). */
const NACHLADEN_MS = 6 * 60 * 60_000;
const WEITERLEITUNGEN_MAX = 5;

export type HilfeBilderHerkunft = 'heruntergeladen' | 'hochgeladen';

interface Stand {
  version: string;
  herkunft: HilfeBilderHerkunft;
  am: string;
  bytes: number;
}

/** So sieht die Werkbank den Stand. */
export interface HilfeBilderAnsicht {
  /** Version der nachgeladenen Fassung, null = keine. */
  version: string | null;
  /** Passt sie zur laufenden Version (nur dann zeigt /hilfe/ die Bilder)? */
  passt: boolean;
  herkunft: HilfeBilderHerkunft | null;
  am: string | null;
  bytes: number;
  /** Lädt gerade ein Prozess? */
  laeuft: boolean;
  /** Warum das letzte Herunterladen scheiterte (bis zum nächsten Versuch). */
  fehler: string | null;
  /** Laufende Version (ohne Commit) und die Adresse der passenden Datei – zum Herunterladen auf einem anderen Rechner. */
  eigeneVersion: string;
  adresse: string;
}

export interface HilfeBilderOptionen {
  /** Ordner `files/hilfe`. */
  ordner: string;
  /** Laufende Version ohne Commit (releaseVersion). */
  version: string;
  /** Für Tests: Abruf statt fetch. */
  abruf?: typeof fetch;
}

export const hilfeBilderAdresse = (version: string, datei = HILFE_BILDER_DATEI) =>
  `https://github.com/${REPO}/releases/download/v${version}/${datei}`;

export class HilfeMitBildern {
  private zwischen: { mtime: number; dateien: Map<string, Datei> | null } | null = null;
  private laeuftHier = false;
  private uhr: NodeJS.Timeout | null = null;

  constructor(private o: HilfeBilderOptionen) {}

  private get aktiv() {
    return join(this.o.ordner, 'aktiv');
  }
  private get standDatei() {
    return join(this.o.ordner, 'stand.json');
  }
  private get sperre() {
    return join(this.o.ordner, '.laeuft');
  }
  private get fehlerDatei() {
    return join(this.o.ordner, 'fehler.json');
  }

  private liesStand(): Stand | null {
    try {
      const s = JSON.parse(readFileSync(this.standDatei, 'utf8')) as Stand;
      return typeof s.version === 'string' ? s : null;
    } catch {
      return null;
    }
  }

  /**
   * Dateiliste der nachgeladenen Fassung, wenn sie zur laufenden Version passt – sonst null. Je Anfrage nur ein `stat`
   * auf stand.json: Ein anderer Prozess kann sie inzwischen neu geladen oder entfernt haben.
   */
  dateien(): Map<string, Datei> | null {
    let mtime: number;
    try {
      mtime = statSync(this.standDatei).mtimeMs;
    } catch {
      this.zwischen = null;
      return null;
    }
    if (this.zwischen?.mtime === mtime) return this.zwischen.dateien;
    const s = this.liesStand();
    let dateien: Map<string, Datei> | null = null;
    if (s?.version === this.o.version) {
      try {
        dateien = leseDateien(this.aktiv);
      } catch (e) {
        protokoll.modul('system').warn('Handbuch mit Bildern lässt sich nicht lesen', { fehler: (e as Error).message });
      }
    }
    this.zwischen = { mtime, dateien };
    return dateien;
  }

  /**
   * Adresse unter /hilfe/ aus der nachgeladenen Fassung senden; false, wenn sie die Datei nicht hat. `csp` ist die
   * Sandbox-Richtlinie (hilfeNachgeladenCsp): Sie gilt für jede Datei daraus, denn deren Inhalt kommt nicht aus dem Image.
   */
  sende(url: string, reply: FastifyReply, csp: string): FastifyReply | false {
    const pfad = url.split('?', 1)[0];
    if (pfad !== '/hilfe/' && !pfad.startsWith('/hilfe/')) return false;
    const dateien = this.dateien();
    if (!dateien) return false;
    const rel = eintragZurAdresse(dateien, url.slice('/hilfe'.length));
    if (!rel) return false;
    reply.header('content-security-policy', csp);
    return sendeEintrag(reply, dateien.get(rel)!);
  }

  async ansicht(): Promise<HilfeBilderAnsicht> {
    const s = this.liesStand();
    return {
      version: s?.version ?? null,
      passt: !!s && s.version === this.o.version,
      herkunft: s?.herkunft ?? null,
      am: s?.am ?? null,
      bytes: s?.bytes ?? 0,
      laeuft: this.laeuftHier || (await this.gesperrt()),
      fehler: await readFile(this.fehlerDatei, 'utf8')
        .then((x) => String((JSON.parse(x) as { fehler?: unknown }).fehler ?? '') || null)
        .catch(() => {
          // keine Datei: der letzte Versuch hatte keinen Fehler
          return null;
        }),
      eigeneVersion: this.o.version,
      adresse: hilfeBilderAdresse(this.o.version),
    };
  }

  /**
   * Herunterladen im Hintergrund starten (über 100 MB: länger, als ein Reverse-Proxy auf eine Antwort wartet). Die
   * Werkbank fragt den Stand nach; ein Fehler steht danach in `fehler`.
   */
  async starteHerunterladen(von = 'Werkbank'): Promise<HilfeBilderAnsicht> {
    if (this.laeuftHier || (await this.gesperrt())) throw new Fachfehler(409, t('meldungen.hilfe-bilder.laeuft'));
    this.laeuftHier = true;
    await rm(this.fehlerDatei, { force: true });
    void this.herunterladen(von).catch(async (e: Error) => {
      protokoll.modul('werkbank').warn('Handbuch mit Bildern nicht heruntergeladen', { fehler: e.message, von });
      await writeFile(this.fehlerDatei, JSON.stringify({ fehler: e.message, am: new Date().toISOString() }) + '\n').catch(
        leise('Fehler des Herunterladens nicht gemerkt', 'werkbank'),
      );
    });
    return this.ansicht();
  }

  /** Vom Release der laufenden Version holen, Prüfsumme vergleichen, entpacken. */
  async herunterladen(von = 'Werkbank'): Promise<HilfeBilderAnsicht> {
    await this.mitSperre(async () => {
      const summe = await this.holeSumme();
      const archiv = join(this.o.ordner, `laden-${randomUUID()}.tar.gz`);
      try {
        const echt = await this.holeArchiv(archiv);
        if (echt !== summe) throw new Fachfehler(422, t('meldungen.hilfe-bilder.pruefsumme'));
        await this.spieleEin(archiv, 'heruntergeladen', von);
      } finally {
        await rm(archiv, { force: true });
      }
    });
    return this.ansicht();
  }

  /** Hochgeladene Datei (Netz ohne Internet): Inhalt und Version prüfen, entpacken. */
  async hochladen(datei: string, von = 'Werkbank'): Promise<HilfeBilderAnsicht> {
    await this.mitSperre(async () => {
      await rm(this.fehlerDatei, { force: true });
      await this.spieleEin(datei, 'hochgeladen', von);
    });
    return this.ansicht();
  }

  async entfernen(von = 'Werkbank'): Promise<HilfeBilderAnsicht> {
    await this.mitSperre(async () => {
      await rm(this.standDatei, { force: true });
      await rm(this.aktiv, { recursive: true, force: true });
      protokoll.modul('werkbank').info('Handbuch mit Bildern entfernt', { von });
    });
    return this.ansicht();
  }

  /**
   * Nur im Leiter: Nach einem Update die passende Fassung nachholen, wenn die alte heruntergeladen (nicht hochgeladen)
   * war – gleich und dann alle sechs Stunden, bis sie da ist (die Bilder hängen erst nach dem Image am Release).
   */
  starteNachladen() {
    const versuch = async () => {
      const s = this.liesStand();
      if (!s || s.herkunft !== 'heruntergeladen' || s.version === this.o.version || (await this.gesperrt())) return;
      try {
        await this.herunterladen('Update');
        protokoll.modul('system').info('Handbuch mit Bildern zur neuen Version nachgeladen', { version: this.o.version });
      } catch (e) {
        protokoll.modul('system').info('Handbuch mit Bildern noch nicht nachgeladen', { fehler: (e as Error).message });
      }
    };
    void versuch();
    this.uhr = setInterval(() => void versuch(), NACHLADEN_MS);
    this.uhr.unref();
  }

  stoppe() {
    if (this.uhr) clearInterval(this.uhr);
    this.uhr = null;
  }

  /* ---------- intern ---------- */

  private async gesperrt(): Promise<boolean> {
    const s = await stat(this.sperre).catch(() => {
      // keine Sperre
      return null;
    });
    return !!s && Date.now() - s.mtimeMs < SPERRE_MS;
  }

  private async mitSperre(f: () => Promise<void>) {
    this.laeuftHier = true;
    try {
      await this.unterSperre(f);
    } finally {
      this.laeuftHier = false;
    }
  }

  private async unterSperre(f: () => Promise<void>) {
    await mkdir(this.o.ordner, { recursive: true });
    // mkdir legt die Sperre nur an, wenn es sie nicht gibt – auch zwischen Prozessen. Eine verwaiste (Absturz) fällt weg.
    const nimm = () =>
      mkdir(this.sperre).then(
        () => true,
        () => false,
      );
    if (!(await nimm())) {
      if (await this.gesperrt()) throw new Fachfehler(409, t('meldungen.hilfe-bilder.laeuft'));
      await rm(this.sperre, { recursive: true, force: true });
      if (!(await nimm())) throw new Fachfehler(409, t('meldungen.hilfe-bilder.laeuft'));
    }
    try {
      await this.raeumeAuf();
      await f();
    } finally {
      await rm(this.sperre, { recursive: true, force: true });
    }
  }

  /** Reste eines abgebrochenen Laufs (Archive, halb entpackte Ordner). */
  private async raeumeAuf() {
    for (const n of await readdir(this.o.ordner).catch(() => [] as string[]))
      if (/^(laden-|neu-|alt-)/.test(n)) await rm(join(this.o.ordner, n), { recursive: true, force: true });
  }

  /** Entpacken nach neu-…, prüfen, dann aktiv/ austauschen und stand.json schreiben. */
  private async spieleEin(archiv: string, herkunft: HilfeBilderHerkunft, von: string) {
    const neu = join(this.o.ordner, `neu-${randomUUID()}`);
    await mkdir(neu);
    try {
      let bytes: number;
      try {
        ({ bytes } = await entpackeTarGz(createReadStream(archiv), neu, {
          eintraege: HILFE_BILDER_EINTRAEGE_MAX,
          datei: HILFE_BILDER_DATEI_MAX,
          zusammen: HILFE_BILDER_ENTPACKT_MAX,
        }));
      } catch (e) {
        if (e instanceof TarFehler) throw new Fachfehler(422, t('meldungen.hilfe-bilder.kein-archiv', { grund: e.message }));
        throw e;
      }
      const kennzeichen = await readFile(join(neu, KENNZEICHEN), 'utf8')
        .then((x) => JSON.parse(x) as { version?: unknown; bilder?: unknown })
        .catch(() => {
          // fehlt oder kaputt: kein Handbuch, Meldung darunter
          return null;
        });
      if (!kennzeichen || kennzeichen.bilder !== true || typeof kennzeichen.version !== 'string')
        throw new Fachfehler(422, t('meldungen.hilfe-bilder.kein-handbuch'));
      if (kennzeichen.version !== this.o.version)
        throw new Fachfehler(422, t('meldungen.hilfe-bilder.andere-version', { version: kennzeichen.version, eigene: this.o.version }));
      const alt = join(this.o.ordner, `alt-${randomUUID()}`);
      await rename(this.aktiv, alt).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== 'ENOENT') throw e;
      });
      await rename(neu, this.aktiv);
      const stand: Stand = { version: kennzeichen.version, herkunft, am: new Date().toISOString(), bytes };
      await writeFile(this.standDatei, JSON.stringify(stand) + '\n');
      await rm(alt, { recursive: true, force: true });
      protokoll.modul('werkbank').info('Handbuch mit Bildern nachgeladen', { version: stand.version, herkunft, bytes, von });
    } finally {
      await rm(neu, { recursive: true, force: true });
    }
  }

  private async holeSumme(): Promise<string> {
    const pfad = join(this.o.ordner, `laden-${randomUUID()}.sha256`);
    try {
      await this.lade(hilfeBilderAdresse(this.o.version, `${HILFE_BILDER_DATEI}.sha256`), pfad, KB);
      const m = /^([0-9a-f]{64})\b/i.exec((await readFile(pfad, 'utf8')).trim());
      if (!m) throw new Fachfehler(502, t('meldungen.hilfe-bilder.pruefsumme'));
      return m[1].toLowerCase();
    } finally {
      await rm(pfad, { force: true });
    }
  }

  /** Archiv in eine Datei laden; liefert seine Prüfsumme (SHA-256). */
  private async holeArchiv(pfad: string): Promise<string> {
    return this.lade(hilfeBilderAdresse(this.o.version), pfad, HILFE_BILDER_ARCHIV_MAX);
  }

  /**
   * Eine Adresse als Strom in eine Datei: nur HTTPS, Weiterleitungen selbst und nur auf HTTPS (GitHub leitet Release-
   * Dateien weiter), 30 s bis zur Antwort, höchstens 15 Minuten insgesamt, Größengrenze beim Lesen.
   */
  private async lade(url: string, pfad: string, max: number): Promise<string> {
    const abruf = this.o.abruf ?? fetch;
    let u = new URL(url);
    const gesamt = AbortSignal.timeout(15 * 60_000);
    for (let n = 0; ; n++) {
      if (u.protocol !== 'https:') throw new Fachfehler(502, t('meldungen.hilfe-bilder.nicht-erreichbar', { grund: u.href }));
      let r: Response;
      try {
        r = await abruf(u, {
          signal: AbortSignal.any([gesamt, AbortSignal.timeout(30_000)]),
          redirect: 'manual',
          headers: { 'user-agent': 'ablago-hilfe (https://github.com/motom001/dms)' },
        });
      } catch (e) {
        throw new Fachfehler(502, t('meldungen.hilfe-bilder.nicht-erreichbar', { grund: (e as Error).message }));
      }
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
        await r.body?.cancel().catch(leise('Weiterleitung nicht abgebrochen', 'werkbank'));
        if (n >= WEITERLEITUNGEN_MAX) throw new Fachfehler(502, t('meldungen.hilfe-bilder.nicht-erreichbar', { grund: url }));
        u = new URL(r.headers.get('location')!, u);
        continue;
      }
      // 404: Die Bilder hängen erst nach dem Image am Release – oder es gibt (noch) kein Release dieser Version.
      if (r.status === 404) throw new Fachfehler(404, t('meldungen.hilfe-bilder.noch-nicht-da', { version: this.o.version }));
      if (!r.ok || !r.body)
        throw new Fachfehler(502, t('meldungen.hilfe-bilder.nicht-erreichbar', { grund: `${r.status} ${r.statusText}`.trim() }));
      if (Number(r.headers.get('content-length') ?? 0) > max) {
        await r.body.cancel().catch(leise('Abruf nicht abgebrochen', 'werkbank'));
        throw new Fachfehler(422, t('meldungen.hilfe-bilder.zu-gross'));
      }
      const hash = createHash('sha256');
      let bytes = 0;
      const quelle = Readable.fromWeb(r.body as import('node:stream/web').ReadableStream<Uint8Array>);
      try {
        await pipeline(
          quelle,
          async function* (stuecke: AsyncIterable<Buffer>) {
            for await (const s of stuecke) {
              bytes += s.length;
              if (bytes > max) throw new Fachfehler(422, t('meldungen.hilfe-bilder.zu-gross'));
              hash.update(s);
              yield s;
            }
          },
          createWriteStream(pfad, { mode: 0o600 }),
        );
      } catch (e) {
        if (e instanceof Fachfehler) throw e;
        throw new Fachfehler(502, t('meldungen.hilfe-bilder.nicht-erreichbar', { grund: (e as Error).message }));
      }
      return hash.digest('hex');
    }
  }
}
