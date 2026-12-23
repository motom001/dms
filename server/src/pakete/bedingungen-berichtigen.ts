/**
 * Bedingungen vorhandener Ansichten berichtigen (#2386): Pakete lieferten etwa „Wichtig ist gleich true“ für ein
 * Ja/Nein-Feld. So eine Bedingung wirkt nicht. Beim Start schreibt Ablago um, was eindeutig ist
 * (`berichtigteBedingung`); alles andere bleibt und steht in der Werkbank mit Lösungsweg.
 */
import { berichtigteBedingungen, typenDerSicht } from '../../../shared/src/sichten';
import type { Kern } from '../kern';
import { merkeSichtAenderung, sichtPruefwert, standNachUmbau, type SichtAenderungen } from './sichtstand';

/** Namen der berichtigten Ansichten. Der Stand der Pakete (#1125) zieht mit: Die Ansicht gilt weiter als unverändert. */
export function berichtigeSichtBedingungen(kern: Kern): Promise<string[]> {
  return kern.inTransaktion(async () => {
    const { repo } = kern;
    const typen = await repo.listeTypen();
    const ids = typen.map((x) => x.id);
    const namen: string[] = [];
    const geaendert: SichtAenderungen = new Map();
    for (const s of await repo.listeSichten()) {
      const eigene = typenDerSicht(s, ids).flatMap((id) => typen.find((x) => x.id === id) ?? []);
      const bedingungen = berichtigteBedingungen(s.bedingungen, eigene);
      if (bedingungen.every((b, i) => b === s.bedingungen[i])) continue;
      const neu = await repo.aendereSicht(s.id, { ...s, bedingungen });
      merkeSichtAenderung(geaendert, s.id, sichtPruefwert(s), sichtPruefwert(neu));
      namen.push(s.name);
    }
    if (!namen.length) return namen;
    for (const p of await repo.listePakete()) {
      const q = structuredClone(p);
      if (standNachUmbau(q, geaendert)) await repo.speicherePaket(q);
    }
    return namen;
  });
}
