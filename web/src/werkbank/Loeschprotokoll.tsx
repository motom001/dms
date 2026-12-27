import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AUSLOESER,
  LOESCHGRUENDE,
  LOESCHPROTOKOLL_JAHRE_MAX,
  LOESCHSCHRITTE,
  LOESCHWEGE,
  istSha,
  type LoeschEintrag,
  wechselText,
} from '../../../shared/src/loeschprotokoll';
import { datenschutzApi } from '../api/datenschutz';
import { useDaten } from '../daten';
import { pruefwert } from '../pruefwert';
import { t, tn } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { DatumEingabe, Feld, Knopf, KnopfLink, Speicherleiste, Suchfeld, useEntwurf } from '../bausteine';
import { bereichName } from '../../../shared/src/werkbankansicht';
import { Kopf } from './Kopf';
import { DatenschutzPrivatHinweis } from './DatenschutzPrivat';

/**
 * Werkbank → Datenschutz → Löschprotokoll (#470, eigener Bereich seit #1184): Nachweis gelöschter Mappen und Dokumente – ohne Titel,
 * Feldwerte oder Dateinamen. Filter nach Zeitraum, Mappentyp, Grund, Schritt und Vorgang; Suche nach Nummer
 * oder Prüfsumme (auch per Datei: „Wurde dieses Dokument gelöscht?“); Ausgabe als PDF und CSV. Nicht änderbar,
 * nur die Aufbewahrung lässt sich einstellen.
 */

type Filter = Record<'von' | 'bis' | 'typId' | 'grund' | 'schritt' | 'vorgang' | 'suche', string>;
const LEER: Filter = { von: '', bis: '', typId: '', grund: '', schritt: '', vorgang: '', suche: '' };
const zeit = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'short', timeStyle: 'short' });
const groesse = (b: number | null) =>
  b === null ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
const kurz = (id: string) => id.slice(0, 8);
const ohneLeere = (f: Filter) => Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Record<string, string>;

/** Werkbank → Datenschutz → Löschprotokoll (#1184): eigener Bereich, vorher ein Abschnitt des Löschkonzepts. */
export function LoeschprotokollPanel() {
  return (
    <div className="einspaltig">
      <Kopf titel={bereichName('loeschprotokoll')} ueber={t('werkbank.gruppe.datenschutz')} hilfe="werkbank.loeschprotokoll">
        <p className="leise">{t('werkbank.loeschprotokoll.text')}</p>
      </Kopf>
      <DatenschutzPrivatHinweis />
      <LoeschprotokollBlatt />
    </div>
  );
}

/** Filter, Suche, Liste und Ausgabe; die Überschrift steht im Kopf der Seite. */
function LoeschprotokollBlatt() {
  const d = useDaten();
  const [f, setF] = useState<Filter>(LEER);
  const [r, setR] = useState<{ eintraege: LoeschEintrag[]; gesamt: number; jahre: number; max: number }>();
  const [fehler, setFehler] = useState<string>();
  const [datei, setDatei] = useState<string>();
  const [jahre, setJahre] = useState('');
  const [meldung, setMeldung] = useState<{ art: string; text: string }>();
  const [sendet, setSendet] = useState(false);
  const dateiFeld = useRef<HTMLInputElement>(null);
  // Aufbewahrung mit der Speicherleiste wie jeder Editor (#1290, Musterkatalog C5/C15) statt eines einzelnen Knopfs.
  const ent = useEntwurf(String(r?.jahre ?? ''), jahre, { zuruecksetzen: () => setJahre(String(r?.jahre ?? '')) });
  const laden = useCallback(async (x: Filter) => {
    try {
      const n = await datenschutzApi.loeschprotokoll(ohneLeere(x));
      setR(n);
      setJahre(String(n.jahre));
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden(LEER);
  }, [laden]);
  const setze = (k: keyof Filter, v: string) => {
    const n = { ...f, [k]: v };
    setF(n);
    if (k !== 'suche') void laden(n);
  };
  async function pruefe(x: File | undefined) {
    if (!x) return;
    setDatei(t('werkbank.loeschprotokoll.pruefsumme-von-wird-berechnet', { name: x.name }));
    try {
      const sha = await pruefwert(x);
      const n = { ...f, suche: sha };
      setF(n);
      await laden(n);
      setDatei(t('werkbank.loeschprotokoll.sha-256', { name: x.name, sha }));
    } catch (e) {
      setDatei(t('werkbank.loeschprotokoll.die-datei-liess-sich', { message: (e as Error).message }));
    }
  }
  const query = new URLSearchParams(ohneLeere(f)).toString();
  const typen = d.typen.filter((mappentyp) => mappentyp.system !== 'benutzer');
  const shaSuche = istSha(f.suche);
  return (
    <section className="blatt" id="loeschprotokoll">
      <p className="leise klein">{t('werkbank.loeschprotokoll.jede-loeschung-steht-hier')}</p>
      <form
        className="lp-filter"
        onSubmit={(e) => {
          e.preventDefault();
          void laden(f);
        }}>
        <Feld beschriftung={t('werkbank.loeschprotokoll.von')}>
          <DatumEingabe wert={f.von} setze={(w) => setze('von', w)} />
        </Feld>
        <Feld beschriftung={t('werkbank.loeschprotokoll.bis')}>
          <DatumEingabe wert={f.bis} setze={(w) => setze('bis', w)} />
        </Feld>
        <Feld beschriftung={t('werkbank.loeschprotokoll.mappentyp')}>
          <select value={f.typId} onChange={(e) => setze('typId', e.target.value)}>
            <option value="">{t('werkbank.loeschprotokoll.alle')}</option>
            {typen.map((mappentyp) => (
              <option key={mappentyp.id} value={mappentyp.id}>
                {mappentyp.name}
              </option>
            ))}
          </select>
        </Feld>
        <Feld beschriftung={t('werkbank.loeschprotokoll.grund')}>
          <select value={f.grund} onChange={(e) => setze('grund', e.target.value)}>
            <option value="">{t('werkbank.loeschprotokoll.alle')}</option>
            {Object.entries(LOESCHGRUENDE).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
            <option value="ohne">{t('werkbank.loeschprotokoll.ohne-grund')}</option>
          </select>
        </Feld>
        <Feld beschriftung={t('werkbank.loeschprotokoll.schritt')}>
          <select value={f.schritt} onChange={(e) => setze('schritt', e.target.value)}>
            <option value="">{t('werkbank.loeschprotokoll.alle')}</option>
            {Object.entries(LOESCHSCHRITTE).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>
        </Feld>
        <Suchfeld
          className="lp-suche"
          wert={f.suche}
          setze={(suche) => setF({ ...f, suche })}
          beschriftung={t('werkbank.loeschprotokoll.nummer-oder-pruefsumme')}
          platzhalter={t('werkbank.loeschprotokoll.z-b-r-2026')}
        />
        <Knopf art="haupt" type="submit">
          {t('werkbank.loeschprotokoll.suchen')}
        </Knopf>
      </form>
      {/* „Wurde dieses Dokument gelöscht?“: Ziehen oder ein Knopf aus dem Baustein statt des rohen Browser-Felds (#1290 –
          dort stand im englischen Browser „Choose File“). */}
      <div
        className="lp-datei"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void pruefe(e.dataTransfer.files[0]);
        }}>
        <input
          ref={dateiFeld}
          type="file"
          hidden
          onChange={(e) => {
            void pruefe(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Knopf groesse="klein" symbol="dokument" onClick={() => dateiFeld.current?.click()}>
          {t('werkbank.loeschprotokoll.datei-waehlen')}
        </Knopf>
        <span>
          {tn('werkbank.loeschprotokoll.datei-hierher-ziehen-oder', {
            b: <strong>{t('werkbank.loeschprotokoll.wurde-dieses-dokument-geloescht')}</strong>,
          })}
        </span>
      </div>
      {datei && <p className="leise klein lp-sha">{datei}</p>}
      {f.vorgang && (
        <p className="klein">
          {t('werkbank.loeschprotokoll.nur-vorgang', { kurz: kurz(f.vorgang) })}{' '}
          <Knopf groesse="klein" onClick={() => setze('vorgang', '')}>
            {t('werkbank.loeschprotokoll.alle-vorgaenge')}
          </Knopf>
        </p>
      )}
      {fehler && <p className="fehlertext">{fehler}</p>}
      {r && (
        <>
          <p className="zeile-zwischen">
            <span className="leise klein">
              {r.gesamt === 0
                ? shaSuche
                  ? t('werkbank.loeschprotokoll.kein-dokument-mit-dieser')
                  : t('werkbank.loeschprotokoll.keine-eintraege')
                : t('werkbank.loeschprotokoll.eintraege', {
                    anzahl: r.gesamt,
                    gesamt: r.gesamt.toLocaleString(gebietsschema()),
                    wert:
                      r.gesamt > r.eintraege.length
                        ? t('werkbank.loeschprotokoll.die-neuesten-angezeigt', { eintraege: r.eintraege.length })
                        : '',
                  })}
            </span>
            <span className="knoepfe">
              <KnopfLink href={`/api/werkbank/loeschprotokoll/datei?format=pdf${query ? `&${query}` : ''}`} groesse="klein">
                {t('werkbank.loeschprotokoll.als-pdf')}
              </KnopfLink>
              <KnopfLink href={`/api/werkbank/loeschprotokoll/datei?format=csv${query ? `&${query}` : ''}`} groesse="klein">
                {t('werkbank.loeschprotokoll.als-csv')}
              </KnopfLink>
            </span>
          </p>
          {r.eintraege.length > 0 && (
            <ul className="lp-liste">
              {r.eintraege.map((e) => (
                <Zeile key={e.id} e={e} vorgang={(v) => setze('vorgang', v)} />
              ))}
            </ul>
          )}
          <form
            className="lp-jahre"
            onKeyDown={ent.tasten}
            onSubmit={(x: FormEvent) => {
              x.preventDefault();
              setMeldung(undefined);
              setSendet(true);
              datenschutzApi
                .loeschprotokollJahre(Number(jahre))
                .then(() => laden(f))
                .then(
                  () => setMeldung({ art: 'gut', text: t('werkbank.loeschprotokoll.gespeichert') }),
                  (e: unknown) => setMeldung({ art: 'schlecht', text: (e as Error).message }),
                )
                .finally(() => setSendet(false));
            }}>
            <Feld
              beschriftung={t('werkbank.loeschprotokoll.aufbewahrung')}
              hinweis={t('werkbank.loeschprotokoll.danach-fallen-alte-eintraege')}>
              {(v) => (
                <span className="lp-jahre-feld">
                  <input
                    {...v}
                    type="number"
                    min={1}
                    max={LOESCHPROTOKOLL_JAHRE_MAX}
                    value={jahre}
                    onChange={(e) => setJahre(e.target.value)}
                  />{' '}
                  {t('werkbank.loeschprotokoll.jahre')}
                </span>
              )}
            </Feld>
            <Speicherleiste ent={ent} gegenstand={t('werkbank.loeschprotokoll.aufbewahrung')} sendet={sendet} meldung={meldung} />
          </form>
        </>
      )}
    </section>
  );
}

/** Was der Eintrag betrifft: Mappentyp (Archivmodus, Fristen), Mappe oder Dokument. */
function Was({ e }: { e: LoeschEintrag }) {
  const wechsel = wechselText(e);
  if (e.art === 'typ') return wechsel;
  if (e.art === 'mappe')
    return (
      <>
        {tn('werkbank.loeschprotokoll.mappe', {
          code: <code title={e.mappeId ?? ''}>{kurz(e.mappeId ?? '')}</code>,
          wert: e.anzahl
            ? t('werkbank.loeschprotokoll.dok', {
                dokumente: e.anzahl.dokumente,
                wert: e.anzahl.versionen ? t('werkbank.loeschprotokoll.aelt-vers', { versionen: e.anzahl.versionen }) : '',
                wert2: e.anzahl.notizen ? t('werkbank.loeschprotokoll.notizen', { notizen: e.anzahl.notizen }) : '',
                wert3: e.anzahl.verweise ? t('werkbank.loeschprotokoll.verweise-entfernt', { verweise: e.anzahl.verweise }) : '',
              })
            : '',
        })}
        {wechsel && ` · ${wechsel}`}
      </>
    );
  return (
    <>
      {tn('werkbank.loeschprotokoll.dokument', {
        code: <code title={e.dokumentId ?? ''}>{kurz(e.dokumentId ?? '')}</code>,
        wert: e.version && e.version > 1 ? ` v${e.version}` : '',
        groesse: groesse(e.groesse),
        wert2: e.seiten ? ` · ${e.seiten} S.` : '',
        mime: e.mime,
        wert3: e.archivnummer ? t('werkbank.loeschprotokoll.asn', { archivnummer: e.archivnummer }) : '',
        umbruch: <br />,
        code2: (
          <code className="lp-sha" title="SHA-256">
            {e.sha256}
          </code>
        ),
      })}
    </>
  );
}

function Zeile({ e, vorgang }: { e: LoeschEintrag; vorgang(v: string): void }) {
  return (
    <li className={`lp-eintrag lp-${e.schritt}`}>
      <span className="lp-kopf">
        <strong>{LOESCHSCHRITTE[e.schritt]}</strong> · {zeit(e.zeit)} · {e.typ || t('werkbank.loeschprotokoll.mappentyp-unbekannt')}
        {e.nummer ? ` · ${e.nummer}` : ''}
      </span>
      <span className="klein">
        <Was e={e} />
      </span>
      <span className="leise klein">
        {LOESCHWEGE[e.weg] ?? e.weg} · {e.von}
        {e.ausloeser !== 'benutzer' ? ` (${AUSLOESER[e.ausloeser]})` : ''}
        {e.grund ? ` · ${LOESCHGRUENDE[e.grund]}` : ''}
        {e.grundText ? `: ${e.grundText}` : ''}
        {e.vorgang && (
          <>
            {' '}
            ·{' '}
            <Knopf groesse="klein" onClick={() => vorgang(e.vorgang!)}>
              {t('werkbank.loeschprotokoll.vorgang', { kurz: kurz(e.vorgang) })}
            </Knopf>
          </>
        )}
      </span>
    </li>
  );
}
