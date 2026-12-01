import { useCallback, useEffect, useState } from 'react';
import { offen as istOffen, type Bewertung, type NachsehenAnsicht } from '../../../shared/src/nachsehen';
import { gebietsschema } from '../../../shared/src/sprache';
import { nachsehenApi } from '../api/nachsehen';
import { Etikett, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { Hilfe } from '../Hilfe';
import { Listenkopf } from '../Listenkopf';
import { Link } from '../ort';
import { titelOder } from '../seiten';
import { t } from '../sprache';

/**
 * „Zum Nachsehen“ (#1568): was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von sich aus übernommen
 * hat, neueste oben – je Eintrag die Mappe, was passiert ist und warum, dazu „Passt“, „Falsch“ und „Rückgängig“.
 * „Falsch“ macht rückgängig und merkt sich die Rückmeldung. Was nicht mehr zurückgeht, steht in Worten darunter.
 * Erreichbar aus der Seitenleiste (Ansicht „Zum Nachsehen“) und über den Hinweis auf der Startseite.
 */
export function NachsehenListe() {
  const d = useDaten();
  const [liste, setListe] = useState<NachsehenAnsicht[] | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setListe(await nachsehenApi.liste());
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden, d.stand]);
  return (
    <>
      <Listenkopf titel={t('ablage.nachsehen.titel')} beschreibung={t('ablage.nachsehen.beschreibung')} hilfe="ablage.nachsehen" />
      <div className="listenrumpf nachsehen">
        {fehler && (
          <div className="hinweis schlecht" role="alert">
            <p>{fehler}</p>
          </div>
        )}
        {liste === null && !fehler && <p className="leise">{t('ablage.nachsehen.laedt')}</p>}
        {liste?.length === 0 && <p className="leise">{t('ablage.nachsehen.leer')}</p>}
        {!!liste?.length && (
          <ul className="nachsehen-liste">
            {liste.map((e) => (
              <Eintrag
                key={e.id}
                e={e}
                fertig={async () => {
                  await laden();
                  await d.neuLaden();
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Eintrag({ e, fertig }: { e: NachsehenAnsicht; fertig(): Promise<void> }) {
  const d = useDaten();
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: 'gut' | 'schlecht' }>();
  const zeit = new Date(e.zeit).toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' });
  const tun = async (was: 'rueckgaengig' | Bewertung) => {
    setLaeuft(was);
    setMeldung(undefined);
    try {
      const r = was === 'rueckgaengig' ? await nachsehenApi.rueckgaengig(e.id) : await nachsehenApi.bewerte(e.id, was);
      if (r.hinweis) setMeldung({ text: r.hinweis, art: 'gut' });
      await fertig();
    } catch (x) {
      setMeldung({ text: (x as Error).message, art: 'schlecht' });
    } finally {
      setLaeuft(null);
    }
  };
  const typ = d.typ(e.typId);
  return (
    <li className="nachsehen-eintrag blatt" aria-labelledby={`nachsehen-${e.id}`}>
      <p className="nachsehen-kopf">
        <span id={`nachsehen-${e.id}`}>
          {t.frei(`ablage.nachsehen.art.${e.art}`)}:{' '}
          <Link to={`/ablage/nachsehen/${e.mappe}`} className="verweis">
            {titelOder(e.titel)}
          </Link>
          {typ && <span className="leise"> · {typ.name}</span>}
        </span>
        <span className="leise klein">{zeit}</span>
      </p>
      {e.postTitel !== undefined && e.post && (
        <p className="klein">
          {t('ablage.nachsehen.aus-post')}{' '}
          <Link to={`/ablage/nachsehen/${e.post}`} className="verweis">
            {titelOder(e.postTitel)}
          </Link>
        </p>
      )}
      {e.grund && <p className="klein leise">{e.grund}</p>}
      {e.felder.length > 0 && (
        <dl className="nachsehen-felder klein">
          {e.felder.map((f) => (
            <div key={f.key}>
              <dt>{e.labels[f.key] ?? f.key}</dt>
              <dd>
                {e.texte[f.key] ?? ''}
                {f.exakt && <span className="leise"> ({t('ablage.nachsehen.exakt')})</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {e.rueckgaengig ? (
        <p>
          <Etikett art="leise">{t('ablage.nachsehen.ist-rueckgaengig')}</Etikett>
          {e.bewertung?.wert === 'falsch' && <> {t('ablage.nachsehen.rueckmeldung')}</>}
          {e.rueckgaengig.hinweis && <span className="klein"> {e.rueckgaengig.hinweis}</span>}
        </p>
      ) : e.bewertung ? (
        <p>
          <Etikett art="gut">{t('ablage.nachsehen.passt-bestaetigt')}</Etikett>
        </p>
      ) : null}
      {/* Bewerten und Rückgängig nur mit Bearbeiten an der Mappe (#1568): Es schließt den Eintrag für alle. */}
      {istOffen(e) && e.darf && (
        <div className="knoepfe">
          <Knopf groesse="klein" symbol="haken" laeuft={laeuft === 'passt'} gesperrt={!!laeuft} onClick={() => tun('passt')}>
            {t('ablage.nachsehen.passt')}
          </Knopf>
          <Knopf
            groesse="klein"
            laeuft={laeuft === 'falsch'}
            gesperrt={!!laeuft}
            title={t('ablage.nachsehen.falsch-titel')}
            onClick={() => tun('falsch')}>
            {t('ablage.nachsehen.falsch')}
          </Knopf>
          <Knopf groesse="klein" laeuft={laeuft === 'rueckgaengig'} gesperrt={!!laeuft} onClick={() => tun('rueckgaengig')}>
            {t('ablage.nachsehen.rueckgaengig')}
          </Knopf>
          <Hilfe ort="ablage.nachsehen" />
        </div>
      )}
      {meldung && (
        <div className={`hinweis ${meldung.art}`} role={meldung.art === 'schlecht' ? 'alert' : 'status'}>
          <p>{meldung.text}</p>
        </div>
      )}
    </li>
  );
}

/** Zahl der offenen Einträge (Startseite, Seitenleiste); 0, solange nichts da ist oder der Server es nicht kennt. */
export function useNachsehenAnzahl(): number {
  const d = useDaten();
  const [n, setN] = useState(0);
  useEffect(() => {
    let aktuell = true;
    nachsehenApi.anzahl().then(
      (x) => aktuell && setN(x.offen),
      () => {},
    );
    return () => {
      aktuell = false;
    };
  }, [d.stand, d.frisch]);
  return n;
}
