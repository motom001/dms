/**
 * Vorschläge in die verknüpfte Mappe (#1717, shared/src/uebernahme.ts): Vorschau für das Formular. Die Oberfläche
 * schickt die Werte, wie sie im Formular stehen; der Server holt das Ziel mit den Rechten der Person und sagt, was sich
 * dort ändern würde, welche Prüffelder nicht passen und ob ein neueres Papier desselben Typs auf dasselbe Ziel zeigt.
 * Geändert wird hier nichts – das tut die Oberfläche beim Speichern mit dem, was die Person anhakt (normales Ändern,
 * mit ihren Rechten am Ziel).
 */
import type { Feld, Mappe, Mappentyp } from '../../../shared/src/model';
import { enthaeltId, ersteId } from '../../../shared/src/folgtaus';
import { zielAbgleich, type UebernahmeVorschau } from '../../../shared/src/uebernahme';
export type { UebernahmeVorschau } from '../../../shared/src/uebernahme';
import { Fachfehler } from '../grundlagen/fehler';
import type { Zugriff } from '../kern';
import { istUuid, type Repo } from '../repo';
import { t } from '../sprache/sprache';

interface Abh {
  repo: Repo;
  quelle: (f: Feld, id: string, z?: Zugriff) => Promise<{ mappe: Mappe; typ: Mappentyp } | null>;
  lesbare: (z: Zugriff | undefined, ids: string[]) => Promise<Set<string>>;
}

const LEER: UebernahmeVorschau = { ziel: null, aenderungen: [], pruefungen: [] };

export async function uebernahmeVorschau(d: Abh, e: unknown, z?: Zugriff): Promise<UebernahmeVorschau> {
  const x = (e ?? {}) as { typId?: unknown; feldKey?: unknown; werte?: unknown; mappe?: unknown };
  const typ = istUuid(x.typId) ? await d.repo.holeTyp(x.typId) : undefined;
  if (!typ || (z && !z.admin && z.typen && !z.typen.has(typ.id))) throw new Fachfehler(422, t('meldungen.dienst.unbekannter-mappentyp'));
  const f = typ.felder.find((y) => y.key === x.feldKey && y.typ === 'referenz' && y.uebernehmen);
  const werte = x.werte && typeof x.werte === 'object' && !Array.isArray(x.werte) ? (x.werte as Record<string, unknown>) : {};
  const id = f ? ersteId(werte[f.key]) : '';
  const q = f && id ? await d.quelle(f, id, z) : null;
  if (!f || !q) return LEER;
  const ziel = { id: q.mappe.id, titel: q.mappe.titel ?? '', typId: q.mappe.typId };
  const eigene = typeof x.mappe === 'string' ? x.mappe : '';
  const neuere = await neueresPapier(d, { typ, f, zielId: ziel.id, eigene, datum: werte[f.uebernehmen!.datum ?? ''] }, z);
  if (neuere) return { ziel, aenderungen: [], pruefungen: [], neuere };
  return { ziel, ...zielAbgleich(f.uebernehmen!, werte, q.mappe.werte) };
}

/**
 * Nur das jüngste Papier zählt: eine andere lesbare Mappe dieses Typs, die über dasselbe Feld auf das Ziel zeigt und ein
 * neueres Datum hat – oder überhaupt ein Datum, wenn diese Mappe keins hat. Ohne Datumsfeld am Verweis: null.
 */
async function neueresPapier(
  d: Abh,
  o: { typ: Mappentyp; f: Feld; zielId: string; eigene: string; datum: unknown },
  z?: Zugriff,
): Promise<UebernahmeVorschau['neuere'] | null> {
  const feld = o.f.uebernehmen?.datum;
  if (!feld) return null;
  const mein = typeof o.datum === 'string' ? o.datum : '';
  const ids = (await d.repo.quellenVon([o.zielId])).filter((y) => y !== o.eigene);
  const andere = (await d.repo.holeMappen(ids)).filter((m) => m.typId === o.typ.id && enthaeltId(m.werte[o.f.key], o.zielId));
  const lesbar = await d.lesbare(
    z,
    andere.map((m) => m.id),
  );
  const juenger = andere
    .filter((m) => lesbar.has(m.id) && typeof m.werte[feld] === 'string' && (m.werte[feld] as string) > mein)
    .sort((a, b) => String(b.werte[feld]).localeCompare(String(a.werte[feld])))[0];
  return juenger ? { id: juenger.id, titel: juenger.titel ?? '', datum: juenger.werte[feld] as string } : null;
}
