/**
 * Stammdatenabgleich (#1555): Nennt das Dokument andere Angaben als eine verknüpfte Mappe – etwa eine neue IBAN beim
 * Absender –, steht hier ein Hinweis mit „In … übernehmen“ und „Ist so richtig“. Nichts ändert sich von selbst. Eine
 * abweichende IBAN ist hervorgehoben (Zahlungsbetrug) und lässt sich nur nach einer Rückfrage wegklicken. Dieselben
 * Hinweise stehen beim schnellen Zuordnen über „Wohin gehört das?“ (#2176).
 */
import { useState, type Dispatch, type SetStateAction } from 'react';
import type { Abweichung, Stammdatenhinweis } from '../../../../shared/src/erkennung';
import { mappenApi } from '../../api/mappen';
import { Knopf } from '../../bausteine';
import { rueckfrage } from '../../rueckfrage';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';
import type { Kern } from './kern';

export function Stammdatenhinweise({ z }: { z: Kern }) {
  return <Stammdatenliste liste={z.adStammdaten} setListe={z.setAdStammdaten} melde={z.setAdMeldung} />;
}

/**
 * Die Hinweise als Liste – auch beim schnellen Zuordnen über „Wohin gehört das?“ (#2176). Ohne `melde` steht die Meldung
 * nach „übernehmen“ hier selbst.
 */
export function Stammdatenliste({
  liste,
  setListe,
  melde,
}: {
  liste: Stammdatenhinweis[];
  setListe: Dispatch<SetStateAction<Stammdatenhinweis[]>>;
  melde?: (text: string) => void;
}) {
  const [meldung, setMeldung] = useState<string>();
  if (!liste.length && !meldung) return null;
  return (
    <>
      {meldung && (
        <p className="hinweis info" role="status">
          {meldung}
        </p>
      )}
      {liste.flatMap((h) =>
        h.abweichungen.map((a) => (
          <Stammdatenhinweis
            key={`${h.mappeId}:${a.art}:${a.label}`}
            h={h}
            a={a}
            melde={melde ?? setMeldung}
            weg={() =>
              setListe((l) =>
                l
                  .map((x) => (x.mappeId === h.mappeId ? { ...x, abweichungen: x.abweichungen.filter((y) => y !== a) } : x))
                  .filter((x) => x.abweichungen.length),
              )
            }
          />
        )),
      )}
    </>
  );
}

function Stammdatenhinweis({ h, a, melde, weg }: { h: Stammdatenhinweis; a: Abweichung; melde(text: string): void; weg(): void }) {
  const [fehler, setFehler] = useState<string>();
  const [laeuft, setLaeuft] = useState(false);
  const iban = a.art === 'iban';
  const titel = titelOder(h.titel);
  const was = { label: a.label, titel };
  async function uebernehmen() {
    if (
      iban &&
      !(await rueckfrage({
        titel: t('ablage.stammdaten.iban-uebernehmen-frage', { titel }),
        text: t('ablage.stammdaten.iban-uebernehmen-text', { neu: a.imDokument }),
        ja: t('ablage.stammdaten.uebernehmen-ja'),
      }))
    )
      return;
    setLaeuft(true);
    setFehler(undefined);
    try {
      await mappenApi.mappeAendern(h.mappeId, { werte: a.werte });
      melde(t('ablage.stammdaten.uebernommen', was));
      weg();
    } catch (x) {
      setFehler((x as Error).message);
    } finally {
      setLaeuft(false);
    }
  }
  async function richtig() {
    if (
      iban &&
      !(await rueckfrage({
        titel: t('ablage.stammdaten.iban-richtig-frage'),
        text: t('ablage.stammdaten.iban-richtig-text', { titel }),
        ja: t('ablage.stammdaten.iban-richtig-ja'),
        gefahr: true,
      }))
    )
      return;
    weg();
  }
  return (
    <div className={`hinweis ${iban ? 'schlecht' : 'warn'} stammdaten`} role={iban ? 'alert' : 'status'}>
      <p>
        <strong>{t(iban ? 'ablage.stammdaten.iban-anders' : 'ablage.stammdaten.anders', was)}</strong>
      </p>
      <p className="klein">
        {t('ablage.stammdaten.hinterlegt')} <span className="mono">{a.hinterlegt}</span>
        <br />
        {t('ablage.stammdaten.im-dokument')} <span className="mono">{a.imDokument}</span>
      </p>
      {iban && <p className="klein">{t('ablage.stammdaten.iban-pruefen')}</p>}
      {fehler && <p role="alert">{fehler}</p>}
      <div className="knoepfe">
        <Knopf groesse="klein" gesperrt={laeuft} onClick={() => void uebernehmen()}>
          {t('ablage.stammdaten.uebernehmen', was)}
        </Knopf>
        <Knopf groesse="klein" gesperrt={laeuft} onClick={() => void richtig()}>
          {t('ablage.stammdaten.richtig')}
        </Knopf>
      </div>
    </div>
  );
}
