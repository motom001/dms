import { useState, type CSSProperties } from 'react';
import { bildAdresse, farbtonVon, initialen } from '../../../shared/src/profilbild';
import s from './Profilbild.module.css';

/**
 * Profilbild (#431): kleiner Kreis mit dem Bild der Person – ohne Bild (oder wenn Profilbilder aus sind) ihre Initialen
 * auf einer Farbe, die sich aus dem Konto ergibt; nie ein leerer Platzhalter. Rein schmückend (`aria-hidden`): Der Name
 * steht immer daneben oder im Vorlesetext der Umgebung.
 */
export function Profilbild({ id, name, stand, kante = 28 }: { id: string; name: string; stand: string | null; kante?: number }) {
  const [kaputt, setKaputt] = useState<string | null>(null);
  const mitBild = !!stand && kaputt !== stand;
  const farbe = s[`f${(farbtonVon(id) % 6) + 1}`];
  return (
    <span
      className={`${s.kreis} ${mitBild ? s.mitBild : farbe}`}
      style={{ '--kante': `${kante}px` } as CSSProperties}
      aria-hidden="true"
      data-profilbild={mitBild ? 'bild' : 'initialen'}>
      {mitBild ? <img src={bildAdresse(id, stand)} alt="" onError={() => setKaputt(stand)} /> : initialen(name)}
    </span>
  );
}
