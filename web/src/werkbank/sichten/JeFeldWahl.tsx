/** Dynamische Ansicht (#2652): Feld wählen, nach dessen Werten die Ansicht in der Ablage Einträge zeigt. */
import { feldLabel } from '../../../../shared/src/beschriftung';
import type { Mappentyp } from '../../../../shared/src/model';
import { jeFelder, type SichtDaten } from '../../../../shared/src/sichten';
import { Feld } from '../../bausteine';
import { t } from '../../sprache';

export function JeFeldWahl({ e, setE, typ }: { e: SichtDaten; setE: (f: (x: SichtDaten) => SichtDaten) => void; typ: Mappentyp }) {
  const felder = jeFelder(typ);
  const fehlt = !!e.jeFeld && !felder.some((f) => f.key === e.jeFeld);
  if (!felder.length && !fehlt) return null;
  return (
    <Feld
      beschriftung={t('werkbank.sichten.je-feld.titel')}
      hinweis={t('werkbank.sichten.je-feld.hinweis')}
      fehler={fehlt ? t('werkbank.sichten.je-feld.fehlt', { feld: e.jeFeld! }) : undefined}
      className="schmal">
      <select value={e.jeFeld ?? ''} onChange={(x) => setE((y) => ({ ...y, jeFeld: x.target.value || null }))}>
        <option value="">{t('werkbank.sichten.je-feld.keine')}</option>
        {fehlt && <option value={e.jeFeld!}>{e.jeFeld}</option>}
        {felder.map((f) => (
          <option key={f.key} value={f.key}>
            {feldLabel(f)}
          </option>
        ))}
      </select>
    </Feld>
  );
}
