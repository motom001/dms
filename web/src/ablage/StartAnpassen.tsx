import { useEffect, useState, type ReactNode } from 'react';
import {
  FESTE_KACHELN,
  KACHEL_GROESSEN,
  MAX_KACHELN,
  kachelSchluessel,
  vorgabeGroesse,
  type FesteKachel,
  type KachelGroesse,
  type SichtDarstellung,
  type StartKachel,
} from '../../../shared/src/startkacheln';
import { sichtName } from '../../../shared/src/beschriftung';
import { mappenApi, type ErwaehnungsVorschlag } from '../api/mappen';
import { useDaten } from '../daten';
import { t } from '../sprache';
import { titelOder } from '../seiten';
import { Auswahl, Feld, Knopf, Suchfeld, Umschalter, type AuswahlEintrag } from '../bausteine';
import { Ziehgriff, type useZiehen } from '../ziehen';
import { AnsichtSymbol, Symbol } from '../Symbol';
import { ansichtAbschnitte, EINSTELLUNG_ANGEHEFTET, EINSTELLUNG_ZULETZT } from '../../../shared/src/ansichtwahl';
import type { Sicht } from '../../../shared/src/sichten';
import { useAblageSichten } from './ablage-sichten';

/**
 * Startseite anpassen (#2142): Leiste über jeder Kachel und der Bereich „Kachel hinzufügen“. Jede Änderung ist sofort
 * gespeichert (Konto-Einstellung `startseite_kacheln`); „Fertig“ schließt nur den Modus.
 *
 * Ordnen geht mit der Maus oder dem Finger am Griff (lang drücken), per Tastatur mit Alt+Pfeiltasten am Griff oder mit
 * den Knöpfen „Nach vorn“ und „Nach hinten“. Eine Ansage für Screenreader nennt die neue Stelle.
 */

const FESTE_NAMEN = {
  eingang: 'ablage.startseite.art.eingang',
  post: 'ablage.startseite.art.post',
  termin: 'ablage.startseite.art.termin',
  zuletzt: 'ablage.startseite.art.zuletzt',
  favoriten: 'ablage.startseite.art.favoriten',
} as const satisfies Record<FesteKachel, string>;
const festerName = (a: FesteKachel) => t(FESTE_NAMEN[a]);

/** Name einer Kachel in der Leiste und in Ansagen; eine Mappe heißt nach ihrem Titel, sobald er geladen ist. */
export function useKachelName() {
  const d = useDaten();
  return (k: StartKachel, titel?: Record<string, string>) => {
    if (k.art === 'sicht') {
      const s = d.sicht(k.id);
      return s ? sichtName(s) : t('ablage.startseite.anpassen.ansicht-fehlt');
    }
    if (k.art === 'mappe') return titel?.[k.id] ?? t('ablage.startseite.art.mappe');
    return festerName(k.art);
  };
}

const GROESSE_TEXT = {
  klein: 'ablage.startseite.groesse.klein',
  mittel: 'ablage.startseite.groesse.mittel',
  gross: 'ablage.startseite.groesse.gross',
} as const satisfies Record<KachelGroesse, string>;

/** Leiste über einer Kachel im Anpassen-Modus. */
export function KachelLeiste({
  k,
  name,
  stelle,
  anzahl,
  z,
  verschiebe,
  setzeGroesse,
  setzeDarstellung,
  entferne,
}: {
  k: StartKachel;
  name: string;
  stelle: number;
  anzahl: number;
  z: ReturnType<typeof useZiehen>;
  verschiebe(schritte: number): void;
  setzeGroesse(g: KachelGroesse): void;
  setzeDarstellung(d: SichtDarstellung): void;
  entferne(): void;
}) {
  const s = kachelSchluessel(k);
  return (
    <div className="start-leiste" role="group" aria-label={t('ablage.startseite.anpassen.leiste', { name })}>
      <Ziehgriff griff={z.griff(s, name)} tasten={{ hoch: () => verschiebe(-1), runter: () => verschiebe(1) }} />
      <span className="start-leiste-name">{name}</span>
      <Knopf
        art="eigen"
        className="start-leiste-knopf"
        nurSymbol={t('ablage.startseite.anpassen.nach-vorn', { name })}
        gesperrt={stelle === 0}
        onClick={() => verschiebe(-1)}>
        <Symbol name="pfeil-links" />
      </Knopf>
      <Knopf
        art="eigen"
        className="start-leiste-knopf"
        nurSymbol={t('ablage.startseite.anpassen.nach-hinten', { name })}
        gesperrt={stelle === anzahl - 1}
        onClick={() => verschiebe(1)}>
        <Symbol name="pfeil-rechts" />
      </Knopf>
      <Feld className="start-leiste-wahl" beschriftung={t('ablage.startseite.anpassen.groesse', { name })} beschriftungVerbergen>
        <select value={k.groesse} onChange={(e) => setzeGroesse(e.target.value as KachelGroesse)}>
          {KACHEL_GROESSEN.map((g) => (
            <option key={g} value={g}>
              {t(GROESSE_TEXT[g])}
            </option>
          ))}
        </select>
      </Feld>
      {k.art === 'sicht' && (
        <Feld className="start-leiste-wahl" beschriftung={t('ablage.startseite.anpassen.darstellung', { name })} beschriftungVerbergen>
          <select value={k.darstellung} onChange={(e) => setzeDarstellung(e.target.value as SichtDarstellung)}>
            <option value="zahl">{t('ablage.startseite.darstellung.zahl')}</option>
            <option value="liste">{t('ablage.startseite.darstellung.liste')}</option>
          </select>
        </Feld>
      )}
      <Knopf art="eigen" className="start-leiste-knopf" nurSymbol={t('ablage.startseite.anpassen.entfernen', { name })} onClick={entferne}>
        <Symbol name="schliessen" />
      </Knopf>
    </div>
  );
}

function Gruppe({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="start-dazu-gruppe">
      <h3 className="h4">{titel}</h3>
      {children}
    </div>
  );
}

/** „Kachel hinzufügen“: feste Kacheln, die fehlen, jede Ansicht (als Zahl oder Liste) und eine Mappe zum Anheften. */
export function KachelDazu({ liste, dazu }: { liste: StartKachel[]; dazu(k: StartKachel): void }) {
  const d = useDaten();
  const da = new Set(liste.map(kachelSchluessel));
  const voll = liste.length >= MAX_KACHELN;
  const fehlend = FESTE_KACHELN.filter((a) => !da.has(a));
  const ansichten = useAnsichtGruppen(da);
  const [darstellung, setDarstellung] = useState<SichtDarstellung>('zahl');
  const [suche, setSuche] = useState('');
  const [treffer, setTreffer] = useState<ErwaehnungsVorschlag[] | null>(null);
  useEffect(() => {
    if (suche.trim().length < 2) {
      setTreffer(null);
      return;
    }
    let aktuell = true;
    const warte = setTimeout(() => {
      mappenApi.erwaehnen(suche.trim()).then(
        (x) => {
          if (aktuell) setTreffer(x.filter((m) => !da.has(`mappe:${m.id}`)).slice(0, 8));
        },
        () => {
          if (aktuell) setTreffer([]);
        },
      );
    }, 250);
    return () => {
      aktuell = false;
      clearTimeout(warte);
    };
    // `da` ändert sich mit jeder Kachel; die Treffer filtert die Anzeige ohnehin noch einmal.
  }, [suche]); // eslint-disable-line react-hooks/exhaustive-deps -- nur bei neuer Suche nachfragen
  return (
    <section className="blatt stapel start-dazu" aria-labelledby="start-dazu-titel" data-anker="startseite.hinzufuegen">
      <h2 id="start-dazu-titel" className="h3">
        {t('ablage.startseite.anpassen.hinzufuegen')}
      </h2>
      {voll && <p className="hinweis">{t('ablage.startseite.anpassen.voll', { anzahl: MAX_KACHELN })}</p>}
      {fehlend.length > 0 && (
        <Gruppe titel={t('ablage.startseite.anpassen.feste')}>
          <div className="knoepfe links">
            {fehlend.map((a) => (
              <Knopf
                key={a}
                art="neben"
                gesperrt={voll ? t('ablage.startseite.anpassen.voll', { anzahl: MAX_KACHELN }) : undefined}
                onClick={() => dazu({ art: a, groesse: vorgabeGroesse({ art: a }) })}>
                {`+ ${festerName(a)}`}
              </Knopf>
            ))}
          </div>
        </Gruppe>
      )}
      <Gruppe titel={t('ablage.startseite.anpassen.ansicht')}>
        {ansichten.frei ? (
          <div className="stapel">
            <Umschalter
              beschriftung={t('ablage.startseite.anpassen.darstellung-wahl')}
              wert={darstellung}
              setze={setDarstellung}
              wahlen={[
                { wert: 'zahl', text: t('ablage.startseite.darstellung.zahl') },
                { wert: 'liste', text: t('ablage.startseite.darstellung.liste') },
              ]}
            />
            {voll ? null : (
              // Ansicht wählen (#2206): durchsuchbar, gruppiert und eingerückt wie die Navigation, mit deren Symbolen;
              // angeheftete und zuletzt benutzte Ansichten oben. Ein Klick legt die Kachel an.
              <Auswahl
                inline
                className="start-dazu-ansicht"
                beschriftung={t('ablage.startseite.anpassen.ansicht-wahl')}
                platzhalter={t('ablage.startseite.anpassen.ansicht-suchen')}
                gruppen={ansichten.gruppen}
                vorschlaege={ansichten.vorschlaege}
                waehle={(e) => dazu({ art: 'sicht', id: e.id, darstellung, groesse: vorgabeGroesse({ art: 'sicht', darstellung }) })}
              />
            )}
          </div>
        ) : (
          <p className="leise">{t('ablage.startseite.anpassen.keine-ansicht')}</p>
        )}
      </Gruppe>
      <Gruppe titel={t('ablage.startseite.anpassen.mappe')}>
        <Suchfeld
          wert={suche}
          setze={setSuche}
          beschriftung={t('ablage.startseite.anpassen.mappe-suchen')}
          platzhalter={t('ablage.startseite.anpassen.mappe-suchen')}
        />
        {treffer && treffer.length === 0 && <p className="leise">{t('ablage.startseite.anpassen.mappe-keine')}</p>}
        {treffer && treffer.length > 0 && (
          <ul className="mappenliste start-dazu-treffer">
            {treffer
              .filter((m) => !da.has(`mappe:${m.id}`))
              .map((m) => (
                <li key={m.id}>
                  <Knopf
                    art="eigen"
                    className="eintrag"
                    gesperrt={voll ? t('ablage.startseite.anpassen.voll', { anzahl: MAX_KACHELN }) : undefined}
                    onClick={() => {
                      dazu({ art: 'mappe', id: m.id, groesse: 'mittel' });
                      setSuche('');
                    }}>
                    <span className="titel">{titelOder(m.titel)}</span>
                    <span className="unter">{d.typ(m.typId)?.name ?? ''}</span>
                  </Knopf>
                </li>
              ))}
          </ul>
        )}
        <p className="leise klein">{t('ablage.startseite.anpassen.mappe-tipp')}</p>
      </Gruppe>
    </section>
  );
}

/**
 * Die Ansichten für „Kachel hinzufügen“ (#2206) wie in der Navigation: Gruppen mit Überschrift, Unteransichten eingerückt,
 * mit ihren Symbolen; Vorschläge sind die angehefteten und zuletzt benutzten. Ansichten ohne Mappentyp (nur Ordner) und
 * solche, die schon als Kachel da sind, stehen zur Orientierung da, lassen sich aber nicht wählen.
 */
function useAnsichtGruppen(da: ReadonlySet<string>) {
  const d = useDaten();
  const sichten = useAblageSichten();
  const a = ansichtAbschnitte(sichten, {
    angeheftet: d.einstellungen[EINSTELLUNG_ANGEHEFTET],
    zuletzt: d.einstellungen[EINSTELLUNG_ZULETZT],
  });
  const eintrag = (s: Sicht, tiefe = 0): AuswahlEintrag => {
    const schonDa = da.has(`sicht:${s.id}`);
    return {
      id: s.id,
      label: sichtName(s),
      depth: tiefe,
      ...(s.symbol ? { icon: <AnsichtSymbol name={s.symbol} /> } : {}),
      ...(schonDa ? { hint: t('ablage.startseite.anpassen.ansicht-da') } : {}),
      ...(s.beschreibung ? { keywords: [s.beschreibung] } : {}),
      disabled: schonDa || s.typen.length === 0,
    };
  };
  const waehlbar = (e: AuswahlEintrag) => !e.disabled;
  return {
    frei: sichten.some((s) => s.typen.length > 0 && !da.has(`sicht:${s.id}`)),
    vorschlaege: [...a.meine, ...a.zuletzt]
      .map((s) => eintrag(s))
      .filter(waehlbar)
      .slice(0, 5),
    gruppen: a.gruppen.map((g) => ({ title: g.name, items: g.eintraege.map((e) => eintrag(e.sicht, e.tiefe)) })),
  };
}
