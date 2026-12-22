import type { AutomatisierungAnsicht, AutomatisierungOrt, Kontextdaten } from '../../../../shared/src/automatisierung';
import { KnopfLink, type KnopfSperre } from '../../bausteine';
import { t } from '../../sprache';

/** Kleine Teile des Editors einer Automatisierung (#675, #1000): Sperre für mitgelieferte, „Läuft als“, Probleme. */

/**
 * Warum sich eine mitgelieferte Automatisierung nicht löschen lässt (#1174): Sie kommt aus einem Paket (bzw. mit Ablago),
 * das sie beim nächsten Update wieder anlegte. Statt zu löschen: ausschalten – aus bleibt aus, auch nach Updates.
 */
export function mitgeliefertSperre(a: AutomatisierungAnsicht, k: Kontextdaten): KnopfSperre {
  if (a.herkunft !== 'paket' || !a.paketId)
    return { titel: t('automatisierung.ui.loeschen.gesperrt'), grund: t('automatisierung.ui.loeschen.ablago') };
  const name = k.pakete?.find((p) => p.id === a.paketId)?.name ?? a.paketId;
  return {
    titel: t('automatisierung.ui.loeschen.gesperrt'),
    grund: t('automatisierung.ui.loeschen.paket', { paket: name }),
    stattdessen: (
      <KnopfLink to={`/werkbank/pakete/${encodeURIComponent(a.paketId)}`} groesse="klein">
        {t('automatisierung.ui.loeschen.zum-paket', { paket: name })}
      </KnopfLink>
    ),
  };
}

/**
 * Unter welchem Konto die Automatisierung läuft (#1247): mitgelieferte unter dem Dienstkonto ihres Pakets – auch wenn die
 * Verwaltung sie ändert –, eigene und Kopien unter „Automatisierung“.
 */
export function LaeuftAls({ a, k }: { a: AutomatisierungAnsicht | null | undefined; k: Kontextdaten }) {
  const paket = a?.herkunft === 'paket' && a.paketId ? (k.pakete?.find((p) => p.id === a.paketId)?.name ?? a.paketId) : null;
  return (
    <p className="leise klein">
      {paket ? t('automatisierung.ui.laeuft-als.paket', { paket }) : t('automatisierung.ui.laeuft-als.automatisierung')}
    </p>
  );
}

/** Was der ganzen Automatisierung fehlt (#1000); Probleme einer Karte stehen an der Karte (#2310). */
export function Probleme({ liste, ort }: { liste: Array<{ ort: AutomatisierungOrt; text: string }>; ort: AutomatisierungOrt }) {
  const hier = [...new Set(liste.filter((x) => x.ort === ort).map((x) => x.text))];
  return hier.length ? (
    <ul className="fehlertext klein">
      {hier.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  ) : null;
}
