import { useEffect, useState, type FormEvent } from 'react';
import { betriebApi } from '../api/betrieb';
import { kontoApi } from '../api/konto';
import { MailVersand } from './MailVersand';
import type { BetriebZustand } from './betriebZustand';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { t, tn } from '../sprache';
import { abfangen, Feld, Knopf, Schalter } from '../bausteine';
import { Kopf } from './Kopf';
import { PcZugriff } from './PcZugriff';
import { HandbuchMitBildern } from './HandbuchMitBildern';

/**
 * E-Mail-Versand und Adresse des DMS (#37) – früher Umgebungsvariablen (SMTP_*, APP_URL),
 * jetzt hier gepflegt, sofort wirksam und testbar.
 */
export function BetriebPanel({ b }: { b: BetriebZustand }) {
  useEffect(() => {
    void b.laden();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim ersten Anzeigen laden
  if (b.fehler)
    return (
      <div className="hinweis schlecht">
        <p>{b.fehler}</p>
      </div>
    );
  if (!b.stand) return <p className="leise">{t('werkbank.betrieb.lade')}</p>;
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.betrieb.e-mail-und-adresse')} ueber={t('werkbank.betrieb.werkbank')} hilfe="werkbank.betrieb">
        <p className="leise">{t('werkbank.betrieb.wie-ablago-e-mails')}</p>
      </Kopf>
      {/* Am PC (#1960): wer Ablago auf diesem PC erreicht – nur, wenn Ablago als Programm auf dem PC läuft. */}
      <PcZugriff />
      <Adresse b={b} />
      {/* #813: Adresse und Passwort genügen; Vorschläge, Server finden, Erweitert, OAuth. */}
      <MailVersand key={JSON.stringify(b.stand.mail)} b={b} />
      <HilfeOnline b={b} />
    </div>
  );
}

/** Anderer Name (Domain) als bisher? Dann passen vorhandene Passkeys nicht mehr (#811). Port und Pfad zählen nicht. */
function anderer(neu: string, alt: string | null | undefined): boolean {
  const name = (x: string) => {
    try {
      return new URL(/^[a-z]+:\/\//i.test(x) ? x : `http://${x}`).hostname.toLowerCase();
    } catch {
      return '';
    }
  };
  return !!neu.trim() && !!alt && name(neu.trim()) !== '' && name(neu.trim()) !== name(alt);
}

function Adresse({ b }: { b: BetriebZustand }) {
  const s = b.stand!;
  const [adresse, setAdresse] = useState(s.adresse);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  // Passkey-Pflicht an (#811)? Dann warnen, bevor die Adresse ohne https:// gespeichert wird. Ohne Recht auf den
  // Anmeldeschutz gibt es die Angabe nicht – dann ohne Warnung.
  const [pflicht, setPflicht] = useState(false);
  useEffect(() => {
    kontoApi
      .passkeyPflicht()
      .then((p) => setPflicht(p.admin || p.mitglied))
      .catch(() => setPflicht(false));
  }, []);
  const ent = useEntwurf(s.adresse, adresse.trim(), {
    zuruecksetzen: () => {
      setAdresse(s.adresse);
      setMeldung(undefined);
    },
  });
  async function speichern(ev?: FormEvent, wert = adresse) {
    ev?.preventDefault();
    try {
      const n = await betriebApi.adresseSpeichern(wert);
      b.setStand({ ...b.stand!, ...n });
      setAdresse(n.adresse);
      setMeldung({ art: 'gut', text: n.adresse ? t('werkbank.betrieb.gespeichert') : t('werkbank.betrieb.keine-adresse-gepflegt-links') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  return (
    <form
      className="blatt"
      id="adresse"
      onSubmit={abfangen(speichern, (text) => setMeldung({ art: 'schlecht', text }))}
      onKeyDown={ent.tasten}>
      <h2 className="h3">{t('werkbank.betrieb.adresse-von-ablago')}</h2>
      <p className="leise">{tn('werkbank.betrieb.unter-dieser-adresse-oeffnen', { span: <span className="mono">{'https://'}</span> })}</p>
      <Feld beschriftung={t('werkbank.betrieb.adresse-2')} hinweis={t('werkbank.betrieb.z-b-http-nas')}>
        <input
          value={adresse}
          onChange={(e) => setAdresse(e.target.value)}
          placeholder={s.vorschlag ?? 'http://nas.home.arpa:8080'}
          inputMode="url"
          autoComplete="off"
        />
      </Feld>
      {!s.adresse && (
        <div className="hinweis info">
          <p>
            {t('werkbank.betrieb.noch-keine-adresse-gepflegt')}
            {s.vorschlag ? <> {tn('werkbank.betrieb.hier', { span: <span className="mono">{s.vorschlag}</span> })}</> : ''}.
          </p>
          {s.vorschlag && (
            <Knopf
              groesse="klein"
              onClick={() => {
                setAdresse(s.vorschlag!);
                return speichern(undefined, s.vorschlag!);
              }}>
              {t('werkbank.betrieb.diese-adresse-uebernehmen')}
            </Knopf>
          )}
        </div>
      )}
      {s.adresse.startsWith('https://') && s.vorschlag?.startsWith('http://') && (
        <div className="hinweis warn">
          <p>
            {tn('werkbank.betrieb.du-rufst-ablago-gerade', {
              span: <span className="mono">{t('werkbank.betrieb.trust-proxy')}</span>,
              span2: <span className="mono">{t('werkbank.betrieb.false')}</span>,
            })}
          </p>
        </div>
      )}
      {/* Passkeys (#811) gelten nur für den Namen, unter dem sie angelegt wurden: vor dem Speichern darauf hinweisen. */}
      {anderer(adresse, s.adresse || s.vorschlag) && (
        <div className="hinweis warn" id="adresse-passkeys">
          <p>{t('werkbank.betrieb.passkeys')}</p>
        </div>
      )}
      {pflicht && !adresse.trim().toLowerCase().startsWith('https://') && (
        <div className="hinweis warn" id="adresse-passkey-pflicht">
          <p>{t('werkbank.betrieb.passkey-pflicht')}</p>
        </div>
      )}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
      <Speicherleiste ent={ent} gegenstand={t('werkbank.betrieb.adresse-2')} />
    </form>
  );
}

/**
 * Hilfe online öffnen (#1560): Der Server leitet /hilfe/… dann auf help.ablago.app um (mit Bildern). Vorgabe aus. Der
 * Link darunter öffnet immer das eingebaute Handbuch (`?eingebaut`), damit es auch ohne Internet erreichbar bleibt.
 */
function HilfeOnline({ b }: { b: BetriebZustand }) {
  const s = b.stand!;
  return (
    <section className="blatt" id="hilfe-online">
      <h2 className="h3">{t('werkbank.betrieb.hilfe')}</h2>
      <Schalter
        id="hilfe-online-schalter"
        an={s.hilfeOnline}
        setze={async (an) => b.setStand({ ...b.stand!, ...(await betriebApi.hilfeOnlineSpeichern(an)) })}
        beschriftung={t('werkbank.betrieb.hilfe-online-oeffnen')}
        hinweis={t('werkbank.betrieb.hilfe-online-hinweis')}
      />
      <p>
        <a className="verweis" href="/hilfe/?eingebaut" target="_blank" rel="noopener">
          {t('werkbank.betrieb.eingebautes-handbuch-oeffnen')}
        </a>
      </p>
      {/* Handbuch mit Bildern (#2115): eingebaute Hilfe samt Bildschirmfotos nachladen. */}
      <HandbuchMitBildern />
    </section>
  );
}
