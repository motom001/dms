import { useEffect, useId, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { t } from '../../sprache';
import { Knopf } from '../../bausteine';

/** Länger steht der Code nicht offen (#1478). */
export const QR_SICHTBAR_MS = 5 * 60 * 1000;

/**
 * Einladungs- oder Passwort-Link als QR-Code (#1478), zum Scannen mit dem Handy der neuen Person. Erst fragt der Server
 * nach (der Link gilt danach höchstens 1 Stunde; für ein bestehendes Konto mit frischer Anmeldung und Mail an die
 * Person), dann zeichnet der Browser den Code selbst – nichts geht nach außen. Kein Herunterladen, kein Teilen. Der Dialog
 * schließt sich mit „Schließen“, Esc, beim Verlassen der Seite und spätestens nach 5 Minuten.
 */
export function LinkQrCode({
  link,
  passwortLink,
  bestaetigt,
  schliessen,
}: {
  link: string;
  /** Passwort-Link für ein bestehendes Konto statt Einladung: anderer Hinweis. */
  passwortLink: boolean;
  /** Der Server hat diesen Link schon als QR-Code bestätigt – nicht noch einmal fragen (keine zweite Mail). */
  bestaetigt: () => Promise<void>;
  schliessen: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const bild = useRef<HTMLCanvasElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [bereit, setBereit] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const zu = useRef(schliessen);
  zu.current = schliessen;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
    knopf.current?.focus();
    const weg = () => zu.current();
    const verborgen = () => document.visibilityState === 'hidden' && zu.current();
    const uhr = setTimeout(weg, QR_SICHTBAR_MS);
    window.addEventListener('pagehide', weg);
    document.addEventListener('visibilitychange', verborgen);
    return () => {
      clearTimeout(uhr);
      window.removeEventListener('pagehide', weg);
      document.removeEventListener('visibilitychange', verborgen);
    };
  }, []);

  useEffect(() => {
    let aus = false;
    void (async () => {
      try {
        await bestaetigt();
        if (aus || !bild.current) return;
        await QRCode.toCanvas(bild.current, link, { margin: 2, width: 240, errorCorrectionLevel: 'M' });
        if (!aus) setBereit(true);
      } catch (e) {
        if (!aus) setFehler((e as Error).message);
      }
    })();
    return () => {
      aus = true;
    };
  }, [bestaetigt, link]);

  return (
    <dialog
      ref={ref}
      className="rueckfrage link-qr"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-x`}
      onCancel={(e) => {
        e.preventDefault();
        schliessen();
      }}>
      <h2 id={`${id}-t`}>{t('werkbank.benutzer.qr.titel')}</h2>
      <div id={`${id}-x`} className="rueckfrage-text">
        <p>{t(passwortLink ? 'werkbank.benutzer.qr.hinweis-passwort' : 'werkbank.benutzer.qr.hinweis')}</p>
        {bereit && <p className="leise klein">{t('werkbank.benutzer.qr.gueltig')}</p>}
      </div>
      {fehler ? (
        <p className="hinweis schlecht" role="alert">
          {fehler}
        </p>
      ) : (
        <div className="link-qr-bild">
          {!bereit && <p className="leise">{t('werkbank.benutzer.qr.erzeuge')}</p>}
          <canvas
            ref={bild}
            hidden={!bereit}
            role="img"
            aria-label={t('werkbank.benutzer.qr.bild')}
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>
      )}
      <div className="rueckfrage-knoepfe">
        <Knopf ref={knopf} art="haupt" onClick={schliessen}>
          {t('werkbank.benutzer.schliessen')}
        </Knopf>
      </div>
    </dialog>
  );
}
