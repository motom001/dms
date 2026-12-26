/**
 * Server aus der Adresse finden – die Fragen dazu (#2500), gemeinsam für den Versand (mail/) und das Abholen
 * (postfach/PostfachHilfe.tsx, #2495): erst fragen, dann den Fund bestätigen lassen, dabei sagen, wen Ablago gefragt hat.
 */
import { Knopf } from '../../bausteine';
import type { MailSuche } from '../../api/einrichtung';
import { t } from '../../sprache';
import { QUELLE } from './hilfen';

/** Darf Ablago im Netz nachsehen? */
export function Nachfragen({
  domain,
  sucht,
  darfNetz,
  ja,
  nein,
}: {
  domain: string;
  sucht: boolean;
  /** „Was Ablago darf“ steht auf „Auch im Netz“. */
  darfNetz: boolean;
  ja(): void;
  nein(): void;
}) {
  return (
    <div className="hinweis info mail-vorschlag" role="status">
      <p>
        <strong>{t(darfNetz ? 'werkbank.mail.frage.erlaubt' : 'werkbank.mail.frage')}</strong>
      </p>
      <p>{t('werkbank.mail.frage.text', { domain })}</p>
      <div className="knoepfe">
        <Knopf groesse="klein" laeuft={sucht} laeuftText={t('werkbank.mail.sucht')} onClick={ja}>
          {t(darfNetz ? 'werkbank.mail.frage.suchen' : 'werkbank.mail.frage.ja')}
        </Knopf>
        <Knopf groesse="klein" onClick={nein}>
          {t('werkbank.mail.frage.nein')}
        </Knopf>
      </div>
    </div>
  );
}

/** Wen Ablago gefragt hat – oder dass es niemanden gefragt hat. */
export function GefragtZeile({ suche }: { suche: MailSuche | null }) {
  if (!suche) return null;
  return (
    <p className="leise klein">
      {suche.gefragt.length ? t('werkbank.mail.gefragt', { wen: suche.gefragt.join(', ') }) : t('werkbank.mail.ohne-netz')}
    </p>
  );
}

/** „Stimmt das?“ – der gefundene Server, bevor er gilt. */
export function FundBestaetigen({
  suche,
  anbieter,
  verbindung,
  ja,
  nein,
}: {
  suche: MailSuche;
  /** Name eines bekannten Anbieters. */
  anbieter: string | undefined;
  /** Verbindungsart in Worten. */
  verbindung: string;
  ja(): void;
  nein(): void;
}) {
  const fund = suche.fund!;
  const betreiber = fund.bei ?? anbieter;
  return (
    <div className="hinweis info mail-vorschlag" role="status">
      <p>
        <strong>{betreiber ? t('werkbank.mail.stimmt.bei', { betreiber }) : t('werkbank.mail.stimmt')}</strong>
      </p>
      <p>
        {t('werkbank.mail.server')}:{' '}
        <span className="mono">
          {fund.host}:{fund.port}
        </span>{' '}
        ({verbindung}) <span className="leise klein">– {t.frei(QUELLE[fund.quelle])}</span>
      </p>
      {suche.probe && <p className={suche.probe.ok ? 'gutertext' : 'fehlertext'}>{suche.probe.meldung}</p>}
      <GefragtZeile suche={suche} />
      <div className="knoepfe">
        <Knopf groesse="klein" onClick={ja}>
          {t('werkbank.mail.stimmt.ja')}
        </Knopf>
        <Knopf groesse="klein" onClick={nein}>
          {t('werkbank.mail.frage.nein')}
        </Knopf>
      </div>
    </div>
  );
}
