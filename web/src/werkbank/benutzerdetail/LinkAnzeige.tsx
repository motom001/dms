import { useCallback, useRef, useState } from 'react';
import { kontoApi, type LinkErgebnis } from '../../api/konto';
import { t } from '../../sprache';
import { Feld, Knopf } from '../../bausteine';
import { LinkQrCode } from './LinkQrCode';
import { emailAnzeige } from '../../../../shared/src/schutzart';

export function LinkAnzeige({ e, schliessen }: { e: LinkErgebnis; schliessen?: () => void }) {
  const [kopiert, setKopiert] = useState(false);
  const [qr, setQr] = useState(false);
  // Je Link fragt nur der erste QR-Code den Server (Gültigkeit kürzen, Mail, Protokoll); erneut öffnen zeichnet nur neu.
  const gezeigt = useRef<string | null>(null);
  const bestaetigt = useCallback(async () => {
    if (gezeigt.current === e.link) return;
    await kontoApi.linkAlsQrCode(e.benutzer.id);
    gezeigt.current = e.link ?? null;
  }, [e.benutzer.id, e.link]);
  if (e.mailVerschickt)
    return (
      <div className="hinweis gut">
        <p>{t('werkbank.benutzer.e-mail-an-ist', { email: e.benutzer.email })}</p>
        {schliessen && <Knopf onClick={schliessen}>{t('werkbank.benutzer.schliessen')}</Knopf>}
      </div>
    );
  return (
    <div className="hinweis info stapel">
      <p>
        {t('werkbank.benutzer.er-funktioniert-nur-einmal', {
          wert: e.mailFehler
            ? t('werkbank.benutzer.die-e-mail-an', { email: e.benutzer.email, mailFehler: e.mailFehler })
            : // Ohne Adresse (Anmeldung nur mit Passwort, #1963) steht hier der Name statt der Platzhalter-Adresse.
              t('werkbank.benutzer.schicke-diesen-link-an', { email: emailAnzeige(e.benutzer.email) || e.benutzer.name }),
        })}
      </p>
      <div className="linkzeile">
        <Feld beschriftung={t('werkbank.benutzer.link-zum-passwort-setzen')} beschriftungVerbergen>
          <input readOnly value={e.link} onFocus={(ev) => ev.target.select()} className="mono" />
        </Feld>
        <Knopf
          groesse="klein"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(e.link!);
              setKopiert(true);
            } catch {
              /* Feld ist markierbar */
            }
          }}>
          {kopiert ? t('werkbank.benutzer.kopiert') : t('werkbank.benutzer.kopieren')}
        </Knopf>
        {/* #1478: zum Scannen mit dem Handy der Person – nur auf Klick, nur kurz. */}
        <Knopf groesse="klein" onClick={() => setQr(true)}>
          {t('werkbank.benutzer.qr.zeigen')}
        </Knopf>
      </div>
      {qr && e.link && (
        <LinkQrCode link={e.link} passwortLink={!!e.benutzer.hatPasswort} bestaetigt={bestaetigt} schliessen={() => setQr(false)} />
      )}
      {schliessen && <Knopf onClick={schliessen}>{t('werkbank.benutzer.schliessen')}</Knopf>}
    </div>
  );
}
