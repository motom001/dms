/**
 * Land einer Mappe (#2641): Ist zu ihrem Mappentyp der Teil eines anderen Landes installiert, etwa „Fahrzeuge Österreich“,
 * kann sie sagen, zu welchem Land sie gehört. Ohne Angabe gilt das Land der Ablage. Hinweise aus einem Länderteil
 * zeigt Ablago nur an Mappen seiner Länder. Seine Auswahlwerte stehen sonst in einer eigenen Gruppe: Gesperrt ist nie
 * etwas, und Erkennung und Suche kennen immer alle.
 */
import type { Feld, Laenderteil, Mappentyp, TypLaender } from './model';
import { istLaenderteil, type InstalliertesPaket } from './pakete';

/** Die installierten Länderteile je Mappentyp (Id). */
export function laenderJeTyp(pakete: readonly InstalliertesPaket[], ablage: string): Map<string, TypLaender> {
  const aus = new Map<string, TypLaender>();
  for (const p of pakete.filter((x) => x.typzusaetze?.length && istLaenderteil({ ...x, code: !!x.laeufer }))) {
    const haupt = pakete.find((x) => x.id === p.ergaenzt?.paket);
    for (const z of p.typzusaetze ?? []) {
      const schluessel = z.typ.split(':')[1];
      const typId = haupt?.typen[schluessel];
      if (!typId) continue;
      const eigene = haupt.typGrund?.[schluessel]?.felder;
      const felder = (z.felder ?? []).map((f) => {
        const hilfen = Object.entries(f.beschriftungen ?? {}).flatMap(([spr, b]) => (b.hilfe ? [[spr, b.hilfe]] : []));
        // Bringt das Paket den Wert selbst mit, gilt er in jedem Land.
        const optionen = f.optionen?.filter((o) => !eigene?.[f.key]?.optionen?.includes(o));
        return [f.key, { hilfe: f.hilfe, hilfen: Object.fromEntries(hilfen) as Record<string, string>, optionen }] as const;
      });
      const da = aus.get(typId) ?? { ablage, teile: [] };
      da.teile.push({ laender: p.laender ?? [], felder: Object.fromEntries(felder) });
      aus.set(typId, da);
    }
  }
  return aus;
}

/** Länder, zwischen denen eine Mappe wählen kann, das der Ablage zuerst; leer, wenn es nichts zu wählen gibt. */
export function laenderZurWahl(l: TypLaender | undefined, eigenes: string | null | undefined): string[] {
  if (!l && !eigenes) return [];
  const alle = new Set([...(l ? [l.ablage, ...l.teile.flatMap((x) => x.laender)] : []), ...(eigenes ? [eigenes] : [])]);
  return alle.size > 1 || eigenes ? [...alle] : [];
}

const ohneSatz = (text: string | undefined, satz: string | undefined) =>
  text && satz ? text.replace(satz, '').replace(/ {2,}/g, ' ').trim() : text;

/** Der Mappentyp, wie ihn eine Mappe dieses Landes zeigt: ohne die Hinweise fremder Länderteile, ihre Auswahlwerte für sich. */
export function typFuerLand<T extends Pick<Mappentyp, 'felder' | 'laender'>>(typ: T, eigenes: string | null | undefined): T {
  const land = eigenes ?? typ.laender?.ablage;
  const gilt = (x: Laenderteil) => !!land && x.laender.includes(land);
  const fremd = typ.laender?.teile.filter((x) => !gilt(x)) ?? [];
  if (!fremd.length) return typ;
  const hier = typ.laender!.teile.filter(gilt);
  return {
    ...typ,
    felder: typ.felder.map((f): Feld => {
      const anderswo = fremd.flatMap((x) => (x.felder[f.key] ? [{ ...x.felder[f.key], laender: x.laender }] : []));
      if (!anderswo.length) return f;
      const auchHier = hier.flatMap((x) => x.felder[f.key]?.optionen ?? []);
      const beschriftungen = Object.entries(f.beschriftungen ?? {}).map(([spr, b]) => [
        spr,
        { ...b, hilfe: anderswo.reduce((h, x) => ohneSatz(h, x.hilfen?.[spr]), b?.hilfe) },
      ]);
      return {
        ...f,
        hilfe: anderswo.reduce((h, x) => ohneSatz(h, x.hilfe), f.hilfe),
        ...(f.beschriftungen ? { beschriftungen: Object.fromEntries(beschriftungen) } : {}),
        fremd: anderswo
          .map((x) => ({ laender: x.laender, optionen: (x.optionen ?? []).filter((o) => !auchHier.includes(o)) }))
          .filter((x) => x.optionen.length),
      } as Feld;
    }),
  };
}

/** Auswahlwerte eines Felds ohne die aus anderen Ländern; die stehen in `fremd` und lassen sich weiter wählen. */
export const eigeneOptionen = (f: Pick<Feld, 'optionen' | 'fremd'>): string[] =>
  (f.optionen ?? []).filter((o) => !f.fremd?.some((x) => x.optionen.includes(o)));
