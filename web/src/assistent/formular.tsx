import { SETUP_SUMMARY, SetupForm, SetupProblems } from '@basis-app/ui';
import { useState, type ReactNode } from 'react';
import type { Sammelschritt } from '../../../shared/src/einrichtungsplan';
import { einrichtungApi } from '../api/einrichtung';
import { t } from '../sprache';
import { zurSprache, type Leiste } from './rahmen';
import { planAus } from './sammlung';
import { ablauf, useAssistent, zurueckVon } from './stand';
import { TEXTE } from './texte';

/** Beim Sammeln: Code und Datenbank sind erledigt, alles ab „Neu oder Sicherung“ ist jederzeit anklickbar. */
export const sammelLeiste =
  (besucht: readonly string[], zurWahl: () => void): Leiste =>
  (id) => {
    switch (id) {
      // Sprache ändern beim Sammeln: zurück zum ersten Schritt (Gesammeltes bleibt).
      case 'sprache':
        return { done: true, onOpen: zurSprache };
      case 'code':
        return { done: true, locked: t('einrichtung.gesperrt.code') };
      case 'datenbank':
        return { done: true, locked: t('einrichtung.gesperrt.datenbank') };
      case 'wahl':
        return { done: true, onOpen: zurWahl };
      case 'fertig':
        return { done: false, locked: t('einrichtung.gesperrt.fertig') };
      default:
        return { done: besucht.includes(id), onOpen: () => ablauf.open(id) };
    }
  };

/** Während „Jetzt einrichten“ und danach ist alles bis zur Zusammenfassung erledigt und gesperrt, mit Grund. */
export const gesperrteLeiste =
  (grund: string): Leiste =>
  (id) => ({ done: id !== SETUP_SUMMARY && id !== 'fertig', locked: grund });

/** Prüft einen Schritt auf dem Server (ohne etwas anzulegen): die Gründe, leer = passt. */
export async function pruefeSchritt(s: Sammelschritt, passwort?: string): Promise<string[]> {
  const { answers, visited } = ablauf.get();
  const { probleme } = await einrichtungApi.einrichtungPruefen(planAus(answers.sammlung, visited), passwort);
  return probleme[s] ?? [];
}

/**
 * Ein Sammelschritt mit „Zurück“ und „Weiter“ (`SetupForm`): Beide übernehmen die Eingaben (`merke`), „Weiter“ prüft sie und
 * geht nur weiter, wenn sie passen. Die Gründe stehen oben im Schritt; einen, der schon an seinem Feld steht (`amFeld`),
 * nennt die Liste nicht noch einmal. `weiterText`: andere Worte als „Weiter“, wenn der Knopf mehr sagt (#2618).
 */
export function Schrittformular({
  schritt,
  zurWahl,
  merke,
  pruefen = () => pruefeSchritt(schritt),
  kannWeiter = true,
  weiterText,
  amFeld,
  children,
}: {
  schritt: Sammelschritt;
  zurWahl: () => void;
  /** `weiter`: mit „Weiter“, sonst mit „Zurück“. */
  merke: (weiter: boolean) => void;
  pruefen?: () => Promise<string[]> | string[];
  kannWeiter?: boolean;
  weiterText?: string;
  amFeld?: string;
  children: ReactNode | ((probleme: readonly string[]) => ReactNode);
}) {
  const st = useAssistent();
  const [probleme, setProbleme] = useState<readonly string[]>(st.problems[schritt] ?? []);
  return (
    <SetupForm
      changing={!!st.changing}
      disabled={!kannWeiter}
      nextLabel={weiterText}
      onBack={() => {
        merke(false);
        zurueckVon(schritt, zurWahl);
      }}
      onNext={async () => {
        merke(true);
        const p = await pruefen();
        setProbleme(p);
        if (!p.length) ablauf.next(schritt);
      }}
      texts={TEXTE}>
      <SetupProblems list={probleme.filter((p) => p !== amFeld)} texts={TEXTE} />
      {typeof children === 'function' ? children(probleme) : children}
    </SetupForm>
  );
}

export function useSenden() {
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const los = async (f: () => Promise<void>) => {
    setSendet(true);
    setFehler(undefined);
    try {
      await f();
    } catch (e) {
      setFehler((e as Error).message);
    } finally {
      setSendet(false);
    }
  };
  return { sendet, fehler, setFehler, los };
}
