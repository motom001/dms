import { useEffect, useState } from 'react';
import { sprachname } from '../../../../shared/src/textsprache';
import { AnlageMarke } from '../../ablage/Anlagen';
import { sucheApi } from '../../api/suche';
import { Link } from '../../ort';
import { t } from '../../sprache';
import { zahl } from './teile';

type Liste = Awaited<ReturnType<typeof sucheApi.ocrAuftraege>>;

/** Welche Dokumente Ablago einer Sprache zurechnet (#2346) – so lässt sich ein Vorschlag für ein Sprachpaket prüfen. */
export function SprachDokumente({ sprache }: { sprache: string }) {
  const [liste, setListe] = useState<Liste | null>(null);
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    let da = true;
    sucheApi.ocrAuftraege('fertig', 0, sprache).then(
      (l) => da && setListe(l),
      (e: Error) => da && setFehler(e.message),
    );
    return () => {
      da = false;
    };
  }, [sprache]);
  return (
    <div id="sprachdokumente">
      <h3 className="h4">{t('volltext.werkbank.sprachdokumente', { sprache: sprachname(sprache) })}</h3>
      {fehler ? (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      ) : !liste ? (
        <p className="leise">{t('werkbank.texterkennung.lade')}</p>
      ) : (
        <>
          <p className="leise klein">{t('volltext.werkbank.sprachdokumente.hinweis')}</p>
          <div className="tabellenrahmen festhoehe">
            <table className="tabelle klein">
              <thead>
                <tr>
                  <th>{t('werkbank.texterkennung.dokument')}</th>
                  <th>{t('werkbank.texterkennung.mappe')}</th>
                </tr>
              </thead>
              <tbody>
                {liste.eintraege.map((a) => (
                  <tr key={a.dokument.id}>
                    <td>
                      {a.dokument.name} <AnlageMarke d={a.dokument} />
                    </td>
                    <td>
                      <Link to={`/ablage/${a.typId}/${a.dokument.mappeId}`} className="verweis">
                        {a.mappeTitel || t('werkbank.texterkennung.ohne-titel')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {liste.gesamt > liste.eintraege.length && (
            <p className="leise klein">
              {t('werkbank.texterkennung.gezeigt-werden-die-neuesten', { zahl: zahl(liste.eintraege.length), zahl2: zahl(liste.gesamt) })}
            </p>
          )}
        </>
      )}
    </div>
  );
}
