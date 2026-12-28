import type { ReactNode } from 'react';
import { t } from '../../sprache';
import { Knopf } from '../../bausteine';
import { paketeApi } from '../../api/pakete';
import { geheZu } from '../../ort';
import { entferneMitFragen } from './teile';
import { istBeschaedigt, type FehlendeTeile, type InstalliertesPaket } from '../../../../shared/src/pakete';
import type { DetailZustand } from './detail-zustand';

/** Was fehlt, mit Art und Name (#2643): „der Mappentyp „Vertrag““, nie der Schlüssel, solange das Paket den Namen nennt. */
export function fehlendeNamen(p: Pick<InstalliertesPaket, 'mitkommt'>, f: Pick<FehlendeTeile, 'typen' | 'sichten'>): string[] {
  const name = (liste: Array<{ schluessel: string; name: string }> | undefined, k: string) =>
    liste?.find((e) => e.schluessel === k)?.name ?? k;
  return [
    ...f.typen.map((k) => t('werkbank.pakete.fehlt.typ', { name: name(p.mitkommt?.mappentypen, k) })),
    ...f.sichten.map((k) => t('werkbank.pakete.fehlt.ansicht', { name: name(p.mitkommt?.sichten, k) })),
  ];
}

/**
 * Nur Ansichten fehlen (#2643): Jemand hat sie gelöscht – kein Schaden. Ein ruhiger Hinweis mit „Wiederherstellen“ und „So
 * lassen“; danach bleibt eine leise Zeile, damit der Weg zurück zu finden ist.
 */
function AnsichtenFehlen({ x, inst, fehlt }: { x: DetailZustand; inst: InstalliertesPaket; fehlt: FehlendeTeile }) {
  const offen = fehlt.sichten.length > 0;
  const weg = offen ? fehlt.sichten : (fehlt.weggelassen ?? []);
  const teile = fehlendeNamen(inst, { typen: [], sichten: weg }).join(', ');
  const zurueck = inst.herkunft.art === 'katalog' && (
    <Knopf
      groesse="klein"
      gesperrt={x.laeuft}
      onClick={() =>
        void x.tu(async () => {
          await paketeApi.paketReparieren(inst.id);
          return t('werkbank.pakete.ansichten.wieder-da');
        })
      }>
      {t('werkbank.pakete.ansichten.wiederherstellen')}
    </Knopf>
  );
  return (
    <div className={offen ? 'hinweis info stapel' : 'stapel'} role="region" aria-label={t('werkbank.pakete.ansichten.fehlen')}>
      <p className={offen ? undefined : 'leise klein'}>
        {t(offen ? 'werkbank.pakete.ansichten.geloescht' : 'werkbank.pakete.ansichten.weggelassen', { anzahl: weg.length, teile })}
      </p>
      <div className="knoepfe">
        {zurueck}
        {offen && (
          <Knopf
            groesse="klein"
            gesperrt={x.laeuft}
            onClick={() =>
              void x.tu(async () => {
                await paketeApi.paketAnsichtenWeglassen(inst.id);
                return t('werkbank.pakete.ansichten.bleibt-so');
              })
            }>
            {t('werkbank.pakete.ansichten.so-lassen')}
          </Knopf>
        )}
      </div>
    </div>
  );
}

/**
 * Beschädigtes Paket (#1551): Statt nur einer Sperre stehen am Paket Lösungen – je mit einem Satz, was passiert und was
 * mit vorhandenen Mappen geschieht. Reparieren läuft im Server in einer Transaktion; Neu installieren entfernt das Paket
 * und führt in den gewohnten Ablauf „Installieren“ derselben Version; Ganz entfernen ist das gewohnte Entfernen.
 */
export function Beschaedigt({ x }: { x: DetailZustand }) {
  const inst = x.inst;
  if (!inst?.fehlt) return null;
  if (!istBeschaedigt(inst.fehlt)) return <AnsichtenFehlen x={x} inst={inst} fehlt={inst.fehlt} />;
  const { id, name, version } = inst;
  const teile = fehlendeNamen(inst, inst.fehlt).join(', ');
  const zeile = (knopf: ReactNode, satz: string) => (
    <li className="loesung">
      {knopf}
      <span className="leise klein">{satz}</span>
    </li>
  );
  return (
    <div className="hinweis warn stapel" role="region" aria-label={t('werkbank.pakete.beschaedigt')}>
      <p>
        <strong>{t('werkbank.pakete.beschaedigt.titel', { name })}</strong> {t('werkbank.pakete.beschaedigt.text', { teile })}
      </p>
      <ul className="loesungen">
        {zeile(
          <Knopf
            art="haupt"
            groesse="klein"
            gesperrt={x.laeuft}
            onClick={() =>
              void x.tu(async () => {
                await paketeApi.paketReparieren(id);
                return t('werkbank.pakete.reparieren.fertig', { name });
              })
            }>
            {t('werkbank.pakete.reparieren')}
          </Knopf>,
          t('werkbank.pakete.reparieren.satz'),
        )}
        {inst.herkunft.art === 'katalog' &&
          zeile(
            <Knopf
              groesse="klein"
              gesperrt={x.laeuft}
              onClick={() =>
                void x.tu(async () => {
                  await entferneMitFragen(id, true);
                  geheZu(`/werkbank/pakete?installieren=${encodeURIComponent(`${id}@${version}`)}`, true);
                  return t('werkbank.pakete.ist-entfernt', { name });
                })
              }>
              {t('werkbank.pakete.neu-installieren')}
            </Knopf>,
            t('werkbank.pakete.neu-installieren.satz'),
          )}
        {zeile(
          <Knopf groesse="klein" gesperrt={x.laeuft} onClick={x.entfernen}>
            {t('werkbank.pakete.ganz-entfernen')}
          </Knopf>,
          t('werkbank.pakete.ganz-entfernen.satz'),
        )}
      </ul>
    </div>
  );
}
