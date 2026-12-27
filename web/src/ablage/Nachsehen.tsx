import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NACHSEHEN_TAGE, offen as istOffen, type NachsehenAnsicht, type NachsehenEintrag } from '../../../shared/src/nachsehen';
import { typName } from '../../../shared/src/beschriftung';
import { gebietsschema } from '../../../shared/src/sprache';
import { nachsehenApi } from '../api/nachsehen';
import { Etikett, HakenFeld, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { Listenkopf } from '../Listenkopf';
import { Link } from '../ort';
import { funktionZeigtEtwas } from '../entdecken/stand';
import { titelOder } from '../seiten';
import { t } from '../sprache';

/**
 * „Zum Nachsehen“ (#1568): was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von sich aus übernommen
 * hat, neueste oben – je Eintrag die Mappe, was passiert ist und warum, dazu „Passt“ und „Rückgängig“.
 * Was nicht mehr zurückgeht, steht in Worten darunter.
 * Mappe und Brief öffnen sich rechts daneben, die Liste bleibt stehen (#2392). Was nur Von, Datum oder Betreff eines
 * Briefs betrifft, erledigt oder älter als NACHSEHEN_TAGE ist, zeigt erst „Alles zeigen“. „Alles passt“ bestätigt alle auf einmal.
 * Erreichbar aus der Seitenleiste (Ansicht „Zum Nachsehen“) und über den Hinweis auf der Startseite.
 */
export function NachsehenListe({ offen }: { offen?: string }) {
  const d = useDaten();
  const [liste, setListe] = useState<NachsehenAnsicht[] | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [alles, setAlles] = useState(false);
  const [bestaetigt, setBestaetigt] = useState<string[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  // Eben einzeln Erledigtes bleibt bis zum Verlassen stehen: So sieht man, was daraus wurde.
  const eben = useRef(new Map<string, NachsehenAnsicht>());
  // Am Handy ist die Liste ausgeblendet, solange eine Mappe offen ist: danach wieder an dieselbe Stelle.
  const rumpf = useRef<HTMLDivElement>(null);
  const stelle = useRef(0);
  useLayoutEffect(() => {
    if (!offen && rumpf.current) rumpf.current.scrollTop = stelle.current;
  }, [offen]);
  const laden = useCallback(async () => {
    try {
      const neu = await nachsehenApi.liste(alles);
      const da = new Set(neu.map((e) => e.id));
      setListe([...neu, ...[...eben.current.values()].filter((e) => !da.has(e.id))].sort((a, b) => b.zeit.localeCompare(a.zeit)));
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, [alles]);
  useEffect(() => {
    void laden();
  }, [laden, d.stand]);
  const bestaetigbar = (liste ?? []).filter((e) => istOffen(e) && e.darf).map((e) => e.id);
  const sammeln = async (tun: () => Promise<string[]>) => {
    setLaeuft(true);
    setFehler(undefined);
    try {
      setBestaetigt(await tun());
      await laden();
      await d.neuLaden();
    } catch (e) {
      setFehler((e as Error).message);
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <>
      <Listenkopf
        titel={<span data-anker="nachsehen.liste">{t('ablage.nachsehen.titel')}</span>}
        beschreibung={t('ablage.nachsehen.beschreibung', { tage: NACHSEHEN_TAGE })}
        hilfe="ablage.nachsehen"
      />
      <div
        className="listenrumpf nachsehen"
        ref={rumpf}
        onScroll={(e) => {
          if (e.currentTarget.clientHeight) stelle.current = e.currentTarget.scrollTop;
        }}>
        {bestaetigbar.length > 1 && (
          <div className="knoepfe">
            <Knopf symbol="haken" laeuft={laeuft} onClick={() => sammeln(async () => (await nachsehenApi.allesPasst(bestaetigbar)).ids)}>
              {t('ablage.nachsehen.alles-passt', { anzahl: bestaetigbar.length })}
            </Knopf>
          </div>
        )}
        {bestaetigt.length > 0 && (
          <div className="hinweis gut" role="status">
            <p>
              {t('ablage.nachsehen.alles-bestaetigt', { anzahl: bestaetigt.length })}{' '}
              <Knopf
                groesse="klein"
                gesperrt={laeuft}
                onClick={() =>
                  sammeln(async () => {
                    await nachsehenApi.wiederOffen(bestaetigt);
                    return [];
                  })
                }>
                {t('ablage.nachsehen.doch-nicht')}
              </Knopf>
            </p>
          </div>
        )}
        <HakenFeld beschriftung={t('ablage.nachsehen.alles-zeigen')} hinweis={t('ablage.nachsehen.alles-zeigen-hinweis')}>
          <input type="checkbox" checked={alles} onChange={(e) => setAlles(e.target.checked)} />
        </HakenFeld>
        {fehler && (
          <div className="hinweis schlecht" role="alert">
            <p>{fehler}</p>
          </div>
        )}
        {liste === null && !fehler && <p className="leise">{t('ablage.nachsehen.laedt')}</p>}
        {liste?.length === 0 && <p className="leise">{t('ablage.nachsehen.leer')}</p>}
        {!!liste?.length && (
          <ul className="nachsehen-liste">
            {liste.map((e) => (
              <Eintrag
                key={e.id}
                e={e}
                offen={offen}
                fertig={async (n) => {
                  eben.current.set(e.id, { ...e, bewertung: n.bewertung, rueckgaengig: n.rueckgaengig });
                  await laden();
                  await d.neuLaden();
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/** Neue Post (`als=post`) öffnet sich neben der Liste statt als eigene Seite „Dokument übernehmen“ (#2392). */
const daneben = (id: string) => `/ablage/nachsehen/${id}?als=post`;

/** Lange Titel und Werte stehen in einer Zeile (#2392): Passt etwas nicht, zeigt „Ganz zeigen“ alles – auch ohne Maus. */
function useGekuerzt(e: NachsehenAnsicht) {
  const karte = useRef<HTMLLIElement>(null);
  const [ganz, setGanz] = useState(false);
  const [gekuerzt, setGekuerzt] = useState(false);
  useEffect(() => {
    const el = karte.current;
    if (!el || ganz) return;
    const miss = () => {
      if (el.clientWidth) setGekuerzt([...el.querySelectorAll('.nachsehen-text')].some((x) => x.scrollWidth > x.clientWidth + 1));
    };
    miss();
    const b = new ResizeObserver(miss);
    b.observe(el);
    return () => b.disconnect();
  }, [ganz, e]);
  return { karte, ganz, setGanz, aufklappbar: gekuerzt || ganz };
}

/** Neuer und bisheriger Name je Dokument (#2608). */
function Namen({ e }: { e: NachsehenAnsicht }) {
  const zeile = (titel: string, name: string) => (
    <div>
      <dt className="nachsehen-text">{titel}</dt>
      <dd className="nachsehen-zeile">
        <span className="nachsehen-text" title={name}>
          {name}
        </span>
      </dd>
    </div>
  );
  return e.felder.map((f) => (
    <dl key={f.key} className="nachsehen-felder klein">
      {zeile(t('ablage.nachsehen.name-neu'), e.texte[f.key] ?? '')}
      {zeile(t('ablage.nachsehen.name-bisher'), e.labels[f.key] ?? '')}
    </dl>
  ));
}

/** Die Felder, die Ablago gesetzt hat. */
function Felder({ e }: { e: NachsehenAnsicht }) {
  if (!e.felder.length) return null;
  if (e.art === 'benannt') return <Namen e={e} />;
  return (
    <dl className="nachsehen-felder klein">
      {e.felder.map((f) => (
        <div key={f.key}>
          <dt className="nachsehen-text">{e.labels[f.key] ?? f.key}</dt>
          <dd className="nachsehen-zeile">
            <span className="nachsehen-text" title={e.texte[f.key]}>
              {e.texte[f.key] ?? ''}
            </span>
            {f.exakt && <span className="leise">({t('ablage.nachsehen.exakt')})</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Was passiert ist, welche Mappe, aus welchem Brief und woher die Angaben kommen. */
function Inhalt({ e, kennung }: { e: NachsehenAnsicht; kennung: string }) {
  const typ = useDaten().typ(e.typId);
  const zeit = new Date(e.zeit).toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <>
      <p className="nachsehen-kopf">
        <span id={`${kennung}-art`}>{t.frei(`ablage.nachsehen.art.${e.art}`)}</span>
        <span className="leise klein">{zeit}</span>
      </p>
      <p className="nachsehen-zeile">
        <Link to={daneben(e.mappe)} className="verweis nachsehen-text" title={titelOder(e.titel)}>
          <span id={kennung}>{titelOder(e.titel)}</span>
        </Link>
        {typ && <Etikett art="leise">{typName(typ)}</Etikett>}
      </p>
      {e.postTitel !== undefined && e.post && e.post !== e.mappe && (
        <p className="klein nachsehen-zeile">
          <span>{t('ablage.nachsehen.aus-post')}</span>
          <Link to={daneben(e.post)} className="verweis nachsehen-text" title={titelOder(e.postTitel)}>
            {titelOder(e.postTitel)}
          </Link>
        </p>
      )}
      {e.grund && <p className="klein leise">{e.grund}</p>}
      <Felder e={e} />
    </>
  );
}

/** Erledigt: bestätigt oder rückgängig gemacht, mit dem, was nicht zurückging. */
function Stand({ e }: { e: NachsehenAnsicht }) {
  if (e.rueckgaengig)
    return (
      <p>
        <Etikett art="leise">{t('ablage.nachsehen.ist-rueckgaengig')}</Etikett>
        {e.rueckgaengig.hinweis && <span className="klein"> {e.rueckgaengig.hinweis}</span>}
      </p>
    );
  if (!e.bewertung) return null;
  return (
    <p>
      <Etikett art="gut">{t('ablage.nachsehen.passt-bestaetigt')}</Etikett>
    </p>
  );
}

function Eintrag({ e, offen, fertig }: { e: NachsehenAnsicht; offen?: string; fertig(n: NachsehenEintrag): Promise<void> }) {
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string>();
  const { karte, ganz, setGanz, aufklappbar } = useGekuerzt(e);
  const tun = async (was: 'rueckgaengig' | 'passt') => {
    setLaeuft(was);
    setMeldung(undefined);
    try {
      const r = was === 'rueckgaengig' ? await nachsehenApi.rueckgaengig(e.id) : await nachsehenApi.bewerte(e.id, was);
      await fertig(r.eintrag);
    } catch (x) {
      setMeldung((x as Error).message);
    } finally {
      setLaeuft(null);
    }
  };
  const an = !!offen && (offen === e.mappe || offen === e.post);
  // Nur mit Bearbeiten an der Mappe (#1568): Es schließt den Eintrag für alle. Rückgängig geht auch nach „Passt“ (#2392).
  const entscheidbar = !e.rueckgaengig && e.darf;
  const kennung = `nachsehen-${e.id}`;
  const klassen = ['nachsehen-eintrag', 'blatt', an && 'an', ganz && 'ganz'].filter(Boolean).join(' ');
  return (
    <li className={klassen} ref={karte} aria-current={an || undefined} aria-labelledby={`${kennung}-art ${kennung}`}>
      <Inhalt e={e} kennung={kennung} />
      <Stand e={e} />
      <div className="knoepfe">
        {entscheidbar && istOffen(e) && (
          <Knopf groesse="klein" symbol="haken" laeuft={laeuft === 'passt'} gesperrt={!!laeuft} onClick={() => tun('passt')}>
            {t('ablage.nachsehen.passt')}
          </Knopf>
        )}
        {/* Ein Paket (#2389) entfernt man in der Werkbank, nicht hier. */}
        {entscheidbar && e.art !== 'paket' && (
          <Knopf groesse="klein" laeuft={laeuft === 'rueckgaengig'} gesperrt={!!laeuft} onClick={() => tun('rueckgaengig')}>
            {t('ablage.nachsehen.rueckgaengig')}
          </Knopf>
        )}
        {aufklappbar && (
          <Knopf groesse="klein" aria-expanded={ganz} onClick={() => setGanz(!ganz)}>
            {t(ganz ? 'ablage.nachsehen.kuerzer' : 'ablage.nachsehen.ganz')}
          </Knopf>
        )}
      </div>
      {meldung && (
        <div className="hinweis schlecht" role="alert">
          <p>{meldung}</p>
        </div>
      )}
    </li>
  );
}

/** Zahl der offenen Einträge (Startseite, Seitenleiste); 0, solange nichts da ist oder der Server es nicht kennt. */
export function useNachsehenAnzahl(): number {
  const d = useDaten();
  const [n, setN] = useState(0);
  useEffect(() => {
    let aktuell = true;
    nachsehenApi.anzahl().then(
      (x) => {
        if (!aktuell) return;
        setN(x.offen);
        if (x.offen > 0) funktionZeigtEtwas('nachsehen');
      },
      () => {},
    );
    return () => {
      aktuell = false;
    };
  }, [d.stand, d.frisch]);
  return n;
}
