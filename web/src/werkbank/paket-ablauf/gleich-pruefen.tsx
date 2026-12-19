import { beschreibungInSprache } from '../../../../shared/src/paketeinstellungen';
import type { AblaufErgebnis } from '../../../../shared/src/pakete';
import { paketeApi } from '../../api/pakete';
import { fehlerText, Knopf, type KnopfErgebnis } from '../../bausteine';
import { Link } from '../../ort';
import { t } from '../../sprache';

/**
 * „Verbindung testen“ gleich nach dem Installieren (#2268): je Paket mit gespeicherten Einstellungen seine Aktionen ohne
 * Rückfrage, das Ergebnis grün oder rot unter dem Knopf – derselbe Text wie später unter Werkbank → Pakete → Paket →
 * Einstellungen. Vor dem Installieren geht das nicht: Der Paket-Läufer lädt nur installierten, geprüften Code, und ins
 * Netz darf ein Paket erst zur bestätigten Adresse. Das Paket bleibt installiert, auch wenn die Prüfung scheitert.
 */
export function GleichPruefen({
  installiert,
  aendern = true,
}: {
  installiert: AblaufErgebnis['installiert'];
  /** Link „Einstellungen ändern“ in die Werkbank – nicht im Einrichtungsassistenten, der sonst offen liegen bliebe. */
  aendern?: boolean;
}) {
  const mit = installiert.filter((x) => x.einstellungen === 'fertig' && x.aktionen?.length);
  if (!mit.length) return null;
  async function los(id: string, schluessel: string): Promise<KnopfErgebnis> {
    try {
      const r = await paketeApi.paketAktion(id, schluessel);
      return { art: r.ok ? 'gut' : 'schlecht', text: r.text };
    } catch (e) {
      return { art: 'schlecht', text: fehlerText(e) };
    }
  }
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.ergebnis.testen')} data-anker="ablauf.gleich-pruefen">
      <h2 className="h3">{t('pakete.ablauf.ergebnis.testen')}</h2>
      <p className="leise klein">{t('pakete.ablauf.ergebnis.testen.text')}</p>
      {mit.map((p) => (
        <div key={p.id} className="stapel">
          <strong>{p.name}</strong>
          <div className="knoepfe links">
            {/* Namen und Hilfe in der Sprache der Oberfläche (#1815). */}
            {beschreibungInSprache({ bloecke: [], aktionen: p.aktionen! }).aktionen.map((a) => (
              <Knopf key={a.schluessel} title={a.hilfe} onClick={() => los(p.id, a.schluessel)}>
                {a.name}
              </Knopf>
            ))}
            {aendern && (
              <Link to={`/werkbank/pakete/${encodeURIComponent(p.id)}?reiter=einstellungen`} className="verweis klein">
                {t('pakete.ablauf.ergebnis.testen.aendern')}
              </Link>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
