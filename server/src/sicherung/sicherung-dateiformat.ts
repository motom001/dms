/**
 * Dateiformat der Sicherungen von Ablago für den Baustein aus basis-app (#2556). Der Aufbau ist derselbe; Ablago behält
 * seine Namen – in der Datei (`.dms-sicherung`), in ihren Einträgen und in `<name>.json` daneben. So bleiben Sicherungen
 * alter und neuer Versionen austauschbar. Dieselben Dateien liest beim Wiederherstellen `sicherungsformat.ts`.
 *
 * Der Baustein kennt Quellen mit Einträgen; bei Ablago sind das `datenbank` (Eintrag T je Tabelle) und `dateien`
 * (Eintrag D je Datei).
 */
import type { BackupFormat, BackupMetadata } from '@basis-app/server/backup';
import { t } from '../sprache/sprache';
import type { Tabelle, Zaehler } from './datenbankabzug';
import { ENDUNG, type Metadaten, type Sicherungsart } from './sicherung-hilfen';
import { ABLEITUNG, FORMAT, MAGIE, ZWECK } from './sicherungsformat';

export const DATENBANK = 'datenbank';
export const DATEIEN = 'dateien';

/** Was die Quelle `datenbank` über sich angibt: Inhaltsangabe der Sicherung und Teil der Metadaten. */
export interface DatenbankAngaben {
  haushaltId: string;
  postgres: string;
  /** Namen wie bei `postgresSource` aus basis-app. */
  migrations: string[];
  tabellen: Tabelle[];
  ohneInhalt: string[];
}

type Json = Record<string, unknown>;
type Quellenangabe = { name: string; info: Json; counts: Record<string, number> };
const ARTEN: Record<BackupMetadata['kind'], Sicherungsart> = {
  manual: 'manuell',
  automatic: 'automatisch',
  'before-restore': 'vor-wiederherstellung',
};
/** Das Verfahren in Worten, wie es in `<name>.json` steht. */
export const verfahrenText = (verfahren: string) =>
  verfahren === 'AES-256-GCM' ? t('meldungen.sicherung.aes-256-gcm-schluessel') : verfahren;

const objekt = (x: unknown): Json => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Json) : {});
const texte = (x: unknown): string[] => (Array.isArray(x) ? x.map(String) : []);
const zahl = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
/** Nur die Zahlen eines Objekts. */
const zahlen = (x: unknown) => Object.fromEntries(Object.entries(objekt(x)).filter((e): e is [string, number] => typeof e[1] === 'number'));
/** Ohne Felder, die nicht gesetzt sind. */
const ohneLeere = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T;
const quelle = <T extends { name: string }>(liste: unknown, name: string) => (liste as T[] | undefined)?.find((q) => q.name === name);

/** Inhaltsangabe (Eintrag M): wie bisher Ablage, Migrationen, Tabellen und Zähler. */
function inhaltsangabe(kopf: Json): Json {
  const q = quelle<Quellenangabe>(kopf.sources, DATENBANK);
  const { haushaltId, migrations, tabellen, ohneInhalt } = (q?.info ?? {}) as Partial<DatenbankAngaben>;
  return ohneLeere({
    format: FORMAT,
    haushaltId,
    erstellt: kopf.created,
    migrationen: migrations,
    tabellen,
    ohneInhalt,
    zaehler: q?.counts,
    // „Wozu?“ (#1529) auch verschlüsselt in der Sicherung: Mit nur der schlanken Angabe vom Ziel bleibt er lesbar.
    wozu: kopf.reason,
  });
}
function ausInhaltsangabe(kopf: Json): Json {
  const { haushaltId, migrationen, tabellen, ohneInhalt } = kopf;
  return ohneLeere({
    format: 1,
    created: kopf.erstellt,
    sources: [
      { name: DATENBANK, info: { haushaltId, migrations: migrationen, tabellen, ohneInhalt }, counts: zahlen(kopf.zaehler) },
      { name: DATEIEN, info: {}, counts: {} },
    ],
    reason: kopf.wozu,
  });
}

/** Die Metadaten des Bausteins mit den Namen von Ablago, wie in `<name>.json`. */
export function alsMetadaten(m: BackupMetadata): Metadaten {
  const db = quelle<BackupMetadata['sources'][number]>(m.sources, DATENBANK);
  const dateien = quelle<BackupMetadata['sources'][number]>(m.sources, DATEIEN);
  const angaben = objekt(db?.info);
  const migrationen = texte(angaben.migrations);
  const { items: tabellen = 0, ...zaehler } = db?.counts ?? {};
  const { items: anzahlDateien = 0, files: _ohne, ...fassungen } = dateien?.counts ?? {};
  const meta: Metadaten = {
    format: FORMAT,
    datei: m.file,
    haushaltId: String(angaben.haushaltId ?? ''),
    umgebung: {
      dms: m.versions.app ?? '',
      node: m.versions.node ?? '',
      system: m.versions.platform ?? '',
      architektur: m.versions.arch ?? '',
      datenbankStand: migrationen.at(-1) ?? null,
      postgres: String(angaben.postgres ?? ''),
    },
    art: ARTEN[m.kind],
    ausgeloestVon: m.startedBy,
    beginn: m.start,
    ende: m.end,
    dauerSekunden: m.durationSeconds,
    anzahl: { ...(zaehler as unknown as Zaehler), dateien: anzahlDateien, tabellen, ...fassungen },
    groessen: { datenbankBytes: db?.bytes ?? 0, dateienBytes: dateien?.bytes ?? 0, sicherungBytes: m.sizes.archiveBytes },
    verschluesselung: {
      verfahren: verfahrenText(m.encryption.method),
      fingerabdruck: m.encryption.fingerprint,
    },
    sha256: m.sha256,
    crc32: m.crc32,
    migrationen,
    wozu: m.reason,
    nachgeholt: m.caughtUp,
  };
  return ohneLeere(meta);
}

function liesMetadaten(j: Json): BackupMetadata | null {
  const m = j as unknown as Partial<Metadaten>;
  const art = (Object.keys(ARTEN) as Array<keyof typeof ARTEN>).find((k) => ARTEN[k] === m.art);
  // Nur die schlanke Fassung (Kopie außer Haus) oder etwas anderes: keine vollständigen Metadaten.
  if (!art || typeof m.datei !== 'string' || typeof m.beginn !== 'string' || !m.verschluesselung || !m.groessen) return null;
  const { dateien = 0, tabellen = 0, fassungen, archivfassungen, ...zaehler } = m.anzahl ?? ({} as Partial<Metadaten['anzahl']>);
  const u = objekt(m.umgebung);
  const g = m.groessen;
  return ohneLeere<BackupMetadata>({
    format: 1,
    file: m.datei,
    versions: { app: String(u.dms ?? ''), node: String(u.node ?? ''), platform: String(u.system ?? ''), arch: String(u.architektur ?? '') },
    kind: art,
    startedBy: m.ausgeloestVon ?? '',
    start: m.beginn,
    end: m.ende ?? m.beginn,
    durationSeconds: zahl(m.dauerSekunden),
    sources: [
      {
        name: DATENBANK,
        info: { haushaltId: m.haushaltId, postgres: u.postgres, migrations: texte(m.migrationen) },
        counts: { ...zahlen(zaehler), items: tabellen },
        bytes: zahl(g.datenbankBytes),
      },
      {
        name: DATEIEN,
        info: {},
        counts: { ...zahlen({ fassungen, archivfassungen }), items: dateien },
        bytes: zahl(g.dateienBytes),
      },
    ],
    sizes: { sourcesBytes: zahl(g.datenbankBytes) + zahl(g.dateienBytes), archiveBytes: zahl(g.sicherungBytes) },
    encryption: { method: m.verschluesselung.verfahren, fingerprint: m.verschluesselung.fingerabdruck },
    sha256: m.sha256 ?? '',
    crc32: m.crc32,
    reason: m.wozu,
    caughtUp: m.nachgeholt,
  });
}

export const ABLAGO_FORMAT: BackupFormat = {
  firstLine: MAGIE.toString('latin1'),
  version: FORMAT,
  purpose: ZWECK,
  derivation: ABLEITUNG,
  extension: ENDUNG,
  kinds: ARTEN,
  header: {
    write: (k) => ({
      format: k.format,
      verfahren: k.method,
      ableitung: k.derivation,
      kompression: k.compression,
      fingerabdruck: k.fingerprint,
      nonce: k.nonce,
    }),
    read: (k) =>
      typeof k.fingerabdruck === 'string' && typeof k.nonce === 'string'
        ? {
            format: Number(k.format),
            method: String(k.verfahren),
            derivation: String(k.ableitung),
            compression: String(k.kompression),
            fingerprint: k.fingerabdruck,
            nonce: k.nonce,
          }
        : null,
  },
  entry: {
    write({ kind, head }) {
      if (kind === 'M') return { kind, head: inhaltsangabe(head) };
      if (kind === 'E') {
        const n = objekt(head.items);
        return { kind, head: { tabellen: n[DATENBANK], dateien: n[DATEIEN] } };
      }
      return head.source === DATENBANK
        ? { kind: 'T', head: { tabelle: head.path, spalten: head.columns } }
        : { kind, head: { pfad: head.path, groesse: head.size } };
    },
    read({ kind, head }) {
      if (kind === 'M') return { kind, head: ausInhaltsangabe(head) };
      if (kind === 'E') return { kind, head: { items: { [DATENBANK]: head.tabellen, [DATEIEN]: head.dateien } } };
      if (kind === 'T') return { kind: 'D', head: { source: DATENBANK, path: head.tabelle, columns: head.spalten } };
      return kind === 'D' ? { kind, head: { source: DATEIEN, path: head.pfad, size: head.groesse } } : null;
    },
  },
  metadata: { write: (m) => alsMetadaten(m) as unknown as Json, read: liesMetadaten },
};
