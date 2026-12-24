import { istOffiziellerHerausgeber } from '../../../shared/src/kennungen';
import { landname } from '../../../shared/src/laender';
import { passtZumLand, type PaketDienst } from '../../../shared/src/pakete';
import type { PaketVorschau } from '../api/pakete';
import { Etikett } from '../bausteine';
import { Hilfe } from '../Hilfe';
import { t } from '../sprache';
import { kostenSatz } from './paket-ablauf/schritte';

/**
 * Anbieter und Kosten eines Dienstes im Internet (#2431, dms-registry #420) und Pakete von anderen als dem
 * Ablago-Projekt (dms-registry #421): in der Vorschau, im Installationsablauf und auf der Paketseite dieselben Sätze.
 */

/** Seiten des Anbieters: Preise und Datenschutzerklärung. */
export function DienstLinks({ d }: { d: PaketDienst }) {
  return (
    <>
      {d.preise && (
        <>
          <a className="verweis" href={d.preise} target="_blank" rel="noreferrer">
            {t('werkbank.pakete.dienst.preise')}
          </a>
          {' · '}
        </>
      )}
      <a className="verweis" href={d.datenschutz} target="_blank" rel="noreferrer">
        {t('werkbank.pakete.dienst.datenschutz')}
      </a>
    </>
  );
}

/** Kasten in der Vorschau; ohne Angaben bei fester Adresse der Hinweis, dass sie fehlen. */
export function DienstHinweis({ p, mitName }: { p: PaketVorschau['paket']; mitName?: boolean }) {
  if (!p.dienst && !p.dienstFehlt) return null;
  return (
    <div className="hinweis info stapel" data-anker="pakete.dienst">
      <p>
        <strong>{t(mitName ? 'werkbank.pakete.dienst.titel-von' : 'werkbank.pakete.dienst.titel', { name: p.name })}</strong>{' '}
        <Hilfe ort="pakete.dienst" />
      </p>
      {p.dienst ? (
        <>
          <ul>
            <li>{t('werkbank.pakete.dienst.anbieter', { anbieter: p.dienst.anbieter, ort: p.dienst.ort })}</li>
            <li>{t('werkbank.pakete.dienst.kosten', { kosten: kostenSatz(p.dienst) })}</li>
            <li>
              <DienstLinks d={p.dienst} />
            </li>
          </ul>
          <p className="leise klein">{t('werkbank.pakete.dienst.angaben')}</p>
        </>
      ) : (
        <p>{t('werkbank.pakete.dienst.fehlt')}</p>
      )}
    </div>
  );
}

/** Etikett „Für: Österreich“ an Paketen für andere Länder als das der Ablage (#2435); sonst nichts. */
export function AnderesLand({ laender, land }: { laender?: string[]; land?: string }) {
  if (passtZumLand(laender, land)) return null;
  return (
    <>
      {' '}
      <Etikett>{t('werkbank.pakete.land.fuer', { laender: laender!.map((l) => landname(l)).join(', ') })}</Etikett>
    </>
  );
}

/** „Dieses Paket gibt nicht das Ablago-Projekt heraus, sondern org.example.“ – nichts bei eigenen oder ohne Angabe. */
export function FremderHerausgeber({ wer }: { wer?: string | null }) {
  if (!wer || istOffiziellerHerausgeber(wer)) return null;
  return <p className="leise klein">{t('werkbank.pakete.herausgeber-fremd', { wer })}</p>;
}
