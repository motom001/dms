import { useBereiche, type BereichListe } from '../bausteine';
import { t } from '../sprache';
import { Kopf } from './Kopf';
import { RegionBereich, type RegionZustand } from './Region';
import { SprachenBereich, type SprachenZustand } from './Sprachen';

type Teil = 'region' | 'sprachen';

/**
 * Werkbank → Einstellungen → Sprache und Region (#2308, bis dahin zwei Seiten): Region und Sprachen als Abschnitte.
 * `null` = kein Verwaltungsrecht darauf oder (Sprachen) erst ab einer höheren Stufe der Werkbank.
 */
export function SpracheUndRegionPanel({ region, sprachen }: { region: RegionZustand | null; sprachen: SprachenZustand | null }) {
  const teile: BereichListe<Teil> = [
    ...(region ? ([['region', t('werkbank.region.titel')]] as const) : []),
    ...(sprachen ? ([['sprachen', t('werkbank.bereich.sprachen.name')]] as const) : []),
  ];
  const b = useBereiche(teile, 'sprache-region', 'seite', { offen: true });
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.bereich.region.name')} ueber={t('werkbank.region.ueber')} hilfe="werkbank.region">
        <p className="leise">{t('werkbank.sprache-region.einleitung')}</p>
      </Kopf>
      {region && <RegionBereich z={region} klappe={b.klappe('region')} />}
      {sprachen && <SprachenBereich z={sprachen} klappe={b.klappe('sprachen')} />}
    </div>
  );
}
