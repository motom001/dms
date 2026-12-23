import { useEffect, useState } from 'react';
import type { Benutzer } from '../../../../shared/src/model';
import { kontoApi } from '../../api/konto';
import { t } from '../../sprache';
import { Knopf } from '../../bausteine';
import { datumZeit, herkunft, type Aktion } from './hilfen';

/**
 * Herkunft eines Benutzers in „Anmeldung und Sicherheit“: Verknüpfung mit dem Anbieter lösen oder – für lokale Benutzer –
 * einmal erlauben, dass die nächste Anmeldung über den Anbieter das Konto ohne Passwort verknüpft.
 */
export function AnbieterVon({ b, aktion }: { b: Benutzer; aktion: Aktion }) {
  // Ohne eingerichteten Anbieter gibt es für lokale Benutzer nichts zu verknüpfen.
  const [eingerichtet, setEingerichtet] = useState(false);
  useEffect(() => {
    kontoApi
      .benutzerAnbieter(b.id)
      .then((r) => setEingerichtet(r.eingerichtet))
      .catch(() => setEingerichtet(false));
  }, [b.id]);
  if (!b.anbieter && !eingerichtet) return null;
  const name = b.name || b.email;
  const frei = b.anbieterFreiBis && Date.parse(b.anbieterFreiBis) > Date.now() ? b.anbieterFreiBis : null;
  return (
    <div id="anbieter-von">
      <h3 className="h4">{t('werkbank.benutzer.anbieter')}</h3>
      <p className="leise">
        {b.anbieter
          ? t('werkbank.benutzer.anbieter.verknuepft', { anbieter: herkunft(b), datumZeit: datumZeit(b.anbieter.seit) })
          : t('werkbank.benutzer.anbieter.lokal')}
        {frei && ` ${t('werkbank.benutzer.anbieter.frei', { datumZeit: datumZeit(frei) })}`}
      </p>
      <div className="knoepfe">
        {b.anbieter ? (
          <Knopf
            art="gefahr"
            symbol="zuruecksetzen"
            rueckfrage={{
              titel: t('werkbank.benutzer.anbieter.loesen.frage', { name }),
              text: t('werkbank.benutzer.anbieter.loesen.text'),
              ja: t('werkbank.benutzer.anbieter.loesen'),
            }}
            onClick={() => aktion(() => kontoApi.anbieterLoesen(b.id), t('werkbank.benutzer.anbieter.geloest'))}>
            {t('werkbank.benutzer.anbieter.loesen')}
          </Knopf>
        ) : (
          <Knopf
            art="gefahr"
            symbol="link"
            rueckfrage={{
              titel: t('werkbank.benutzer.anbieter.erlauben.frage', { name }),
              text: t('werkbank.benutzer.anbieter.erlauben.text', { email: b.email }),
              ja: t('werkbank.benutzer.anbieter.erlauben'),
            }}
            onClick={() => aktion(() => kontoApi.anbieterErlauben(b.id), t('werkbank.benutzer.anbieter.erlaubt'))}>
            {t('werkbank.benutzer.anbieter.erlauben')}
          </Knopf>
        )}
      </div>
    </div>
  );
}
