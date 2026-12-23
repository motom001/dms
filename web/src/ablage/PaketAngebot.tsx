import { useEffect, useState } from 'react';
import type { PaketAngebot } from '../../../shared/src/pakete';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { paketeApi } from '../api/pakete';
import { Knopf, KnopfLink } from '../bausteine';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { Bitten } from './FehlendesPaket';

/** Mehrere Stellen einer Seite fragen zugleich: ein Abruf. */
let laufend: Promise<PaketAngebot[]> | null = null;
const hole = () =>
  (laufend ??= paketeApi.paketangebote().finally(() => {
    laufend = null;
  }));

/** Ergänzungen, die fehlen (#2403). Nur mit `an` abrufen; scheitert es, bietet Ablago nichts an. */
export function usePaketangebote(an: boolean): PaketAngebot[] {
  const [liste, setListe] = useState<PaketAngebot[]>([]);
  useEffect(() => {
    if (!an) return;
    let aktuell = true;
    hole().then(
      (l) => aktuell && setListe(l),
      () => undefined,
    );
    return () => {
      aktuell = false;
    };
  }, [an]);
  return an ? liste : [];
}

/**
 * Eine Ergänzung an der Stelle, an der sie hilft (#2403): ein Satz, was sie tut und was dafür wohin geht. Wer die Pakete
 * verwaltet, sieht sie sich an und installiert sie (danach geht es hierher zurück) oder lässt sie für alle nicht mehr
 * anbieten; alle anderen bitten darum.
 */
export function PaketAngebotHinweis({ a, satz, felder = [] }: { a: PaketAngebot; satz: string; felder?: string[] }) {
  const { ich } = useKonto();
  const [weg, setWeg] = useState(false);
  const [fehler, setFehler] = useState('');
  const setze = (wert: boolean) => {
    setFehler('');
    paketeApi.setzeNichtMehrAnbieten(a.paket, wert).then(
      () => setWeg(wert),
      (x: Error) => setFehler(x.message),
    );
  };
  const netz = a.netz.join(', ');
  const wohin = !netz
    ? t('ablage.paketangebot.nur-hier')
    : felder.length
      ? t('ablage.paketangebot.netz-felder', { netz, felder: felder.join(', ') })
      : t('ablage.paketangebot.netz', { netz });
  const ansehen = `/werkbank/pakete?installieren=${encodeURIComponent(a.paket)}&zurueck=${encodeURIComponent(location.pathname)}`;
  return (
    <div className="hinweis info stapel" role="note" data-anker="ablage.paketangebot">
      <p>{weg ? t('ablage.paketangebot.weg', { paket: a.name }) : `${satz} ${wohin}`}</p>
      {!darfBereich(ich, 'pakete') ? (
        <Bitten bitte={() => paketeApi.paketangebotBitte(a.paket)} />
      ) : weg ? (
        <div className="knoepfe">
          <Knopf groesse="klein" onClick={() => setze(false)}>
            {t('ablage.paketangebot.wieder')}
          </Knopf>
        </div>
      ) : (
        <div className="knoepfe">
          <KnopfLink groesse="klein" to={ansehen}>
            {t('ablage.paketangebot.ansehen')}
          </KnopfLink>
          <Knopf groesse="klein" onClick={() => setze(true)}>
            {t('ablage.paketangebot.nicht-mehr')}
          </Knopf>
        </div>
      )}
      {fehler && (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      )}
    </div>
  );
}
