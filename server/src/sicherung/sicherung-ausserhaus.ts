/**
 * Kopien außer Haus mit dem Baustein aus basis-app (#2558): Er weiß, was ein Paket lesen und melden darf, führt den Stand
 * je Kopie und holt Sicherungen zurück. Hier stehen die Namen, die Ablago seit jeher benutzt – im Vertrag mit den Paketen
 * (Ereignis `sicherung.fertig`, Aufträge `auflisten` und `holen`, Rückmeldungen) und in den gespeicherten Einstellungen.
 */
import {
  OffsiteError,
  offsiteText,
  PackageOffsite,
  PACKAGE_OFFSITE_KEYS,
  type BackupMetadata,
  type OffsiteMessage,
  type OffsiteNotice,
  type OffsiteSlimMetadata,
  type PackageCopyState,
  type PackageOffsiteOptions,
  type PackageRemoteBackup,
} from '@basis-app/server/backup';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { leise } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { sprache } from '../../../shared/src/sprache';
import { uebersetzteEinstellungen, type Einstellungskarte } from './sicherung-baustein';
import { ABLAGO_FORMAT, verfahrenText } from './sicherung-dateiformat';
import {
  artAusName,
  log,
  vermerkeFehlschlag,
  type ExternAnbindung,
  type ExternPruefung,
  type ExternStand,
  type ExternStatus,
  type Lauf,
  type SchlankeMetadaten,
} from './sicherung-hilfen';

/** Warum Ablago eine entfernte Sicherung nicht selbst zurückholen kann. */
type EntferntGrund = 'kann-nicht' | 'nicht-erreichbar' | 'nicht-am-ziel' | 'ohne-pruefsumme' | 'abweichend';

export interface EntfernteSicherung {
  name: string;
  datei: string;
  paket: string;
  paketName: string;
  /** Ziel in Worten, ohne Zugangsdaten (vom Paket). */
  ziel: string | null;
  groesse: number | null;
  sha256: string | null;
  beginn: string | null;
  holbar: boolean;
  grund?: EntferntGrund;
}

/* ---------- Namen und Werte ---------- */

type Paare<A extends string, B extends string> = Record<A, B>;
const umgekehrt = <A extends string, B extends string>(x: Paare<A, B>) =>
  Object.fromEntries(Object.entries(x).map(([a, b]) => [b, a])) as Paare<B, A>;

const STATUS: Paare<PackageCopyState['status'], ExternStatus> = {
  waiting: 'offen',
  running: 'laeuft',
  copied: 'hochgeladen',
  verified: 'geprueft',
  failed: 'fehlgeschlagen',
};
const STATUS_AUS = umgekehrt(STATUS);
const PRUEFUNG: Paare<NonNullable<PackageCopyState['verification']>, ExternPruefung> = {
  checksum: 'pruefsumme',
  sample: 'stichprobe',
  size: 'groesse',
  none: 'keine',
};
const PRUEFUNG_AUS = umgekehrt(PRUEFUNG);
const GRUND: Paare<NonNullable<PackageRemoteBackup['notFetchable']>, EntferntGrund> = {
  cannotFetch: 'kann-nicht',
  unreachable: 'nicht-erreichbar',
  notAtTarget: 'nicht-am-ziel',
  noChecksum: 'ohne-pruefsumme',
  different: 'abweichend',
};
const GRUND_AUS = umgekehrt(GRUND);
const LAUFSTATUS = { running: 'laeuft', done: 'fertig', failed: 'fehler' } as const;

/** Wert zu einer Eingabe von außen; undefined, wenn es ihn nicht gibt. */
const wertZu = <T>(x: Record<string, T>, k: unknown): T | undefined => (typeof k === 'string' && Object.hasOwn(x, k) ? x[k] : undefined);
const objekt = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
/** Jeder Wert eines Objekts umgesetzt. */
const jeder = <A, B>(x: Record<string, A>, f: (a: A, name: string) => B): Record<string, B> =>
  Object.fromEntries(Object.entries(x).map(([k, v]) => [k, f(v, k)]));

/* ---------- Meldungen ---------- */

type Werte = Record<string, string | number>;
const gibtEsNicht = () => t('meldungen.sicherung.diese-sicherung-gibt-es');
const aufgegeben = (grund: string) => t('meldungen.sicherung.nach-mehreren-versuchen-aufgegeben', { ohneZugangsdaten: grund });
const laenge = (w: Werte) => t('meldungen.sicherung.laenge-1-bis-bytes', { STUECK_MAX: w.max });
const unvollstaendig = () => t('meldungen.sicherung.entfernt.stillstand');

/** Meldungen, für die Ablago eigene Texte hat; die übrigen kommen aus dem Baustein. */
const MELDUNGEN: Partial<Record<OffsiteMessage['key'], (w: Werte) => string>> = {
  'error.invalidName': () => t('meldungen.sicherung.ungueltiger-name-einer-sicherung'),
  'error.localMissing': () => t('meldungen.sicherung.diese-sicherung-gibt-es-2'),
  'error.notAtTarget': gibtEsNicht,
  'error.alreadyLocal': () => t('meldungen.sicherung.entfernt.schon-lokal'),
  'error.tooLittleSpace': () => t('meldungen.sicherung.entfernt.platz'),
  'error.checksumMismatch': () => t('meldungen.sicherung.entfernt.pruefsumme'),
  'target.badList': () => t('meldungen.sicherung.entfernt.liste-ungueltig'),
  'packages.status': () => `status: ${Object.values(STATUS).slice(1).join(', ')}.`,
  'packages.verification': () => `pruefung: ${Object.values(PRUEFUNG).join(', ')}.`,
  'packages.verifiedHow': () => t('meldungen.sicherung.geprueft-braucht-pruefung-pruefsumme'),
  'packages.copiedHow': () => t('meldungen.sicherung.mit-pruefsumme-oder-stichprobe'),
  'packages.failedWhy': () => t('meldungen.sicherung.bei-fehlgeschlagen-bitte-einen'),
  'packages.notTold': () => t('meldungen.sicherung.diese-sicherung-wurde-dem'),
  'packages.noMetadata': () => t('meldungen.sicherung.zu-dieser-sicherung-fehlen'),
  'packages.offset': (w) => t('meldungen.sicherung.versatz-0-bis-groesse', { groesse: w.max }),
  'packages.length': laenge,
  'packages.notAsked': () => t('meldungen.sicherung.entfernt.nicht-angefordert'),
  'packages.nextOffset': (w) => t('meldungen.sicherung.entfernt.versatz', { versatz: w.offset }),
  'packages.tooMuch': (w) => t('meldungen.sicherung.entfernt.zu-gross', { groesse: w.size }),
  'packages.unknownError': () => t('meldungen.sicherung.das-paket-meldet-einen'),
  'packages.gaveUp': (w) => aufgegeben(String(w.reason)),
  'packages.gaveUpUnknown': () => aufgegeben(t('meldungen.sicherung.unbekannter-fehler')),
  'packages.unavailable': () => t('meldungen.sicherung.entfernt.laeufer'),
  'packages.stuck': unvollstaendig,
  'packages.hideLocal': () => t('meldungen.sicherung.entfernt.ausblenden-lokal'),
  'packages.cannotFetch': () => t('meldungen.sicherung.entfernt.grund.kann-nicht'),
  'packages.unreachable': () => t('meldungen.sicherung.entfernt.grund.nicht-erreichbar'),
  'packages.notAtTarget': () => t('meldungen.sicherung.entfernt.grund.nicht-am-ziel'),
  'packages.noChecksum': () => t('meldungen.sicherung.entfernt.grund.ohne-pruefsumme'),
  'packages.different': () => t('meldungen.sicherung.entfernt.grund.abweichend'),
};

export function meldungAusserHaus(m: OffsiteMessage): string {
  const w = m.values ?? {};
  // Volle Platte, keine Schreibrechte …: der Fehlercode, nicht der Pfad.
  const code = m.key === 'error.other' ? /^(E[A-Z]+): /.exec(String(w.message))?.[1] : undefined;
  if (code) return t('meldungen.sicherung.entfernt.vorbereiten', { grund: code });
  return MELDUNGEN[m.key]?.(w) ?? offsiteText(sprache() === 'de' ? 'de' : 'en', m.key, w);
}

/** Fehler des Bausteins als Fachfehler mit dem Text von Ablago; das Paket liest `versatz`, um richtig weiterzumachen. */
export function alsFachfehlerAusserHaus(e: unknown): unknown {
  if (!(e instanceof OffsiteError)) return e;
  const details = e.key === 'packages.nextOffset' ? { versatz: e.values.offset } : undefined;
  return new Fachfehler(e.key === 'error.tooLittleSpace' ? 409 : e.status, meldungAusserHaus(e.toMessage()), details);
}

/* ---------- Übersetzen ---------- */

/** So steht ein Stand in `sicherung_extern`; `beginn` der Sicherung seit #2558. */
type Gespeichert = ExternStand & { beginn?: string };

export const alsStand = (s: PackageCopyState): ExternStand => ({
  status: STATUS[s.status],
  ...(s.verification ? { pruefung: PRUEFUNG[s.verification] } : {}),
  ...(s.reason ? { grund: meldungAusserHaus(s.reason) } : {}),
  ...(s.final ? { endgueltig: true } : {}),
  ...(s.target ? { ziel: s.target } : {}),
  ...(s.bytes !== undefined ? { bytes: s.bytes } : {}),
  ...(s.total !== undefined ? { gesamt: s.total } : {}),
  seit: s.since,
  am: s.at,
});
const ausStand = (s: Gespeichert): PackageCopyState => ({
  status: STATUS_AUS[s.status],
  ...(s.pruefung ? { verification: PRUEFUNG_AUS[s.pruefung] } : {}),
  ...(s.grund ? { reason: { key: 'error.other', values: { message: s.grund } } } : {}),
  ...(s.endgueltig ? { final: true } : {}),
  ...(s.ziel ? { target: s.ziel } : {}),
  ...(s.bytes !== undefined ? { bytes: s.bytes } : {}),
  ...(s.gesamt !== undefined ? { total: s.gesamt } : {}),
  start: s.beginn ?? s.seit,
  since: s.seit,
  at: s.am,
});

const alsSchlank = (m: OffsiteSlimMetadata): SchlankeMetadaten => ({
  format: m.format,
  schlank: true,
  datei: m.file,
  groesse: m.size,
  sha256: m.sha256,
  beginn: m.start,
  verschluesselung: { verfahren: verfahrenText(m.encryption.method), fingerabdruck: m.encryption.fingerprint },
});
/** Die Art steht bei Ablago nur im Namen. Ob die Angaben stimmen, prüft der Baustein. */
function ausSchlank(x: unknown, name: string) {
  const m = objekt(x) as Partial<SchlankeMetadaten>;
  const v = objekt(m.verschluesselung);
  const art = artAusName(name);
  return {
    format: m.format,
    slim: m.schlank,
    file: m.datei,
    size: m.groesse,
    sha256: m.sha256,
    start: m.beginn,
    kind: Object.entries(ABLAGO_FORMAT.kinds).find(([, a]) => a === art)?.[0] ?? 'manual',
    encryption: { method: v.verfahren, fingerprint: v.fingerabdruck },
  };
}

export const alsEntfernt = (b: PackageRemoteBackup): EntfernteSicherung => ({
  name: b.name,
  datei: b.file,
  paket: b.package,
  paketName: b.packageName,
  ziel: b.target,
  groesse: b.size,
  sha256: b.sha256,
  beginn: b.start,
  holbar: !b.notFetchable,
  ...(b.notFetchable ? { grund: GRUND[b.notFetchable] } : {}),
});
const ausEntfernt = (e: EntfernteSicherung): PackageRemoteBackup => ({
  name: e.name,
  file: e.datei,
  package: e.paket,
  packageName: e.paketName,
  target: e.ziel,
  size: e.groesse,
  sha256: e.sha256,
  start: e.beginn,
  ...(e.grund ? { notFetchable: GRUND_AUS[e.grund] } : {}),
});

/** Rückmeldung eines Pakets; unbekannte Werte weist der Baustein ab. */
function ausRueckmeldung(e: unknown) {
  const x = objekt(e);
  const ohne = x.pruefung === undefined || x.pruefung === null;
  return {
    status: wertZu(STATUS_AUS, x.status),
    verification: ohne ? undefined : (wertZu(PRUEFUNG_AUS, x.pruefung) ?? 'unbekannt'),
    reason: x.grund,
    final: x.endgueltig,
    target: x.ziel,
    bytes: x.bytes,
    total: x.gesamt,
  };
}

/** Antwort auf „auflisten“: `{ "ziel": "…", "sicherungen": [ { "name", "groesse", "meta": {…} } ] }`. */
function ausZielliste(roh: string) {
  let j: unknown;
  try {
    j = JSON.parse(roh);
  } catch {
    return null;
  }
  const { ziel, sicherungen } = objekt(j);
  return {
    target: ziel,
    backups: Array.isArray(sicherungen)
      ? sicherungen.map((s) => {
          const { name, groesse, meta } = objekt(s);
          return { name, size: groesse, metadata: ausSchlank(meta, String(name)) };
        })
      : null,
  };
}

/* ---------- Einstellungen ---------- */

/** Eine Kopie, deren Sicherung lokal weg ist; `status`/`pruefung` seit #1327 (ältere Einträge ohne: hochgeladen). */
type Merkeintrag = Pick<ExternStand, 'ziel' | 'am' | 'pruefung'> & { meta: SchlankeMetadaten; status?: ExternStatus };
type Gemerkt = { metadata: OffsiteSlimMetadata; state: PackageCopyState };
/** Aus der Liste genommen (#1320) – mit den Angaben der Zeile, falls das Ziel gerade nicht antwortet. */
type Ausblendung = { sha256: string | null; von: string; am: string; zeile: EntfernteSicherung };
type Ausgeblendet = { by: string; at: string; row: PackageRemoteBackup };
type JePaket<T> = Record<string, Record<string, T>>;

/** Vorfälle, zu denen schon eine E-Mail ging. */
const vorfallText = (v: string) =>
  v
    .replace(/^failed:/, 'extern-fehler:')
    .replace(/^old:never$/, 'extern-alt:nie')
    .replace(/^old:/, 'extern-alt:');
const vorfallAus = (v: string) =>
  v
    .replace(/^extern-fehler:/, 'failed:')
    .replace(/^extern-alt:nie$/, 'old:never')
    .replace(/^extern-alt:/, 'old:');

const EINSTELLUNGEN: Einstellungskarte = {
  [PACKAGE_OFFSITE_KEYS.copies]: {
    name: 'sicherung_extern',
    lies: (alle: JePaket<Gespeichert>) => jeder(alle, (je) => jeder(je, ausStand)),
    schreibe: (alle: JePaket<PackageCopyState>) =>
      jeder(alle, (je) => jeder(je, (s): Gespeichert => ({ ...alsStand(s), beginn: s.start }))),
  },
  [PACKAGE_OFFSITE_KEYS.removed]: {
    name: 'sicherung_entfernt',
    lies: (alle: JePaket<Merkeintrag>) =>
      jeder(alle, (je, name) =>
        jeder(je, ({ meta, am, ziel, pruefung, status = 'hochgeladen' }) => ({
          metadata: ausSchlank(meta, name),
          state: ausStand({ status, pruefung, ziel, seit: am, am, beginn: meta.beginn }),
        })),
      ),
    schreibe: (alle: JePaket<Gemerkt>) =>
      jeder(alle, (je) =>
        jeder(je, ({ metadata, state }): Merkeintrag => {
          const { ziel, am, status, pruefung } = alsStand(state);
          return { ...(ziel ? { ziel } : {}), meta: alsSchlank(metadata), am, status, ...(pruefung ? { pruefung } : {}) };
        }),
      ),
  },
  [PACKAGE_OFFSITE_KEYS.hidden]: {
    name: 'sicherung_ausgeblendet',
    lies: (alle: Record<string, Ausblendung>) =>
      jeder(alle, ({ von, am, zeile }): Ausgeblendet => ({ by: von, at: am, row: ausEntfernt(zeile) })),
    schreibe: (alle: Record<string, Ausgeblendet>) =>
      jeder(alle, ({ by, at, row }): Ausblendung => ({ sha256: row.sha256, von: by, am: at, zeile: alsEntfernt(row) })),
  },
  [PACKAGE_OFFSITE_KEYS.notified]: { name: 'sicherung_extern_gemeldet', art: 'string', lies: vorfallAus, schreibe: vorfallText },
};

/* ---------- Der Baustein ---------- */

/** Was die Kopien außer Haus von der Klasse Sicherung brauchen. */
interface Anbindung {
  readonly ordner: string;
  einstellungen: Pick<Einstellungen, 'lies' | 'schreibe'>;
  /** Die Verbindung zu den Paketen; null = keine eingerichtet. */
  extern(): ExternAnbindung | null;
  jetzt(): Date;
  /** Bevor eine Sicherung zurückkommt: Ist der Sicherungsordner frei? Sonst ein Fehler. */
  belege(): void;
  /** Eine Sicherung ist zurück und geprüft. */
  geholt(name: string): Promise<void>;
  /** Alle Hinweise prüfen: Ein Problem mit den Sicherungen selbst geht vor. */
  melde(): Promise<string | null>;
  /** Hinweis an alle Administratoren. */
  mail(art: OffsiteNotice['kind']): Promise<void>;
}

type Ereignis = Parameters<NonNullable<PackageOffsiteOptions['log']>['record']>[0];

export class AusserHaus extends PackageOffsite {
  /** Einträge ins Nachweis-Journal und ins Protokoll, einer nach dem anderen. */
  private vermerke: Promise<unknown> = Promise.resolve();

  constructor(private a: Anbindung) {
    const rufe = async (paket: string, auftrag: Record<string, unknown>, ms: number) => {
      const holen = a.extern()?.holen;
      if (!holen) throw new OffsiteError(503, 'packages.unavailable');
      return holen(paket, auftrag, ms);
    };
    super({
      folder: a.ordner,
      format: ABLAGO_FORMAT,
      settings: uebersetzteEinstellungen(a.einstellungen, EINSTELLUNGEN),
      packages: {
        installed: async () =>
          ((await a.extern()?.pakete()) ?? []).map((p) => ({
            id: p.id,
            name: p.name,
            address: p.adresse,
            canFetch: p.holen === true,
            ready: p.eingerichtet !== false,
          })),
        announce: async (name, m, an) => a.extern()!.melde({ name, ...alsSchlank(m), an }),
        list: async (paket, ms) => ausZielliste(await rufe(paket, { auftrag: 'auflisten' }, ms)),
        fetch: async (paket, w, ms) =>
          void (await rufe(paket, { auftrag: 'holen', name: w.name, datei: w.file, versatz: w.offset, groesse: w.size }, ms)),
      },
      async lock() {
        a.belege();
        return { release: async () => {} };
      },
      metadataFile: (m) => JSON.stringify(alsSchlank(m), null, 2),
      fetched: (name) => a.geholt(name),
      notifyAdmins: (n) => a.mail(n.kind),
      log: {
        record: (e) => {
          this.vermerke = this.vermerke.then(() => this.vermerkt(e)).catch(leise('Kopie außer Haus nicht protokolliert', 'sicherung'));
        },
      },
      clock: () => a.jetzt().getTime(),
    });
  }

  /** Aus `sicherung.fertig` wird hier kein Fehler der Sicherung: Sie liegt fertig im Ordner. */
  override async backupCreated(name: string, m: BackupMetadata) {
    await super.backupCreated(name, m).catch(async (e: unknown) => {
      log.error('Kopie außer Haus nicht angestoßen', { name, fehler: (e as Error).message });
      await vermerkeFehlschlag({ art: artAusName(name), ort: 'ausser_haus', grund: 'fehler' });
    });
  }

  override notify() {
    return this.a.melde();
  }
  /** Nur die Hinweise zu den Kopien; liefert den Vorfall. */
  async meldeKopien(): Promise<string | null> {
    const vorfall = await super.notify();
    return vorfall && vorfallText(vorfall);
  }

  async staende(): Promise<JePaket<ExternStand>> {
    return jeder(await this.copies(), (je) => jeder(je, alsStand));
  }

  async schlankeAngaben(paket: string, name: string) {
    return alsSchlank(await this.metadata(paket, name));
  }

  async rueckmeldung(paket: string, name: string, e: unknown): Promise<ExternStand> {
    const stand = await this.report(paket, name, ausRueckmeldung(e));
    await this.vermerke;
    return alsStand(stand);
  }

  /** Ende eines Aufrufs von `sicherung.fertig`; `extern`: die Rückmeldung in der Antwort. */
  async antwort(paket: string, name: string, r: { ok: boolean; beginn: number; endgueltig: boolean; fehler?: string; extern?: unknown }) {
    await this.answered(paket, name, {
      ok: r.ok,
      began: r.beginn,
      final: r.endgueltig,
      ...(r.fehler ? { error: r.fehler } : {}),
      ...(r.extern === undefined ? {} : { report: ausRueckmeldung(r.extern) }),
    });
    await this.vermerke;
  }

  async aufgegeben(paket: string, name: string, fehler?: string | null) {
    await this.gaveUp(paket, name, fehler);
    await this.vermerke;
  }

  /** Das Zurückholen als Lauf der Sicherung; null, wenn es keins gab. */
  lauf(): Lauf | null {
    const r = this.currentFetch();
    if (!r) return null;
    const schritt =
      r.status !== 'running'
        ? 'Fertig'
        : r.bytes < r.total
          ? t('meldungen.sicherung.entfernt.schritt-holen')
          : t('meldungen.sicherung.pruefsumme-berechnen');
    return {
      art: 'holen',
      titel: t('meldungen.sicherung.entfernt.titel', { name: r.name }),
      status: LAUFSTATUS[r.status],
      schritt,
      bytes: r.bytes,
      gesamt: r.total,
      gestartet: r.started,
      ...(r.ended ? { beendet: r.ended } : {}),
      ...(r.error ? { fehler: meldungAusserHaus(r.error) } : {}),
      ...(r.status === 'done' ? { ergebnis: { name: r.name } } : {}),
    };
  }

  private async vermerkt({ action, actor, details = {} }: Ereignis) {
    const { name, package: paket } = details as { name: string; package: string };
    const von = actor;
    if (action === 'backup.offsite.failed') {
      const stand = (await this.staende())[name]?.[paket];
      log.warn('Kopie außer Haus fehlgeschlagen', { name, paket, grund: stand?.grund, endgueltig: !!stand?.endgueltig });
      // #1308: der Name des Pakets als Ziel – nicht seine Angabe zum Ziel und nicht sein Fehlertext (Adressen, Pfade).
      const ziel = (await this.packages()).find((p) => p.id === paket)?.name ?? paket;
      await vermerkeFehlschlag({ art: artAusName(name), ort: 'ausser_haus', ziel, grund: 'ziel' });
    }
    if (action === 'backup.offsite.copied') {
      const pruefung = wertZu<ExternPruefung>(PRUEFUNG, details.verified) ?? null;
      const geprueft = pruefung === 'pruefsumme' || pruefung === 'stichprobe';
      log.info(geprueft ? 'Kopie außer Haus geprüft' : 'Kopie außer Haus hochgeladen', { name, paket, pruefung });
    }
    if (action === 'backup.offsite.report_refused')
      log.warn('Kopie außer Haus: Rückmeldung des Pakets nicht übernommen', { name, paket, fehler: details.reason });
    if (action === 'backup.offsite.hidden') log.info('Sicherungen aus der Liste genommen (bleiben am Ziel)', { namen: details.names, von });
    if (action === 'backup.offsite.shown') log.info('Ausgeblendete Sicherung wieder in der Liste', { name, von });
    if (action === 'backup.offsite.fetch_started') log.info('Sicherung wird zurückgeholt', { name, paket, von });
    if (action === 'backup.offsite.fetched') log.info('Sicherung zurückgeholt', { name, paket, von, bytes: details.bytes });
    if (action === 'backup.offsite.fetch_failed')
      log.warn('Sicherung nicht zurückgeholt', { name, paket, von, fehler: this.lauf()?.fehler });
  }
}
