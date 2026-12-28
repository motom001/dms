/**
 * Register „Verknüpfungen“ (#2653): Die Mappe bringt je Gruppe (Mappentyp und Verweisfeld) nur die neuesten Einträge
 * und die Zahl mit; weitere holt die Oberfläche seitenweise. So bleibt eine Mappe mit Tausenden Verknüpfungen schnell.
 */
import { bezugsZiele, type Mappe, type MappenBezug } from '../../../shared/src/model';
import { VERKNUEPFUNGEN_JE_GRUPPE } from '../../../shared/src/verknuepfungen';
import type { Zugriff } from '../kern';
import type { Repo, Rueckverweis } from '../repo';
import type { ZugriffDienst } from '../zugriff';

/** Höchstens so viele Mappen je Abruf. */
const SEITE_MAX = 1000;
/** So viele Mappen nennt die Erklärung am gesperrten „Mappe löschen“; die übrigen stehen dort als Zahl. */
const SPERRE_MAX = 8;

/** Zahl der verweisenden Mappen je Mappentyp und Verweisfeld. */
export interface Verweiszahl {
  typId: string;
  feldKey: string;
  anzahl: number;
}

const neuesteZuerst = (a: Rueckverweis, b: Rueckverweis) =>
  (b.erstellt ?? '').localeCompare(a.erstellt ?? '') || a.quelleId.localeCompare(b.quelleId);

/** Je Gruppe die neuesten Einträge (neueste zuerst) und die Zahl aller. */
function gekuerzteVerweise(alle: Rueckverweis[]): { rueckverweise: Rueckverweis[]; verweiszahlen: Verweiszahl[] } {
  const gruppen = new Map<string, Verweiszahl>();
  const rueckverweise: Rueckverweis[] = [];
  for (const r of [...alle].sort(neuesteZuerst)) {
    const key = `${r.quelleTypId}|${r.feldKey}`;
    const g = gruppen.get(key) ?? { typId: r.quelleTypId, feldKey: r.feldKey, anzahl: 0 };
    gruppen.set(key, g);
    if (g.anzahl++ < VERKNUEPFUNGEN_JE_GRUPPE) rueckverweise.push(r);
  }
  return { rueckverweise, verweiszahlen: [...gruppen.values()] };
}

/** Verweisende Mappen einer Löschsperre: die ersten, dazu die Zahl der übrigen. */
function gekuerzteSperre<T extends { rueckverweise?: Rueckverweis[] }>(sperre: T): T & { weitereVerweise?: number } {
  const je = [...new Map((sperre.rueckverweise ?? []).map((r) => [r.quelleId, r])).values()];
  if (je.length <= SPERRE_MAX) return sperre;
  return { ...sperre, rueckverweise: je.slice(0, SPERRE_MAX), weitereVerweise: je.length - SPERRE_MAX };
}

/** Angaben einer Mappe für die Seite „Mappe“: gekürzte Verweise statt aller. */
export function mitGekuerztenVerweisen<T extends { rueckverweise: Rueckverweis[]; loeschbar: { rueckverweise?: Rueckverweis[] } }>(d: T) {
  return { ...d, ...gekuerzteVerweise(d.rueckverweise), loeschbar: gekuerzteSperre(d.loeschbar) };
}

/**
 * Eine Seite der Mappen, die über ein Feld auf `id` verweisen, die neuesten zuerst. Nur lesbare Mappen, auch in der
 * Zahl: Der Lesefilter steht in der Anfrage ans Repo. Mit Erwähnungen in formatierten Feldern (#1333).
 */
export async function verweisendeSeite(
  teile: { repo: Repo; rechte: Pick<ZugriffDienst, 'maskiereBezuege'> },
  q: { id: string; typId: string; feldKey: string; von?: unknown; anzahl?: unknown },
  z?: Zugriff,
): Promise<{ gesamt: number; mappen: Mappe[]; bezuege: Record<string, MappenBezug> }> {
  const typ = z?.typen?.get(q.typId) ?? (z?.paket ? undefined : (await teile.repo.listeTypen()).find((x) => x.id === q.typId));
  if (!typ?.felder.some((f) => f.key === q.feldKey && f.typ === 'referenz')) return { gesamt: 0, mappen: [], bezuege: {} };
  const r = await teile.repo.seite({
    klauseln: [{ typen: [typ.id], filter: [{ art: 'feld', key: q.feldKey, feldart: 'referenz', op: 'zeigtAuf', a: [q.id] }] }],
    sortierung: { art: 'erstellt', absteigend: true },
    lesen: z?.lesen ?? null,
    von: Math.max(0, Math.floor(Number(q.von) || 0)),
    anzahl: Math.min(SEITE_MAX, Math.max(1, Math.floor(Number(q.anzahl) || SEITE_MAX))),
  });
  const ziele = r.mappen.flatMap((m) => bezugsZiele(typ, m.werte));
  return { gesamt: r.gesamt, mappen: r.mappen, bezuege: await teile.rechte.maskiereBezuege(z, await teile.repo.bezuege(ziele)) };
}
