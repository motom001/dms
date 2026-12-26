import { SETUP_SUMMARY } from '@basis-app/ui';
import type { Sammelschritt } from '../../../shared/src/einrichtungsplan';
import { leereAntworten, type Antworten, type Sammlung } from './sammlung';

/** Vor #2563 hielt Ablago den Stand selbst: Wer gerade einrichtet, während Ablago aktualisiert wird, behält seine Antworten. */
interface FruehererStand extends Omit<Antworten, 'abschluss'> {
  sammlung: Sammlung & {
    besucht: Sammelschritt[];
    ansicht: Sammelschritt | 'zusammenfassung';
    zurZusammenfassung: boolean;
    probleme: Partial<Record<Sammelschritt, string[]>>;
  };
}
export function uebernimmFrueherenStand(name: string, speicher: Pick<Storage, 'getItem' | 'setItem'> | null) {
  try {
    const x = JSON.parse(speicher?.getItem(name) ?? 'null') as (Partial<FruehererStand> & { answers?: unknown }) | null;
    if (!x?.sammlung || x.answers) return;
    const { besucht, ansicht, zurZusammenfassung, probleme, ...sammlung } = x.sammlung;
    const { spracheGewaehlt, neu, technisch } = x;
    speicher?.setItem(
      name,
      JSON.stringify({
        answers: { ...leereAntworten(), spracheGewaehlt, neu, technisch, sammlung },
        view: ansicht === 'zusammenfassung' ? SETUP_SUMMARY : ansicht,
        visited: besucht,
        toSummary: zurZusammenfassung,
        problems: probleme,
      }),
    );
  } catch {
    /* unlesbar: von vorn */
  }
}
