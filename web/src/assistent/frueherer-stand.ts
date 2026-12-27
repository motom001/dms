import { SETUP_SUMMARY, type SetupRunStatus, type SetupStageState } from '@basis-app/ui';
import type { Sammelschritt } from '../../../shared/src/einrichtungsplan';
import type { Stufe } from './ausfuehren';
import { leereAntworten, type Abschlussstand, type Antworten, type Sammlung } from './sammlung';

/** Vor #2563 hielt Ablago den Stand selbst: Wer gerade einrichtet, während Ablago aktualisiert wird, behält seine Antworten. */
interface FruehererStand extends Omit<Antworten, 'abschluss'> {
  sammlung: Sammlung & {
    besucht: Sammelschritt[];
    ansicht: Sammelschritt | 'zusammenfassung';
    zurZusammenfassung: boolean;
    probleme: Partial<Record<Sammelschritt, string[]>>;
  };
  lauf?:
    | (Abschlussstand & {
        stufen: Partial<Record<Stufe, { zustand: keyof typeof ZUSTAND; meldung?: string }>>;
        fertig: boolean;
      })
    | null;
  aendern?: Sammelschritt | null;
}

const ZUSTAND = {
  wartet: 'waiting',
  laeuft: 'running',
  fertig: 'done',
  ausgelassen: 'skipped',
  fehler: 'failed',
} as const satisfies Record<string, SetupStageState>;

/** Auch ein stecken gebliebener Lauf geht nach dem Update weiter, statt nur noch zum Abschluss zu führen (#2618). */
function laufUndAbschluss(lauf: FruehererStand['lauf']): { run: Partial<SetupRunStatus<Stufe>> | null; abschluss: Abschlussstand } {
  if (!lauf) return { run: null, abschluss: {} };
  const { stufen, fertig, pakete, unterbrochen, zweifaktor, passkey } = lauf;
  const stages = Object.fromEntries(
    Object.entries(stufen).map(([s, { zustand, meldung }]) => [s, { state: ZUSTAND[zustand], message: meldung }]),
  ) as SetupRunStatus<Stufe>['stages'];
  return { run: { stages, finished: fertig }, abschluss: { pakete, unterbrochen, zweifaktor, passkey } };
}

export function uebernimmFrueherenStand(name: string, speicher: Pick<Storage, 'getItem' | 'setItem'> | null) {
  try {
    const x = JSON.parse(speicher?.getItem(name) ?? 'null') as (Partial<FruehererStand> & { answers?: unknown }) | null;
    if (!x?.sammlung || x.answers) return;
    const { besucht, ansicht, zurZusammenfassung, probleme, ...sammlung } = x.sammlung;
    const { spracheGewaehlt, neu, technisch } = x;
    const { run, abschluss } = laufUndAbschluss(x.lauf);
    speicher?.setItem(
      name,
      JSON.stringify({
        answers: { ...leereAntworten(), spracheGewaehlt, neu, technisch, sammlung, abschluss },
        view: ansicht === 'zusammenfassung' ? SETUP_SUMMARY : ansicht,
        visited: besucht,
        toSummary: zurZusammenfassung,
        problems: probleme,
        run,
        changing: x.aendern ?? null,
      }),
    );
  } catch {
    /* unlesbar: von vorn */
  }
}
