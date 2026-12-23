import { t } from '../../sprache';
import { Etikett, Knopf, KnopfLink } from '../../bausteine';
import { paketeApi } from '../../api/pakete';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';
import type { DetailZustand } from './detail-zustand';

/** Warum ein Paket angehalten ist, in Worten (#1563) – nie als Stufennummer. */
export const angehaltenGrund = (p: Pick<InstalliertesPaket, 'name' | 'angehalten'>) =>
  p.angehalten?.grund === 'darf' && p.angehalten.stufe
    ? t.frei(`werkbank.darf.grund.${p.angehalten.stufe}`, { name: p.name })
    : t('werkbank.darf.angehalten.hand', { name: p.name });

/** „Anhalten“ (#1563) für Pakete mit Code – in der Karte „Paket verwalten“, was es bewirkt, steht daneben. */
export function AnhaltenKnopf({ x, inst }: { x: DetailZustand; inst: InstalliertesPaket }) {
  return (
    <Knopf
      gesperrt={x.laeuft}
      onClick={() =>
        void x.tu(async () => {
          await paketeApi.paketAnhalten(inst.id);
          return angehaltenGrund({ name: inst.name, angehalten: { grund: 'hand', am: '', von: '' } });
        })
      }>
      {t('werkbank.darf.anhalten')}
    </Knopf>
  );
}

/**
 * Angehaltenes Paket (#1563): oben in der Übersicht der Grund in Worten, dazu „Erlauben …“ (öffnet „Was Ablago darf“, wenn
 * die Grenze der Grund ist) und „Fortsetzen“.
 */
export function Angehalten({ x }: { x: DetailZustand }) {
  const inst = x.inst;
  if (!inst?.angehalten) return null;
  const id = inst.id;
  return (
    <div className="hinweis warn">
      <p>
        <Etikett art="warn">{t('werkbank.darf.angehalten')}</Etikett> <strong>{angehaltenGrund(inst)}</strong>{' '}
        {t('werkbank.darf.angehalten.text')}
      </p>
      <div className="knoepfe">
        {inst.angehalten.grund === 'darf' && (
          <KnopfLink to="/werkbank#was-ablago-darf" groesse="klein">
            {t('werkbank.darf.erlauben')}
          </KnopfLink>
        )}
        <Knopf
          groesse="klein"
          gesperrt={x.laeuft}
          onClick={() =>
            void x.tu(async () => {
              await paketeApi.paketFortsetzen(id);
              return t('werkbank.darf.fortsetzen');
            })
          }>
          {t('werkbank.darf.fortsetzen')}
        </Knopf>
      </div>
    </div>
  );
}
