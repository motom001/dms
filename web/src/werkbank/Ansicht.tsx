import { useCallback, useMemo, type ReactNode } from 'react';
import { CustomiseForm, useView, type CustomiseSaveBar, type ViewApi } from '@basis-app/workbench';
import type { InstallationView, ViewAnswer } from '@basis-app/workbench/areas';
import { werkbankApi, type WerkbankAnsichtStand } from '../api/werkbank';
import { Link, useUngespeichert } from '../ort';
import { rueckfrage } from '../rueckfrage';
import { Speicherleiste } from '../Speicherleiste';
import { alsSicht, ausSicht, LISTE, VORLAGEN, vorlageFuer, type Gruppe, type Vorlage } from '../../../shared/src/werkbankansicht';
import { t, tn } from '../sprache';
import { Kopf } from './Kopf';
import { Hilfe } from '../Hilfe';
import { useDaten } from '../daten';
import { WORKBENCH_TEXTS } from './rahmen/texte';

/**
 * Werkbank anpassen (#281): welche Bereiche in der Leiste stehen und in welcher Reihenfolge (#1957) – für alle, die
 * verwalten. Ausblenden ist kein Abschalten – direkte Links, Hilfe und Hinweise der Übersicht führen weiter hin. Welche
 * Bereiche eine Person überhaupt sieht, entscheidet ihr Verwaltungsrecht (#818), nicht diese Seite.
 *
 * The view and its form come from `@basis-app/workbench` (which grew out of this file). Here is what belongs to Ablago:
 * its route with the German names it stores, its page head, words and save bar.
 */
const toAnswer = (s: WerkbankAnsichtStand, benutzt: readonly string[]): ViewAnswer => ({
  installation: alsSicht(s.installation),
  configured: s.eingestellt,
  own: { on: [] },
  setUp: benutzt,
  mayChangeAll: true,
});

function viewApi(): ViewApi {
  // Eingerichtete Bereiche kommen nur beim Laden mit, nicht beim Speichern.
  let benutzt: readonly string[] = [];
  return {
    load: async () => {
      const s = await werkbankApi.werkbankAnsicht();
      benutzt = s.benutzt ?? [];
      return toAnswer(s, benutzt);
    },
    save: async ({ installation }) =>
      toAnswer(await werkbankApi.setzeWerkbankAnsicht({ installation: ausSicht(installation as InstallationView) }), benutzt),
  };
}

export function useWerkbankAnsicht() {
  const api = useMemo(viewApi, []);
  const view = useView(api, LISTE, { ownView: false });
  const { order, shown } = view;
  /** Ohne Stand (z. B. ältere Server) bleibt alles sichtbar. */
  const zeigen = useCallback((pfad: string) => pfad === 'uebersicht' || shown(pfad) === true, [shown]);
  /** Reihenfolge der Leiste (#1957): Gruppen und Bereiche; ohne Stand wie mitgeliefert. */
  const rang = useMemo(() => {
    const folge = order.groups.flatMap((g) => order.areas[g] ?? []);
    return (pfad: string) => (folge.includes(pfad) ? folge.indexOf(pfad) : folge.length);
  }, [order]);
  return {
    view,
    zeigen,
    rang,
    gruppen: order.groups as readonly Gruppe[],
    benutzt: view.answer?.setUp,
    stufe: view.answer?.installation.level as Vorlage | undefined,
    laden: view.reload,
    /** Noch ohne Stand und ohne Fehler (#1409): Die Leiste zeigt bis dahin nur die Übersicht. */
    laedt: view.loading,
  };
}
export type WerkbankAnsichtZustand = ReturnType<typeof useWerkbankAnsicht>;

export function AnsichtPanel({ z, hinweise }: { z: WerkbankAnsichtZustand; hinweise: Readonly<Record<string, { count: number }>> }) {
  const d = useDaten();
  const { answer } = z.view;
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.ansicht.werkbank-anpassen')} ueber={t('werkbank.ansicht.werkbank')} hilfe="werkbank.ansicht">
        <p className="leise">
          {tn('werkbank.ansicht.blende-aus-was-du', {
            b: <strong>{t('werkbank.ansicht.ausblenden-schaltet-nichts-ab')}</strong>,
            link: (
              <Link to="/werkbank" className="verweis">
                {t('werkbank.ansicht.uebersicht')}
              </Link>
            ),
          })}
        </p>
      </Kopf>
      {answer && !answer.configured && (
        <div className="hinweis">
          <p>
            {tn('werkbank.ansicht.noch-nicht-eingestellt-bisher', {
              b: <strong>{VORLAGEN.einsteiger.name}</strong>,
              b2: <strong>{VORLAGEN.haushalt.name}</strong>,
            })}
          </p>
        </div>
      )}
      <div className="blatt">
        <CustomiseForm
          view={z.view}
          areas={LISTE}
          texts={WORKBENCH_TEXTS}
          managed={null}
          notices={hinweise}
          sortable
          levelAs="select"
          // Vorgabe aus dem Merkmal „beruflich genutzt“ (#1032, #987).
          recommended={vorlageFuer({ beruflich: !!d.zaehler.merkmale?.beruflich })}
          levelHelp={<Hilfe ort="werkbank.ansicht" />}
          ask={({ title, text, yes, no }) => rueckfrage({ titel: title, text, ja: yes, nein: no, gefahr: true })}
          errorText={(error) => (error as Error).message}
          saveBar={(bar) => <Leiste {...bar} />}
        />
      </div>
    </div>
  );
}

/** Ablago's save bar, which also asks before one leaves the page with unsaved changes. */
function Leiste({ draft, busy, savable, message }: CustomiseSaveBar): ReactNode {
  useUngespeichert(draft.changed);
  return (
    <Speicherleiste
      ent={{
        neu: false,
        geaendert: draft.changed,
        verwerfen: () => draft.discard('button'),
        tasten: draft.onKeyDown,
      }}
      gegenstand={t('werkbank.ansicht.auswahl')}
      sendet={busy}
      speicherbar={savable}
      meldung={message && { art: message.tone === 'bad' ? 'schlecht' : 'gut', text: message.text }}
    />
  );
}
