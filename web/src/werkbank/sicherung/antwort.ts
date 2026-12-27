import type { BackupAnswer, BackupApi, BackupEntry, BackupRun, BackupRestoreRun, BackupPlan } from '@basis-app/workbench';
import {
  betriebApi,
  type SicherungEintrag,
  type SicherungsLauf,
  type SicherungsPlan,
  type SicherungStand,
  type WhLauf,
} from '../../api/betrieb';
import type { SicherungsMeta } from '../../api/einrichtung';
import { t } from '../../sprache';
import { frischSichern } from '../../verwaltungsmodus';

/**
 * What Ablago's server answers about backups, as the backup page of `@basis-app/workbench` reads it, and the page's calls
 * on Ablago's routes with their German names (#2565).
 */
const wort = (text: string) => ({ key: text, text });

const ART = { manuell: 'manual', automatisch: 'automatic', 'vor-wiederherstellung': 'before-restore' } as const;
const LAUF = { laeuft: 'running', fertig: 'done', fehler: 'failed', neustart: 'running' } as const;
const AMPEL = { gruen: 'green', gelb: 'yellow', rot: 'red' } as const;
const SCHRITT = { offen: 'open', laeuft: 'running', ok: 'ok', fehler: 'failed', hinweis: 'note', ausgelassen: 'skipped' } as const;

const alsMetadaten = (m: SicherungsMeta): NonNullable<BackupEntry['metadata']> => ({
  file: m.datei,
  versions: { ablago: m.umgebung.dms },
  kind: ART[m.art],
  startedBy: m.ausgeloestVon,
  start: m.beginn,
  end: m.ende,
  durationSeconds: m.dauerSekunden,
  sources: [],
  sizes: { sourcesBytes: m.groessen.datenbankBytes + m.groessen.dateienBytes, archiveBytes: m.groessen.sicherungBytes },
  encryption: { method: m.verschluesselung.verfahren, fingerprint: m.verschluesselung.fingerabdruck },
  sha256: m.sha256,
  ...(m.wozu ? { reason: m.wozu } : {}),
  ...(m.nachgeholt ? { caughtUp: true } : {}),
});

const alsEintrag = (x: SicherungEintrag): BackupEntry => ({
  name: x.name,
  metadata: x.meta && alsMetadaten(x.meta),
  bytes: x.bytes,
  fingerprint: (x.meta ?? x.schlank)?.verschluesselung.fingerabdruck ?? null,
  ...(x.schlank ? { start: x.schlank.beginn } : {}),
  ...(x.pruefung ? { check: { ...x.pruefung, at: x.pruefung.am, checksum: x.pruefung.ok ? 'ok' : 'changed', decrypt: 'skipped' } } : {}),
  ...(x.probe ? { test: { at: x.probe.am, ok: x.probe.ok, info: x.probe.info } } : {}),
});

/** Zurückgeholte Sicherungen (#976) melden ihr Ende wie eine neue; geprüft wird in der Zeile. */
const alsLauf = (l: SicherungsLauf): BackupRun => {
  const ergebnis = l.art === 'sicherung' ? (l.ergebnis as SicherungsMeta | undefined) : undefined;
  return {
    kind: l.art === 'sicherung' || l.art === 'holen' ? 'backup' : 'check',
    title: wort(l.titel),
    status: LAUF[l.status],
    step: wort(l.schritt),
    bytes: l.bytes,
    total: l.gesamt,
    started: l.gestartet,
    ...(l.beendet ? { ended: l.beendet } : {}),
    ...(l.fehler ? { error: wort(l.fehler) } : {}),
    ...(ergebnis?.beginn ? { result: alsMetadaten(ergebnis) } : {}),
  };
};

const alsProbe = (l: WhLauf): BackupRestoreRun => ({
  kind: l.art === 'probe' ? 'test' : 'restore',
  backup: l.sicherung,
  by: l.von,
  status: LAUF[l.status],
  // Die Schritte tragen schon den Namen, den der Server ihnen gibt (`sicherungsTexte`).
  steps: l.schritte.map((s) => ({
    name: s.name as BackupRestoreRun['steps'][number]['name'],
    status: SCHRITT[s.status],
    ...(s.info ? { info: wort(s.info) } : {}),
  })),
  bytes: l.bytes,
  total: l.gesamt,
  started: l.gestartet,
  ...(l.beendet ? { ended: l.beendet } : {}),
  // #1383: Alle Schritte erledigt, nur das Ergebnis ließ sich nicht speichern – das eigens sagen.
  ...(l.ergebnisNichtGespeichert
    ? { error: wort(t('werkbank.sicherung.probe-ergebnis-nicht-gespeichert', { fehler: l.fehler ?? '' })) }
    : {}),
});

const alsPlan = (p: SicherungsPlan): BackupPlan => ({
  active: p.aktiv,
  time: p.uhrzeit,
  frequency: p.haeufigkeit === 'taeglich' ? 'daily' : 'weekly',
  weekday: p.wochentag,
  retention: { daily: p.aufbewahrung.taeglich, weekly: p.aufbewahrung.woechentlich, monthly: p.aufbewahrung.monatlich },
  minimumFreeGB: p.mindestFreiGB,
  activeSince: p.aktivSeit,
  keepOnlyNewest: !!p.nurNeueste,
});

export const ausPlan = (p: BackupPlan): SicherungsPlan => ({
  aktiv: p.active,
  uhrzeit: p.time,
  haeufigkeit: p.frequency === 'daily' ? 'taeglich' : 'woechentlich',
  wochentag: p.weekday,
  aufbewahrung: { taeglich: p.retention.daily, woechentlich: p.retention.weekly, monatlich: p.retention.monthly },
  mindestFreiGB: p.minimumFreeGB,
  aktivSeit: p.activeSince,
  nurNeueste: p.keepOnlyNewest,
});

export function alsAntwort(s: SicherungStand): BackupAnswer {
  const { zustand: z, speicher: sp } = s;
  const probe = z.probe?.plan;
  const testPlan = { active: !!probe?.aktiv, weekday: probe?.wochentag ?? 7, time: probe?.uhrzeit ?? '' };
  return {
    run: s.lauf && alsLauf(s.lauf),
    restore: s.probe ? alsProbe(s.probe) : null,
    list: s.liste.map(alsEintrag),
    plan: alsPlan(s.plan),
    testPlan,
    storage: {
      sources: { files: sp.dateienBytes, database: sp.datenbankBytes },
      sourcesBytes: sp.dateienBytes + sp.datenbankBytes,
      backupsBytes: sp.sicherungenBytes,
      count: sp.anzahl,
      free: sp.frei,
      total: sp.gesamt,
      projection: { count: sp.hochrechnung.stueck, bytes: sp.hochrechnung.bytes },
      minimumBytes: sp.mindestBytes,
      low: sp.knapp,
    },
    status: {
      last: z.letzte && { name: z.letzte.name, end: z.letzte.ende, kind: ART[z.letzte.art as keyof typeof ART] },
      failure: z.fehler && { at: z.fehler.am, kind: ART[z.fehler.art as keyof typeof ART], reason: wort(z.fehler.grund) },
      tooOld: z.zuAlt,
      planActive: z.planAktiv,
      key: z.schluessel,
      fingerprint: z.fingerabdruck ?? null,
      emergencySheet: z.notfallblatt.aktuell,
      location: { folder: z.ort.ordner, sameDisk: z.ort.gleichePlatte, sources: [] },
      test: {
        light: z.probe?.ampel ? AMPEL[z.probe.ampel] : null,
        last: z.probe?.letzte ? { ...z.probe.letzte, at: z.probe.letzte.am } : null,
        plan: testPlan,
      },
      keepOnlyNewest: {
        set: !!z.nurNeueste?.gesetzt,
        possible: !!z.nurNeueste?.moeglich,
        effective: !!z.nurNeueste?.wirksam,
      },
    },
  };
}

/** Wiederherstellen geht über Ablagos eigenen Assistenten; diese Aufrufe stellt die Seite dann nicht. */
const nurImAssistenten = () => Promise.reject(new Error('restore runs in WiederherstellungsAssistent'));

export const sicherungApi: BackupApi = {
  fileUrl: betriebApi.sicherungDateiUrl,
  // Heikle Handlung (#975): fragt selbst nach der frischen Anmeldung; abgebrochen lädt nichts.
  mayDownload: () => frischSichern(),
  load: () => betriebApi.sicherung().then(alsAntwort),
  run: () => betriebApi.sicherungLauf().then((l) => l && alsLauf(l)),
  now: (wozu) => betriebApi.sicherungJetzt(wozu).then(alsLauf),
  check: (name) => betriebApi.sicherungPruefen(name).then(alsLauf),
  // Nacheinander (#1169): Was scheitert, bleibt gewählt und steht mit Grund über der Liste.
  remove: async (names) => {
    const deleted: string[] = [];
    const failed: Array<{ name: string; error: { key: string; text: string } }> = [];
    for (const name of names) {
      try {
        await betriebApi.sicherungLoeschen(name);
        deleted.push(name);
      } catch (e) {
        failed.push({ name, error: wort((e as Error).message) });
      }
    }
    return { deleted, failed };
  },
  setReason: (name, wozu) => betriebApi.sicherungWozu(name, wozu).then((x) => ({ reason: x.wozu })),
  savePlan: (p) => betriebApi.sicherungPlan(ausPlan(p)).then(alsPlan),
  saveTestPlan: async (p) => {
    await betriebApi.probePlan({ aktiv: p.active, wochentag: p.weekday, uhrzeit: p.time });
    return p;
  },
  startTest: (name) => betriebApi.probeStarten(name).then(alsProbe),
  test: () => betriebApi.probeLauf().then((l) => l && alsProbe(l)),
  compare: nurImAssistenten,
  checkKey: nurImAssistenten,
  restore: nurImAssistenten,
  restoreRun: nurImAssistenten,
};
