/**
 * Sicherungen mit dem Baustein aus basis-app (#2556): Er schreibt die Datei, prüft sie, räumt nach der Aufbewahrung auf
 * und packt die ZIP zum Herunterladen. Hier steht, was ihn mit Ablago verbindet: seine Quellen (Datenbank, Dateien),
 * Einstellungen und Meldungen unter den Namen, die Ablago seit jeher benutzt.
 */
import {
  Backups,
  BackupError,
  backupText,
  folderSource,
  keyFromText,
  type BackupMessage,
  type BackupMetadata,
  type BackupSettings,
  type BackupSource,
  type BackupsOptions,
  type OffsiteHook,
} from '@basis-app/server/backup';
import { ARCHIV_PFAD } from '../dateien/archivfassung';
import { FASSUNG_PFAD } from '../dateien/dateiumwandlung';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { sprache } from '../../../shared/src/sprache';
import { zeitzone } from '../../../shared/src/region';
import { OHNE_INHALT, type Datenquelle, type Schnappschuss, type Tabelle } from './datenbankabzug';
import { ABLAGO_FORMAT, alsMetadaten, DATEIEN, DATENBANK, type DatenbankAngaben } from './sicherung-dateiformat';
import type { Fehlerstand, Lauf, Plan, SicherungsQuellen, Sicherungsart } from './sicherung-hilfen';
import { huellenAngaben } from './sicherung-huelle';

/* ---------- Meldungen ---------- */

type Werte = Record<string, string | number>;
/** Zahl in GB mit Komma (für Meldungen). */
const komma = (v: string | number | undefined) => String(v ?? '').replace('.', ',');

/** Meldungen, für die Ablago eigene Texte hat; die übrigen kommen aus dem Baustein. */
const MELDUNGEN: Partial<Record<BackupMessage['key'], (w: Werte) => string>> = {
  'error.restoreRunning': () => t('meldungen.sicherung.gerade-laeuft-eine-wiederherstellung'),
  'error.invalidName': () => t('meldungen.sicherung.ungueltiger-name-einer-sicherung'),
  'error.notFound': () => t('meldungen.sicherung.diese-sicherung-gibt-es'),
  'error.metadataMissing': () => t('meldungen.sicherung.zu-dieser-sicherung-fehlen'),
  'error.noKey': () => t('meldungen.sicherung.ohne-schluessel-keine-sicherung'),
  'error.reasonInvalid': (w) => t('meldungen.sicherung.wozu-ungueltig', { max: w.max }),
  'error.tooLittleSpace': (w) =>
    t('meldungen.sicherung.zu-wenig-freier-speicherplatz', { replace: komma(w.free), mindestFreiGB: w.minimum }),
  'error.spaceWillNotLast': (w) =>
    t('meldungen.sicherung.platz-reicht-voraussichtlich-nicht', {
      frei: komma(w.free),
      geschaetzt: komma(w.estimated),
      mindestFreiGB: w.minimum,
    }),
  'run.manual': () => 'Sicherung',
  'run.automatic': () => t('meldungen.sicherung.automatische-sicherung'),
  'run.before-restore': () => t('meldungen.sicherung.sicherung-vor-der-wiederherstellung'),
  'run.check': (w) => t('meldungen.sicherung.pruefsumme-von', { name: w.name }),
  'step.checksum': () => t('meldungen.sicherung.pruefsumme-berechnen'),
};

export function meldung(m: BackupMessage): string {
  const w = m.values ?? {};
  return MELDUNGEN[m.key]?.(w) ?? backupText(sprache() === 'de' ? 'de' : 'en', m.key, w);
}

/** Fehler des Bausteins als Fachfehler mit dem Text von Ablago. */
export const alsFachfehler = (e: unknown): unknown => (e instanceof BackupError ? new Fachfehler(e.status, meldung(e.toMessage())) : e);

/** Wer etwas auslöst: Der Baustein nennt in den Metadaten die E-Mail-Adresse. */
export const wer = (von: string) => ({ id: von, email: von, role: 'admin' });

/* ---------- Einstellungen ---------- */

const ART: Record<string, Sicherungsart> = ABLAGO_FORMAT.kinds as Record<string, Sicherungsart>;

/** Einstellungen eines Bausteins, die er bei Ablago benutzt: Name und Wert, wie Ablago sie speichert. */
export type Einstellungskarte = Record<string, { name: string; art?: 'string'; lies(v: never): unknown; schreibe?(v: never): unknown }>;
const EINSTELLUNGEN: Einstellungskarte = {
  'backup.plan': {
    name: 'sicherung_plan',
    lies: (p: Plan) => ({
      active: p.aktiv,
      time: p.uhrzeit,
      frequency: p.haeufigkeit === 'woechentlich' ? 'weekly' : 'daily',
      weekday: p.wochentag,
      retention: { daily: p.aufbewahrung?.taeglich, weekly: p.aufbewahrung?.woechentlich, monthly: p.aufbewahrung?.monatlich },
      minimumFreeGB: p.mindestFreiGB,
      activeSince: p.aktivSeit,
      keepOnlyNewest: p.nurNeueste,
    }),
  },
  'backup.lastError': {
    name: 'sicherung_fehler',
    lies: () => null,
    schreibe: (f: { at: string; kind: string; reason: BackupMessage }): Fehlerstand => ({
      am: f.at,
      art: ART[f.kind],
      grund: meldung(f.reason),
    }),
  },
  'backup.checks': {
    name: 'sicherung_pruefungen',
    lies: (alle: object) => alle,
    schreibe: (alle: Record<string, { am?: string; at?: string; ok: boolean }>) =>
      Object.fromEntries(Object.entries(alle).map(([name, p]) => [name, { am: p.am ?? p.at, ok: p.ok }])),
  },
  'backup.tests': { name: 'sicherung_proben', lies: (alle: object) => alle, schreibe: (alle: object) => alle },
};

export function uebersetzteEinstellungen(e: Pick<Einstellungen, 'lies' | 'schreibe'>, karte: Einstellungskarte): BackupSettings {
  return {
    async get<T>(schluessel: string) {
      const x = karte[schluessel];
      const wert = x ? await e.lies(x.name) : null;
      return (wert && typeof wert === (x.art ?? 'object') ? x.lies(wert as never) : null) as T | null;
    },
    async set(schluessel, wert) {
      const x = karte[schluessel];
      if (!x?.schreibe) throw new Error(`Einstellung „${schluessel}“ gehört nicht zu Ablago.`);
      await e.schreibe(x.name, wert === null ? null : x.schreibe(wert as never));
    },
  };
}

/* ---------- Quellen ---------- */

const jeEintrag = async function* <T>(eintraege: AsyncIterable<T>, f: (x: T) => void) {
  for await (const x of eintraege) {
    f(x);
    yield x;
  }
};
const nichtHier = () => Promise.reject(new Error('Wiederherstellen macht wiederherstellung.ts.'));

/** Alle Tabellen in einem gemeinsamen Schnappschuss (datenbankabzug.ts); offen, bis die Sicherung vorbei ist. */
function datenbankQuelle(daten: Datenquelle, haushaltId: string, stand: { tabelle: string }): BackupSource {
  return {
    name: DATENBANK,
    size: () => daten.groesse(),
    async dump() {
      let schliesse = () => {};
      const vorbei = new Promise<void>((r) => (schliesse = r));
      let ganz: Promise<void> = Promise.resolve();
      const s = await new Promise<Schnappschuss>((offen, gescheitert) => {
        ganz = daten.imSchnappschuss(async (schnappschuss) => {
          offen(schnappschuss);
          await vorbei;
        });
        ganz.catch(gescheitert);
      });
      const info: DatenbankAngaben = {
        haushaltId,
        postgres: s.postgres,
        migrations: s.migrationen,
        tabellen: s.tabellen,
        ohneInhalt: [...OHNE_INHALT],
      };
      return {
        info: { ...info },
        counts: { ...s.zaehler },
        items: (async function* () {
          for (const tabelle of s.tabellen.filter((x: Tabelle) => !OHNE_INHALT.has(x.name))) {
            stand.tabelle = tabelle.name;
            yield { path: tabelle.name, facts: { columns: tabelle.spalten }, data: await s.inhalt(tabelle) };
          }
          // Alles gelesen: den Schnappschuss nicht offen halten, während die Dateien dazukommen.
          schliesse();
        })(),
        async release() {
          schliesse();
          await ganz;
        },
      };
    },
    restore: nichtHier,
  };
}

/** Die Dateien der Ablage; mit ihnen gehen Designs und die umgewandelten Fassungen von Paketen (#577) mit. */
function dateienQuelle(ordner: string): BackupSource {
  const quelle = folderSource({ name: DATEIEN, path: ordner });
  return {
    ...quelle,
    async dump(kontext) {
      const abzug = await quelle.dump(kontext);
      const counts = { ...abzug.counts, fassungen: 0, archivfassungen: 0 };
      const zaehle = ({ path }: { path: string }) => {
        if (!path.endsWith('.fassung')) return;
        if (FASSUNG_PFAD.test(path)) counts.fassungen++;
        if (ARCHIV_PFAD.test(path)) counts.archivfassungen++;
      };
      return { ...abzug, counts, items: jeEintrag(abzug.items, zaehle) };
    },
    restore: nichtHier,
  };
}

/* ---------- Der Baustein ---------- */

/** Was der Baustein von der Klasse Sicherung braucht. */
export interface Anbindung {
  ordner: string;
  dateiOrdner: string;
  haushaltId: string;
  q: SicherungsQuellen;
  jetzt: () => Date;
  /** Läuft gerade etwas anderes im Sicherungsordner (Zurückholen, Wiederherstellung)? Dann ein Fehler. */
  pruefeFrei(vorWiederherstellung: boolean): void;
  /** Ein Lauf des Bausteins hat begonnen. */
  beginnt(): void;
  ereignis: NonNullable<BackupsOptions['log']>['record'];
  ausserHaus: OffsiteHook;
}

const LAUFARTEN = { backup: 'sicherung', check: 'pruefsumme' } as const;
const STATUS = { running: 'laeuft', done: 'fertig', failed: 'fehler' } as const;

export class Sicherungsbaustein extends Backups {
  constructor(
    private a: Anbindung,
    /** Die Tabelle, die gerade gesichert wird. */
    private stand = { tabelle: '' },
  ) {
    const { q } = a;
    super({
      folder: a.ordner,
      format: ABLAGO_FORMAT,
      sources: [datenbankQuelle(q.daten, a.haushaltId, stand), dateienQuelle(a.dateiOrdner)],
      settings: uebersetzteEinstellungen(q.einstellungen, EINSTELLUNGEN),
      async backupKey() {
        // Mehrere Prozesse (#1419): Hat ein anderer Prozess den Schlüssel eben erst erzeugt, kennt dieser ihn erst nach
        // dem nächsten Abgleich (bis zu 2 s). Vor dem Ablehnen darum einmal nachlesen – sonst scheitert „Sicherung jetzt“
        // direkt nach „Schlüssel erzeugen“, je nachdem, welcher Prozess die Anfrage bekommt.
        if (!q.tresor.alsText()) await q.tresor.nachladen?.();
        return keyFromText(q.tresor.alsText() ?? '');
      },
      // Das Notfallblatt prüft die Klasse Sicherung beim Speichern des Zeitplans (#106).
      emergencySheetDownloaded: async () => true,
      async versions() {
        const u = await q.umgebung();
        return { app: u.dms, node: u.node, platform: u.system, arch: u.architektur };
      },
      log: { record: (e) => a.ereignis(e) },
      clock: () => a.jetzt().getTime(),
      // Zur Laufzeit einstellbar, darum jedes Mal neu gelesen.
      get timeZone() {
        return zeitzone();
      },
      offsite: a.ausserHaus,
      envelope: huellenAngaben(),
    });
  }

  override occupy(...[art, titel, vorher = false]: Parameters<Backups['occupy']>) {
    this.a.pruefeFrei(vorher);
    const lauf = super.occupy(art, titel, vorher);
    this.a.beginnt();
    return lauf;
  }

  private schritt({ key, values }: BackupMessage): string {
    if (key !== 'step.source') return key === 'step.snapshot' ? 'Vorbereiten' : meldung({ key, values });
    return values?.source === DATENBANK ? `Datenbank: ${this.stand.tabelle}` : 'Dateien';
  }

  /** Der Lauf mit den Namen von Ablago. */
  lauf(): Lauf | null {
    const r = this.run;
    if (!r) return null;
    return {
      art: LAUFARTEN[r.kind],
      titel: meldung(r.title),
      status: STATUS[r.status],
      schritt: this.schritt(r.step),
      bytes: r.bytes,
      gesamt: r.total,
      gestartet: r.started,
      ...(r.ended ? { beendet: r.ended } : {}),
      ...(r.error ? { fehler: meldung(r.error) } : {}),
      ...(r.result
        ? { ergebnis: r.kind === 'check' ? { ok: (r.result as { ok: boolean }).ok } : alsMetadaten(r.result as BackupMetadata) }
        : {}),
    };
  }
}
