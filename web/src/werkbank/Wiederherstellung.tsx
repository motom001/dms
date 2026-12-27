import { useKonto } from '../konto';
import { useWartung } from '../wartung';
import { WiederherstellungsAssistent } from '../wiederherstellen';
import { t, tn } from '../sprache';
import { KnopfLink } from '../bausteine';

/**
 * Werkbank → Sicherung → Wiederherstellen (#107, seit #725 auf der Seite der Sicherung, seit #2307 als Bereich, seit #2565 ihr Inhalt): nur im
 * aktiven Wartungsmodus – erst dann fragt die Seite die Sicherungen ab (#1290).
 */
export function Wiederherstellen() {
  const { aktualisieren } = useKonto();
  const { stand } = useWartung();
  return (
    <>
      <p className="leise">{t('werkbank.wiederherstellung.ersetzt-den-jetzigen-stand')}</p>
      {/* Die Liste der Sicherungen erst im aktiven Wartungsmodus abfragen – vorher antwortet der Server mit 409, und das
          stand bei jedem Aufruf der Sicherung als Fehler in der Konsole (#1290). Solange der Stand lädt: nichts. */}
      {!stand ? null : stand.stufe !== 'aktiv' ? (
        <div className="hinweis warn stapel">
          <p>
            {tn('werkbank.wiederherstellung.damit-niemand-gleichzeitig-arbeitet', {
              b: <strong>{t('werkbank.wiederherstellung.wiederherstellen-geht-nur-im')}</strong>,
            })}
          </p>
          <div>
            <KnopfLink to="/werkbank/wartung#wartungsmodus" groesse="klein">
              {t('werkbank.wiederherstellung.zum-wartungsmodus')}
            </KnopfLink>
          </div>
        </div>
      ) : (
        <WiederherstellungsAssistent frisch={false} gestartet={() => void aktualisieren()} />
      )}
    </>
  );
}
