import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiFehler } from './api/anfrage';
import { kontoApi, type WartungOeffentlich, type ZweiteWege } from './api/konto';
import { Karte } from './kartenseite';
import { kachelName } from './kachelname';
import { WartungsHinweis } from './wartung';
import { Hilfe } from './Hilfe';
import { passkeysImBrowser, passkeyVerwenden } from './passkey';
import { t } from './sprache';
import { abfangen, fehlerText, Feld, Knopf } from './bausteine';

interface Props {
  /** Kacheln vom Server; ein Eintrag ohne Namen = genau ein Konto, nur das Passwortfeld. */
  konten: Array<{ id: string; name: string }>;
  /** Passwort abgeschaltet (#1964): gleich hinein. */
  ohnePasswort: boolean;
  wartung?: WartungOeffentlich | null;
  passkey: boolean;
  fertig: () => Promise<void>;
  /** Zweiter Schritt (Code-App #242, Passkey #811) wie bei der Anmeldung mit E-Mail-Adresse. */
  zweiterSchritt: (kennung: string, wege?: ZweiteWege) => ReactNode;
}

/** Anfangsbuchstabe für die Kachel – der Name steht darunter. */
const anfang = (name: string) => (name.trim()[0] ?? '?').toLocaleUpperCase();

/**
 * Anmeldung in der Schutzart „Nur ein Passwort“ (#1963): bei einem Konto nur das Passwortfeld, bei mehreren zuerst die
 * Kacheln mit Namen, dann das Passwort. Der Kennworthinweis erscheint erst nach einem Fehlversuch – er kommt nur mit
 * der Antwort auf ein falsches Passwort. Ist das Passwort abgeschaltet (#1964), meldet die Seite gleich an.
 */
export function NurPasswortAnmelden({ konten, ohnePasswort, wartung, passkey, fertig, zweiterSchritt }: Props) {
  const allein = konten.length === 1 && !konten[0].name;
  const [konto, setKonto] = useState<{ id: string; name: string } | null>(allein ? konten[0] : null);
  const [pw, setPw] = useState('');
  const [fehler, setFehler] = useState<string>();
  const [hinweis, setHinweis] = useState('');
  const [sendet, setSendet] = useState(false);
  const [vergessen, setVergessen] = useState(false);
  const [kennung, setKennung] = useState<{ kennung: string; wege?: ZweiteWege } | null>(null);
  const feld = useRef<HTMLInputElement>(null);

  const anmelden = async (passwort?: string) => {
    const r = await kontoApi.anmelden({ ...(konto && !allein ? { konto: konto.id } : {}), ...(passwort ? { passwort } : {}) });
    if (r.zweiterSchritt) {
      setKennung({ kennung: r.zweiterSchritt, wege: r.wege });
      setPw('');
      return;
    }
    await fertig();
  };

  // Passwort abgeschaltet (#1964): ohne Eingabe hinein. Schlägt das fehl (inzwischen ein zweites Konto), zeigt die Seite
  // das Passwortfeld – der nächste Status bringt dann die Kacheln.
  const [ohneVersuch, setOhneVersuch] = useState(ohnePasswort);
  useEffect(() => {
    if (!ohneVersuch) return;
    let aus = false;
    void anmelden().catch((x: unknown) => {
      if (aus) return;
      setOhneVersuch(false);
      setFehler(fehlerText(x));
    });
    return () => {
      aus = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim ersten Zeigen
  }, []);

  const absenden = abfangen(async (e: FormEvent) => {
    e.preventDefault();
    setSendet(true);
    setFehler(undefined);
    try {
      await anmelden(pw);
    } catch (x) {
      setFehler(fehlerText(x));
      // Kennworthinweis (#1963): nur nach einem Fehlversuch, nur wenn einer hinterlegt ist.
      const h = x instanceof ApiFehler ? (x.details as { hinweis?: unknown } | undefined)?.hinweis : undefined;
      if (typeof h === 'string' && h) setHinweis(h);
      setPw('');
      feld.current?.focus();
    } finally {
      setSendet(false);
    }
  }, setFehler);

  if (kennung) return <>{zweiterSchritt(kennung.kennung, kennung.wege)}</>;
  if (ohneVersuch) return <Karte titel={t('anmeldung.schutzart.oeffnet')}>{null}</Karte>;

  if (!konto)
    return (
      <Karte titel={t('anmeldung.schutzart.wer')}>
        <WartungsHinweis start={wartung} />
        <ul className="anmeldekacheln" aria-label={t('anmeldung.schutzart.wer')}>
          {konten.map((k) => (
            <li key={k.id}>
              <Knopf
                art="eigen"
                className="anmeldekachel"
                title={kachelName(k.name) !== k.name.trim() ? k.name : undefined}
                onClick={() => {
                  setKonto(k);
                  setFehler(undefined);
                  setHinweis('');
                }}>
                <span className="anmeldekachel-bild" aria-hidden="true">
                  {anfang(k.name)}
                </span>
                <span className="anmeldekachel-name">{kachelName(k.name)}</span>
              </Knopf>
            </li>
          ))}
        </ul>
      </Karte>
    );

  return (
    <Karte titel={konto.name ? t('anmeldung.schutzart.hallo', { name: konto.name }) : t('anmeldung.titel')}>
      <WartungsHinweis start={wartung} />
      {passkey && passkeysImBrowser() && (
        <div className="anmelden-passkey">
          <Knopf
            id="anmelden-passkey"
            className="breit"
            symbol="passkey"
            laeuftText={t('anmeldung.passkey.warte')}
            onClick={async () => {
              const o = await kontoApi.passkeyOptionen();
              await kontoApi.passkeyAnmelden({ kennung: o.kennung, antwort: await passkeyVerwenden(o.optionen) });
              await fertig();
            }}>
            {t('anmeldung.passkey.knopf')}
          </Knopf>
          <p className="leise klein mittig">{t('anmeldung.passkey.knopf.unter')}</p>
          <p className="trenner">{t('anmeldung.passkey.oder')}</p>
        </div>
      )}
      <form className="stapel" onSubmit={absenden}>
        <Feld beschriftung={t('anmeldung.passwort')} fehler={fehler}>
          <input
            ref={feld}
            id="anmelden-passwort"
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </Feld>
        {hinweis && (
          <div className="hinweis info" role="status">
            <p>
              <strong>{t('anmeldung.schutzart.hinweis')}</strong> {hinweis}
            </p>
          </div>
        )}
        <Knopf art="haupt" type="submit" laeuft={sendet} laeuftText={t('anmeldung.knopf.laeuft')}>
          {t('anmeldung.knopf')}
        </Knopf>
      </form>
      {!allein && (
        <Knopf
          onClick={() => {
            setKonto(null);
            setPw('');
            setFehler(undefined);
            setHinweis('');
          }}>
          {t('anmeldung.schutzart.anderes-konto')}
        </Knopf>
      )}
      {vergessen ? (
        <p className="leise klein">
          {t('anmeldung.schutzart.vergessen')} <Hilfe ort="profil.anmeldung" />
        </p>
      ) : (
        <Knopf onClick={() => setVergessen(true)}>{t('anmeldung.vergessen.link')}</Knopf>
      )}
    </Karte>
  );
}
