import { useMemo, useState } from 'react';
import { Navigation, type NavigationProps } from '@basis-app/workbench';
import { OVERVIEW } from '@basis-app/workbench/areas';
import { aufLink, Link } from '../../ort';
import { t, tn } from '../../sprache';
import { Knopf } from '../../bausteine';
import { AnsichtSymbol } from '../../Symbol';
import { WERKBANK_SYMBOLE } from '../bereichsymbole';
import { bereichWeg, GRUPPEN, GRUPPEN_VORGABE, kennung, LISTE, type Gruppe } from '../../../../shared/src/werkbankansicht';
import { WORKBENCH_TEXTS } from '../rahmen/texte';
import { useWerkbankSuche, WerkbankSucheTreffer } from '../suche/WerkbankSuche';

/* ---------- Navigation with groups (#68) ---------- */

export interface WerkbankEintrag {
  pfad: string;
  name: string;
  gruppe: Gruppe | null;
  zahl?: number;
  warn?: string | number;
  warnTitel?: string;
  /** Nur für die Werkbank-Suche (#1570): umgezogen, steht nicht mehr in der Leiste. */
  nurSuche?: true;
  /** Wohin der Eintrag führt, wenn nicht nach /werkbank/<pfad> (#1570: Seite eines mitgelieferten Anbieters). */
  weg?: string;
  /** Ein hier angestoßener Auftrag ist zu Ende (#2181) – bis man den Bereich öffnet. */
  auftrag?: 'fertig' | 'fehler';
}

/**
 * Navigation of the Workbench: `Navigation` of `@basis-app/workbench` (which grew out of this file) with the list of areas,
 * Ablago's words and icons. Here is only what belongs to Ablago: the search over all settings (#725, #2204), where one is
 * (#1947), and below how many areas are hidden (#281) and the way to "Werkbank anpassen".
 *
 * Hidden areas are missing, except the open one and those with a notice. `laedt`: the level and the own choice (#987) are
 * still coming; until then only the overview stands there (#1418). `handy` (#1204, narrow screen): the areas as a step of
 * their own, first those for on the go, below all others with the groups as tabs; `gruppe` from `?bereiche=<gruppe>`.
 */
export function WerkbankNavigation({
  bereich,
  eintraege,
  gruppen = GRUPPEN_VORGABE,
  zeigen = () => true,
  benutzt: eingerichtet = [],
  laedt = false,
  handy = null,
}: {
  bereich: string;
  eintraege: WerkbankEintrag[];
  /** Reihenfolge der Gruppen (#1957); die Einträge kommen schon in der Reihenfolge der Leiste. */
  gruppen?: readonly Gruppe[];
  zeigen?: (pfad: string) => boolean;
  benutzt?: readonly string[];
  laedt?: boolean;
  handy?: { gruppe: string | null } | null;
}) {
  const [alleZeigen, setAlleZeigen] = useState(false);
  // Werkbank-Suche (#725, #2204): Bereiche unter neuem und altem Namen (auch ausgeblendete) und alle Einstellungen mit Wert.
  const [suche, setSuche] = useState('');
  const bereiche = useMemo(() => eintraege.map(({ pfad, name, weg }) => ({ pfad, name, weg })), [eintraege]);
  const sz = useWerkbankSuche(bereiche, suche, setSuche);
  const leiste = eintraege.filter((e) => !e.nurSuche);
  const ausgeblendet = leiste.filter((e) => e.pfad !== 'uebersicht' && !zeigen(e.pfad));
  const benutzt = ausgeblendet.filter((e) => eingerichtet.includes(e.pfad)).length;
  return (
    <div onClick={aufLink}>
      <Navigation
        areas={LISTE}
        texts={WORKBENCH_TEXTS}
        current={kennung(bereich)}
        {...ausEintraegen(leiste, gruppen)}
        shown={(pfad) => zeigen(pfad) || (alleZeigen && 'muted')}
        loading={laedt}
        phone={!!handy}
        phoneGroups="tabs"
        group={handy?.gruppe}
        areaIcon={(pfad) => <AnsichtSymbol name={WERKBANK_SYMBOLE[pfad === OVERVIEW ? 'uebersicht' : pfad]} />}
        head={<WoBinIch handy={!!handy} />}
        search={{
          query: suche,
          onQuery: setSuche,
          onTab: sz.ergaenze,
          results: sz.ergebnis ? (
            <WerkbankSucheTreffer z={sz} setze={setSuche} gruppeVon={(ziel) => gruppeVon(eintraege, ziel)} />
          ) : undefined,
        }}
        foot={
          <p className="leise klein">
            {ausgeblendet.length > 0 && (
              <>
                <Knopf groesse="klein" aria-expanded={alleZeigen} onClick={() => setAlleZeigen(!alleZeigen)}>
                  {alleZeigen
                    ? t('werkbank.uebersicht.ausgeblendete-verbergen')
                    : t('werkbank.uebersicht.bereiche-ausgeblendet', {
                        anzahl: ausgeblendet.length,
                        wert: benutzt ? t('werkbank.uebersicht.davon-eingerichtet', { benutzt }) : '',
                      })}
                </Knopf>
                {' · '}
              </>
            )}
            <Link to="/werkbank/ansicht" className="verweis" anker="werkbank.anpassen">
              {t('werkbank.uebersicht.werkbank-anpassen')}
            </Link>
          </p>
        }
      />
    </div>
  );
}

/** The entries as `Navigation` reads them: which areas there are, their order, numbers, notices and finished jobs. */
function ausEintraegen(
  leiste: WerkbankEintrag[],
  gruppen: readonly Gruppe[],
): Pick<NavigationProps, 'managed' | 'order' | 'counts' | 'notices' | 'jobs'> {
  const je = <T,>(wert: (e: WerkbankEintrag) => T | undefined): Record<string, T> =>
    Object.fromEntries(
      leiste.flatMap((e) => {
        const w = wert(e);
        return w === undefined ? [] : [[kennung(e.pfad), w]];
      }),
    );
  return {
    managed: leiste.map((e) => e.pfad),
    order: {
      groups: gruppen,
      areas: Object.fromEntries(gruppen.map((g) => [g, leiste.filter((e) => e.gruppe === g).map((e) => e.pfad)])),
    },
    counts: je((e) => e.zahl),
    // Yellow only for warnings; the word or number stands in the entry, its title says what it is about (#1287).
    notices: je((e) => (e.warn ? { count: 1, text: String(e.warn), title: e.warnTitel } : undefined)),
    jobs: je((e) => e.auftrag && (e.auftrag === 'fertig' ? 'done' : 'failed')),
  };
}

/**
 * Wo bin ich (#1947)? Oben in der Leiste, immer und auch gleich nach der Einrichtung: „Du bist in der Verwaltung“ und der
 * Weg zurück zu den eigenen Unterlagen. Rückmeldung von außen: Erst nach einem Moment kam „Ah ja, ich bin ja in der
 * Verwaltung (Werkbank)“. Kein Warnhinweis (der stünde im roten Balken, B6/C14), sondern eine ruhige Ortsangabe wie die
 * Überschrift einer Einstellungsseite. Am Handy steht darüber schon „Bereiche der Werkbank“ – dort nur der Satz.
 */
function WoBinIch({ handy }: { handy: boolean }) {
  return (
    <>
      {!handy && <p className="wb-hier-titel">{t('werkbank.uebersicht.ort.titel')}</p>}
      <p className="leise klein">
        {tn('werkbank.uebersicht.ort.text', {
          ablage: (
            <Link to="/ablage" className="verweis">
              {t('werkbank.uebersicht.ort.ablage')}
            </Link>
          ),
        })}
      </p>
    </>
  );
}

/** Gruppe des Bereichs, zu dem ein Treffer der Suche führt (für die Unterzeile). */
function gruppeVon(eintraege: WerkbankEintrag[], ziel: string): string | undefined {
  const e = eintraege.find((x) => (x.weg ?? bereichWeg(x.pfad)) === ziel);
  return e?.gruppe ? GRUPPEN[e.gruppe] : undefined;
}
