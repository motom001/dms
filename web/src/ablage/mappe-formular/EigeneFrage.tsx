import { useState } from 'react';
import { mappenApi, type MappeDetails } from '../../api/mappen';
import { Knopf } from '../../bausteine';
import { useDaten } from '../../daten';
import { t } from '../../sprache';

/** Persönliche Einstellung: Organisationen, zu denen diese Person „Nein“ gesagt hat. */
const GEFRAGT = 'eigene_organisation_gefragt';
const GEFRAGT_MAX = 50;
const gefragt = (w: unknown): string[] => (Array.isArray(w) ? w.filter((x): x is string => typeof x === 'string') : []);

/**
 * Trägt sich eine Person selbst als Aussteller ein und gilt die Organisation nicht als eigene, fragt Ablago einmal nach
 * (#2654): „Ja“ setzt das Merkmal an der Organisation, „Nein“ merkt sich Ablago für diese Person.
 */
export function EigeneFrage({ frage, neuLaden }: { frage: NonNullable<MappeDetails['eigeneFrage']>; neuLaden?: () => Promise<void> }) {
  const d = useDaten();
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const schon = gefragt(d.einstellungen[GEFRAGT]);
  if (schon.includes(frage.id)) return null;
  const ja = async () => {
    setLaeuft(true);
    setFehler('');
    try {
      await mappenApi.mappeAendern(frage.id, { werte: { [frage.feld]: true } });
      await Promise.all([d.neuLaden(), neuLaden?.()]);
    } catch (e) {
      setFehler((e as Error).message);
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <div className="hinweis info stapel" role="group" aria-label={t('ablage.eigene-frage.name')} data-anker="mappe.eigene-frage">
      <p>
        <strong>{t('ablage.eigene-frage.frage', { name: frage.titel })}</strong> {t('ablage.eigene-frage.folge')}
      </p>
      {fehler && <p role="alert">{fehler}</p>}
      <div className="knoepfe">
        <Knopf art="neben" groesse="klein" gesperrt={laeuft} onClick={() => void ja()}>
          {t('ablage.eigene-frage.ja')}
        </Knopf>
        <Knopf groesse="klein" gesperrt={laeuft} onClick={() => d.setzeEinstellung(GEFRAGT, [...schon, frage.id].slice(-GEFRAGT_MAX))}>
          {t('ablage.eigene-frage.nein')}
        </Knopf>
      </div>
    </div>
  );
}
