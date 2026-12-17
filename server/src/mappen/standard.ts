/**
 * Ein Standard je Person und einer für den Haushalt (#1903): Wird an einer Mappe ein Ja/Nein-Feld gesetzt, das ein
 * Standard ist (etwa „Standard für Überweisungen“ am Konto – ein Verweisfeld zeigt mit `erkennung.standard` darauf), nimmt
 * Ablago es an den anderen Mappen desselben Typs weg, die für dieselben Personen gelten (gleiche Personen-Verweise,
 * shared/src/erkennung/standard.ts). Das Konto einer Person und das gemeinsame Konto bleiben so nebeneinander stehen.
 * Nur an Mappen, die die Person bearbeiten darf; mit Eintrag in deren Historie. In derselben Transaktion wie das Speichern.
 */
import { gleichePersonen, personenFelder, standardFelder, standardPersonen } from '../../../shared/src/erkennung';
import { type Mappe, type Mappentyp, verweiseVon, type Werte } from '../../../shared/src/model';
import type { Zugriff } from '../kern';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ZugriffDienst } from '../zugriff';
import type { MappenHistorie } from './historie';

/** Was das Aufräumen vom Mappen-Dienst braucht. */
export interface StandardAnschluss {
  repo: Repo;
  historie: Pick<MappenHistorie, 'notiere' | 'aenderungen'>;
  rechteAn: ZugriffDienst['rechteAn'];
  aktualisiereTitel(ids: string[]): Promise<unknown>;
}

const gleich = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Nach dem Speichern von `m` (vorher `alt`): Standard-Felder, die jetzt an sind und neu an sind oder deren Personen sich
 * geändert haben, an den anderen Mappen mit denselben Personen ausschalten. Liefert den Hinweis für die Person oder nichts.
 */
export async function einStandard(
  c: StandardAnschluss,
  typ: Mappentyp,
  m: Mappe,
  alt: Werte,
  wer: { von: string | null; z?: Zugriff },
): Promise<string | undefined> {
  const an = typ.felder.filter((f) => f.typ === 'janein' && m.werte[f.key] === true);
  if (!an.length) return undefined;
  const verweise = typ.felder.some((f) => f.typ === 'referenz' && !gleich(alt[f.key], m.werte[f.key]));
  const neuAn = new Set(an.filter((f) => alt[f.key] !== true || verweise).map((f) => f.key));
  if (!neuAn.size) return undefined;
  const typen = await c.repo.listeTypen();
  const felder = standardFelder(typ, typen).filter((f) => neuAn.has(f.key));
  if (!felder.length) return undefined;
  const jeId = new Map(typen.map((x) => [x.id, x]));
  const pf = personenFelder(typ, (id) => jeId.get(id));
  const meine = standardPersonen(m, pf);
  const titel: string[] = [];
  const ids: string[] = [];
  for (const o of await c.repo.listeMappen(typ.id)) {
    const aus = felder.filter((f) => o.werte[f.key] === true);
    if (o.id === m.id || !aus.length || !gleichePersonen(standardPersonen(o, pf), meine)) continue;
    if (wer.z && !(await c.rechteAn(wer.z, o)).U) continue;
    const werte = { ...o.werte, ...Object.fromEntries(aus.map((f) => [f.key, false])) };
    const aenderungen = await c.historie.aenderungen(typ, o.werte, werte);
    const neu = await c.repo.aendereMappe(o.id, werte, [], wer.von, { basis: o.werte, verweise: (w) => verweiseVon(typ, w) });
    await c.historie.notiere(o.id, wer.von, 'geaendert', {
      text: t('meldungen.dienst.standard-jetzt-an', { feld: aus.map((f) => f.label).join(', '), titel: m.titel ?? '' }),
      aenderungen,
      stand: neu.geaendert,
    });
    titel.push(`„${o.titel ?? ''}“`);
    ids.push(o.id);
  }
  if (!ids.length) return undefined;
  await c.aktualisiereTitel(ids);
  return t('meldungen.dienst.standard-weg', { feld: felder.map((f) => f.label).join(', '), mappen: titel.join(', ') });
}
