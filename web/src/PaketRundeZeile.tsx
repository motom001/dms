import { Knopf } from './bausteine';
import { geheZu, useOrt } from './ort';
import { erledigt, setzeRunde, usePaketRunde, zaehler, zeigeRunde, type PaketRunde } from './paket-runde';
import { Symbol } from './Symbol';
import { t } from './sprache';

/** Text der Zeile: was gerade geschieht, worauf gewartet wird oder was herauskam. */
export function rundenText(r: PaketRunde): string {
  if (r.phase === 'sicherung') return t('oberflaeche.paket-runde.sicherung');
  if (r.phase === 'bestaetigen') return t('oberflaeche.paket-runde.bestaetigen');
  if (r.phase === 'pakete') return t('oberflaeche.paket-runde.laeuft', { fertig: erledigt(r), anzahl: r.pakete.length });
  if (r.sicherung?.zustand === 'fehler') return t('oberflaeche.paket-runde.sicherung-fehler');
  const n = zaehler(r.pakete);
  return [
    t('werkbank.pakete.alle.summe', { anzahl: n('fertig') }),
    n('fehler') > 0 && t('werkbank.pakete.alle.summe-fehler', { anzahl: n('fehler') }),
    n('ausgelassen') > 0 && t('werkbank.pakete.alle.summe-ausgelassen', { anzahl: n('ausgelassen') }),
  ]
    .filter(Boolean)
    .join(' ');
}

/** Wartet die Runde auf die Person, oder ist sie fertig und noch nicht angesehen? Dann trägt der Tab einen Punkt. */
export const rundeMeldetSich = (r: PaketRunde | null): boolean => r?.phase === 'bestaetigen' || r?.phase === 'fertig';

/**
 * Paket-Updates mit geschlossenem Fenster (#2501): eine ruhige Zeile oben wie bei fertigen Aufträgen (#2181), mit dem
 * Weg zurück ins Fenster. Gelb, wenn etwas nicht geklappt hat oder die Runde auf eine Bestätigung wartet.
 */
export function PaketRundeZeile() {
  const r = usePaketRunde();
  const { pfad } = useOrt();
  if (!r || (r.fenster && pfad === r.pfad)) return null;
  const warnt = r.phase === 'bestaetigen' || r.sicherung?.zustand === 'fehler' || zaehler(r.pakete)('fehler') > 0;
  return (
    <div className="auftragfertig" role={rundeMeldetSich(r) ? 'status' : undefined}>
      <p className={`af-zeile ${warnt ? 'fehler' : r.phase === 'fertig' ? 'gut' : ''}`}>
        <Symbol name={warnt ? 'warnung' : r.phase === 'fertig' ? 'haken' : 'paket'} />
        <span className="af-text">{rundenText(r)}</span>
        <Knopf
          groesse="klein"
          onClick={() => {
            zeigeRunde(true);
            geheZu(r.pfad);
          }}>
          {t('oberflaeche.auftrag-fertig.ansehen')}
        </Knopf>
        {r.phase === 'fertig' && (
          <Knopf art="eigen" className="af-zu" nurSymbol={t('oberflaeche.auftrag-fertig.schliessen')} onClick={() => setzeRunde(null)}>
            <Symbol name="schliessen" />
          </Knopf>
        )}
      </p>
    </div>
  );
}
