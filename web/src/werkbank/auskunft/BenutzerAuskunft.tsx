import { useEffect, useState } from 'react';
import { fortschrittText, type Auftrag } from '../../../../shared/src/auftrag';
import {
  AUSKUNFT_PASSWORT_MIN,
  type AuskunftStand,
  type BenutzerAuskunftVorschau,
  type Datenschutz,
} from '../../../../shared/src/auskunft';
import type { Benutzer } from '../../../../shared/src/model';
import { betriebApi } from '../../api/betrieb';
import { datenschutzApi } from '../../api/datenschutz';
import { kontoApi } from '../../api/konto';
import { Hilfe } from '../../Hilfe';
import { geheZu, Link } from '../../ort';
import { rueckfrage } from '../../rueckfrage';
import { t } from '../../sprache';
import { Feld, HakenFeld, Knopf } from '../../bausteine';
import { AuskunftFertig } from './AuskunftFertig';
import { zufallsPasswort } from './wahl';

/**
 * Auskunft für Benutzer (#471): Daten eines Benutzerkontos nach Art. 15 DSGVO – auch für deaktivierte Benutzer. Klar
 * getrennt von der Auskunft über Mappen: Benutzer wählen, sehen, was hineinkommt (als Zahlen), Angaben, erzeugen. Die
 * ZIP liegt danach wie jede Auskunft in der Liste (herunterladen, zustellen, löschen).
 */
export function BenutzerAuskunft({
  einstellung,
  nachher,
  zustellen,
}: {
  einstellung: Datenschutz;
  nachher(): Promise<void>;
  zustellen(id: string): void;
}) {
  const [alle, setAlle] = useState<Benutzer[]>([]);
  const [id, setId] = useState(() => new URLSearchParams(location.search).get('id') ?? '');
  const [vorschau, setVorschau] = useState<BenutzerAuskunftVorschau | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [empfaenger, setEmpfaenger] = useState(einstellung.empfaenger);
  const [anmerkung, setAnmerkung] = useState('');
  const [passwort, setPasswort] = useState('');
  const [geprueft, setGeprueft] = useState(false);
  const [auftrag, setAuftrag] = useState<Auftrag | null>(null);

  useEffect(() => {
    kontoApi.benutzer().then(
      (l) => setAlle(l.filter((b) => !b.art)),
      (e: Error) => setFehler(e.message),
    );
  }, []);
  useEffect(() => {
    setVorschau(null);
    setGeprueft(false);
    setAuftrag(null);
    if (!id) return;
    datenschutzApi.benutzerAuskunftVorschau(id).then(setVorschau, (e: Error) => setFehler(e.message));
  }, [id]);
  useEffect(() => {
    if (auftrag?.status !== 'laeuft') return;
    const timer = setInterval(
      () =>
        void betriebApi.auftrag().then((a) => {
          setAuftrag(a);
          if (a?.status !== 'laeuft') void nachher();
        }),
      1000,
    );
    return () => clearInterval(timer);
  }, [auftrag?.status, nachher]);

  async function erzeugen() {
    if (
      !passwort &&
      !(await rueckfrage({
        titel: t('werkbank.datenschutz.ohne-passwort-erzeugen'),
        text: t('werkbank.datenschutz.die-zip-datei-ist'),
        ja: t('werkbank.datenschutz.ohne-passwort-erzeugen-2'),
      }))
    )
      return;
    setFehler(undefined);
    try {
      setAuftrag(await datenschutzApi.benutzerAuskunftStarten(id, { geprueft, passwort, empfaenger, anmerkung }));
    } catch (e) {
      setFehler((e as Error).message);
    }
  }

  const pwFehler = !!passwort && passwort.length < AUSKUNFT_PASSWORT_MIN;
  const fertig = auftrag?.status === 'fertig' && auftrag.art === 'auskunft' ? (auftrag.ergebnis as AuskunftStand) : null;
  return (
    <section className="blatt" id="auskunft-benutzer">
      <h2 className="h3">
        {t('werkbank.auskunft.benutzer.titel')} <Hilfe ort="werkbank.auskunft-benutzer" />
      </h2>
      <Feld beschriftung={t('werkbank.auskunft.benutzer.wer')}>
        {(v) => (
          <select
            {...v}
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              geheZu(`/werkbank/auskuenfte/benutzer${e.target.value ? `?id=${encodeURIComponent(e.target.value)}` : ''}`, true);
            }}>
            <option value="">{t('werkbank.auskunft.benutzer.waehlen')}</option>
            {alle.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name || b.email}
                {b.aktiv ? '' : ` (${t('werkbank.auskunft.benutzer.deaktiviert')})`}
              </option>
            ))}
          </select>
        )}
      </Feld>
      {fehler && (
        <div className="hinweis schlecht" role="alert">
          <p>{fehler}</p>
        </div>
      )}
      {vorschau && inhalt(vorschau)}
      {vorschau && (
        <>
          <h3 className="h4">{t('werkbank.auskunft.benutzer.angaben')}</h3>
          <div className="raster">
            <Feld
              beschriftung={t('werkbank.datenschutz.empfaenger-der-daten')}
              hinweis={t('werkbank.datenschutz.steht-auf-dem-deckblatt')}
              className="breit">
              <textarea rows={2} value={empfaenger} onChange={(e) => setEmpfaenger(e.target.value)} />
            </Feld>
            <Feld
              beschriftung={t('werkbank.datenschutz.anmerkung')}
              optional
              hinweis={t('werkbank.datenschutz.optional-steht-auf-dem')}
              className="breit">
              <textarea rows={2} value={anmerkung} onChange={(e) => setAnmerkung(e.target.value)} />
            </Feld>
            <Feld
              beschriftung={t('werkbank.datenschutz.passwort-fuer-die-zip')}
              optional
              hinweis={t('werkbank.datenschutz.optional-aes-256-mindestens', { AUSKUNFT_PASSWORT_MIN })}>
              {(v) => (
                <span className="zeile-umbruch">
                  <input
                    {...v}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={passwort}
                    onChange={(e) => setPasswort(e.target.value)}
                    className="mono"
                  />
                  <Knopf groesse="klein" onClick={() => setPasswort(zufallsPasswort())}>
                    {t('werkbank.datenschutz.vorschlagen')}
                  </Knopf>
                </span>
              )}
            </Feld>
          </div>
          {pwFehler && <p className="fehlertext klein">{t('werkbank.datenschutz.mindestens-zeichen', { AUSKUNFT_PASSWORT_MIN })}</p>}
          {passwort && !pwFehler && <p className="leise klein">{t('werkbank.datenschutz.teile-das-passwort-getrennt')}</p>}
          <HakenFeld beschriftung={t('werkbank.auskunft.benutzer.geprueft')}>
            <input type="checkbox" checked={geprueft} onChange={(e) => setGeprueft(e.target.checked)} />
          </HakenFeld>
          {auftrag?.status === 'laeuft' && (
            <p className="leise" role="status">
              {fortschrittText(auftrag)}
            </p>
          )}
          {auftrag?.status === 'fehler' && (
            <p className="fehlertext" role="alert">
              {auftrag.fehler}
            </p>
          )}
          {fertig ? (
            <AuskunftFertig
              f={fertig}
              zustellen={zustellen}
              nachher={nachher}
              neu={() => {
                setAuftrag(null);
                setGeprueft(false);
              }}
            />
          ) : (
            <div className="knoepfe">
              <Knopf
                art="haupt"
                gesperrt={!geprueft || pwFehler}
                laeuft={auftrag?.status === 'laeuft'}
                laeuftText={t('werkbank.datenschutz.wird-erzeugt')}
                onClick={() => void erzeugen()}>
                {t('werkbank.datenschutz.auskunft-erzeugen')}
              </Knopf>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Was hineinkommt – als Zahlen; was nie hineinkommt, steht darunter. */
function inhalt(v: BenutzerAuskunftVorschau) {
  const n = v.anzahl;
  const zeilen: Array<[string, string]> = [
    [
      t('werkbank.auskunft.benutzer.profil'),
      v.benutzer.aktiv ? t('werkbank.auskunft.benutzer.aktiv') : t('werkbank.auskunft.benutzer.deaktiviert'),
    ],
    [
      t('werkbank.auskunft.benutzer.mappe'),
      v.mappe
        ? t('werkbank.auskunft.benutzer.mappe.ja', { dokumente: n.dokumente, notizen: n.notizen, historie: n.historie })
        : t('werkbank.auskunft.benutzer.mappe.nein'),
    ],
    [
      t('werkbank.auskunft.benutzer.anmeldung'),
      t('werkbank.auskunft.benutzer.anmeldung.text', { sitzungen: n.sitzungen, passkeys: n.passkeys, schluessel: n.apiSchluessel }),
    ],
    [t('werkbank.auskunft.benutzer.zwei-faktor'), v.zweiFaktor ? t('werkbank.auskunft.benutzer.an') : t('werkbank.auskunft.benutzer.aus')],
    [
      t('werkbank.auskunft.benutzer.aufgaben'),
      t('werkbank.auskunft.benutzer.aufgaben.text', { aufgaben: n.aufgaben, favoriten: n.favoriten }),
    ],
    [t('werkbank.auskunft.benutzer.taetigkeiten'), String(n.taetigkeiten)],
  ];
  return (
    <>
      <h3 className="h4">{t('werkbank.auskunft.benutzer.inhalt')}</h3>
      <dl className="index">
        {zeilen.map(([k, w]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{w}</dd>
          </div>
        ))}
      </dl>
      {v.gekuerzt && <p className="hinweis warn">{t('werkbank.auskunft.benutzer.gekuerzt')}</p>}
      <p className="leise klein">{t('werkbank.auskunft.benutzer.nie')}</p>
      {v.mappe && (
        <p className="leise klein">
          <Link to={`/werkbank/benutzer/${v.benutzer.id}`} className="verweis">
            {t('werkbank.auskunft.benutzer.zum-benutzer')}
          </Link>
        </p>
      )}
    </>
  );
}
