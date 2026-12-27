import { useEffect, useRef, useState } from 'react';
import { FORTSCHRITT_LANGE_S, type PaketFortschritt } from '../../../shared/src/pakete';
import { laufendes } from '../api/fortschritt';
import { t } from '../sprache';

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

/** Läuft beim Öffnen der Seite schon eine Installation (nach dem Neuladen), zeigt sie hier ihren Stand; am Ende `fertig`. */
export function LaufendeInstallation({ art, fertig }: { art: PaketFortschritt['art']; fertig: () => unknown }) {
  const [stand, setStand] = useState<PaketFortschritt | null>(null);
  const ende = useRef(fertig);
  ende.current = fertig;
  useEffect(() => {
    let da = true;
    let lief = false;
    void laufendes(art, (f) => {
      lief = true;
      if (da) setStand(f);
    }).then(() => {
      if (!da || !lief) return;
      setStand(null);
      ende.current();
    });
    return () => {
      da = false;
    };
  }, [art]);
  return (
    stand && (
      <section className="blatt">
        <FortschrittAnzeige stand={stand} />
      </section>
    )
  );
}
