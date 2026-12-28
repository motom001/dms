import {
  FAEHIGKEIT_MIT_ZUSTIMMUNG,
  FAEHIGKEIT_PAKET,
  PAKET_ORGANISATION,
  TECHNIK_HELFER,
  TECHNIK_IMMER,
  type Faehigkeit,
  type Nutzung,
} from '../../../shared/src/einrichtungsplan';
import { erlaubt, type PaketeGrenze } from '../../../shared/src/darf';
import { REGION_STANDARD } from '../../../shared/src/region';
import {
  regionspaketId,
  vorausgewaehlt,
  type AblaufEingabe,
  type AblaufInstallation,
  type AblaufPlan,
  type Katalog,
  type KatalogStufe,
} from '../../../shared/src/pakete';
import type { PaketVorschau } from '../api/pakete';
import { kurzfassung } from '../werkbank/paket-ablauf/schritte';

/**
 * Pakete der Einrichtung (#1566, #2635): nur die Technik – was jede Ablage braucht, das Regionspaket, die Fragen zum
 * Kennenlernen und die gewählten Fähigkeiten. Pakete mit Mappentypen (außer Basis) kommen erst aus dem Kennenlernen.
 * Geplant und installiert wird mit „Jetzt einrichten“, nur aus dem offiziellen, signierten Katalog und nie über die Antwort
 * auf „Welche Pakete darf Ablago nutzen?“ hinaus.
 */

/**
 * Regionspaket (#2333, #2446) – Regionen, Feiertage, Hinweise auf Werbung: „Region Deutschland“ bei deutscher Sprache, in
 * anderen Ländern immer das des Landes, wenn es der Katalog kennt.
 */
const regionspakete = (kennung: string, land: string = REGION_STANDARD.land): string[] =>
  land !== REGION_STANDARD.land || kennung.split('-')[0] === 'de' ? [regionspaketId(land)] : [];

/** Fragen zum Kennenlernen (#2521) je Nutzung: die des Landes, sonst die für jedes Land (#2677). */
const kennenlernPakete = (nutzung: Nutzung | null, land: string = REGION_STANDARD.land, katalog: ReadonlyArray<{ id: string }>): string[] =>
  (nutzung === 'beides' ? ['privat', 'beruflich'] : nutzung ? [nutzung] : []).map((n) => {
    const eigenes = `kennenlernen_${n}_${land.toLowerCase()}`;
    return katalog.some((p) => p.id === eigenes) ? eigenes : `kennenlernen_${n}_welt`;
  });

/** Alles, was die Einrichtung von selbst mitbringt; was der Katalog nicht kennt, fällt beim Planen weg. */
export const technischePakete = (o: {
  nutzung: Nutzung | null;
  sprache: string;
  land?: string;
  darf: PaketeGrenze;
  faehigkeiten: readonly Faehigkeit[];
  katalog: ReadonlyArray<{ id: string }>;
}): string[] => [
  PAKET_ORGANISATION,
  ...regionspakete(o.sprache, o.land),
  ...kennenlernPakete(o.nutzung, o.land, o.katalog),
  ...TECHNIK_IMMER,
  ...(erlaubt(o.darf, 'lokal') ? TECHNIK_HELFER : []),
  ...o.faehigkeiten.map((f) => FAEHIGKEIT_PAKET[f]),
];

type Plan = AblaufPlan<PaketVorschau>;
export interface NichtDabei {
  name: string;
  grund: string;
}

/**
 * Warum ein Paket des Plans nicht ohne Rückfrage geht, in Worten; leer = es geht. Was etwas aus Ablago hinauslässt, braucht
 * die Zustimmung am Schalter (`zugestimmt`) – alle anderen dürfen kein heikles Recht mitbringen.
 */
function hindernis(p: Plan['pakete'][number], zugestimmt: readonly string[]): string {
  if (p.vorschau.probleme.length) return p.vorschau.probleme[0];
  if (zugestimmt.includes(p.id)) return '';
  return kurzfassung(p.vorschau.laeufer?.rechte ?? []).heikel[0] ?? '';
}

/** Plan für die Technik: Was nicht ohne Rückfrage geht, fällt mit Grund weg, samt dem, was es braucht. */
export async function planeTechnik(
  planen: (e: AblaufEingabe) => Promise<Plan>,
  k: Katalog,
  ids: readonly string[],
  faehigkeiten: readonly Faehigkeit[],
): Promise<{ plan: Plan | null; nicht: NichtDabei[] }> {
  const zugestimmt = faehigkeiten.includes(FAEHIGKEIT_MIT_ZUSTIMMUNG) ? [FAEHIGKEIT_PAKET[FAEHIGKEIT_MIT_ZUSTIMMUNG]] : [];
  const nicht: NichtDabei[] = [];
  let rest = ids.filter((id) => k.pakete.some((p) => p.id === id));
  while (rest.length) {
    const plan = await planen({ pakete: rest });
    const zuviel = plan.pakete.filter((p) => hindernis(p, zugestimmt));
    if (!zuviel.length) return { plan, nicht };
    const weg = new Set(zuviel.flatMap((p) => [p.id, ...p.fuer]));
    nicht.push(...zuviel.map((p) => ({ name: p.name, grund: hindernis(p, zugestimmt) })));
    const vorher = rest.length;
    rest = rest.filter((id) => !weg.has(id));
    if (rest.length === vorher) break;
  }
  return { plan: null, nicht };
}

/** Antworten zum Plan: Die Rechte gelten mit der Grenze als erteilt (#1997), Automatisierungen wie vom Paket vorgesehen (#1082). */
export const technikEingabe = (plan: Plan): AblaufInstallation => ({
  pakete: plan.pakete.filter((p) => p.gewaehlt).map((p) => p.id),
  namen: {},
  sichtNamen: {},
  beispiele: [],
  einstellungen: {},
  spaeter: plan.pakete.filter((p) => p.einstellungen.length).map((p) => p.id),
  automatisierungen: Object.fromEntries(
    plan.pakete.map((p) => [p.id, vorausgewaehlt((p.vorschau.automatisierungen ?? []).filter((a) => a.neu))]),
  ),
  rechteStand: plan.rechte.stand,
  rechteMitGrenze: true,
  einrichtung: 'ablago',
});

/** Für „Selbst auswählen“: Pakete, die die Antwort nicht erlaubt, mit dem Grund (ausgegraut in der Auswahl). */
export function gesperrteAus(stufen: readonly KatalogStufe[]): Record<string, string> {
  return Object.fromEntries(stufen.filter((x) => !x.erlaubt).map((x) => [x.id, x.grund ?? '']));
}

/** Der erste Satz einer Beschreibung. */
export function ersterSatz(text: string): string {
  const t = text.trim();
  const ende = t.search(/[.!?](\s|$)/);
  return ende < 0 ? t : t.slice(0, ende + 1);
}
