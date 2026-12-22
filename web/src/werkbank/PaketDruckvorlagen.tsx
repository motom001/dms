import { druckvorlageTexte, type Druckvorlage } from '../../../shared/src/druckvorlagen';
import { Knopf, KnopfLink } from '../bausteine';
import { t } from '../sprache';

/**
 * Druckvorlagen eines Pakets (dms-registry #151), z. B. „Trennblätter drucken“: öffnet das PDF mit den gespeicherten
 * Barcodes. `ungespeichert`: Der Barcode im Formular ist geändert – erst speichern, sonst druckt man den alten.
 */
export function PaketDruckvorlagen({
  paket,
  vorlagen,
  ungespeichert = () => false,
}: {
  paket: string;
  vorlagen: readonly Druckvorlage[];
  ungespeichert?: (v: Druckvorlage) => boolean;
}) {
  return (
    <div className="stapel" data-anker="pakete.druckvorlagen">
      {vorlagen.map((v) => {
        const { name, hilfe } = druckvorlageTexte(v);
        const offen = ungespeichert(v);
        return (
          <div key={v.schluessel}>
            <div className="knoepfe">
              {offen ? (
                <Knopf gesperrt>{name}</Knopf>
              ) : (
                <KnopfLink href={`/api/werkbank/pakete/${encodeURIComponent(paket)}/druckvorlagen/${v.schluessel}`} neuesFenster>
                  {name}
                </KnopfLink>
              )}
            </div>
            {(offen || hilfe) && (
              <p className="leise klein" role={offen ? 'status' : undefined}>
                {offen ? t('werkbank.paketeinstellungen.druck-erst-speichern') : hilfe}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
