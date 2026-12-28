import { sichtName } from '../../../shared/src/beschriftung';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ansichtAbschnitte,
  EINSTELLUNG_ANGEHEFTET,
  EINSTELLUNG_AUSGEBLENDET,
  EINSTELLUNG_ZULETZT,
  merkeZuletzt,
  umschalten,
  type WahlEintrag,
} from '../../../shared/src/ansichtwahl';
import { gekuerzt, istEintrag, type Sicht } from '../../../shared/src/sichten';
import { useAblageSichten } from './ablage-sichten';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { AnsichtSymbol, Symbol } from '../Symbol';
import { t, tn } from '../sprache';
import { FeldGruppe, Knopf, Suchfeld, Zahl, ZahlWarte } from '../bausteine';

/**
 * Ansicht wählen am Handy (#498): ein Knopf „<Ansicht>“ mit Pfeil statt einer Reiterleiste mit 40 Ansichten.
 * Er öffnet ein Blatt von unten: Suche, feste Einträge (Start, Zu erledigen …), „Meine Ansichten“
 * (Pinnnadel, #1624), „Zuletzt benutzt“ und die Ansichten nach Gruppen, zuklappbar. Ausblenden gilt nur für einen selbst.
 * Am Rechner bleibt die Liste; darüber filtert ein kleines Suchfeld (AnsichtFilter).
 */

export interface FesterEintrag {
  pfad: string;
  name: ReactNode;
  text: string;
  zahl?: number;
  /** Zahl kommt noch (#512). */ warte?: boolean;
  hervor?: boolean;
  an: boolean;
}
/** #507: Ansichten, die oben als fester Eintrag stehen (Neue Post), erscheinen nicht noch einmal in den Gruppen. */

function Zeile({
  s,
  aktiv,
  angeheftet,
  tiefe = 0,
  pfad,
  anheften,
}: {
  s: Sicht;
  aktiv?: string;
  angeheftet: boolean;
  tiefe?: number;
  pfad?: string;
  anheften(id: string): void;
}) {
  const d = useDaten();
  const n = d.zaehler.sichten?.[s.id];
  return (
    <li className="aw-zeile" style={{ paddingLeft: `${tiefe * 16}px` }}>
      <Link to={`/ablage/${s.id}`} className={`aw-link ${aktiv === s.id ? 'an' : ''}`}>
        <span className="aw-name">
          {pfad && <span className="leise klein">{pfad} › </span>}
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
      <Knopf
        art="eigen"
        className={`aw-pin ${angeheftet ? 'an' : ''}`}
        aria-pressed={angeheftet}
        onClick={() => anheften(s.id)}
        nurSymbol={
          angeheftet
            ? t('ablage.ansichtwahl.von-meine-ansichten-loesen', { name: s.name })
            : t('ablage.ansichtwahl.bei-meine-ansichten-anheften', { name: s.name })
        }>
        <Symbol name="pin" className={angeheftet ? 'sym-voll' : undefined} />
      </Knopf>
    </li>
  );
}

/** Dynamische Ansichten (#2652) mit vielen Einträgen: die ersten, dahinter eine Zeile „Alle … anzeigen“. */
function mitKuerzung(eintraege: WahlEintrag[], ganz: string[], aktiv?: string): Array<WahlEintrag | { mehr: number; ansicht: string }> {
  const ansichten = new Set(eintraege.flatMap((e) => (istEintrag(e.sicht) ? [e.sicht.elternId!] : [])));
  let erg: ReturnType<typeof mitKuerzung> = eintraege;
  for (const ansicht of ansichten) {
    const alle = eintraege.map((e) => e.sicht).filter((s) => istEintrag(s) && s.elternId === ansicht);
    const g = gekuerzt(alle, ganz.includes(ansicht), aktiv);
    if (!g.mehr) continue;
    const weg = new Set(alle.filter((s) => !g.kinder.includes(s)).map((s) => s.id));
    const letzter = g.kinder[g.kinder.length - 1].id;
    erg = erg.flatMap((e) => {
      if ('mehr' in e) return [e];
      if (weg.has(e.sicht.id)) return [];
      return e.sicht.id === letzter ? [e, { mehr: g.mehr!, ansicht }] : [e];
    });
  }
  return erg;
}

export function AnsichtWahl({
  aktiv,
  aktuell,
  feste,
  ohne = [],
}: {
  aktiv?: string;
  aktuell: string;
  feste: FesterEintrag[];
  ohne?: string[];
}) {
  const d = useDaten();
  const [offen, setOffen] = useState(false);
  const [suche, setSuche] = useState('');
  const [verwalten, setVerwalten] = useState(false);
  const [aufgeklappt, setAufgeklappt] = useState<Set<string>>(new Set());
  // Gruppen, die alle Einträge einer dynamischen Ansicht (#2652) zeigen.
  const [ganz, setGanz] = useState<string[]>([]);
  const angeheftet = d.einstellungen[EINSTELLUNG_ANGEHEFTET];
  const ausgeblendet = d.einstellungen[EINSTELLUNG_AUSGEBLENDET];
  const zuletzt = d.einstellungen[EINSTELLUNG_ZULETZT];

  // Zuletzt benutzt: jede geöffnete eingerichtete Ansicht (auch am Rechner).
  const letzte = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!aktiv || letzte.current === aktiv || !d.sicht(aktiv)) return;
    letzte.current = aktiv;
    const alt = Array.isArray(zuletzt) ? zuletzt : [];
    if (alt[0] !== aktiv) d.setzeEinstellung(EINSTELLUNG_ZULETZT, merkeZuletzt(alt, aktiv));
  }, [aktiv, d, zuletzt]);
  // Nach dem Wählen schließen (die Adresse ändert sich).
  useEffect(() => {
    setOffen(false);
    setSuche('');
    setVerwalten(false);
  }, [aktiv]);
  useEffect(() => {
    if (!offen) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOffen(false);
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [offen]);

  const sichten = useAblageSichten(aktiv);
  const a = ansichtAbschnitte(sichten, { angeheftet, ausgeblendet, zuletzt, suche, ohne });
  const anIds = new Set(Array.isArray(angeheftet) ? (angeheftet as string[]) : []);
  const wegIds = new Set(Array.isArray(ausgeblendet) ? (ausgeblendet as string[]) : []);
  const anheften = (id: string) => d.setzeEinstellung(EINSTELLUNG_ANGEHEFTET, umschalten(angeheftet, id));
  const schliessen = () => setOffen(false);
  // Gruppe mit der aktiven Ansicht ist offen; bei höchstens zwei Gruppen alle.
  const istOffen = (schluessel: string, ids: string[]) =>
    aufgeklappt.has(schluessel) !== (a.gruppen.length <= 2 || (!!aktiv && ids.includes(aktiv)));
  const klappe = (schluessel: string) =>
    setAufgeklappt((x) => {
      const n = new Set(x);
      if (n.has(schluessel)) n.delete(schluessel);
      else n.add(schluessel);
      return n;
    });

  return (
    <div className="aw">
      <Knopf
        className="aw-knopf"
        data-anker="navigation.ansicht-waehlen"
        aria-haspopup="dialog"
        aria-expanded={offen}
        onClick={() => setOffen(true)}>
        <span className="ueber">{t('ablage.ansichtwahl.ansicht')}</span>
        <span className="aw-aktuell">{aktuell}</span>
        <Symbol name="pfeil-unten" />
      </Knopf>
      {offen && (
        <>
          <div className="aw-schleier" aria-hidden="true" onClick={schliessen} />
          <section className="aw-blatt" role="dialog" aria-modal="true" aria-label={t('ablage.ansichtwahl.ansicht-waehlen')}>
            <div className="aw-kopf">
              <Suchfeld
                className="aw-suche"
                wert={suche}
                setze={setSuche}
                beschriftung={t('ablage.ansichtwahl.ansicht-suchen-2')}
                platzhalter={t('ablage.ansichtwahl.ansicht-suchen')}
              />
              <Knopf onClick={schliessen}>{t('ablage.ansichtwahl.schliessen')}</Knopf>
            </div>
            {verwalten ? (
              <>
                <p className="leise klein">{t('ablage.ansichtwahl.ausgeblendete-ansichten-fehlen-nur')}</p>
                <FeldGruppe beschriftung={t('ablage.ansichtwahl.sichtbare-ansichten')} beschriftungVerbergen className="aw-verwaltung">
                  <ul className="aw-liste">
                    {sichten
                      .filter(
                        (s) =>
                          // Ausgeblendet wird die dynamische Ansicht (#2652), nicht ein einzelner Eintrag.
                          !istEintrag(s) &&
                          (!suche ||
                            s.name
                              .toLocaleLowerCase(t('ablage.ansichtwahl.de-de'))
                              .includes(suche.toLocaleLowerCase(t('ablage.ansichtwahl.de-de')))),
                      )
                      .map((s) => (
                        <li key={s.id} className="aw-zeile">
                          <label className="haken aw-haken">
                            <input
                              type="checkbox"
                              checked={!wegIds.has(s.id)}
                              onChange={() => d.setzeEinstellung(EINSTELLUNG_AUSGEBLENDET, umschalten(ausgeblendet, s.id))}
                            />
                            <span>{sichtName(s)}</span>
                          </label>
                        </li>
                      ))}
                  </ul>
                </FeldGruppe>
                <Knopf art="haupt" className="aw-gross" onClick={() => setVerwalten(false)}>
                  {t('ablage.ansichtwahl.fertig')}
                </Knopf>
              </>
            ) : a.treffer ? (
              a.treffer.length ? (
                <ul className="aw-liste">
                  {a.treffer.map((eintrag) => (
                    <Zeile
                      key={eintrag.sicht.id}
                      s={eintrag.sicht}
                      pfad={eintrag.pfad}
                      aktiv={aktiv}
                      angeheftet={anIds.has(eintrag.sicht.id)}
                      anheften={anheften}
                    />
                  ))}
                </ul>
              ) : (
                <p className="leise">{t('ablage.ansichtwahl.keine-ansicht-heisst-so')}</p>
              )
            ) : (
              <>
                <ul className="aw-liste aw-feste">
                  {feste.map((f) => (
                    <li key={f.pfad} className="aw-zeile">
                      <Link to={f.pfad} className={`aw-link ${f.an ? 'an' : ''}`}>
                        <span className="aw-name">{f.name}</span>
                        {f.warte ? <ZahlWarte /> : f.zahl !== undefined && <Zahl wert={f.zahl} art={f.hervor ? 'wartet' : 'menge'} />}
                      </Link>
                    </li>
                  ))}
                </ul>
                {a.meine.length > 0 && (
                  <>
                    <h3 className="ueber aw-abschnitt">{t('ablage.ansichtwahl.meine-ansichten')}</h3>
                    <ul className="aw-liste">
                      {a.meine.map((s) => (
                        <Zeile key={s.id} s={s} aktiv={aktiv} angeheftet anheften={anheften} />
                      ))}
                    </ul>
                  </>
                )}
                {a.zuletzt.length > 0 && (
                  <>
                    <h3 className="ueber aw-abschnitt">{t('ablage.ansichtwahl.zuletzt-benutzt')}</h3>
                    <ul className="aw-liste">
                      {a.zuletzt.map((s) => (
                        <Zeile key={s.id} s={s} aktiv={aktiv} angeheftet={anIds.has(s.id)} anheften={anheften} />
                      ))}
                    </ul>
                  </>
                )}
                {a.gruppen.map((g) => {
                  const auf = istOffen(
                    g.schluessel,
                    g.eintraege.map((e) => e.sicht.id),
                  );
                  return (
                    <div key={g.schluessel} className="aw-gruppe">
                      <Knopf art="eigen" className="aw-gruppenkopf" aria-expanded={auf} onClick={() => klappe(g.schluessel)}>
                        <Symbol name="pfeil-rechts" className="aw-pfeil" /> {g.name}{' '}
                        {/* #1623: wie hinter jeder Ansicht die Zahl der Mappen (verschiedene, in allen Ansichten der Gruppe). */}
                        {!d.zahlenDa || d.zahlVeraltet('gruppe', g.schluessel) ? (
                          <ZahlWarte />
                        ) : (
                          d.zaehler.gruppen?.[g.schluessel] !== undefined && <Zahl wert={d.zaehler.gruppen[g.schluessel]} />
                        )}
                      </Knopf>
                      {auf && (
                        <ul className="aw-liste">
                          {mitKuerzung(g.eintraege, ganz, aktiv).map((e) =>
                            'mehr' in e ? (
                              <li key={`mehr:${e.ansicht}`} className="aw-zeile">
                                <Knopf onClick={() => setGanz((x) => [...x, e.ansicht])}>
                                  {t('ablage.ansichtwahl.alle-anzeigen', { anzahl: e.mehr })}
                                </Knopf>
                              </li>
                            ) : (
                              <Zeile
                                key={e.sicht.id}
                                s={e.sicht}
                                tiefe={e.tiefe}
                                aktiv={aktiv}
                                angeheftet={anIds.has(e.sicht.id)}
                                anheften={anheften}
                              />
                            ),
                          )}
                        </ul>
                      )}
                    </div>
                  );
                })}
                <Knopf className="aw-verwalten" onClick={() => setVerwalten(true)}>
                  {tn('ablage.ansichtwahl.ansichten-ausblenden', {
                    wert: a.ausgeblendet > 0 && t('ablage.ansichtwahl.ausgeblendet', { ausgeblendet: a.ausgeblendet }),
                  })}
                </Knopf>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** Am Rechner: kleines Suchfeld über der Ansichten-Liste; mit Begriff eine flache Trefferliste statt des Baums. */
export function AnsichtFilter({ aktiv, baum }: { aktiv?: string; baum: ReactNode }) {
  const d = useDaten();
  const sichten = useAblageSichten(aktiv);
  const [suche, setSuche] = useState('');
  const a = suche.trim() ? ansichtAbschnitte(sichten, { suche }) : null;
  return (
    <>
      {sichten.length > 12 && (
        <Suchfeld
          className="aw-filter"
          wert={suche}
          setze={setSuche}
          beschriftung={t('ablage.ansichtwahl.ansicht-suchen-2')}
          platzhalter={t('ablage.ansichtwahl.ansicht-suchen')}
        />
      )}
      {a?.treffer
        ? a.treffer.map((eintrag) => (
            <Link
              key={eintrag.sicht.id}
              to={`/ablage/${eintrag.sicht.id}`}
              className={`sicht ${aktiv === eintrag.sicht.id ? 'an' : ''}`}
              title={eintrag.pfad || undefined}>
              <span className="nm">{sichtName(eintrag.sicht)}</span>
              {!d.zahlenDa || d.zahlVeraltet('sicht', eintrag.sicht.id) ? (
                <ZahlWarte />
              ) : (
                d.zaehler.sichten?.[eintrag.sicht.id] !== undefined && <Zahl wert={d.zaehler.sichten[eintrag.sicht.id]} />
              )}
            </Link>
          ))
        : baum}
      {a?.treffer && !a.treffer.length && <p className="leise klein">{t('ablage.ansichtwahl.keine-ansicht-heisst-so')}</p>}
    </>
  );
}
