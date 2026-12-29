/**
 * Wiederherstellung, Einspielen (#1278, #2701): Ablagos Quellen für den Baustein aus basis-app. Er liest die Sicherung
 * und reicht jeden Eintrag gleich weiter: Tabellen in ein eigenes Schema (`postgresSource`), Dateien in einen Ordner
 * neben den jetzigen. Erst wenn alles geprüft ist, kommen zuerst die Dateien und die Schlüsseldatei an ihren Platz und
 * als Letztes die Datenbank. Scheitert etwas, nimmt der Baustein zurück, was schon an seinem Platz ist.
 */
import { createHash, type Hash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type postgres from 'postgres';
import { postgresSource } from '@basis-app/postgres';
import { Backups, memoryBackupSettings, type BackupListEntry, type BackupSource, type ReceivedItem } from '@basis-app/server/backup';
import { ARCHIV_PFAD } from '../dateien/archivfassung';
import { FASSUNG_PFAD } from '../dateien/dateiumwandlung';
import { MIGRATIONSTABELLE } from '../datenbank/db';
import { STATISTIK_SPALTEN } from '../repo/pg';
import { t } from '../sprache/sprache';
import { OHNE_INHALT } from './datenbankabzug';
import { ABLAGO_FORMAT, DATEIEN, DATENBANK } from './sicherung-dateiformat';
import { alsStelle, type Ort } from './sicherungsformat';
import type { Metadaten } from './sicherung';
import {
  type Abgleich,
  type Abschluss,
  ALT,
  BEHALTEN,
  log,
  type Schrittstatus,
  STAGING,
  type Wiederherstellungslauf,
  type WiederherstellungsQuellen,
} from './wiederherstellung-hilfen';

/** Stand eines Laufs: was alle Schritte brauchen. */
export interface WhStand {
  q: WiederherstellungsQuellen;
  lauf: Wiederherstellungslauf;
  a: Abgleich;
  m: Metadaten;
  probe: boolean;
  /** Schlüssel der Sicherung. */
  schluessel: Buffer;
  /** Schema der Sicherung, bis zum Umschalten. */
  schema: string;
  /** Das alte Schema bleibt nach dem Umschalten eine Weile (ohne Sicherung des jetzigen Stands). */
  behalten: boolean;
  abschluss: Abschluss | null;
  /** Alles geprüft; danach räumt die Probe nur noch auf. */
  geprueft: boolean;
  /** Name des laufenden Schritts. */
  aktuell: string | null;
  /** Schritt beginnen (läuft). */
  schritt(name: string): void;
  /** Den laufenden Schritt als erledigt melden. */
  ok(info?: string): void;
  /** Einen Schritt mit Status und Info melden (ohne ihn zum laufenden zu machen). */
  melde(name: string, status: Schrittstatus, info?: string): void;
}

/** Zählung beim Einspielen. */
export interface Eingespielt {
  tabellen: number;
  dateien: number;
  stichprobe: number;
  // Umgewandelte Fassungen (#577, seit 0.140.1 in der Sicherung): Prüfwert des Inhalts und der in den Angaben.
  fassungIst: Map<string, string>;
  fassungSoll: Map<string, string>;
  // Archivfassungen (#631): ebenso; Angaben „imOriginal“ (das Original ist schon PDF/A) haben keinen eigenen Inhalt.
  archivIst: Map<string, string>;
  archivSoll: Map<string, string>;
  archivOriginal: Set<string>;
}
export const nichtsEingespielt = (): Eingespielt => ({
  tabellen: 0,
  dateien: 0,
  stichprobe: 0,
  fassungIst: new Map(),
  fassungSoll: new Map(),
  archivIst: new Map(),
  archivSoll: new Map(),
  archivOriginal: new Set(),
});

/** Was die Klasse Wiederherstellung an den Übergängen prüft und tut. */
export interface Uebergaenge {
  /** Alles gelesen, die Datei ist echt: Fassungen, dann Prüfwort. `ordner`: die Dateien bis zum Übernehmen. */
  gelesen(ordner: string): Promise<void>;
  /** Das Schema ist gefüllt und auf dem heutigen Stand; `neu` ist die Verbindung dorthin. */
  aufStand(neu: postgres.Sql): Promise<void>;
  /** Dateien aus ihrem Ordner übernehmen und die Schlüsseldatei ablegen; liefert, wie sie zurückkommt. */
  uebernimm(ordner: string): Promise<() => Promise<void>>;
  /** Unmittelbar vor und nach dem Tausch der Schemas. */
  vorUmschalten(): Promise<void>;
  nachUmschalten(): Promise<void>;
}

const einspielen = () => t('meldungen.wiederherstellung.entschluesseln-und-einspielen');
const anzahl = () => t('meldungen.wiederherstellung.anzahl-mappen-dokumente-benutzer');

/** Die Datenbank: ein eigenes Schema aus den Migrationen, die die Sicherung kannte; umgeschaltet wird in einer Transaktion. */
function datenbankQuelle(st: WhStand, z: Eingespielt, u: Uebergaenge, dateienOrdner: () => string): BackupSource {
  const { q, m } = st;
  const quelle = postgresSource({
    name: DATENBANK,
    sql: q.sql,
    url: q.url,
    migrations: { folder: q.migrationen, table: MIGRATIONSTABELLE },
    withoutRows: [...OHNE_INHALT],
    countTables: ['mappen', 'dokumente', 'benutzer'],
    analyzeColumns: Object.fromEntries(Object.entries(STATISTIK_SPALTEN).map(([k, v]) => [k, v.split(',').map((x) => x.trim())])),
    schemaNames: { restored: STAGING, previous: st.behalten ? BEHALTEN : ALT },
    onStep(schritt, { schema, table = '' }) {
      st.schema = schema;
      if (schritt === 'rows' && !OHNE_INHALT.has(table)) {
        z.tabellen++;
        st.melde(einspielen(), 'laeuft', t('meldungen.wiederherstellung.tabelle', { name: table }));
      }
      if (schritt === 'counts') st.schritt(anzahl());
      if (schritt === 'migrate') {
        const { mappen, dokumente, benutzer } = m.anzahl;
        st.ok(t('meldungen.wiederherstellung.mappen-dokumente-benutzer', { mappen, dokumente, benutzer }));
        st.schritt(t('meldungen.wiederherstellung.auf-den-heutigen-stand'));
      }
    },
    check: (neu) => u.aufStand(neu),
    now: () => (q.jetzt?.() ?? new Date()).getTime(),
  });
  return {
    ...quelle,
    async receive(daten) {
      st.ok(m.sha256 ? 'unverändert' : t('meldungen.wiederherstellung.ohne-pruefsumme'));
      st.schritt(einspielen());
      // `info` stammt aus der Inhaltsangabe in der Sicherung, die Metadaten daneben kann jeder ändern.
      if (daten.info.haushaltId !== m.haushaltId) throw new Error('Inhalt und Metadaten der Sicherung passen nicht zusammen (Ablage-Id).');
      return quelle.receive(daten);
    },
    async verify(daten) {
      await u.gelesen(dateienOrdner());
      // Fehlt eine Tabelle, ist das Einspielen gescheitert.
      st.aktuell = einspielen();
      return quelle.verify(daten);
    },
    async restore(daten) {
      await u.vorUmschalten();
      const griff = await quelle.restore(daten);
      try {
        await u.nachUmschalten();
      } catch (e) {
        await griff.undo();
        throw e;
      }
      // Der bisherige Stand bleibt bis zum Neustart liegen (`raeumeAuf`): Bis dahin fragen ihn andere vielleicht noch ab.
      return { undo: griff.undo, commit: () => griff.commit(true) };
    },
    async discard(daten) {
      if (st.probe && st.geprueft) st.schritt(t('meldungen.wiederherstellung.aufraeumen'));
      await quelle.discard(daten);
      if (st.probe && st.geprueft) st.ok();
    },
  };
}

/** Prüfwert aus den Angaben (.json) einer Fassung oder Archivfassung merken. */
function merkeAngaben(z: Eingespielt, angaben: Buffer[], sha: string, istArchiv: boolean) {
  let soll = '';
  let imOriginal = false;
  try {
    const j = JSON.parse(Buffer.concat(angaben).toString('utf8')) as { sha256?: unknown; imOriginal?: unknown };
    soll = String(j.sha256 ?? '');
    imOriginal = j.imOriginal === true;
  } catch {
    /* unlesbar */
  }
  (istArchiv ? z.archivSoll : z.fassungSoll).set(sha, soll);
  if (istArchiv && imOriginal) z.archivOriginal.add(sha);
}

/** Prüfwerte, die beim Lesen einer Datei mitlaufen. */
interface DateiPruefung {
  /** Stichprobe: Inhalt gegen den Namen (Prüfwert des Originals). */
  h: Hash | null;
  /** Fassung oder Archivfassung: Inhalt gegen den Prüfwert in den Angaben. */
  hf: Hash | null;
  /** Angaben (.json) einer Fassung oder Archivfassung. */
  angaben: Buffer[] | null;
}

/**
 * Inhalt einer Datei lesen, Prüfwerte mitrechnen und – außer bei der Probe – in den Ordner der Wiederherstellung
 * schreiben. Streamen statt puffern: auch große Dokumente brauchen kaum Arbeitsspeicher.
 */
async function kopiereDatei(ziel: string | null, daten: AsyncIterable<Buffer>, { h, hf, angaben }: DateiPruefung) {
  const mitgelesen = async function* () {
    for await (const c of daten) {
      h?.update(c);
      hf?.update(c);
      if (angaben && angaben.length < 64) angaben.push(c);
      yield c;
    }
  };
  if (!ziel) {
    for await (const _ of mitgelesen()) {
      /* nur prüfen */
    }
    return;
  }
  await mkdir(dirname(ziel), { recursive: true });
  await pipeline(Readable.from(mitgelesen(), { objectMode: false }), createWriteStream(ziel, { flags: 'wx', flush: true }));
}

/** Eine Datei in den Ordner der Wiederherstellung (bei der Probe nirgendwohin); Stichprobe der Prüfwerte. */
async function spieleDatei(st: WhStand, ordner: string, { path: rel, data }: ReceivedItem, z: Eingespielt) {
  // Ohne Anzahl (schlanke Metadaten, #585) jede Datei prüfen.
  const pruefen = z.dateien++ % Math.max(1, Math.ceil(st.m.anzahl.dateien / 20)) === 0;
  const name = rel.split('/').pop()!;
  const fassung = FASSUNG_PFAD.exec(rel) ?? ARCHIV_PFAD.exec(rel);
  const istArchiv = !!fassung && rel.startsWith('archivfassungen/');
  const h = pruefen && /^[0-9a-f]{64}$/.test(name) ? createHash('sha256') : null;
  // Fassungen und Archivfassungen immer ganz prüfen: Inhalt gegen den Prüfwert in ihren Angaben (.json).
  const hf = fassung?.[2] === 'fassung' ? createHash('sha256') : null;
  const angaben: Buffer[] | null = fassung?.[2] === 'json' ? [] : null;
  await kopiereDatei(st.probe ? null : join(ordner, ...rel.split('/')), data, { h, hf, angaben });
  if (h) {
    if (h.digest('hex') !== name) throw new Error(`Die Datei ${rel} in der Sicherung ist beschädigt (Prüfwert stimmt nicht).`);
    z.stichprobe++;
  }
  if (hf) (istArchiv ? z.archivIst : z.fassungIst).set(fassung![1], hf.digest('hex'));
  if (angaben) merkeAngaben(z, angaben, fassung![1], istArchiv);
}

/** Die Dateien der Ablage; sie kommen zu denen dazu, die schon da sind. */
function dateienQuelle(st: WhStand, z: Eingespielt, u: Uebergaenge, merkeOrdner: (ordner: string) => void): BackupSource {
  return {
    name: DATEIEN,
    path: join(st.q.dateiWurzel, st.m.haushaltId),
    size: async () => st.m.groessen.dateienBytes,
    dump: () => Promise.reject(new Error('Sichern macht sicherung-baustein.ts.')),
    async receive({ dir }) {
      merkeOrdner(dir);
      if (!st.probe) await mkdir(dir, { recursive: true });
      return (eintrag) => spieleDatei(st, dir, eintrag, z);
    },
    async restore({ dir }) {
      return { undo: await u.uebernimm(dir), commit: async () => null };
    },
  };
}

/** Der Baustein aus basis-app für genau diese eine Sicherung; Zugang, Abgleich und Meldungen bleiben bei Ablago. */
export class Einspielung extends Backups {
  constructor(
    private st: WhStand,
    private ort: Ort,
    z: Eingespielt,
    u: Uebergaenge,
  ) {
    let ordner = '';
    super({
      folder: st.q.sicherung.ordner,
      format: ABLAGO_FORMAT,
      sources: [datenbankQuelle(st, z, u, () => ordner), dateienQuelle(st, z, u, (dir) => (ordner = dir))],
      settings: memoryBackupSettings(),
      backupKey: async () => st.schluessel,
      emergencySheetDownloaded: async () => true,
      // Beides macht Ablago selbst: das Ergebnis der Probe merken und die Angaben zu den Sicherungen übernehmen.
      saveTestResult: async () => {},
      carriesNotes: true,
    });
  }

  /** Nur die gewählte Sicherung, mit den Metadaten aus dem Abgleich (auch aus der Sicherung selbst gelesen, #585, #1611). */
  override async restorable(): Promise<BackupListEntry[]> {
    const { a, m } = this.st;
    const stelle = alsStelle(this.ort);
    return [
      {
        name: a.name,
        metadata: ABLAGO_FORMAT.metadata!.read({ ...m }),
        bytes: m.groessen.sicherungBytes,
        fingerprint: m.verschluesselung.fingerabdruck,
        ...(typeof stelle === 'string' ? {} : { zip: { file: stelle.path, location: stelle } }),
      },
    ];
  }
}

/**
 * Fassung und Angaben gehören zusammen. Passt ein Paar nicht (z. B. während der Sicherung neu umgewandelt), kommt es
 * nicht mit: Das Paket wandelt die Datei dann neu um (wie bei einer Sicherung ohne Fassungen). Danach die Meldung des
 * Schritts.
 */
export async function pruefeFassungen(st: WhStand, z: Eingespielt, ordner: string) {
  const zaehle = async (art: 'fassungen' | 'archivfassungen', namen: Set<string>, passt: (sha: string) => boolean, warnung: string) => {
    let gut = 0;
    let ohne = 0;
    for (const sha of namen) {
      if (passt(sha)) {
        gut++;
        continue;
      }
      ohne++;
      log.warn(warnung, { datei: sha });
      if (!st.probe)
        for (const endung of ['json', 'fassung']) await rm(join(ordner, art, sha.slice(0, 2), `${sha}.${endung}`), { force: true });
    }
    return [gut, ohne] as const;
  };
  const [fassungen, fassungenOhne] = await zaehle(
    'fassungen',
    new Set([...z.fassungIst.keys(), ...z.fassungSoll.keys()]),
    (sha) => z.fassungIst.has(sha) && z.fassungIst.get(sha) === z.fassungSoll.get(sha),
    'Umgewandelte Fassung in der Sicherung unvollständig – nicht übernommen',
  );
  const [archiv, archivOhne] = await zaehle(
    'archivfassungen',
    new Set([...z.archivIst.keys(), ...z.archivSoll.keys()]),
    (sha) =>
      z.archivIst.has(sha)
        ? z.archivIst.get(sha) === z.archivSoll.get(sha)
        : // „Original ist schon PDF/A“: nur Angaben, ihr Prüfwert ist der des Originals.
          z.archivOriginal.has(sha) && z.archivSoll.get(sha) === sha,
    'Archivfassung in der Sicherung unvollständig – nicht übernommen',
  );
  st.ok(
    t('meldungen.wiederherstellung.tabellen-dateien', {
      tabellen: z.tabellen,
      dateien: z.dateien,
      wert: fassungen ? t('meldungen.wiederherstellung.umgewandelte-fassungen', { anzahl: fassungen }) : '',
      wert2: fassungenOhne ? t('meldungen.wiederherstellung.unvollstaendig-nicht-uebernommen', { fassungenOhne }) : '',
      wert3: archiv ? t('meldungen.wiederherstellung.archivfassungen-pdf-a', { anzahl: archiv }) : '',
      wert4: archivOhne ? t('meldungen.wiederherstellung.unvollstaendig-nicht-uebernommen-2', { archivOhne }) : '',
      wert5: z.stichprobe ? t('meldungen.wiederherstellung.pruefwerte-von-dateien-nachgerechnet', { stichprobe: z.stichprobe }) : '',
    }),
  );
}
