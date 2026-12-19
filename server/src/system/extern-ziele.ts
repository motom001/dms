import type { Dienst } from '../dienst/dienst';
import type { ExternZeile } from './externmessung';
import { leise } from '../protokoll/protokoll';

/** Fehler eines externen Dienstes mit dem Weg zu dem, worum es ging (#2205). */
export type ExternFehler = ExternZeile & { ziel?: { art: 'dokument' | 'mappe' | 'postfach'; pfad: string } };

/**
 * Externe Dienste (#2205): Zum Bezug eines Fehlers (`dokument:<id>`, `mappe:<id>`, `postfach:<id>`) den Weg in der
 * Oberfläche – das Dokument in seiner Mappe, die Mappe oder das Postfach in der Werkbank. Gibt es das Ziel nicht mehr
 * (gelöscht), bleibt der Fehler ohne Weg. Titel und Namen gehen nicht mit: die Liste zeigt nur die Art.
 */
export async function mitZielen(dienst: Dienst, fehler: ExternZeile[]): Promise<ExternFehler[]> {
  const repo = dienst.kern.repo;
  const typVon = new Map<string, string | null>();
  const typ = async (mappeId: string) => {
    if (!typVon.has(mappeId))
      typVon.set(mappeId, (await repo.holeMappe(mappeId).catch(leise('Mappe zu einem Fehler nicht gelesen')))?.typId ?? null);
    return typVon.get(mappeId) ?? null;
  };
  return Promise.all(
    fehler.map(async (z): Promise<ExternFehler> => {
      const [art, id] = (z.bezug ?? '').split(/:(.*)/s);
      if (!id) return z;
      if (art === 'postfach') return { ...z, ziel: { art, pfad: `/werkbank/postfaecher/${encodeURIComponent(id)}` } };
      if (art === 'mappe') {
        const t = await typ(id);
        return t ? { ...z, ziel: { art, pfad: `/ablage/${t}/${id}` } } : z;
      }
      if (art === 'dokument') {
        const d = await repo.holeDokument(id).catch(leise('Dokument zu einem Fehler nicht gelesen'));
        const t = d && (await typ(d.mappeId));
        if (!d || !t) return z;
        const q = new URLSearchParams({ register: d.registerKey, dokument: d.id });
        return { ...z, ziel: { art, pfad: `/ablage/${t}/${d.mappeId}?${q.toString()}` } };
      }
      return z;
    }),
  );
}
