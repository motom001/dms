import { useState } from 'react';
import type { FehlendesPaket as Treffer } from '../../../shared/src/klassifizierung';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { mappenApi } from '../api/mappen';
import { Knopf, KnopfLink } from '../bausteine';
import { useKonto } from '../konto';
import { t } from '../sprache';

/**
 * Fehlendes Paket (#1920): Der Brief passt sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist. Alle
 * sehen, warum er in „Neue Post“ liegt. Wer die Pakete verwaltet, installiert gleich (derselbe Ablauf wie in der
 * Werkbank, danach erkennt Ablago die Post neu) oder sieht sich das Paket erst an; alle anderen bitten darum.
 */
export function FehlendesPaket({ treffer, postId }: { treffer: Treffer | undefined; postId: string }) {
  return treffer ? <Hinweis treffer={treffer} postId={postId} /> : null;
}

function Hinweis({ treffer, postId }: { treffer: Treffer; postId: string }) {
  const { ich } = useKonto();
  const darf = darfBereich(ich, 'pakete');
  const zurueck = encodeURIComponent(location.pathname);
  return (
    <div className="hinweis info ue-fehlendes-paket" role="note" data-anker="uebernehmen.fehlendes-paket">
      <p>{t('ablage.uebernehmen.fehlendes-paket', { typ: treffer.name, paket: treffer.paketName })}</p>
      {darf ? (
        <div className="knoepfe">
          <KnopfLink to={`/werkbank/pakete?installieren=${encodeURIComponent(treffer.paket)}&post=${postId}&zurueck=${zurueck}`}>
            {t('ablage.uebernehmen.fehlendes-paket.installieren')}
          </KnopfLink>
          <KnopfLink art="link" to={`/werkbank/pakete?installieren=${encodeURIComponent(treffer.paket)}`}>
            {t('ablage.uebernehmen.fehlendes-paket.zeigen')}
          </KnopfLink>
        </div>
      ) : (
        <Bitten bitte={() => mappenApi.paketBitte(postId, treffer.paket, treffer.typ)} />
      )}
    </div>
  );
}

/** „Verwaltende darum bitten“: für alle, die keine Pakete installieren dürfen (#1920, #2403). */
export function Bitten({ bitte }: { bitte(): Promise<unknown> }) {
  const [gebeten, setGebeten] = useState<'nein' | 'laeuft' | 'ja'>('nein');
  const [fehler, setFehler] = useState('');
  const bitten = () => {
    setGebeten('laeuft');
    setFehler('');
    bitte().then(
      () => setGebeten('ja'),
      (x: Error) => {
        setGebeten('nein');
        setFehler(x.message);
      },
    );
  };
  if (gebeten === 'ja')
    return (
      <p className="gutertext" role="status">
        {t('ablage.uebernehmen.fehlendes-paket.gebeten')}
      </p>
    );
  return (
    <>
      <div className="knoepfe">
        <Knopf laeuft={gebeten === 'laeuft'} onClick={bitten}>
          {t('ablage.uebernehmen.fehlendes-paket.bitten')}
        </Knopf>
      </div>
      {fehler && (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      )}
    </>
  );
}
