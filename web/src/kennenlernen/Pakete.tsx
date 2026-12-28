import { useId, useState } from 'react';
import { beiWem, type Folgen } from '../../../shared/src/kennenlernen-folgen';
import type { KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { mappenDesTeils, mitGebrauchten, type KennenlernenPakete, type PaketAuskunft } from '../../../shared/src/kennenlernen-pakete';
import { ersterSatz } from '../assistent/paketwahl';
import { Aufklapper, HakenFeld } from '../bausteine';
import { Link } from '../ort';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import { PaketSymbol } from '../werkbank/PaketSymbol';
import { kurz } from './Mappen';
import { pausiere } from './stand';
import { aufzaehlung } from './texte';
import s from './Kennenlernen.module.css';

/**
 * Pakete, die die gewählten Mappen brauchen (#2656): jedes einmal, mit dem, was es bringt, wofür es da ist und was es darf.
 * Behauptet wird nur, was der zuletzt abgerufene Katalog sagt.
 */
export interface NoetigePakete {
  /** Kommen mit „So einrichten“. */
  kommen: PaketAuskunft[];
  /** Sprechen mit dem Internet und warten auf ein eigenes Ja. */
  fragen: PaketAuskunft[];
  gesperrt: PaketAuskunft[];
}

export function noetigePakete(ids: string[], wissen: KennenlernenPakete | null, zugestimmt: string[]): NoetigePakete {
  const alle = wissen ? mitGebrauchten(ids, wissen.pakete) : [];
  const frei = alle.filter((p) => !p.gesperrt);
  return {
    kommen: frei.filter((p) => !p.netz.length || zugestimmt.includes(p.id)),
    fragen: frei.filter((p) => p.netz.length),
    gesperrt: alle.filter((p) => p.gesperrt),
  };
}

/** So viele Namen stehen bei „Für“, der Rest als Zahl. */
const FUER_MAX = 3;

/** Wofür das Paket kommt: die gewählten Mappen daraus, sonst die Antwort, sonst das Paket, das es braucht. */
export const fuerMappen = (f: Folgen, stand: Pick<KennenlernenStand, 'ohne' | 'laender'>) => (p: PaketAuskunft) => {
  const daraus = f.mappen.filter((m) => m.typ.startsWith(`${p.id}:`) && !stand.ohne?.includes(m.schluessel));
  const mappen = (p.laenderteil ? mappenDesTeils(p, f, stand) : daraus).map((m) => kurz(m.name, beiWem(f, m)));
  return mappen.length ? mappen : f.wegen[p.id];
};

function wofuer(p: PaketAuskunft, alle: PaketAuskunft[], fuer: PaketeProps['fuer']): string {
  const gruende = fuer(p) ?? alle.filter((x) => x.braucht.includes(p.id)).map((x) => x.name);
  const namen = [...new Set(gruende)];
  const mehr = namen.length - FUER_MAX;
  // Ein einzelner weiterer Name braucht nicht mehr Platz als „1 weitere“.
  if (mehr < 2) return aufzaehlung(namen);
  return aufzaehlung([...namen.slice(0, FUER_MAX), t('entdecken.kennenlernen.pakete.weitere', { anzahl: mehr })]);
}

interface PaketeProps {
  /** Die gewählten Mappen oder Themen, für die ein Paket kommt; nichts, wenn nur ein anderes Paket es braucht. */
  fuer(p: PaketAuskunft): string[] | undefined;
  wissen: KennenlernenPakete;
  noetig: NoetigePakete;
  zugestimmt: string[];
  stimmeZu(ids: string[]): void;
  /** Der Satz, was ein Klick alles tut; auf der Startseite steht er schon an der Karte. */
  klick?: boolean;
}

export function Pakete({ fuer, wissen, noetig, zugestimmt, stimmeZu, klick = true }: PaketeProps) {
  const { kommen, fragen, gesperrt } = noetig;
  const alle = [...kommen, ...fragen.filter((p) => !kommen.includes(p)), ...gesperrt];
  if (!alle.length) return null;
  if (!wissen.darf)
    return (
      <p className="hinweis" role="note">
        {t('entdecken.kennenlernen.pakete.recht', { liste: aufzaehlung(alle.map((p) => p.name)), anzahl: alle.length })}
      </p>
    );
  const zeile = (p: PaketAuskunft) => <Paket key={p.id} p={p} fuer={wofuer(p, alle, fuer)} />;
  const bekannt = kommen.every((p) => p.code !== undefined);
  return (
    <>
      {fragen.map((p) => (
        <Zustimmung
          key={p.id}
          p={p}
          an={zugestimmt.includes(p.id)}
          setze={(an) => stimmeZu(an ? [...zugestimmt, p.id] : zugestimmt.filter((x) => x !== p.id))}
        />
      ))}
      {kommen.length > 0 && (
        <section className={s.pakete}>
          {klick && <p className="leise">{t('entdecken.kennenlernen.pakete.klick', { anzahl: kommen.length })}</p>}
          <h3>{t('entdecken.kennenlernen.pakete.noetig', { anzahl: kommen.length })}</h3>
          {bekannt && (
            <ul className={s.vertrauen}>
              <li>
                <Symbol name="haken" /> {t('entdecken.kennenlernen.pakete.offiziell')}
              </li>
              {kommen.every((p) => !p.netz.length) && (
                <li>
                  <Symbol name="haken" /> {t('entdecken.kennenlernen.pakete.ohne-netz')}
                </li>
              )}
            </ul>
          )}
          <ul className={s.paketliste}>{kommen.map(zeile)}</ul>
        </section>
      )}
      {gesperrt.length > 0 && (
        <section className={s.pakete}>
          <h3>{t('entdecken.kennenlernen.pakete.gesperrt')}</h3>
          <ul className={s.paketliste}>{gesperrt.map(zeile)}</ul>
        </section>
      )}
    </>
  );
}

/** Wer Daten ins Internet schickt, bekommt ein eigenes Ja. Vorausgewählt ist es nie. */
function Zustimmung({ p, an, setze }: { p: PaketAuskunft; an: boolean; setze(an: boolean): void }) {
  return (
    <fieldset>
      <legend>{p.name}</legend>
      <HakenFeld
        beschriftung={t('entdecken.kennenlernen.pakete.zustimmung', { name: p.name, ziele: aufzaehlung(p.netz) })}
        hinweis={t('entdecken.kennenlernen.pakete.zustimmung.ohne')}>
        <input type="checkbox" checked={an} onChange={(e) => setze(e.target.checked)} />
      </HakenFeld>
    </fieldset>
  );
}

function darfText({ code, netz }: PaketAuskunft): string {
  if (code === undefined) return t('entdecken.kennenlernen.pakete.darf.unbekannt');
  if (netz.length) return t('entdecken.kennenlernen.pakete.darf.netz', { ziele: aufzaehlung(netz) });
  return code ? t('entdecken.kennenlernen.pakete.darf.code') : t('entdecken.kennenlernen.pakete.darf.vorlagen');
}

function Paket({ p, fuer }: { p: PaketAuskunft; fuer: string }) {
  const [offen, setOffen] = useState(false);
  const id = useId();
  return (
    <li>
      <PaketSymbol symbol={p.symbol} kuerzel={p.kuerzel} name={p.name} />
      <div>
        <Aufklapper form="zeile" offen={offen} umschalten={() => setOffen(!offen)} steuert={id}>
          <strong>{p.name}</strong>
        </Aufklapper>
        {p.beschreibung && <p>{ersterSatz(p.beschreibung)}</p>}
        {p.gesperrt && <p>{p.gesperrt}</p>}
        {fuer && <p className="leise">{t('entdecken.kennenlernen.pakete.fuer', { liste: fuer })}</p>}
        <div id={id} hidden={!offen} className={s.paketmehr}>
          <h4>{t('entdecken.kennenlernen.pakete.darf')}</h4>
          <p>{darfText(p)}</p>
          {p.code !== undefined && <p>{t('entdecken.kennenlernen.pakete.herkunft')}</p>}
          <Link to={`/werkbank/pakete/${encodeURIComponent(p.id)}`} className="verweis" onClick={pausiere}>
            {t('entdecken.kennenlernen.pakete.ansehen')}
          </Link>
        </div>
      </div>
    </li>
  );
}
