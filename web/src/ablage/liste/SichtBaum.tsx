/** Verwaltete Sichten als Baum (#38; #1279 eigene Datei). */
import type { CSSProperties } from 'react';
import { Fragment, useEffect, useState } from 'react';
import { sichtName } from '../../../../shared/src/beschriftung';
import { gekuerzt, istEintrag, kinderVon, mitNachkommen, type Sicht } from '../../../../shared/src/sichten';
import { useDaten } from '../../daten';
import { useKonto } from '../../konto';
import { Link } from '../../ort';
import { t } from '../../sprache';
import { AnsichtSymbol, Symbol } from '../../Symbol';
import { useAblageSichten } from '../ablage-sichten';
import { Knopf, Zahl, ZahlWarte } from '../../bausteine';

/**
 * Verwaltete Sichten als Baum (#38). Untersichten lassen sich zuklappen; gemerkt je Gerät
 * und Benutzer. Wird eine Sicht geöffnet, klappen ihre Vorfahren auf. Der Pfeil klappt danach immer, auch über der
 * gewählten Sicht (#1495); liegt sie dann verborgen, ist der zugeklappte Bereich als gewählt markiert.
 * Ordner ohne eigene Mappentypen (#1517, z. B. „Fristen“ aus Basis): Ein Klick zeigt wie bei jeder Ansicht die Liste
 * (dort alles aus den Unteransichten) und klappt den Ordner zusätzlich auf; ohne Unteransichten erscheint er gar nicht.
 */
export function SichtBaum({ aktiv, ohne = [] }: { aktiv?: string; ohne?: string[] }) {
  const d = useDaten();
  const sichten = useAblageSichten(aktiv);
  const { ich } = useKonto();
  const schluessel = `dms:sichten-zu:${ich.id}`;
  const [zu, setZu] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(schluessel) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  });
  const merke = (n: Set<string>) => {
    setZu(n);
    try {
      localStorage.setItem(schluessel, JSON.stringify([...n]));
    } catch {
      /* nur für diese Sitzung */
    }
  };
  const umschalten = (id: string) => {
    const n = new Set(zu);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    merke(n);
  };
  // Vorfahren der gewählten Sicht, von außen nach innen.
  const vorfahren: string[] = [];
  for (let s = d.sicht(aktiv); s?.elternId && !vorfahren.includes(s.elternId); s = d.sicht(s.elternId)) vorfahren.unshift(s.elternId);
  // Eine Sicht öffnen (#1495): ihre Vorfahren klappen auf – einmal, danach entscheidet nur der Pfeil.
  // Ein Ordner (#1517) klappt dabei selbst mit auf.
  const aufklappen = d.sicht(aktiv)?.typen.length === 0 && aktiv ? [...vorfahren, aktiv] : vorfahren;
  const vorfahrenKey = aufklappen.join(',');
  useEffect(() => {
    if (aufklappen.some((id) => zu.has(id))) merke(new Set([...zu].filter((id) => !aufklappen.includes(id))));
  }, [aktiv, vorfahrenKey]); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn eine andere Sicht gewählt wird
  // Zugeklappt über der gewählten Sicht (#1495): der äußerste zugeklappte Vorfahr steht für sie und ist markiert.
  const steht = vorfahren.find((id) => zu.has(id));

  // Dynamische Ansichten (#2652) mit vielen Werten: erst die ersten, auf Wunsch alle – bis zum nächsten Laden der Seite.
  const [ganz, setGanz] = useState<string[]>([]);
  const zeilen: Array<{ s: Sicht; tiefe: number; kinder: boolean; offen: boolean; mehr?: number }> = [];
  const gehe = (eltern: string | null, tiefe: number) => {
    const g = gekuerzt(kinderVon(sichten, eltern), !eltern || ganz.includes(eltern), aktiv);
    for (const s of g.kinder) {
      if (ohne.includes(s.id)) continue;
      const kinder = !istEintrag(s) && kinderVon(sichten, s.id).length > 0;
      if (!s.typen.length && !kinder) continue;
      const offen = kinder && !zu.has(s.id);
      zeilen.push({ s, tiefe, kinder, offen });
      if (offen) gehe(s.id, tiefe + 1);
    }
    if (g.mehr) zeilen[zeilen.length - 1].mehr = g.mehr;
  };
  gehe(null, 0);

  return (
    <>
      {zeilen.map(({ s, tiefe, kinder, offen, mehr }) => {
        const n = d.zaehler.sichten?.[s.id];
        const unter = kinder ? mitNachkommen(sichten, s.id).length - 1 : 0;
        return (
          <Fragment key={s.id}>
            <div className="sichtzeile" style={{ '--tiefe': tiefe } as CSSProperties}>
              {/* Aufklapper (#1212): 28 × 28 px, Lucide-Pfeil dreht sich; ohne Unteransichten bleibt der Platz frei. */}
              {kinder ? (
                <Knopf
                  art="eigen"
                  className="aufklapper"
                  aria-expanded={offen}
                  title={
                    offen ? t('ablage.ablage.unteransichten-zuklappen') : t('ablage.ablage.unteransichten-aufklappen', { anzahl: unter })
                  }
                  nurSymbol={`${sichtName(s)} ${offen ? t('ablage.ablage.zuklappen') : t('ablage.ablage.aufklappen')}`}
                  onClick={() => umschalten(s.id)}>
                  <Symbol name="pfeil-rechts" />
                </Knopf>
              ) : (
                <span className="aufklapper-platz" aria-hidden="true" />
              )}
              <Link
                to={`/ablage/${s.id}`}
                className={`sicht ${aktiv === s.id || steht === s.id ? 'an' : ''}${tiefe === 0 ? ' oben' : ''}`}
                title={s.beschreibung || undefined}>
                <span className="nm">
                  {s.symbol && (
                    <>
                      <AnsichtSymbol name={s.symbol} className="fest-sym" />{' '}
                    </>
                  )}
                  {sichtName(s)}
                </span>
                {!d.zahlenDa || d.zahlVeraltet('sicht', s.id) ? (
                  <ZahlWarte />
                ) : (
                  n !== undefined && <Zahl wert={n} art={s.id === d.zaehler.neuePost ? 'wartet' : 'menge'} />
                )}
              </Link>
            </div>
            {mehr && (
              <div className="sichtzeile" style={{ '--tiefe': tiefe } as CSSProperties}>
                <span className="aufklapper-platz" aria-hidden="true" />
                <Knopf groesse="klein" onClick={() => setGanz((x) => [...x, s.elternId!])}>
                  {t('ablage.ansichtwahl.alle-anzeigen', { anzahl: mehr })}
                </Knopf>
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
