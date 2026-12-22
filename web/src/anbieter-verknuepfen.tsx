import { useState, type ReactNode } from 'react';
import { kontoApi, type ZweiteWege } from './api/konto';
import { Karte } from './kartenseite';
import { useAbsenden } from './absenden';
import { Feld, Knopf } from './bausteine';
import { t } from './sprache';

interface Props {
  kennung: string;
  fertig: () => Promise<void>;
  zurueck: () => void;
  /** Zweiter Schritt (Code-App, Passkey) wie bei der Anmeldung mit E-Mail-Adresse. */
  zweiterSchritt: (kennung: string, wege: ZweiteWege | undefined, fertig: () => Promise<void>) => ReactNode;
}

/** Vorhandenes Konto mit dem Anbieter verknüpfen: Das Passwort beweist, dass es der Person gehört. */
export function AnbieterVerknuepfen({ kennung, fertig, zurueck, zweiterSchritt }: Props) {
  const [pw, setPw] = useState('');
  const [zweiter, setZweiter] = useState<{ kennung: string; wege?: ZweiteWege } | null>(null);
  const f = useAbsenden(async () => {
    const r = await kontoApi.anbieterVerknuepfen(kennung, pw);
    setPw('');
    if (r.zweiterSchritt) {
      setZweiter({ kennung: r.zweiterSchritt, wege: r.wege });
      return;
    }
    await fertig();
  });
  if (zweiter) return zweiterSchritt(zweiter.kennung, zweiter.wege, fertig);
  return (
    <Karte titel={t('anmeldung.verknuepfen.titel')} unter={t('anmeldung.verknuepfen.text')}>
      <form className="stapel" onSubmit={f.absenden}>
        <Feld beschriftung={t('anmeldung.verknuepfen.passwort')} fehler={f.fehler}>
          <input
            id="verknuepfen-passwort"
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </Feld>
        <Knopf art="haupt" type="submit" laeuft={f.sendet} laeuftText={t('anmeldung.pruefe')}>
          {t('anmeldung.verknuepfen.knopf')}
        </Knopf>
      </form>
      <p className="leise klein">{t('anmeldung.verknuepfen.hilfe')}</p>
      <Knopf onClick={zurueck}>{t('anmeldung.zurueck')}</Knopf>
    </Karte>
  );
}
