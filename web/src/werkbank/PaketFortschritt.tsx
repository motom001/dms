import { useEffect, useRef, useState } from 'react';
import { FORTSCHRITT_LANGE_S, type AblaufErgebnis, type LaufFehler, type PaketFortschritt } from '../../../shared/src/pakete';
import { begleite, gesehen } from '../api/fortschritt';
import { Knopf } from '../bausteine';
import { t } from '../sprache';
import { AblaufErgebnisAnsicht } from './paket-ablauf/ergebnis';

/** „Paket 5 von 27: Basis wird installiert“ (#2622) – der Stand vom Server in Worten. */
export function fortschrittText(f: PaketFortschritt): string {
  if (f.phase === 'unterlagen') return t('pakete.fortschritt.unterlagen', { nr: f.nr, anzahl: f.anzahl });
  if (f.phase === 'pruefen' || !f.name) return t('pakete.fortschritt.pruefen');
  const text = t(f.phase === 'laden' ? 'pakete.fortschritt.laden' : 'pakete.fortschritt.installieren', {
    nr: f.nr,
    anzahl: f.anzahl,
    name: f.name,
  });
  return f.sekunden >= FORTSCHRITT_LANGE_S ? `${text} ${t('pakete.fortschritt.lange')}` : text;
}

/** Text und Balken; ohne Stand nichts. */
export function FortschrittAnzeige({ stand }: { stand: PaketFortschritt | null }) {
  if (!stand) return null;
  return (
    <div className="stapel">
      <p className="klein">{fortschrittText(stand)}</p>
      <progress aria-label={t('pakete.fortschritt')} {...(stand.von ? { value: stand.fertig, max: stand.von } : {})} />
    </div>
  );
}

/**
 * Läuft beim Öffnen der Seite schon eine Installation (nach dem Neuladen), zeigt sie hier ihren Stand; am Ende `fertig`.
 * Endete eine von Paketen, während niemand zusah (#2646), steht hier ihr Ergebnis, bis es jemand wegräumt.
 */
export function LaufendeInstallation({ art, fertig }: { art: PaketFortschritt['art']; fertig: () => unknown }) {
  const [stand, setStand] = useState<PaketFortschritt | null>(null);
  const ende = useRef(fertig);
  ende.current = fertig;
  useEffect(() => {
    let da = true;
    let lief = false;
    void begleite(art, (f) => {
      lief = true;
      if (da) setStand(f);
    }).then((f) => {
      if (!da) return;
      setStand(art === 'pakete' ? f : null);
      if (lief) ende.current();
    });
    return () => {
      da = false;
    };
  }, [art]);
  if (!stand) return null;
  const weg = () => {
    void gesehen(stand.lauf);
    setStand(null);
  };
  return (
    <section className="blatt stapel" aria-label={t('pakete.fortschritt')}>
      {stand.laeuft && <FortschrittAnzeige stand={stand} />}
      {stand.fehler && <LaufGescheitert fehler={stand.fehler} weiter={weg} />}
      {!stand.laeuft && !stand.fehler && <AblaufErgebnisAnsicht e={stand.ergebnis as AblaufErgebnis} weiter={weg} />}
    </section>
  );
}

/** Es wurde nichts installiert, etwa weil sich die Rechte im Katalog geändert haben: Grund zeigen. */
function LaufGescheitert({ fehler, weiter }: { fehler: LaufFehler; weiter(): void }) {
  return (
    <>
      <p className="hinweis schlecht" role="alert">
        <strong>{t('pakete.lauf.nicht-installiert')}</strong> {fehler.meldung}
      </p>
      <div className="knoepfe">
        <Knopf onClick={weiter}>{t('pakete.ablauf.ergebnis.weiter')}</Knopf>
      </div>
    </>
  );
}
