/** Gemeinsames der Aufgaben (#1279): Person wählen, Probe aus der Werkbank (#1176), Zuweisen trotz fehlendem Leserecht (#798). */
import { Symbol } from '../../Symbol';
import { Feld } from '../../bausteine';
import { rolleAus, rollenWert } from '../../api/aufgaben';
import { mappenApi } from '../../api/mappen';
import { nameMitAbwesenheit, useDaten } from '../../daten';
import { rueckfrage } from '../../rueckfrage';
import { t } from '../../sprache';

/**
 * Person wählen (Aufgabe weitergeben, Erinnerung für …): im Feldrahmen (#1211). `label` steht als Beschriftung da, wenn
 * `sichtbar`; sonst nur für Screenreader (in einer Zeile, deren Text sie schon nennt).
 */
export function BenutzerWahl({
  wert,
  setze,
  ohne,
  label,
  fokus,
  id,
  sichtbar,
  className,
  rollen,
}: {
  wert: string;
  setze: (id: string) => void;
  ohne?: string | null;
  label: string;
  fokus?: boolean;
  id?: string;
  sichtbar?: boolean;
  className?: string;
  /** Auch Rollen anbieten (#2244); der Wert ist dann `rolle:<Id>`. Ohne eigene Rollen ändert sich nichts. */
  rollen?: boolean;
}) {
  const d = useDaten();
  const waehlbar = rollen ? d.rollen.filter((r) => rollenWert(r.id) !== ohne) : [];
  const personen = d.personen
    .filter((p) => p.aktiv !== false && p.id !== ohne)
    .map((p) => (
      <option key={p.id} value={p.id}>
        {nameMitAbwesenheit(p)}
      </option>
    ));
  return (
    <Feld beschriftung={label} beschriftungVerbergen={!sichtbar} id={id} className={className}>
      <select value={wert} autoFocus={fokus} onChange={(e) => setze(e.target.value)}>
        <option value="">{t('ablage.aufgaben.benutzer-waehlen')}</option>
        {waehlbar.length ? <optgroup label={t('ablage.aufgaben.personen')}>{personen}</optgroup> : personen}
        {waehlbar.length > 0 && (
          <optgroup label={t('ablage.aufgaben.rollen')}>
            {waehlbar.map((r) => (
              <option key={r.id} value={rollenWert(r.id)}>
                {r.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </Feld>
  );
}

/**
 * Ausprobieren in der Werkbank (#1176): derselbe Dialog wie an der Mappe, gekennzeichnet als Probe. Statt anzulegen,
 * gibt er die Antworten an `anwenden` (dort: Ausprobieren auf dem Server, dann die Vorschau des Ergebnisses).
 */
export interface Probe {
  anwenden(x: { empfaengerId?: string; rolle?: string; datum?: string; text?: string }): Promise<void>;
}

/** Name zu einem Wert der Auswahl: Person oder Rolle. */
export const zielName = (d: Pick<ReturnType<typeof useDaten>, 'person' | 'rollen'>, wert: string): string => {
  const rolle = rolleAus(wert);
  return rolle ? (d.rollen.find((r) => r.id === rolle)?.name ?? '') : d.person(wert);
};

/** „Probe – es wird nichts angelegt“ oben im Dialog (#1176). */
export function ProbeHinweis() {
  return (
    <div className="hinweis info probe-hinweis">
      <p>
        <Symbol name="info" /> {t('ablage.aufgaben.probe')}
      </p>
    </div>
  );
}

/**
 * Zuweisen von Hand (#798): Darf der Empfänger die Mappe nicht lesen, erst Bescheid sagen – „Trotzdem zuweisen“ oder
 * „Abbrechen“. Rechte vergibt hier niemand; das kann nur der Admin in der Werkbank. Klappt die Prüfung nicht, geht es
 * weiter wie bisher (der Server antwortet dann mit einem Hinweis). Bei einer Rolle (#2244) fragt sie, wenn niemand darin
 * die Mappe lesen darf, und nennt die Zahl, wenn es nur einige dürfen.
 */
export async function trotzdemZuweisen(mappeId: string, an: string, name: string): Promise<boolean> {
  const rolle = rolleAus(an);
  let r: Awaited<ReturnType<typeof mappenApi.darfLesen>>;
  try {
    r = await mappenApi.darfLesen(mappeId, rolle ?? an);
  } catch {
    return true;
  }
  if (rolle ? r.lesend === r.mitglieder : r.lesen) return true;
  if (rolle)
    return rueckfrage({
      titel: r.lesen
        ? t('mappen.aufgabe.zuweisen.rolle.einige', { lesend: r.lesend ?? 0, mitglieder: r.mitglieder ?? 0, name })
        : t('mappen.aufgabe.zuweisen.rolle.niemand', { name }),
      text: t('mappen.aufgabe.zuweisen.rolle.text'),
      ja: t('mappen.aufgabe.zuweisen.trotzdem'),
      nein: t('mappen.aufgabe.zuweisen.abbrechen'),
    });
  return rueckfrage({
    titel: t('mappen.aufgabe.zuweisen.titel', { name }),
    text: t('mappen.aufgabe.zuweisen.text', { name }),
    ja: t('mappen.aufgabe.zuweisen.trotzdem'),
    nein: t('mappen.aufgabe.zuweisen.abbrechen'),
  });
}
