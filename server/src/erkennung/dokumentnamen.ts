/**
 * Passende Namen beim Zuordnen (#2598): je Hauptdokument ein Vorschlag aus dem Volltext, ohne KI – Datum des Schreibens,
 * Betreffzeile, sonst Art und Absender (`shared/src/dokumentname.ts`). Hier wird nur gelesen; den gewählten Namen gibt
 * das Zuordnen (`PostDienst.ordneZu`).
 */
import { nurHauptdokumente, ohneErkennung } from '../../../shared/src/anlagen';
import { dokumentnameVorschlag } from '../../../shared/src/dokumentname';
import { angabenOhneBeiblaetter, betreffzeile } from '../../../shared/src/erkennung';
import type { Dokument } from '../../../shared/src/model';
import { Fachfehler } from '../grundlagen/fehler';
import type { Zugriff } from '../kern';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import { fremderKopf } from './erkennung-abgleich';
import type { ErkennungDienst } from './erkennung-basis';
import { type EigeneLage, type PostErkennung, TEXT_MAX } from './erkennung-hilfen';
import { artImText } from './klassifizierung-wege';

/** So viele Dokumente liest eine Anfrage, wie bei Abgleich und Klassifizieren. */
const DOKUMENTE_MAX = 10;

interface Umgebung {
  d: Pick<ErkennungDienst, 'rechtepruefung' | 'mappentypen' | 'suche'>;
  repo: Repo;
  eigen: EigeneLage;
  z?: Zugriff;
  /** Schon zugeordnet (#2608): aus welcher Post die Dokumente kamen – ihre Erkennung nennt den Absender. */
  ausPost?: string;
}

/** Vorschläge je Dokument-Id, ohne Endung; Dokumente ohne Vorschlag (kein Text, nichts erkannt, Anlage) fehlen. */
export async function dokumentnamen(u: Umgebung, eingabe: unknown): Promise<{ namen: Record<string, string> }> {
  const { dokumente } = (eingabe ?? {}) as { dokumente?: unknown };
  const ids = [...new Set((Array.isArray(dokumente) ? dokumente : []).filter((x): x is string => typeof x === 'string'))];
  const [ziele, gruppen] = await Promise.all([
    u.d.mappentypen.ausPostZiele(u.z),
    u.d.suche.gleichbedeutendeWoerter().catch(() => [] as string[][]),
  ]);
  const namen: Record<string, string> = {};
  for (const id of ids.slice(0, DOKUMENTE_MAX)) {
    const d = await u.repo.holeDokument(id);
    if (!d) throw new Fachfehler(404, t('meldungen.erkennung.dieses-dokument-gibt-es'));
    await u.d.rechtepruefung.pruefeRecht(u.z, d.mappeId, 'R');
    if (ohneErkennung(d)) continue;
    const text = ((await u.repo.volltext(id)) ?? '').slice(0, TEXT_MAX);
    if (!text.trim()) continue;
    const { datum, briefkopf } = angabenOhneBeiblaetter(text, { keineDaten: u.eigen.geburtstage });
    const kopf = fremderKopf(briefkopf, u.eigen);
    const name = dokumentnameVorschlag({
      datum: datum && datum.sicherheit !== 'niedrig' ? datum.wert : null,
      betreff: betreffzeile(text),
      art: artImText(text, ziele, gruppen)?.wort,
      absender: (await bekannterAbsender(u, d)) || (kopf?.zeile ? kopf.name : ''),
    });
    if (name) namen[id] = name;
  }
  return { namen };
}

/** Eindeutig erkannter Absender der Post, wie seine Mappe heißt. Nur bei einem einzigen Brief: Sonst ist offen, von wem welcher ist. */
async function bekannterAbsender({ d, repo, z, ausPost }: Umgebung, dok: Dokument): Promise<string> {
  const e = (await repo.erkennungLies(ausPost ?? dok.mappeId))?.ergebnis as PostErkennung | undefined;
  const id = e?.eindeutig;
  if (!id) return '';
  const alle = await repo.listeDokumente(dok.mappeId);
  const kamen = new Set(e.auto?.dokumente.map((x) => x.id));
  if (nurHauptdokumente(ausPost ? alle.filter((x) => kamen.has(x.id)) : alle).length !== 1) return '';
  if (!(await d.rechtepruefung.lesbare(z, [id])).has(id)) return '';
  return (await repo.bezuege([id])).get(id)?.titel ?? '';
}
