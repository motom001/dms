import type { DatenbankZustand } from './Datenbank';
import { DatenbankGrenzen } from './Datenbank';
import { KiKostenGrenzen } from './ExterneDienste';
import { SpeicherSchwellen, type SpeicherplatzZustand } from './Speicherplatz';
import { Sammelleiste, useSammelleiste } from './sammelleiste';
import { Link } from '../ort';
import { t, tn } from '../sprache';
import { Kopf } from './Kopf';

/**
 * Werkbank → Einstellungen → Grenzen und Warnungen (#1603): was man am Systemzustand einstellt, an einer Stelle – ab
 * wann der Speicherplatz knapp ist, ab wann ein Datenbankzugriff lang ist, Preise und Budget der KI. Der Systemzustand
 * zeigt die Werte und verweist hierher. Eine Speicherleiste für die ganze Seite (#1290).
 */
export function GrenzenPanel({
  speicherplatz,
  datenbank,
  nachAenderung,
}: {
  speicherplatz: SpeicherplatzZustand;
  datenbank: DatenbankZustand;
  nachAenderung?: () => void;
}) {
  const { teile, melde } = useSammelleiste();
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.bereich.grenzen.name')} ueber={t('werkbank.grenzen.ueber')} hilfe="werkbank.grenzen-warnungen">
        <p className="leise">
          {tn('werkbank.grenzen.einleitung', {
            link: (
              <Link to="/werkbank/systemzustand" className="verweis">
                {t('werkbank.bereich.systemzustand.name')}
              </Link>
            ),
          })}
        </p>
      </Kopf>
      <SpeicherSchwellen z={speicherplatz} melde={melde} nachAenderung={nachAenderung} />
      <DatenbankGrenzen z={datenbank} melde={melde} />
      <KiKostenGrenzen melde={melde} />
      <Sammelleiste teile={teile} gegenstand={t('werkbank.bereich.grenzen.name')} />
    </div>
  );
}
