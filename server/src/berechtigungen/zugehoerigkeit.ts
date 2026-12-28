/** Zugehörigkeit zwischen Mappentypen für das WebDAV-Laufwerk (#2576): reine Hilfen ohne Datenbank. */
import { mitGegenseite } from '../../../shared/src/gegenseite';
import type { Mappentyp } from '../../../shared/src/model';
import { verweisartVon } from '../../../shared/src/baum';
import { jedeMappe, zieleVon } from '../../../shared/src/verweisziele';
import { teilKennungen } from '../../../shared/src/zusammengesetzt';

/**
 * Alle Felder „gehört zu“ und die Typen, deren Mappen sich im Kreis gehören können (A gehört zu B, B zu A – oder ein Typ
 * zu sich selbst). Nur bei ihnen sucht die Datenbank nach Kreisen.
 */
export function zugehoerigkeitenVon(typen: ReadonlyMap<string, Mappentyp>) {
  const felder: Array<{ typId: string; feldKey: string }> = [];
  const ziele = new Map<string, string[]>();
  for (const typ of typen.values())
    for (const f of typ.felder) {
      if (f.typ !== 'referenz' || verweisartVon(typ, f.key) !== 'zugehoerigkeit') continue;
      felder.push({ typId: typ.id, feldKey: f.key });
      ziele.set(typ.id, [...(ziele.get(typ.id) ?? []), ...(jedeMappe(f) ? typen.keys() : zieleVon(f))]);
    }
  const kreise = [...ziele.keys()].filter((id) => {
    const gesehen = new Set(ziele.get(id));
    for (const x of gesehen) for (const y of ziele.get(x) ?? []) gesehen.add(y);
    return gesehen.has(id);
  });
  return { felder, kreise };
}

/** Nennt der Titel dieses Typs das Feld – selbst oder über ein zusammengesetztes Feld? */
export function titelNennt(typ: Mappentyp | undefined, feldKey: string): boolean {
  if (!typ) return false;
  // Ohne eigene Vorlage bildet Ablago den Titel selbst: dann lieber einmal zu viel rechnen.
  if (!typ.titelVorlage) return true;
  const genannt = mitGegenseite(typ, teilKennungen(typ.titelVorlage));
  return (
    genannt.includes(feldKey) ||
    typ.felder.some((f) => f.typ === 'zusammengesetzt' && genannt.includes(f.key) && teilKennungen(f.vorlage).includes(feldKey))
  );
}
