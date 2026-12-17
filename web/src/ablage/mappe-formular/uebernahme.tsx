/**
 * Vorschläge in die verknüpfte Mappe (#1717, shared/src/uebernahme.ts): Zeigt ein Verweisfeld mit `uebernehmen` auf
 * eine Mappe (etwa das Fahrzeug), steht über der Speicherleiste, was sich dort ändern würde – leere Felder angehakt,
 * andere Werte als „Neuer Wert laut … vom …“ nicht angehakt, Prüffelder als Warnung. Geändert wird erst nach dem
 * Speichern, nur was angehakt ist, mit den Rechten der Person am Ziel. Nie still überschrieben.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { feldLabel, typName } from '../../../../shared/src/beschriftung';
import { formatiere, type Feld, type Mappe, type Wert } from '../../../../shared/src/model';
import type { UebernahmeVorschau, ZielAenderung } from '../../../../shared/src/uebernahme';
import { mappenApi } from '../../api/mappen';
import { HakenFeld } from '../../bausteine';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';
import { werteAusRoh } from '../../werte';
import type { Kern } from './kern';

type Hinweis = { art: 'warn' | 'schlecht'; text: ReactNode };
/** Je Verweisfeld die Vorschau; je „Verweisfeld:Zielfeld“ ob angehakt. */
export function useUebernahmeZustand() {
  const [ueVorschau, setUeVorschau] = useState<Record<string, UebernahmeVorschau>>({});
  const [ueAn, setUeAn] = useState<Record<string, boolean>>({});
  return { ueVorschau, setUeVorschau, ueAn, setUeAn };
}

const mitUebernahme = (felder: readonly Feld[]) => felder.filter((f) => f.typ === 'referenz' && f.uebernehmen);
const schluessel = (feld: string, a: Pick<ZielAenderung, 'feld'>) => `${feld}:${a.feld}`;

/** Die Vorschau holen, sobald sich Verweis oder Werte ändern – kurz verzögert, beim Tippen nicht bei jedem Zeichen. */
function useVorschau(z: Kern) {
  const { typ, mappe } = z.p;
  const felder = mitUebernahme(typ.felder);
  const werte = werteAusRoh(typ, z.roh);
  const relevant = JSON.stringify(
    felder.map((f) => [
      werte[f.key],
      ...Object.keys({ ...f.uebernehmen!.felder, ...f.uebernehmen!.pruefen }).map((k) => werte[k]),
      werte[f.uebernehmen!.datum ?? ''],
    ]),
  );
  useEffect(() => {
    if (!felder.length || z.nurLesen) return;
    let aus = false;
    const lade = async () => {
      const neu: Record<string, UebernahmeVorschau> = {};
      for (const f of felder) {
        if (!werte[f.key]) continue;
        const v = await mappenApi.uebernahme(typ.id, f.key, werte, mappe?.id).catch(() => null);
        if (v?.ziel) neu[f.key] = v;
      }
      if (aus) return;
      z.setUeVorschau(neu);
      // Leere Zielfelder angehakt, andere Werte nicht; passt ein Prüffeld nicht, nichts. Eine Wahl der Person bleibt.
      z.setUeAn((alt) => {
        const an: Record<string, boolean> = {};
        for (const [k, v] of Object.entries(neu))
          for (const a of v.aenderungen) an[schluessel(k, a)] = alt[schluessel(k, a)] ?? (a.alt === null && !v.pruefungen.length);
        return an;
      });
    };
    const zeit = window.setTimeout(() => void lade(), 400);
    return () => {
      aus = true;
      window.clearTimeout(zeit);
    };
  }, [relevant]); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn sich Verweis oder übernommene Werte ändern
}

/** Über der Speicherleiste: was beim Speichern am Ziel geändert würde. */
export function UebernahmeVorschlaege({ z }: { z: Kern }) {
  useVorschau(z);
  const { typ } = z.p;
  const eintraege = Object.entries(z.ueVorschau).filter(([, v]) => v.ziel && (v.aenderungen.length || v.pruefungen.length || v.neuere));
  if (!eintraege.length || z.nurLesen) return null;
  const werte = werteAusRoh(typ, z.roh);
  return (
    <>
      {eintraege.map(([k, v]) => {
        const f = typ.felder.find((x) => x.key === k)!;
        const zielTyp = z.d.typ(v.ziel!.typId);
        const zielFeld = (key: string) => zielTyp?.felder.find((x) => x.key === key);
        const datumFeld = typ.felder.find((x) => x.key === f.uebernehmen?.datum);
        const vom = datumFeld && werte[datumFeld.key] ? formatiere(datumFeld, werte[datumFeld.key]) : '';
        const ziel = { typ: zielTyp ? typName(zielTyp) : '', titel: titelOder(v.ziel!.titel) };
        return (
          <div key={k} className="hinweis info stapel" data-anker={`mappe.uebernahme:${k}`}>
            <p>
              <strong>{t('ablage.mappeformular.uebernahme-titel', ziel)}</strong>
            </p>
            {v.neuere && (
              <p className="leise">
                {t('ablage.mappeformular.uebernahme-neuere', {
                  titel: titelOder(v.neuere.titel),
                  datum: datumFeld ? formatiere(datumFeld, v.neuere.datum) : v.neuere.datum,
                })}
              </p>
            )}
            {v.pruefungen.map((p) => {
              const hier = typ.felder.find((x) => x.key === p.feld);
              return (
                <p key={p.feld} className="schlecht">
                  {t('ablage.mappeformular.uebernahme-passt-nicht', {
                    feld: hier ? feldLabel(hier) : p.feld,
                    hier: hier ? formatiere(hier, p.hier) : String(p.hier),
                    dort: String(p.dort),
                    titel: ziel.titel,
                  })}
                </p>
              );
            })}
            {v.aenderungen.map((a) => {
              const zf = zielFeld(a.feld);
              const text = (w: Wert | null) => (zf && w !== null ? formatiere(zf, w) : String(w ?? ''));
              return (
                <HakenFeld
                  key={a.feld}
                  beschriftung={t('ablage.mappeformular.uebernahme-feld', { feld: zf ? feldLabel(zf) : a.feld, wert: text(a.wert) })}
                  hinweis={
                    a.alt === null
                      ? t('ablage.mappeformular.uebernahme-bisher-leer')
                      : t('ablage.mappeformular.uebernahme-neuer-wert', { typ: typName(typ), vom, alt: text(a.alt) })
                  }>
                  <input
                    type="checkbox"
                    checked={!!z.ueAn[schluessel(k, a)]}
                    onChange={(e) => z.setUeAn((x) => ({ ...x, [schluessel(k, a)]: e.target.checked }))}
                  />
                </HakenFeld>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

/**
 * Nach dem Speichern: die angehakten Änderungen am Ziel – mit den gespeicherten Werten neu berechnet, damit gilt, was
 * jetzt in der Mappe steht. Ändert nur Felder, die die Person angehakt hat.
 */
export async function uebernahmeAnwenden(z: Kern, gespeichert: Mappe, neu: Hinweis[]): Promise<void> {
  const { typ } = z.p;
  for (const f of mitUebernahme(typ.felder)) {
    const gewaehlt = Object.entries(z.ueAn).filter(([k, an]) => an && k.startsWith(`${f.key}:`));
    if (!gewaehlt.length) continue;
    try {
      const v = await mappenApi.uebernahme(typ.id, f.key, gespeichert.werte, gespeichert.id);
      const werte = Object.fromEntries(v.aenderungen.filter((a) => z.ueAn[schluessel(f.key, a)]).map((a) => [a.feld, a.wert] as const));
      if (!v.ziel || !Object.keys(werte).length) continue;
      await mappenApi.mappeAendern(v.ziel.id, { werte });
    } catch (e) {
      neu.push({ art: 'schlecht', text: t('ablage.mappeformular.uebernahme-fehler', { message: (e as Error).message }) });
    }
  }
  z.setUeVorschau({});
  z.setUeAn({});
}
