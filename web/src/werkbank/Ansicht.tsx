import { useCallback, useEffect, useMemo, useState } from 'react';
import { werkbankApi, type WerkbankAnsichtStand } from '../api/werkbank';
import { Link } from '../ort';
import { Etikett, Feld, Knopf, Schalter } from '../bausteine';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { Ansage, umgestellt, useZiehen, Ziehgriff } from '../ziehen';
import {
  ansichtAus,
  bereicheIn,
  bereichName,
  LEISTEN_BEREICHE,
  fuerAlle,
  GRUPPEN,
  GRUPPEN_VORGABE,
  gruppenFolge,
  inVorlage,
  leistenRang,
  OHNE_EINSTELLUNG,
  ordnungAus,
  STUFEN,
  VORLAGEN,
  vorlageFuer,
  type Gruppe,
  type Vorlage,
  type WerkbankAnsicht,
} from '../../../shared/src/werkbankansicht';
import { t, tn } from '../sprache';
import { Kopf } from './Kopf';
import { useDaten } from '../daten';

/**
 * Werkbank anpassen (#281): welche Bereiche in der Leiste stehen und in welcher Reihenfolge (#1957) – für alle, die
 * verwalten. Ausblenden ist kein Abschalten – direkte Links, Hilfe und Hinweise der Übersicht führen weiter hin. Welche
 * Bereiche eine Person überhaupt sieht, entscheidet ihr Verwaltungsrecht (#818), nicht diese Seite.
 */

export function useWerkbankAnsicht() {
  const [stand, setStand] = useState<WerkbankAnsichtStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setStand(await werkbankApi.werkbankAnsicht());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);
  /** Ohne Stand (z. B. ältere Server) bleibt alles sichtbar. */
  const zeigen = useCallback((pfad: string) => !stand || fuerAlle(stand.installation, pfad), [stand]);
  /** Reihenfolge der Leiste (#1957): Gruppen und Bereiche; ohne Stand wie mitgeliefert. */
  const a = stand?.installation ?? OHNE_EINSTELLUNG;
  const rang = useMemo(() => leistenRang(a), [a]);
  const gruppen = useMemo(() => gruppenFolge(a), [a]);
  /** Noch ohne Stand und ohne Fehler: Die Leiste zeigt bis dahin alles (#1409, `aria-busy`). */
  const laedt = !stand && !fehler;
  return { stand, setStand, fehler, laden, zeigen, laedt, rang, gruppen };
}
export type WerkbankAnsichtZustand = ReturnType<typeof useWerkbankAnsicht>;

/** Was der Dialog aus der Leiste über einen Bereich wissen muss: ein Hinweis. */
export interface BereichZustand {
  warn?: string | number;
}

type Folge = Record<Gruppe, string[]>;
const folgeVon = (a: WerkbankAnsicht): Folge => Object.fromEntries(GRUPPEN_VORGABE.map((g) => [g, bereicheIn(a, g)])) as Folge;
const gleich = (x: readonly string[], y: readonly string[]) => x.length === y.length && x.every((v) => y.includes(v));

export function AnsichtPanel({ z, zustand }: { z: WerkbankAnsichtZustand; zustand: Record<string, BereichZustand> }) {
  const s = z.stand;
  const d = useDaten();
  // Vorgabe der Vorlage (#1032, #987): beruflich genutzt → Selbständig, sonst Einsteiger.
  const vorgabe = vorlageFuer({ beruflich: !!d.zaehler.merkmale?.beruflich });
  const [vorlage, setVorlage] = useState<Vorlage>(vorgabe);
  const [alle, setAlle] = useState<Set<string>>(new Set());
  // Reihenfolge (#1957): Gruppen untereinander, Bereiche nur innerhalb ihrer Gruppe.
  const [gruppen, setGruppen] = useState<Gruppe[]>([...GRUPPEN_VORGABE]);
  const [folge, setFolge] = useState<Folge>(() => folgeVon(OHNE_EINSTELLUNG));
  const [ansage, setAnsage] = useState('');
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [laeuft, setLaeuft] = useState(false);

  const zuruecksetzen = useCallback(() => {
    const a = s?.installation ?? OHNE_EINSTELLUNG;
    setVorlage(a.vorlage);
    setAlle(new Set(LEISTEN_BEREICHE.filter((b) => fuerAlle(a, b.pfad)).map((b) => b.pfad)));
    setGruppen(gruppenFolge(a));
    setFolge(folgeVon(a));
  }, [s]);
  useEffect(() => {
    zuruecksetzen();
  }, [zuruecksetzen]);

  const ordnung = ordnungAus(gruppen, folge);
  const geaendert = useMemo(() => {
    if (!s) return false;
    const a = ansichtAus(vorlage, alle);
    const b = s.installation;
    return (
      a.vorlage !== b.vorlage ||
      !gleich(a.ein, b.ein) ||
      !gleich(a.aus, b.aus) ||
      JSON.stringify(ordnung) !== JSON.stringify(ordnungAus(gruppenFolge(b), folgeVon(b)))
    );
  }, [s, vorlage, alle, ordnung]);
  // Noch nie eingestellt: Speichern geht auch ohne Änderung (übernimmt die Vorlage).
  const ent = useEntwurf(false, geaendert, {
    zuruecksetzen: () => {
      zuruecksetzen();
      setMeldung(undefined);
    },
  });

  const ansagen = (name: string, nr: number) => setAnsage(t('werkbank.ansicht.steht-an-stelle', { name, nr }));
  const stelleGruppe = (neu: Gruppe[], g: Gruppe) => {
    setGruppen(neu);
    ansagen(GRUPPEN[g], neu.indexOf(g) + 1);
  };
  const stelleBereich = (g: Gruppe, neu: string[], pfad: string) => {
    setFolge({ ...folge, [g]: neu });
    ansagen(bereichName(pfad), neu.indexOf(pfad) + 1);
  };
  const gruppeVon = (pfad: string) => GRUPPEN_VORGABE.find((g) => folge[g].includes(pfad));
  const gz = useZiehen({
    fertig: (q, ziel, ort) => {
      const von = gruppen.indexOf(q as Gruppe);
      stelleGruppe(umgestellt(gruppen, von, gruppen.indexOf(ziel as Gruppe), ort === 'nach' ? 'nach' : 'vor'), q as Gruppe);
    },
  });
  // Ein Bereich bleibt in seiner Gruppe (Entscheidung Thomas, 13.12.2026): Ablegen nur neben Bereichen derselben Gruppe.
  const bz = useZiehen({
    erlaubt: (q, ziel) => !!gruppeVon(q) && gruppeVon(q) === gruppeVon(ziel),
    fertig: (q, ziel, ort) => {
      const g = gruppeVon(q)!;
      const l = folge[g];
      stelleBereich(g, umgestellt(l, l.indexOf(q), l.indexOf(ziel), ort === 'nach' ? 'nach' : 'vor'), q);
    },
  });

  if (z.fehler)
    return (
      <div className="hinweis schlecht">
        <p>{z.fehler}</p>
      </div>
    );
  if (!s) return <p className="leise">{t('werkbank.ansicht.lade')}</p>;

  function waehleVorlage(v: Vorlage) {
    setVorlage(v);
    setAlle(new Set(LEISTEN_BEREICHE.filter((b) => inVorlage(v, b.pfad)).map((b) => b.pfad)));
  }
  const schalte = (pfad: string, an: boolean) => {
    const m = new Set(alle);
    if (an) m.add(pfad);
    else m.delete(pfad);
    setAlle(m);
  };
  const wieMitgeliefert = !ordnung.gruppen && !ordnung.folge;
  async function speichern() {
    setLaeuft(true);
    setMeldung(undefined);
    try {
      const neu = await werkbankApi.setzeWerkbankAnsicht({ installation: { ...ansichtAus(vorlage, alle), ...ordnung } });
      z.setStand({ ...neu, benutzt: s?.benutzt });
      setMeldung({ art: 'gut', text: t('werkbank.ansicht.gespeichert-die-leiste-links') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.ansicht.werkbank-anpassen')} ueber={t('werkbank.ansicht.werkbank')} hilfe="werkbank.ansicht">
        <p className="leise">
          {tn('werkbank.ansicht.blende-aus-was-du', {
            b: <strong>{t('werkbank.ansicht.ausblenden-schaltet-nichts-ab')}</strong>,
            link: (
              <Link to="/werkbank" className="verweis">
                {t('werkbank.ansicht.uebersicht')}
              </Link>
            ),
          })}
        </p>
      </Kopf>
      {!s.eingestellt && (
        <div className="hinweis">
          <p>
            {tn('werkbank.ansicht.noch-nicht-eingestellt-bisher', {
              b: <strong>{VORLAGEN.einsteiger.name}</strong>,
              b2: <strong>{VORLAGEN.haushalt.name}</strong>,
            })}
          </p>
        </div>
      )}
      <form
        className="blatt"
        onSubmit={(x) => {
          x.preventDefault();
          void speichern();
        }}
        onKeyDown={ent.tasten}>
        {/* Eine Zeile statt zweier Blöcke (#1957): die Stufe als Auswahlliste, die Beschreibungen stehen in der Hilfe. */}
        <div className="ansichtkopf">
          <Feld beschriftung={t('werkbank.ansicht.stufe')} hilfe="werkbank.ansicht" className="ansichtstufe">
            <select value={vorlage} onChange={(x) => waehleVorlage(x.target.value as Vorlage)}>
              {STUFEN.map((v) => (
                <option key={v} value={v}>
                  {/* Vorgabe aus dem Merkmal „beruflich genutzt“ (#1032, #987). */}
                  {v === vorgabe ? `${VORLAGEN[v].name} (${t('werkbank.ansicht.vorgabe-nutzung')})` : VORLAGEN[v].name}
                </option>
              ))}
            </select>
          </Feld>
          <Knopf
            groesse="klein"
            gesperrt={wieMitgeliefert}
            onClick={() => {
              setGruppen([...GRUPPEN_VORGABE]);
              setFolge(folgeVon(OHNE_EINSTELLUNG));
              setAnsage(t('werkbank.ansicht.reihenfolge-zurueckgesetzt'));
            }}>
            {t('werkbank.ansicht.reihenfolge-zuruecksetzen')}
          </Knopf>
        </div>
        <h2 className="h3">{t('werkbank.ansicht.bereiche-und-reihenfolge')}</h2>
        <p className="leise klein">{t('werkbank.ansicht.ziehen-hinweis')}</p>
        <ol className="ansichtgruppen">
          {gruppen.map((g, gi) => {
            const ge = gz.eintrag(g);
            return (
              <li key={g} {...ge} className={`ansichtgruppe ${ge.className}`}>
                <h3 className="gruppentitel ansichtgruppe-kopf">
                  <Ziehgriff
                    griff={gz.griff(g, GRUPPEN[g])}
                    tasten={{
                      hoch: gi > 0 ? () => stelleGruppe(umgestellt(gruppen, gi, gi - 1, 'vor'), g) : undefined,
                      runter: gi < gruppen.length - 1 ? () => stelleGruppe(umgestellt(gruppen, gi, gi + 1, 'nach'), g) : undefined,
                    }}
                  />
                  {GRUPPEN[g]}
                </h3>
                <ul className="stapel">
                  {folge[g].map((pfad, i, l) => {
                    const zst = zustand[pfad] ?? {};
                    const an = alle.has(pfad);
                    const benutzt = !an && (s.benutzt?.includes(pfad) || zst.warn);
                    const be = bz.eintrag(pfad);
                    const name = bereichName(pfad);
                    return (
                      <li key={pfad} {...be} className={`ansichtzeile ${be.className}`}>
                        <Ziehgriff
                          griff={bz.griff(pfad, name)}
                          tasten={{
                            hoch: i > 0 ? () => stelleBereich(g, umgestellt(l, i, i - 1, 'vor'), pfad) : undefined,
                            runter: i < l.length - 1 ? () => stelleBereich(g, umgestellt(l, i, i + 1, 'nach'), pfad) : undefined,
                          }}
                        />
                        <span className="ansichtname">
                          <strong>{name}</strong> <span className="leise klein">{LEISTEN_BEREICHE.find((b) => b.pfad === pfad)?.wann}</span>
                          {benutzt ? (
                            <Etikett art="warn" title={t('werkbank.ansicht.bleibt-aktiv-nur-die')}>
                              {t('werkbank.ansicht.aber-ausgeblendet', {
                                wert: zst.warn ? t('werkbank.ansicht.mit-hinweis') : t('werkbank.ansicht.eingerichtet'),
                              })}
                            </Etikett>
                          ) : null}
                        </span>
                        <Schalter
                          an={an}
                          setze={(x) => schalte(pfad, x)}
                          beschriftung={t('werkbank.ansicht.in-der-leiste', { name })}
                          beschriftungVerbergen
                          className="ansichtwahl"
                        />
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
        <Ansage text={ansage} />
        {meldung && (
          <div className={`hinweis ${meldung.art}`}>
            <p>{meldung.text}</p>
          </div>
        )}
        <Speicherleiste ent={ent} gegenstand={t('werkbank.ansicht.auswahl')} sendet={laeuft} speicherbar={!s.eingestellt} />
      </form>
    </div>
  );
}
