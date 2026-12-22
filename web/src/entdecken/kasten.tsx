import { useEffect } from 'react';
import type { EntdeckenStand, TippAnzeige } from '../../../shared/src/entdecken';
import { Knopf } from '../bausteine';
import { geheZu } from '../ort';
import { vorEntdecken } from '../profil/rueckweg';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import s from './Entdecken.module.css';
import {
  filterFuer,
  heuteFuerDich,
  mitSchlagwort,
  offeneZuerst,
  schlagwortText,
  sucheTipps,
  type EntdeckenOrt,
  type Fach,
  type Schlagwort,
} from './karten';
import { starteRundgang, tippHandlung } from './stand';

/** Karteikasten „Ablago entdecken“ (#2405): was die drei Spalten am Rechner und die Schritte am Handy gemeinsam haben. */
export interface KastenProps {
  stand: EntdeckenStand;
  ort: EntdeckenOrt;
  such: string;
  setSuch(such: string): void;
  wort: Schlagwort | null;
  setWort(wort: Schlagwort | null): void;
}

/** Ein Rundgang zeigt auf die Seite unter dem Fenster: erst schließen, dann starten. */
export function starteAusFenster(rundgang: string) {
  geheZu(vorEntdecken());
  starteRundgang(rundgang);
}

export const fachName = (f: Fach) =>
  f === 'heute' ? t('entdecken.seite.heute') : f === 'rundgaenge' ? t('entdecken.seite.rundgaenge') : t.frei(`entdecken.bereich.${f}`);

/** Den Tipp des Tages melden, sobald er hier zu sehen ist – der Punkt am Assistenten verschwindet (#2399). */
export function useGezeigt(stand: EntdeckenStand, x: TippAnzeige | undefined) {
  const melden = !!x && stand.tipp?.schluessel === x.schluessel && !stand.tipp.gesehen;
  const schluessel = x?.schluessel;
  useEffect(() => {
    if (melden && schluessel) void tippHandlung(schluessel, 'gezeigt');
  }, [melden, schluessel]);
}

export function Fortschritt({ stand, text }: { stand: EntdeckenStand; text: 'entdecken.seite.bekannt' | 'entdecken.seite.bekannt.kurz' }) {
  const anzahl = stand.tipps.length;
  const n = stand.tipps.filter((x) => x.ausgeblendet).length;
  if (!anzahl) return null;
  return (
    <div className={s.fortschritt}>
      <p>{t(text, { n, anzahl })}</p>
      {/* Der Satz darüber sagt dasselbe. */}
      <progress value={n} max={anzahl} aria-hidden="true" />
    </div>
  );
}

/** Schlagworte zum Filtern, mit der Zahl der Treffer. Nur, was es in der Liste gibt. */
export function Filter({ tipps, wort, setWort }: { tipps: readonly TippAnzeige[] } & Pick<KastenProps, 'wort' | 'setWort'>) {
  const worte = filterFuer(tipps);
  if (!worte.length) return null;
  return (
    <div className={s.filter} role="group" aria-label={t('entdecken.seite.filter')}>
      {worte.map((x) => (
        <Knopf
          key={x.wort}
          art="eigen"
          className={s.filterknopf}
          aria-pressed={x.wort === wort}
          onClick={() => setWort(x.wort === wort ? null : x.wort)}>
          {x.wort === wort && <Symbol name="haken" />}
          {schlagwortText(x.wort)} <span className={s.filterzahl}>{x.anzahl}</span>
        </Knopf>
      ))}
    </div>
  );
}

/** Was Mitte (und am Handy die Liste) zeigt: Treffer der Suche oder das Thema, gefiltert nach dem Schlagwort. */
export function auswahl({ stand, ort, such, wort }: KastenProps) {
  const gesucht = !!such.trim();
  const alle = gesucht ? sucheTipps(stand.tipps, such) : stand.tipps.filter((x) => x.bereich === ort.fach);
  // Ein Schlagwort, das es hier nicht (mehr) gibt, gilt nicht: sonst stünde eine leere Liste ohne Grund da.
  const gilt = filterFuer(alle).some((x) => x.wort === wort) ? wort : null;
  return { gesucht, alle, gilt, tipps: offeneZuerst(mitSchlagwort(alle, gilt)) };
}

export function KeinTreffer({ such }: { such: string }) {
  return (
    <p className="leise" role="status">
      {t('entdecken.seite.suche.leer', { such: such.trim() })}
    </p>
  );
}

/**
 * Die Karten, durch die man blättert: bei „Heute“ die Vorschläge, sonst das ganze Thema in fester Reihenfolge – nach
 * „Verstanden“ liegt dieselbe Karte an derselben Stelle, und „Weiter“ führt zur nächsten.
 */
export function reiheVon({ stand, ort }: KastenProps): TippAnzeige[] {
  if (ort.fach !== 'heute') return stand.tipps.filter((x) => x.bereich === ort.fach);
  const h = heuteFuerDich(stand);
  return h.tipp ? [h.tipp, ...h.naechste] : h.naechste;
}

/** Der gewählte Tipp; ohne Wahl der erste, den man noch nicht kennt. */
export const gewaehlterTipp = (p: KastenProps): TippAnzeige | undefined =>
  p.stand.tipps.find((x) => x.schluessel === p.ort.wahl) ?? offeneZuerst(reiheVon(p))[0];
