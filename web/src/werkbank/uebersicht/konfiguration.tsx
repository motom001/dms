import { Fragment } from 'react';
import { KONFIGURATION_ARTEN, type Konfigurationsart, type Konfigurationsstelle } from '../../../../shared/src/betriebszustand';
import type { WerkbankUebersicht } from '../../api/betrieb';
import { Link } from '../../ort';
import { t } from '../../sprache';
import type { Hinweis } from './hilfen';

/* Konfigurationsfehler im Bestand (#2306): je Art eine Meldung mit allen Stellen, jede direkt verlinkt. */

/** Seite der Werkbank und der Abschnitt des Editors, in dem man es korrigiert. */
const WO: Record<Konfigurationsart, { seite: string; abschnitt?: string }> = {
  bedingungen: { seite: 'sichten', abschnitt: 'bedingungen' },
  sichtrechte: { seite: 'sichten', abschnitt: 'berechtigungen' },
  nummernkreise: { seite: 'nummernkreise', abschnitt: 'grunddaten' },
  stempel: { seite: 'stempel', abschnitt: 'grunddaten' },
  typen: { seite: 'typen' },
};

/** So viele Stellen nennt die Meldung; die übrigen stehen in der Liste des Bereichs. */
const HOECHSTENS = 5;

const weg = (art: Konfigurationsart, x: Konfigurationsstelle) =>
  `/werkbank/${WO[art].seite}/${encodeURIComponent(x.id)}${WO[art].abschnitt ? `#${WO[art].abschnitt}` : ''}`;

export function konfiguration(u: WerkbankUebersicht, h: Hinweis[]) {
  for (const art of KONFIGURATION_ARTEN) {
    const stellen = u.konfiguration?.[art] ?? [];
    if (!stellen.length) continue;
    const mehr = stellen.length - HOECHSTENS;
    h.push({
      schluessel: `konfiguration.${art}`,
      art: 'warn',
      text: (
        <>
          <strong>{t(`werkbank.konfiguration.${art}`, { anzahl: stellen.length })}</strong>{' '}
          {stellen.slice(0, HOECHSTENS).map((x, i) => (
            <Fragment key={x.id}>
              {i > 0 && ', '}
              <Link to={weg(art, x)} className="verweis">
                {x.name}
              </Link>
            </Fragment>
          ))}
          {mehr > 0 && ` ${t('werkbank.konfiguration.weitere', { anzahl: mehr })}`}
        </>
      ),
      ziel: stellen.length === 1 ? weg(art, stellen[0]) : `/werkbank/${WO[art].seite}`,
      knopf: t('werkbank.konfiguration.knopf'),
    });
  }
}
