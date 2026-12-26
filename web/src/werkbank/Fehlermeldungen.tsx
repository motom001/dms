import { useCallback, useEffect, useState } from 'react';
import { betriebApi, type Fehlermeldung } from '../api/betrieb';
import { geheZu, Link } from '../ort';
import { Person } from '../Person';
import { Listenkopf } from '../Listenkopf';
import { t } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { useDaten } from '../daten';
import {
  Etikett,
  Feld,
  FilterHaken,
  Fundstellen,
  Hervorgehoben,
  KeineTreffer,
  Knopf,
  KnopfLink,
  ListenSuche,
  PaketChip,
  Umschalter,
  useListenSuche,
} from '../bausteine';
import { ANTWORT_MAX, type Anlass } from '../../../shared/src/anliegen';

/**
 * Werkbank → Wartung und Fehlersuche → Meldungen (#70, #2494): Fehler, Bitten um ein Paket und Wünsche. Offene Bitten um
 * dasselbe Paket stehen als ein Eintrag zusammen. Wer nur die Pakete verwaltet, bekommt vom Server nur die Bitten.
 */
const zeit = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' });
const groesse = (b: number) => (b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);

export function useFehlermeldungen(aktiv: boolean) {
  // „Erledigte zeigen“ (#994): offene und erledigte zusammen, neueste zuerst; sonst nur die offenen.
  const [erledigt, setErledigt] = useState(false);
  const [anlass, setAnlass] = useState<Anlass | 'alle'>('alle');
  const [liste, setListe] = useState<Fehlermeldung[] | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      const [offen, zu] = await Promise.all([
        betriebApi.fehlermeldungen(false),
        erledigt ? betriebApi.fehlermeldungen(true) : Promise.resolve([]),
      ]);
      setListe([...offen, ...zu].sort((a, b) => b.erstellt.localeCompare(a.erstellt)));
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, [erledigt]);
  useEffect(() => {
    if (aktiv) void laden();
  }, [aktiv, laden]);
  return { liste, erledigt, setErledigt, anlass, setAnlass, fehler, laden };
}
export type FehlermeldungenZustand = ReturnType<typeof useFehlermeldungen>;

/** Offene Bitten um dasselbe Paket wie diese (sie selbst zuerst); sonst nur die Meldung. */
const zusammenMit = (m: Fehlermeldung, liste: Fehlermeldung[]): Fehlermeldung[] =>
  m.anlass === 'paket' && !m.erledigt
    ? [m, ...liste.filter((x) => x.id !== m.id && x.anlass === 'paket' && !x.erledigt && x.paket?.id === m.paket?.id)]
    : [m];

/** Je Paket nur die neueste offene Bitte; die übrigen stehen in ihr. */
const gebuendelt = (liste: Fehlermeldung[]) => {
  const schon = new Set<string>();
  return liste.filter((m) => {
    if (m.anlass !== 'paket' || m.erledigt || !m.paket) return true;
    return !schon.has(m.paket.id) && !!schon.add(m.paket.id);
  });
};

const ANLASS_ART = { fehler: 'warn', paket: 'info', wunsch: 'leise' } as const;
const AnlassEtikett = ({ anlass }: { anlass: Anlass }) => (
  <Etikett art={ANLASS_ART[anlass]}>{t(`werkbank.fehlermeldungen.anlass.${anlass}`)}</Etikett>
);

const titelVon = (m: Fehlermeldung) =>
  m.anlass === 'paket' && m.paket ? t('werkbank.fehlermeldungen.paket', { name: m.paket.name }) : ersteZeile(m);
const ersteZeile = (m: Fehlermeldung) => m.text.split('\n')[0].slice(0, 80) || t('werkbank.fehlermeldungen.ohne-beschreibung');

/** Meldungen in der Mitte (#994, #2494): Suchfeld oben (Text und wer gemeldet hat), „Erledigte zeigen“ als Haken darunter. */
export function FehlermeldungenListe({ z, offen }: { z: FehlermeldungenZustand; offen?: string }) {
  const d = useDaten();
  const alle = z.liste ?? [];
  const liste = gebuendelt(alle).filter((m) => z.anlass === 'alle' || m.anlass === z.anlass);
  const such = useListenSuche(liste, {
    quellen: (m) => {
      const titel = titelVon(m);
      const rest = m.text.startsWith(titel) ? m.text.slice(titel.length).trim() : m.text;
      return [
        { wo: '', text: titel, titel: true },
        ...(rest ? [{ wo: t('werkbank.listensuche.meldung.text'), text: rest }] : []),
        ...zusammenMit(m, alle).flatMap((x) =>
          x.benutzerId ? [{ wo: t('werkbank.listensuche.meldung.von'), text: d.person(x.benutzerId) }] : [],
        ),
      ];
    },
  });
  const aktiv = such.aktiv || z.erledigt || z.anlass !== 'alle';
  return (
    <>
      <Listenkopf
        titel={t('werkbank.fehlermeldungen.gemeldete-fehler')}
        hilfe="werkbank.fehlermeldungen"
        beschreibung={t('werkbank.fehlermeldungen.was-benutzer-gemeldet-haben')}
      />
      <ListenSuche
        wert={such.eingabe}
        setze={such.setEingabe}
        beschriftung={t('werkbank.listensuche.meldungen.beschriftung')}
        platzhalter={t('werkbank.listensuche.meldungen.platzhalter')}
        anker="werkbank.fehlermeldungen.suche"
        treffer={z.liste === null ? null : such.treffer.length}
        aktiv={aktiv}
        anzahl={t('werkbank.listensuche.meldungen.anzahl', { anzahl: liste.length })}
        filter={
          <>
            <Umschalter<Anlass | 'alle'>
              className="meldungen-filter"
              beschriftung={t('werkbank.fehlermeldungen.anlass')}
              wert={z.anlass}
              setze={z.setAnlass}
              wahlen={(['alle', 'fehler', 'paket', 'wunsch'] as const).map((wert) => ({
                wert,
                text: t(`werkbank.fehlermeldungen.filter.${wert}`),
              }))}
            />
            <FilterHaken an={z.erledigt} setze={z.setErledigt}>
              {t('werkbank.fehlermeldungen.erledigte-zeigen')}
            </FilterHaken>
          </>
        }
      />
      {z.fehler && (
        <div className="hinweis schlecht">
          <p>{z.fehler}</p>
        </div>
      )}
      {z.liste === null ? (
        <p className="leise">{t('werkbank.fehlermeldungen.lade')}</p>
      ) : !liste.length ? (
        <p className="leise leerliste">
          {z.erledigt && z.anlass === 'alle'
            ? t('werkbank.listensuche.meldungen.keine')
            : t('werkbank.fehlermeldungen.keine-offenen-meldungen')}
        </p>
      ) : !such.treffer.length ? (
        <KeineTreffer
          zuruecksetzen={() => {
            such.zuruecksetzen();
            z.setErledigt(false);
            z.setAnlass('alle');
          }}
        />
      ) : (
        <ul className="mappenliste">
          {such.treffer.map(({ eintrag: m, funde, titel }) => (
            <li key={m.id}>
              <Link to={`/werkbank/fehlermeldungen/${m.id}`} className={`eintrag werk ${offen === m.id ? 'an' : ''}`}>
                <span className="titel">
                  <Hervorgehoben teile={titel} text={titelVon(m)} /> <AnlassEtikett anlass={m.anlass} />
                  {m.erledigt && (
                    <>
                      {' '}
                      <Etikett>{t('werkbank.listensuche.meldung.erledigt')}</Etikett>
                    </>
                  )}
                </span>
                <span className="unter">
                  {zeit(m.erstellt)}
                  {m.anlass === 'paket' && ` · ${[...new Set(zusammenMit(m, alle).map((x) => d.person(x.benutzerId)))].join(', ')}`}
                  {m.bilder.length ? t('werkbank.fehlermeldungen.bilder', { anzahl: m.bilder.length }) : ''}
                </span>
                <Fundstellen funde={funde} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Technische Angaben als verschachtelte Liste. */
function Angaben({ wert }: { wert: unknown }) {
  if (wert === null || wert === undefined || wert === '') return <span className="leise">–</span>;
  if (typeof wert === 'boolean') return <span>{wert ? t('werkbank.fehlermeldungen.ja') : t('werkbank.fehlermeldungen.nein')}</span>;
  if (typeof wert !== 'object') return <span>{String(wert)}</span>;
  if (Array.isArray(wert))
    return wert.length ? (
      <ol className="angabenliste">
        {wert.map((x, i) => (
          <li key={i}>
            <Angaben wert={x} />
          </li>
        ))}
      </ol>
    ) : (
      <span className="leise">{t('werkbank.fehlermeldungen.keine')}</span>
    );
  return (
    <dl className="eigenschaften angaben">
      {Object.entries(wert as Record<string, unknown>).map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>
            <Angaben wert={v} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Wann und wie eine Meldung erledigt wurde. */
function ErledigtZeile({ m, wann }: { m: Fehlermeldung; wann: string }) {
  return (
    <div>
      <dt>{t('werkbank.fehlermeldungen.erledigt')}</dt>
      <dd>
        {m.ausgang === 'da' ? (
          t('werkbank.fehlermeldungen.ausgang.da', { zeit: zeit(wann) })
        ) : (
          <>
            {m.ausgang === 'nicht' && `${t('werkbank.fehlermeldungen.jetzt-nicht')} · `}
            {t('werkbank.fehlermeldungen.von', { zeit: zeit(wann) })} <Person id={m.erledigtVon} />
          </>
        )}
      </dd>
    </div>
  );
}

function Bilder({ m }: { m: Fehlermeldung }) {
  return (
    <section className="blatt">
      <h2 className="h3">{t('werkbank.fehlermeldungen.screenshots')}</h2>
      <div className="fehlerbilder">
        {m.bilder.map((b) => {
          const url = `/api/werkbank/fehlermeldungen/${m.id}/bilder/${b.nr}`;
          return (
            <a
              key={b.nr}
              href={url}
              target="_blank"
              rel="noreferrer"
              title={t('werkbank.fehlermeldungen.gross-ansehen', { name: b.name, groesse: groesse(b.groesse) })}>
              <img src={url} alt={b.name} loading="lazy" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

export function FehlermeldungDetail({ id, z, neuLaden }: { id: string; z: FehlermeldungenZustand; neuLaden: () => Promise<void> }) {
  const [m, setM] = useState<Fehlermeldung | null>(null);
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    betriebApi.fehlermeldung(id).then(setM, (e: Error) => setFehler(e.message));
  }, [id]);
  async function erledigt(an: boolean) {
    try {
      setM(await betriebApi.fehlermeldungErledigt(id, an));
      await neuLaden();
    } catch (e) {
      setFehler((e as Error).message);
    }
  }
  async function loeschen() {
    try {
      await betriebApi.fehlermeldungLoeschen(id);
      await neuLaden();
      geheZu('/werkbank/fehlermeldungen');
    } catch (e) {
      setFehler((e as Error).message);
    }
  }
  if (fehler)
    return (
      <div className="hinweis schlecht">
        <p>{fehler}</p>
      </div>
    );
  if (!m) return <p className="leise">{t('werkbank.fehlermeldungen.lade')}</p>;
  const istBitte = m.anlass === 'paket';
  return (
    <div className="einspaltig">
      <div className="mappenkopf">
        <p className="ueber">{t(`werkbank.fehlermeldungen.anlass.${m.anlass}`)}</p>
        <h1>{istBitte ? titelVon(m) : m.text.split('\n')[0].slice(0, 120)}</h1>
        <dl className="index">
          <div>
            <dt>{t('werkbank.fehlermeldungen.gemeldet')}</dt>
            <dd>
              {t('werkbank.fehlermeldungen.von', { zeit: zeit(m.erstellt) })} <Person id={m.benutzerId} />
            </dd>
          </div>
          {m.erledigt && <ErledigtZeile m={m} wann={m.erledigt} />}
        </dl>
      </div>
      {istBitte ? (
        <PaketBitten bitten={zusammenMit(m, z.liste ?? [])} />
      ) : (
        <section className="blatt">
          <h2 className="h3">{t('werkbank.fehlermeldungen.beschreibung')}</h2>
          <p className="mehrzeilig">{m.text}</p>
          {m.paket && <PaketChip paket={m.paket} titel={t('werkbank.fehlermeldungen.paket', { name: m.paket.name })} />}
        </section>
      )}
      {m.antwort && (
        <section className="blatt">
          <h2 className="h3">{t('werkbank.fehlermeldungen.antwort')}</h2>
          <p>{m.antwort}</p>
        </section>
      )}
      {m.bilder.length > 0 && <Bilder m={m} />}
      {m.anlass === 'fehler' && (
        <section className="blatt">
          <div className="blattkopf zeile-zwischen">
            <h2 className="h3">{t('werkbank.fehlermeldungen.technische-angaben')}</h2>
            <Link to="/werkbank/protokoll" className="verweis">
              {t('werkbank.fehlermeldungen.zum-protokoll-eintraege-um', {
                uhrzeit: new Date(m.erstellt).toLocaleTimeString(gebietsschema(), { hour: '2-digit', minute: '2-digit' }),
              })}
            </Link>
          </div>
          <Angaben wert={m.angaben} />
        </section>
      )}
      {istBitte && !m.erledigt && (
        <JetztNicht
          m={m}
          fertig={async (neu) => {
            setM(neu);
            await neuLaden();
          }}
        />
      )}
      <div className="knoepfe">
        <Knopf
          art="gefahr"
          symbol="geloescht"
          onClick={loeschen}
          rueckfrage={{
            titel: t('werkbank.fehlermeldungen.fehlermeldung-loeschen'),
            text: t('werkbank.fehlermeldungen.die-meldung-wird-samt'),
            ja: t('werkbank.fehlermeldungen.endgueltig-loeschen'),
          }}>
          {t('werkbank.fehlermeldungen.loeschen')}
        </Knopf>
        {/* Eine Bitte ist mit dem Installieren von selbst erledigt; ist das Paket da, gibt es nichts wieder zu öffnen. */}
        {(m.erledigt ? m.ausgang !== 'da' : !istBitte) && (
          <Knopf art="haupt" onClick={() => erledigt(!m.erledigt)}>
            {m.erledigt ? t('werkbank.fehlermeldungen.wieder-oeffnen') : t('werkbank.fehlermeldungen.als-erledigt-markieren')}
          </Knopf>
        )}
        {istBitte && !m.erledigt && m.paket && (
          <KnopfLink art="haupt" to={`/werkbank/pakete?installieren=${encodeURIComponent(m.paket.id)}`}>
            {t('werkbank.uebersicht.paket-bitte.knopf')}
          </KnopfLink>
        )}
      </div>
    </div>
  );
}

/** Wer das Paket möchte und wofür – alle offenen Bitten um dasselbe Paket zusammen. */
function PaketBitten({ bitten }: { bitten: Fehlermeldung[] }) {
  return (
    <section className="blatt">
      <h2 className="h3">{t('werkbank.fehlermeldungen.wer-wofuer')}</h2>
      <ul className="bitten">
        {bitten.map((b) => (
          <li key={b.id}>
            <p className="leise klein">
              <Person id={b.benutzerId} /> · {zeit(b.erstellt)}
            </p>
            {b.paket?.typName && <p>{t('werkbank.fehlermeldungen.vom-brief', { typ: b.paket.typName })}</p>}
            {b.text && <p className="mehrzeilig">{b.text}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** „Jetzt nicht“ mit einem freiwilligen Satz: Er steht bei allen, die um das Paket gebeten haben, unter „Meine Meldungen“. */
function JetztNicht({ m, fertig }: { m: Fehlermeldung; fertig(neu: Fehlermeldung): Promise<void> }) {
  const [antwort, setAntwort] = useState('');
  const [fehler, setFehler] = useState<string>();
  async function senden() {
    setFehler(undefined);
    try {
      await fertig(await betriebApi.fehlermeldungJetztNicht(m.id, antwort));
    } catch (e) {
      setFehler((e as Error).message);
    }
  }
  return (
    <section className="blatt">
      <h2 className="h3">{t('werkbank.fehlermeldungen.jetzt-nicht.titel')}</h2>
      <Feld
        beschriftung={t('werkbank.fehlermeldungen.jetzt-nicht.satz')}
        optional
        hinweis={t('werkbank.fehlermeldungen.jetzt-nicht.hinweis')}
        fehler={fehler}>
        <input value={antwort} maxLength={ANTWORT_MAX} onChange={(e) => setAntwort(e.target.value)} />
      </Feld>
      <div className="knoepfe">
        <Knopf onClick={senden}>{t('werkbank.fehlermeldungen.jetzt-nicht')}</Knopf>
      </div>
    </section>
  );
}
