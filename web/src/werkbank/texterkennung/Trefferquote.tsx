import { useEffect, useState } from 'react';
import { datumText } from '../../../../shared/src/archiv';
import { typName } from '../../../../shared/src/beschriftung';
import type { Treffer, Trefferquote as Quote } from '../../../../shared/src/korrekturen';
import { prozent } from '../../../../shared/src/selbsttest';
import { sucheApi } from '../../api/suche';
import { Aufklapper, Knopf } from '../../bausteine';
import { useDaten } from '../../daten';
import { rueckfrage } from '../../rueckfrage';
import { t } from '../../sprache';

const q = (x: Treffer) => t('werkbank.texterkennung.trefferquote.quote', { prozent: prozent(x), richtig: x.richtig, von: x.von });

/**
 * Trefferquote (#1676): Was Ablago beim Zuordnen von Post vorgeschlagen hat und was gewählt wurde – die letzten 30 Tage je
 * Mappentyp, Stufe, Weg und Feld. Aus dem Korrektur-Protokoll (nur Kennungen, keine Werte); „Protokoll löschen“ leert es.
 * Zugeklappt; geladen wird erst beim Aufklappen.
 */
export function Trefferquote() {
  const d = useDaten();
  const [offen, setOffen] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const laden = () => sucheApi.korrekturen().then(setQuote, (x: Error) => setMeldung({ art: 'schlecht', text: x.message }));
  useEffect(() => {
    if (offen && quote === null) void laden();
  }, [offen, quote]);
  async function loeschen() {
    if (
      !(await rueckfrage({
        titel: t('werkbank.texterkennung.trefferquote.loeschen-frage'),
        text: t('werkbank.texterkennung.trefferquote.loeschen-text'),
        ja: t('werkbank.texterkennung.trefferquote.loeschen'),
      }))
    )
      return;
    try {
      const r = await sucheApi.korrekturenLoeschen();
      setMeldung({ art: 'gut', text: t('werkbank.texterkennung.trefferquote.geloescht', { anzahl: r.geloescht }) });
      await laden();
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  const typ = (id: string) => {
    const x = d.typ(id);
    return x ? typName(x) : t('werkbank.texterkennung.selbsttest.kein-typ');
  };
  const feldName = (typId: string, key: string) => d.typ(typId)?.felder.find((f) => f.key === key)?.label ?? key;
  return (
    <section className="aufklappbereich" id="trefferquote" data-anker="werkbank.erkennung.trefferquote">
      <Aufklapper offen={offen} steuert="trefferquote-inhalt" umschalten={() => setOffen(!offen)}>
        <span>{t('werkbank.texterkennung.trefferquote.titel')}</span>
        <span className="leise klein">{t('werkbank.texterkennung.trefferquote.kurz')}</span>
      </Aufklapper>
      {offen && (
        <div id="trefferquote-inhalt" className="aufklappinhalt">
          <p className="leise klein">{t('werkbank.texterkennung.trefferquote.text')}</p>
          {quote && !quote.anzahl && <p className="leise">{t('werkbank.texterkennung.trefferquote.leer', { tage: quote.tage })}</p>}
          {quote && quote.anzahl > 0 && (
            <>
              <p>{t('werkbank.texterkennung.trefferquote.anzahl', { anzahl: quote.anzahl, tage: quote.tage })}</p>
              <ul>
                {quote.typ.von > 0 && <li>{t('werkbank.texterkennung.trefferquote.typ', { quote: q(quote.typ) })}</li>}
                {quote.mappe.von > 0 && <li>{t('werkbank.texterkennung.trefferquote.mappe', { quote: q(quote.mappe) })}</li>}
                {quote.felder.von > 0 && <li>{t('werkbank.texterkennung.trefferquote.felder', { quote: q(quote.felder) })}</li>}
              </ul>
              {quote.jeStufe.length > 0 && (
                <>
                  <h4>{t('werkbank.texterkennung.trefferquote.je-stufe')}</h4>
                  <ul>
                    {quote.jeStufe.map((s) => (
                      <li key={s.stufe}>
                        {t(`werkbank.texterkennung.trefferquote.stufe-${s.stufe}`)}: {q(s)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {quote.jeWeg.length > 0 && (
                <>
                  <h4>{t('werkbank.texterkennung.trefferquote.je-weg')}</h4>
                  <ul>
                    {quote.jeWeg.map((w) => (
                      <li key={w.weg}>
                        {t(`werkbank.texterkennung.weg.${w.weg}`)}: {q(w)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {quote.jeTyp.length > 0 && (
                <table className="tabelle klein">
                  <thead>
                    <tr>
                      <th>{t('werkbank.texterkennung.selbsttest.spalte-typ')}</th>
                      <th>{t('werkbank.texterkennung.trefferquote.spalte-vorschlag')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quote.jeTyp.map((x) => (
                      <tr key={x.typId}>
                        <td>{typ(x.typId)}</td>
                        <td>{q(x)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {quote.jeFeld.length > 0 && (
                <details>
                  <summary>{t('werkbank.texterkennung.trefferquote.je-feld')}</summary>
                  <table className="tabelle klein">
                    <thead>
                      <tr>
                        <th>{t('werkbank.texterkennung.selbsttest.spalte-feld')}</th>
                        <th>{t('werkbank.texterkennung.trefferquote.spalte-uebernommen')}</th>
                        <th>{t('werkbank.texterkennung.trefferquote.spalte-geaendert')}</th>
                        <th>{t('werkbank.texterkennung.trefferquote.spalte-abgelehnt')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quote.jeFeld.map((f) => (
                        <tr key={`${f.typId}>${f.feld}`}>
                          <td>
                            {feldName(f.typId, f.feld)} <span className="leise">({typ(f.typId)})</span>
                          </td>
                          <td>{q(f)}</td>
                          <td>{f.geaendert}</td>
                          <td>{f.abgelehnt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}
            </>
          )}
          {quote && quote.gesamt > 0 && (
            <>
              <p className="leise klein">
                {t('werkbank.texterkennung.trefferquote.gespeichert', {
                  anzahl: quote.gesamt,
                  seit: datumText((quote.seit ?? '').slice(0, 10)),
                })}
              </p>
              <Knopf groesse="klein" onClick={() => void loeschen()}>
                {t('werkbank.texterkennung.trefferquote.loeschen')}
              </Knopf>
            </>
          )}
          {meldung && (
            <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
              {meldung.text}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
