import type { GehaeufteFehler } from '../../../../shared/src/paketreiter';
import { t } from '../../sprache';
import { KnopfLink } from '../../bausteine';
import type { DetailZustand } from './detail-zustand';

/** Was bei gehäuften Fehlern (#1314) los ist, in Alltagssprache – nie mit Inhalten aus Dokumenten. */
export const fehlerGehaeuftText = (f: GehaeufteFehler) =>
  t.frei(`pakete.fehler-gehaeuft.${f.art}`, { fehler: f.fehler, aufrufe: f.aufrufe });

/**
 * Am Paket (#1314): Häufen sich Fehler (mindestens 5 und mehr als die Hälfte der Aufrufe in 24 Stunden), steht hier ein
 * Hinweis mit Weg in den Verlauf. Zur Kenntnis nehmen lässt er sich in der Übersicht der Werkbank.
 */
export function FehlerGehaeuft({ x }: { x: DetailZustand }) {
  const f = x.inst?.fehlerGehaeuft;
  if (!x.inst || !f) return null;
  return (
    <div className="hinweis warn" role="region" aria-label={t('pakete.fehler-gehaeuft.titel', { name: x.inst.name })}>
      <p>
        <strong>{t('pakete.fehler-gehaeuft.titel', { name: x.inst.name })}</strong> {fehlerGehaeuftText(f)}
      </p>
      <div className="knoepfe">
        <KnopfLink to={`/werkbank/pakete/${encodeURIComponent(x.inst.id)}?reiter=verlauf`} groesse="klein">
          {t('pakete.fehler-gehaeuft.knopf')}
        </KnopfLink>
      </div>
    </div>
  );
}
