/**
 * Eine Automatisierungsvorlage an vielen Mappen auf einmal anwenden (#2657), etwa „Bitte vervollständigen“ nach dem
 * Kennenlernen. Es zählt für die Bremse und im Verlauf als eine Anwendung. Höchstens ein offener Eintrag je Mappe: Steht
 * schon einer da, ändert sich nur sein Text – auch wenn ihn inzwischen jemand weitergegeben hat.
 */
import { vorlagenProbleme } from '../../../shared/src/ablaufvorlagen';
import { Fachfehler } from '../grundlagen/fehler';
import type { Zugriff } from '../kern';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { MappenAblaeufe } from './ablaeufe';

export interface ViaVorlage {
  mappeId: string;
  empfaengerId: string;
  /** Text je nachdem, ob an der Mappe schon ein Eintrag offen ist. */
  text(offen: boolean): string;
}

/** Liefert die Mappen, an denen es geklappt hat; keine, wenn es die Vorlage nicht gibt oder sie abgeschaltet ist. */
export async function anVielen(
  { repo, ablaeufe }: { repo: Repo; ablaeufe: MappenAblaeufe },
  kennung: string,
  liste: ViaVorlage[],
  von: string,
  zugriff: Zugriff,
): Promise<Set<string>> {
  const fertig = new Set<string>();
  const v = (await ablaeufe.vorlagen()).find((x) => x.kennung === kennung);
  if (!liste.length || !v?.aktiv || v.wann.art !== 'sofort' || vorlagenProbleme(v, await repo.listeTypen()).length) return fertig;
  const offene = await repo.offeneAufgaben({ mappeIds: liste.map((x) => x.mappeId) });
  for (const x of liste) {
    const offen = offene.find((a) => a.mappeId === x.mappeId && a.feldKey === `ablauf:${kennung}`);
    const antworten = { empfaengerId: offen?.empfaengerId ?? x.empfaengerId, text: x.text(!!offen) };
    try {
      await ablaeufe.anwenden(x.mappeId, kennung, antworten, von, { zugriff, sammel: true });
      fertig.add(x.mappeId);
    } catch (f) {
      // Eine Mappe, zu der die Vorlage nicht passt, hält die anderen nicht auf.
      if (!(f instanceof Fachfehler)) throw f;
    }
  }
  if (fertig.size)
    await ablaeufe.vermerke(kennung, 'angewendet', {
      personId: von,
      text: t('meldungen.dienst.vorlage-an-vielen', { anzahl: fertig.size }),
    });
  return fertig;
}
