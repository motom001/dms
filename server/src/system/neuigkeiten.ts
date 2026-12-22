/**
 * „Neu seit Version X“ (#2384): welche Release-Notizen seit der vorigen Version dazugekommen sind, und der Verlauf der
 * Updates aus dem Nachweis-Journal (#1053). Die Notizen liegen Ablago bei, nichts wird im Netz abgefragt.
 *
 * Ausgangspunkt ist die Einstellung `neuigkeiten_seit`: Beim ersten Start nach einem Update steht dort die Version von
 * vorher. Kommt noch ein Update, bevor jemand den Hinweis ausgeblendet hat, bleibt sie stehen – so fehlt nichts.
 * „Ausblenden“ löscht sie; die Liste im Systemzustand zeigt danach weiter, was das letzte Update gebracht hat.
 */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fasseZusammen,
  PAKET_AKTIONEN,
  type NeuigkeitenHinweis,
  type NeuigkeitenStand,
  type UpdateEintrag,
} from '../../../shared/src/neuigkeiten';
import type { Einstellungen } from '../einstellungen/einstellungen';
import type { JournalEintrag, Nachweisjournal } from '../protokoll/nachweisjournal';
import { releaseVersion, vergleicheVersion } from './system';

const SEIT = 'neuigkeiten_seit';
/** So viele Zeilen zeigt der Verlauf. */
const VERLAUF_ZEILEN = 100;

const istRelease = (v: string) => /^\d+\.\d+\.\d+$/.test(v);

/** Ordner mit den Release-Notizen: im Image und in den Programmen `server/releases`, in der Entwicklung `docs/releases`. */
function notizenOrdner(): string | null {
  const hier = dirname(fileURLToPath(import.meta.url));
  const kandidaten = [
    join(hier, '..', 'releases'),
    join(hier, '..', '..', 'releases'),
    join(hier, '..', '..', 'docs', 'releases'),
    join(hier, '..', '..', '..', 'docs', 'releases'),
  ];
  return kandidaten.find((k) => existsSync(k)) ?? null;
}

/** Notizen aller Versionen nach `seit` bis einschließlich `bis`, neueste zuerst; ohne `seit` nur die von `bis`. */
export async function notizenSeit(seit: string | null, bis: string, ordner = notizenOrdner()) {
  if (!ordner) return [];
  const versionen = (await readdir(ordner))
    .map((n) => /^v(\d+\.\d+\.\d+)\.md$/.exec(n)?.[1])
    .filter((v): v is string => !!v)
    .filter((v) => (seit ? vergleicheVersion(v, seit) > 0 && vergleicheVersion(v, bis) <= 0 : v === bis))
    .sort((a, b) => vergleicheVersion(b, a));
  return Promise.all(versionen.map(async (version) => ({ version, notizen: await readFile(join(ordner, `v${version}.md`), 'utf8') })));
}

/**
 * Nach einem Update merken, ab wann gezählt wird. `alt` ist die Version vom letzten Start. Ein anderer Stand derselben
 * Version (`:main`) und eine Entwicklungsumgebung ohne Nummer zählen nicht.
 */
export async function merkeNeuigkeiten(einst: Einstellungen, alt: string, version: string): Promise<void> {
  const [von, nach] = [releaseVersion(alt), releaseVersion(version)];
  if (!istRelease(von) || !istRelease(nach) || vergleicheVersion(nach, von) <= 0) return;
  if (typeof (await einst.lies(SEIT)) === 'string') return;
  await einst.schreibe(SEIT, von);
}

export const neuigkeitenGelesen = (einst: Einstellungen): Promise<void> => einst.schreibe(SEIT, null);

async function offenSeit(einst: Einstellungen | undefined): Promise<string | null> {
  const w = await einst?.lies(SEIT);
  return typeof w === 'string' && istRelease(w) ? w : null;
}

/** Für die Übersicht: `null`, wenn es nichts Neues gibt oder der Hinweis ausgeblendet ist. */
export async function neuigkeitenHinweis(
  einst: Einstellungen | undefined,
  version: string,
  ordner?: string,
): Promise<NeuigkeitenHinweis | null> {
  const seit = await offenSeit(einst);
  if (!seit) return null;
  const releases = await notizenSeit(seit, releaseVersion(version), ordner);
  const abschnitte = fasseZusammen(releases);
  if (!abschnitte.length) return null;
  return { seit, versionen: releases.length, neu: abschnitte.find((a) => a.art === 'neu')?.punkte.length ?? 0 };
}

const text = (w: unknown) => (typeof w === 'string' ? w : null);

/** Eintrag des Journals als Zeile im Verlauf – ohne die Person, die steht im Nachweis. */
function zeile(e: JournalEintrag, namen: Map<string, string>): UpdateEintrag {
  if (e.art === 'betrieb.update')
    return { zeit: e.zeit, paket: null, name: null, aktion: 'aktualisiert', von: text(e.daten.von), nach: text(e.daten.nach) };
  const paket = text(e.daten.paket) ?? '?';
  const aktion = text(e.daten.aktion) ?? '';
  const version = text(e.daten.version);
  return {
    zeit: e.zeit,
    paket,
    name: namen.get(paket) ?? null,
    aktion,
    ...(aktion === 'entfernt' ? { von: version, nach: null } : { von: text(e.daten.vorher), nach: version }),
  };
}

/** Alles für den Systemzustand. `namen`: Namen der installierten Pakete je Kennung. */
export async function neuigkeitenStand(q: {
  einst: Einstellungen | undefined;
  journal: Nachweisjournal | null;
  namen: Map<string, string>;
  version: string;
  datei: string | null;
  ordner?: string;
}): Promise<NeuigkeitenStand> {
  const bis = releaseVersion(q.version);
  const offen = await offenSeit(q.einst);
  const verlauf = ((await q.journal?.letzte(['betrieb.update', 'betrieb.paket'], VERLAUF_ZEILEN)) ?? [])
    .map((e) => zeile(e, q.namen))
    .filter((e) => !e.paket || PAKET_AKTIONEN.includes(e.aktion));
  const seit = offen ?? (await letztesUpdateVon(q.journal, bis));
  const releases = await notizenSeit(seit, bis, q.ordner);
  return {
    version: q.version,
    seit,
    offen: !!offen,
    versionen: releases.map((r) => r.version),
    abschnitte: fasseZusammen(releases),
    verlauf,
    datei: q.datei,
  };
}

/** Von welcher Version das letzte Update auf eine neue Nummer kam (Wechsel zwischen Ständen von `:main` zählen nicht). */
async function letztesUpdateVon(journal: Nachweisjournal | null, bis: string): Promise<string | null> {
  const updates = (await journal?.letzte(['betrieb.update'], VERLAUF_ZEILEN)) ?? [];
  const von = updates.map((e) => releaseVersion(text(e.daten.von) ?? '')).find((v) => istRelease(v) && vergleicheVersion(v, bis) < 0);
  return von ?? null;
}
