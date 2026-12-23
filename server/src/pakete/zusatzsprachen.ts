/**
 * Zusatzsprachen der Texterkennung je nach „Was Ablago darf“ (#2382): Bei „Alles erledigen, ich prüfe danach“ installiert
 * Ablago eine Sprache selbst, sobald genug Dokumente in ihr da sind – aber nur beim Abruf der Kataloge, den jemand
 * ausgelöst hat (nie eine eigene Verbindung ins Netz), nur aus dem offiziellen, signierten Katalog und nur ohne Rechte
 * und Netz. Was jemand entfernt, bleibt weg: Ablago merkt es sich und bietet es auch nicht mehr an.
 */
import { gleicheRechte, hatNetz, SPRACHE_VON_SELBST_AB, zusatzsprache, type PaketCode } from '../../../shared/src/pakete';
import type { Einstellungen } from '../einstellungen/einstellungen';

/** Paket, dessen Zusatzsprachen Ablago selbst installieren darf. */
export const TEXTERKENNUNG = 'texterkennung';
/** Einstellung mit den Ids der entfernten Zusatzsprachen. */
const ENTFERNT_EINSTELLUNG = 'zusatzsprachen_entfernt';

export async function entfernteSprachen(einst: Einstellungen | undefined): Promise<string[]> {
  const v = await einst?.lies(ENTFERNT_EINSTELLUNG);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** Beim Entfernen eines Pakets: Eine Zusatzsprache nicht wieder anbieten. */
export async function merkeEntfernteSprache(einst: Einstellungen | undefined, id: string): Promise<void> {
  if (!zusatzsprache(id)) return;
  const bisher = await entfernteSprachen(einst);
  if (!bisher.includes(id)) await einst?.schreibe(ENTFERNT_EINSTELLUNG, [...bisher, id]);
}

/** Zahl der Dokumente, wenn eine Ergänzung der Texterkennung von selbst kommen darf; sonst 0. */
export function dokumenteFuer(id: string, erkannt: Record<string, number>, entfernt: string[]): number {
  const n = erkannt[zusatzsprache(id) ?? ''] ?? 0;
  return n >= SPRACHE_VON_SELBST_AB && !entfernt.includes(id) ? n : 0;
}

const OHNE_RECHTE: PaketCode = {
  sprache: 'c',
  ereignisse: [],
  rechte: { lesen: [], schreiben: [], dokumente: 'keine' },
  netz: [],
};

/** Bringt das Paket nur Sprachdaten? Rechte, Netz, Ereignisse oder Inhalte bestätigt immer ein Mensch. */
export function nurSprachdaten(p: { code: { info: PaketCode } | null; typen: unknown[]; sichten: unknown[] }): boolean {
  const c = p.code?.info;
  return !!c && gleicheRechte(c, OHNE_RECHTE) && !hatNetz(c) && !c.ereignisse.length && !p.typen.length && !p.sichten.length;
}
