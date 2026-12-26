/**
 * Neues Postfach mit Hilfe (#2495): Adresse → Server (eingebaute Liste, sonst fragen und bestätigen lassen wie beim
 * Versand, #2500) → Passwort mit den Schritten des Anbieters → „Welche E-Mails darf ich holen?“ → Probe. Gespeichert wird
 * über dieselbe Leiste wie bei den Feldern für Fachleute.
 */
import { anbieterFuerServer, type MailHinweis } from '../../../../shared/src/mailanbieter';
import type { PostfachEingabe } from '../../api/eingaenge';
import { Feld, FeldGruppe, HakenFeld, Knopf } from '../../bausteine';
import { HilfeVerweis } from '../../Hilfe';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { FundBestaetigen, GefragtZeile, Nachfragen } from '../mail/Serversuche';
import type { Auswahl, PostfachHilfeZustand } from './hilfe-zustand';
import { Probe } from './Probe';

type Setze = (x: Partial<PostfachEingabe>) => void;

export function PostfachHilfe({ h, e, setze, darfNetz }: { h: PostfachHilfeZustand; e: PostfachEingabe; setze: Setze; darfNetz: boolean }) {
  const { suche, sucht, anbieter } = h;
  return (
    <div className="blatt stapel">
      <Feld beschriftung={t('werkbank.postfaecher.hilfe.adresse')} hinweis={t('werkbank.postfaecher.hilfe.adresse-hinweis')}>
        <input
          id="pf-adresse"
          type="email"
          value={h.adresse}
          autoComplete="off"
          spellCheck={false}
          onChange={(x) => h.setAdresse(x.target.value)}
          onBlur={h.adresseFertig}
        />
      </Feld>
      {h.fehler && (
        <p className="fehlertext" role="alert">
          {h.fehler}
        </p>
      )}
      {suche?.frage && (
        <Nachfragen domain={suche.domain} sucht={sucht} darfNetz={darfNetz} ja={() => void h.finden()} nein={() => h.selbst()} />
      )}
      {h.offen && suche && (
        <FundBestaetigen
          suche={suche}
          anbieter={anbieterFuerServer(suche.fund!.host)?.name}
          verbindung={VERBINDUNG[suche.fund!.verbindung]}
          ja={h.bestaetigen}
          nein={() => h.selbst()}
        />
      )}
      {suche && !suche.fund && !suche.frage && <NichtGefunden h={h} />}
      {e.server && h.nurOAuth && <Microsoft h={h} />}
      {e.server && !h.nurOAuth && (
        <>
          <p className="leise klein">
            {anbieter ? t('werkbank.mail.ueber', { anbieter: anbieter.name }) : t('werkbank.mail.ueber-server')}{' '}
            <span className="mono">
              {e.server}:{e.port}
            </span>
          </p>
          <Passwort h={h} e={e} setze={setze} />
          <WelcheMails h={h} e={e} setze={setze} />
          <Probe eingabe={h.eingabe} fehlt={h.fehlt} />
        </>
      )}
    </div>
  );
}

const VERBINDUNG = { ssl: 'SSL/TLS', starttls: 'STARTTLS', keine: '–' } as const;

/** Kein Server gefunden: Thunderbird-Datenbank auf Knopfdruck oder selbst eintragen. */
function NichtGefunden({ h }: { h: PostfachHilfeZustand }) {
  const domain = h.suche!.domain;
  return (
    <div className="hinweis info mail-vorschlag" role="status">
      <p>
        <strong>{t('werkbank.mail.nicht-gefunden', { domain })}</strong> {t('werkbank.postfaecher.hilfe.nicht-gefunden')}
      </p>
      <GefragtZeile suche={h.suche} />
      <p className="leise klein">{t('werkbank.mail.thunderbird.text', { domain })}</p>
      <div className="knoepfe">
        <Knopf groesse="klein" laeuft={h.sucht} laeuftText={t('werkbank.mail.sucht')} onClick={() => h.finden(true)}>
          {t('werkbank.mail.thunderbird')}
        </Knopf>
        <Knopf groesse="klein" onClick={() => h.selbst()}>
          {t('werkbank.mail.frage.nein')}
        </Knopf>
      </div>
    </div>
  );
}

/** Outlook.com und Microsoft 365: offen sagen, dass es eine App-Registrierung braucht, und den einfacheren Weg nennen. */
function Microsoft({ h }: { h: PostfachHilfeZustand }) {
  return (
    <div className="hinweis info mail-vorschlag" role="status">
      <p>
        <strong>{t('werkbank.postfaecher.hilfe.microsoft', { anbieter: h.anbieter!.name })}</strong>
      </p>
      <p>{t('werkbank.postfaecher.hilfe.microsoft-weiterleitung')}</p>
      <p>
        {t('werkbank.postfaecher.hilfe.microsoft-app')}{' '}
        <HilfeVerweis ort="werkbank.postfaecher.oauth">{t('werkbank.postfaecher.hilfe.anleitung')}</HilfeVerweis>
      </p>
      <div className="knoepfe">
        <Knopf groesse="klein" onClick={() => h.selbst({ anmeldung: 'oauth', anbieter: 'microsoft', passwort: '' })}>
          {t('werkbank.postfaecher.hilfe.microsoft-weiter')}
        </Knopf>
      </div>
    </div>
  );
}

/** Ein Schritt mit Link zur Hilfe des Anbieters. */
function Schritt({ s, anbieter }: { s: MailHinweis; anbieter: string }) {
  return (
    <>
      {t.frei(s.text, { anbieter })}
      {s.link && (
        <>
          {' '}
          <a className="verweis" href={s.link} target="_blank" rel="noreferrer noopener">
            {t('werkbank.mail.hilfe-anbieter', { anbieter })} <Symbol name="extern" />
          </a>
        </>
      )}
    </>
  );
}

/** Das Passwort mit den Schritten, wie man beim Anbieter das richtige bekommt. */
function Passwort({ h, e, setze }: { h: PostfachHilfeZustand; e: PostfachEingabe; setze: Setze }) {
  const { anbieter } = h;
  return (
    <>
      {h.vomVersand ? null : anbieter?.abholen ? (
        <div className="hinweis info mail-vorschlag">
          <p>
            <strong>{t('werkbank.postfaecher.hilfe.passwort-weg', { anbieter: anbieter.name })}</strong>
          </p>
          {anbieter.abholen.length === 1 ? (
            <p>
              <Schritt s={anbieter.abholen[0]} anbieter={anbieter.name} />
            </p>
          ) : (
            <ol className="postfach-schritte">
              {anbieter.abholen.map((s) => (
                <li key={s.text}>
                  <Schritt s={s} anbieter={anbieter.name} />
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <p className="leise">{t('werkbank.postfaecher.hilfe.passwort-allgemein')}</p>
      )}
      {h.versandPasst && (
        <HakenFeld
          beschriftung={t('werkbank.postfaecher.hilfe.versandpasswort')}
          hinweis={t('werkbank.postfaecher.hilfe.versandpasswort-hinweis')}>
          <input id="pf-versandpasswort" type="checkbox" checked={h.vomVersand} onChange={(x) => h.setVomVersand(x.target.checked)} />
        </HakenFeld>
      )}
      {!h.vomVersand && (
        <Feld beschriftung={t('werkbank.postfaecher.passwort')} hinweis={t('werkbank.postfaecher.wird-verschluesselt-gespeichert')}>
          <input
            id="pf-passwort"
            type="password"
            autoComplete="new-password"
            value={e.passwort ?? ''}
            onChange={(x) => setze({ passwort: x.target.value })}
          />
        </Feld>
      )}
    </>
  );
}

const AUSWAHL: Auswahl[] = ['ordner', 'absender', 'alles'];

/** „Welche E-Mails darf ich holen?“ in Alltagsworten; daraus werden Ordner, Absender und was danach geschieht. */
function WelcheMails({ h, e, setze }: { h: PostfachHilfeZustand; e: PostfachEingabe; setze: Setze }) {
  return (
    <>
      <FeldGruppe beschriftung={t('werkbank.postfaecher.hilfe.welche')}>
        {AUSWAHL.map((a) => (
          <label key={a} className="wahl-zeile">
            <input type="radio" name="pf-auswahl" checked={h.auswahl === a} onChange={() => h.setAuswahl(a)} />
            <span>
              <strong>{t(`werkbank.postfaecher.hilfe.welche-${a}`)}</strong>
              <br />
              <span className="leise">{t(`werkbank.postfaecher.hilfe.welche-${a}-text`)}</span>
            </span>
          </label>
        ))}
      </FeldGruppe>
      {h.auswahl === 'absender' && (
        <>
          <Feld beschriftung={t('werkbank.postfaecher.hilfe.absender')} hinweis={t('werkbank.postfaecher.hilfe.absender-hinweis')}>
            <input
              id="pf-absender"
              value={String(e.absender)}
              placeholder={t('werkbank.postfaecher.rechnung-stadtwerke-example-bank')}
              onChange={(x) => setze({ absender: x.target.value })}
            />
          </Feld>
          <HakenFeld beschriftung={t('werkbank.postfaecher.hilfe.aeltere')} hinweis={t('werkbank.postfaecher.hilfe.aeltere-hinweis')}>
            <input id="pf-aeltere" type="checkbox" checked={h.aeltere} onChange={(x) => h.setAeltere(x.target.checked)} />
          </HakenFeld>
        </>
      )}
    </>
  );
}
