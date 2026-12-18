import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { kontoApi, type ApiSchluessel, type ApiSchluesselEingabe, type ApiSchluesselRecht } from '../api/konto';
import { Hilfe } from '../Hilfe';
import { Link } from '../ort';
import { useKonto } from '../konto';
import { t, tn } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { DatumEingabe, abfangen, Etikett, etikettArt, Feld, HakenFeld, Knopf, knopfAussehen } from '../bausteine';

/** API-Schlüssel im eigenen Profil (#20): erzeugen, ändern, löschen; ganz sichtbar nur beim Erzeugen. */
const datum = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' }) : '–';
/**
 * Stufen (#625: „nur Zähler“ für Hausautomatisierung und Anzeigen; #1822: „Betriebszustand“ nur für Personen, die
 * verwalten – der Server prüft das ebenso).
 */
const STUFEN: ApiSchluesselRecht[] = ['lesen', 'schreiben', 'zaehler', 'betrieb'];
/** Stufen, die genau eine Adresse lesen – ohne Mappen, also auch ohne Passwörter. */
const nurEineAdresse = (r: ApiSchluesselRecht) => r === 'zaehler' || r === 'betrieb' || r === 'einliefern';
const stufe = (r: ApiSchluesselRecht) => t.frei(`api.stufe.${r}`);
const alsDatum = (iso: string | null) => (iso ? iso.slice(0, 10) : '');
const ausDatum = (text: string) => (text ? new Date(`${text}T23:59:59`).toISOString() : null);
/** Ereignis: Schlüssel außerhalb des Blatts gelöscht (#1352). */
const GEAENDERT = 'dms:api-schluessel';

export function ApiSchluesselBlatt() {
  const { laufwerk, vertretung } = useKonto();
  const [liste, setListe] = useState<ApiSchluessel[] | null>(null);
  const [neu, setNeu] = useState<(ApiSchluessel & { schluessel: string }) | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [bearbeite, setBearbeite] = useState<string | null>(null);
  const [vonGeraeten, setVonGeraeten] = useState(0);
  const laden = useCallback(async () => {
    try {
      // Schlüssel verbundener Geräte (#1922) stehen unter „Meine Geräte“; hier nur die frei angelegten. #2197: Ein Satz
      // sagt, dass es die anderen gibt und wo – kein Schlüssel bleibt unsichtbar.
      const alle = await kontoApi.apiSchluessel();
      setListe(alle.filter((s) => !s.geraet));
      setVonGeraeten(alle.filter((s) => !!s.geraet).length);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden();
    // Gelöscht über „Deine API-Schlüssel“ nach einem neuen Passwort (#1352): Liste neu laden.
    const neu = () => void laden();
    addEventListener(GEAENDERT, neu);
    return () => removeEventListener(GEAENDERT, neu);
  }, [laden]);

  async function aktion(fn: () => Promise<unknown>) {
    setFehler(undefined);
    try {
      await fn();
      await laden();
      return true;
    } catch (e) {
      setFehler((e as Error).message);
      return false;
    }
  }

  return (
    <div className="blatt">
      <div className="blattkopf">
        <h2 className="h3">{t('profil.apischluessel.api-schluessel')}</h2>
        <p className="leise">
          {tn('profil.apischluessel.damit-greifen-andere-programme', {
            span: <span className="mono">{t('profil.apischluessel.authorization-bearer-dms')}</span>,
            link: (
              <Link to="/api-doku" className="verweis">
                {t('profil.apischluessel.api-dokumentation')}
              </Link>
            ),
          })}
        </p>
        {/* #720: nur, wenn das Laufwerk eingeschaltet ist – sonst erwähnt die Oberfläche es nirgends. */}
        {laufwerk && (
          <p className="leise klein">
            {tn('profil.apischluessel.auch-fuer-das-benutzername', {
              link: (
                <Link to="/profil/schnittstellen/laufwerk" className="verweis">
                  {t('profil.apischluessel.laufwerk')}
                </Link>
              ),
              hilfe: <Hilfe ort="profil.laufwerk" />,
            })}
          </p>
        )}
      </div>
      {fehler && (
        <div className="hinweis schlecht">
          <p>{fehler}</p>
        </div>
      )}
      {neu && <NeuerSchluessel s={neu} schliessen={() => setNeu(null)} />}
      {vonGeraeten > 0 && (
        <p className="leise klein" data-anker="konto.apischluessel.geraete">
          {tn('profil.apischluessel.von-geraeten', {
            anzahl: vonGeraeten,
            link: (
              <Link to="/profil/meine-geraete" className="verweis">
                {t('profil.geraete.titel')}
              </Link>
            ),
          })}
        </p>
      )}
      {/* #1356: In einer Vertretung lässt der Server nichts ändern – die Oberfläche bietet es gar nicht erst an. */}
      {vertretung && <p className="leise">{t('profil.apischluessel.vertretung')}</p>}
      {liste && liste.length > 0 && (
        <ul className="sitzungsliste">
          {liste.map((s) =>
            bearbeite === s.id ? (
              <li key={s.id}>
                <SchluesselFormular
                  start={s}
                  knopf={t('profil.apischluessel.speichern')}
                  abbrechen={() => setBearbeite(null)}
                  senden={(d) =>
                    aktion(async () => {
                      await kontoApi.apiSchluesselAendern(s.id, d);
                      setBearbeite(null);
                    })
                  }
                />
              </li>
            ) : (
              <li key={s.id}>
                <div>
                  <strong>{s.name}</strong> <span className="mono klein">{s.praefix}</span>{' '}
                  <Etikett art={etikettArt(s.recht === 'schreiben' ? 'warn' : '')}>{stufe(s.recht)}</Etikett>
                  {s.passwoerter && (
                    <>
                      {' '}
                      <Etikett art="warn" title={t('profil.apischluessel.darf-mit-passwoerter-anzeigen')}>
                        {t('profil.apischluessel.passwoerter-lesen')}
                      </Etikett>
                    </>
                  )}
                  {s.ablauf && Date.parse(s.ablauf) < Date.now() && (
                    <>
                      {' '}
                      <Etikett art="schlecht">{t('profil.apischluessel.abgelaufen')}</Etikett>
                    </>
                  )}
                  <span className="leise klein blockzeile">
                    {t('profil.apischluessel.erstellt-zuletzt-benutzt', {
                      datum: datum(s.erstellt),
                      datum2: datum(s.zuletztBenutzt),
                      wert: s.ablauf
                        ? t('profil.apischluessel.gueltig-bis', { datum: new Date(s.ablauf).toLocaleDateString(gebietsschema()) })
                        : t('profil.apischluessel.ohne-ablauf'),
                    })}
                  </span>
                </div>
                {!vertretung && (
                  <span className="zeilenaktionen">
                    <Knopf onClick={() => setBearbeite(s.id)}>{t('profil.apischluessel.aendern')}</Knopf>
                    <Knopf
                      art="gefahr"
                      symbol="geloescht"
                      onClick={() => aktion(() => kontoApi.apiSchluesselLoeschen(s.id))}
                      rueckfrage={{
                        titel: t('profil.apischluessel.schluessel-loeschen', { name: s.name }),
                        text: t('profil.apischluessel.programme-die-ihn-nutzen'),
                        ja: t('profil.apischluessel.loeschen'),
                      }}>
                      {t('profil.apischluessel.loeschen')}
                    </Knopf>
                  </span>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {liste && !liste.length && !neu && <p className="leise">{t('profil.apischluessel.noch-keine-schluessel')}</p>}
      {/* #818: Schlüssel bekommen nie Verwaltungsrechte – auch die von Personen, die verwalten. #1352: Anlegen
          („lesen“, „schreiben“) und Erweitern fragen, wenn nötig, nach der erneuten Bestätigung (Dialog der Anmeldung). */}
      {!vertretung && (
        <details className="neuerschluessel">
          <summary {...knopfAussehen({ art: 'anlegen' })}>{t('profil.apischluessel.neuen-schluessel-erzeugen')}</summary>
          <SchluesselFormular
            knopf={t('profil.apischluessel.erzeugen')}
            senden={(d) => aktion(async () => setNeu(await kontoApi.apiSchluesselAnlegen(d)))}
          />
        </details>
      )}
    </div>
  );
}

function SchluesselFormular({
  start,
  knopf,
  senden,
  abbrechen,
}: {
  start?: ApiSchluessel;
  knopf: string;
  senden: (d: ApiSchluesselEingabe) => Promise<boolean>;
  abbrechen?: () => void;
}) {
  const [name, setName] = useState(start?.name ?? '');
  const [recht, setRecht] = useState<ApiSchluesselRecht>(start?.recht ?? 'lesen');
  const [ablauf, setAblauf] = useState(alsDatum(start?.ablauf ?? null));
  const [passwoerter, setPasswoerter] = useState(start?.passwoerter ?? false);
  const { ich } = useKonto();
  const stufen = STUFEN.filter((r) => r !== 'betrieb' || darfVerwalten(ich) || start?.recht === 'betrieb');
  async function los(e: FormEvent) {
    e.preventDefault();
    if ((await senden({ name, recht, passwoerter: !nurEineAdresse(recht) && passwoerter, ablauf: ausDatum(ablauf) })) && !start) {
      setName('');
      setAblauf('');
      setPasswoerter(false);
    }
  }
  return (
    <form className="raster schluesselformular" onSubmit={abfangen(los)}>
      <Feld beschriftung={t('profil.apischluessel.name')} hinweis={t('profil.apischluessel.z-b-scanner-buero')}>
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </Feld>
      <Feld beschriftung={t('profil.apischluessel.rechte')} hinweis={t.frei(`api.stufe.hilfe.${recht}`)}>
        <select value={recht} onChange={(e) => setRecht(e.target.value as ApiSchluesselRecht)}>
          {stufen.map((r) => (
            <option key={r} value={r}>
              {stufe(r)}
            </option>
          ))}
        </select>
      </Feld>
      <Feld beschriftung={t('profil.apischluessel.gueltig-bis-2')} optional hinweis={t('profil.apischluessel.leer-ohne-ablauf')}>
        <DatumEingabe wert={ablauf} min={new Date().toISOString().slice(0, 10)} setze={setAblauf} />
      </Feld>
      {!nurEineAdresse(recht) && (
        <HakenFeld
          className="breit"
          beschriftung={t('profil.apischluessel.passwoerter-lesen-2')}
          hinweis={tn('profil.apischluessel.mit-liefert-die-api', { span: <span className="mono">{'?passwoerter=anzeigen'}</span> })}>
          <input type="checkbox" checked={passwoerter} onChange={(e) => setPasswoerter(e.target.checked)} />
        </HakenFeld>
      )}
      <div className="knoepfe">
        {abbrechen && <Knopf onClick={abbrechen}>{t('profil.apischluessel.abbrechen')}</Knopf>}
        <Knopf art="haupt" type="submit">
          {knopf}
        </Knopf>
      </div>
    </form>
  );
}

export function NeuerSchluessel({ s, schliessen }: { s: ApiSchluessel & { schluessel: string }; schliessen: () => void }) {
  const [kopiert, setKopiert] = useState(false);
  return (
    <div className="hinweis warn stapel" role="status">
      <p>
        {tn('profil.apischluessel.kopiere-ihn-jetzt-er', {
          b: <strong>{t('profil.apischluessel.schluessel-erzeugt', { name: s.name })}</strong>,
        })}
      </p>
      <Feld beschriftung={t('profil.apischluessel.neuer-api-schluessel')} beschriftungVerbergen>
        <input className="mono" readOnly value={s.schluessel} onFocus={(e) => e.target.select()} />
      </Feld>
      <div className="knoepfe">
        <Knopf
          onClick={() =>
            navigator.clipboard?.writeText(s.schluessel).then(
              () => setKopiert(true),
              () => {},
            )
          }>
          {kopiert ? t('profil.apischluessel.kopiert') : t('profil.apischluessel.kopieren')}
        </Knopf>
        <Knopf onClick={schliessen}>{t('profil.apischluessel.habe-ihn-gesichert')}</Knopf>
      </div>
    </div>
  );
}

/**
 * Nach einem neuen Passwort oder „Alle anderen abmelden“ (#1352): die eigenen API-Schlüssel zeigen und anbieten, sie zu
 * löschen – denn Programme mit einem Schlüssel bleiben angemeldet. Vorausgewählt: Schlüssel mit „Passwörter lesen“.
 * Ohne Schlüssel zeigt der Teil nichts.
 */
export function ApiSchluesselPruefen({ fertig }: { fertig: (meldung?: string) => void }) {
  const [liste, setListe] = useState<ApiSchluessel[] | null>(null);
  const [weg, setWeg] = useState<Set<string>>(new Set());
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    kontoApi.apiSchluessel().then(
      (l) => {
        setListe(l);
        setWeg(new Set(l.filter((s) => s.passwoerter).map((s) => s.id)));
      },
      () => setListe([]),
    );
  }, []);
  if (!liste?.length) return null;
  const umschalten = (id: string, an: boolean) =>
    setWeg((alt) => {
      const neu = new Set(alt);
      if (an) neu.add(id);
      else neu.delete(id);
      return neu;
    });
  async function loeschen() {
    setFehler(undefined);
    try {
      for (const id of weg) await kontoApi.apiSchluesselLoeschen(id);
      dispatchEvent(new Event(GEAENDERT));
      fertig(t('profil.apischluessel.pruefen.geloescht', { anzahl: weg.size }));
    } catch (e) {
      setFehler((e as Error).message);
    }
  }
  return (
    <div className="hinweis warn stapel" role="group" aria-label={t('profil.apischluessel.pruefen.titel')}>
      <p>
        <strong>{t('profil.apischluessel.pruefen.titel')}</strong>
      </p>
      <p>{t('profil.apischluessel.pruefen.text')}</p>
      {liste.map((s) => (
        <HakenFeld
          key={s.id}
          beschriftung={t(s.passwoerter ? 'profil.apischluessel.pruefen.eintrag-passwoerter' : 'profil.apischluessel.pruefen.eintrag', {
            name: s.name,
            stufe: stufe(s.recht),
          })}>
          <input type="checkbox" checked={weg.has(s.id)} onChange={(e) => umschalten(s.id, e.target.checked)} />
        </HakenFeld>
      ))}
      {fehler && <p className="fehlertext">{fehler}</p>}
      <div className="knoepfe">
        <Knopf onClick={() => fertig()}>{t('profil.apischluessel.pruefen.behalten')}</Knopf>
        <Knopf
          art="gefahr"
          symbol="geloescht"
          gesperrt={!weg.size}
          onClick={loeschen}
          rueckfrage={{
            titel: t('profil.apischluessel.pruefen.loeschen'),
            text: t('profil.apischluessel.programme-die-ihn-nutzen'),
            ja: t('profil.apischluessel.loeschen'),
          }}>
          {t('profil.apischluessel.pruefen.loeschen')}
        </Knopf>
      </div>
    </div>
  );
}
