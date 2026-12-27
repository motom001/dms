import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMODATEN_REPO,
  demodatenHilfe,
  type DemodatenEintrag,
  type DemodatenLadenErgebnis,
  type DemodatenPlan,
  type DemodatenStand,
} from '../../../shared/src/demodaten-release';
import { ApiFehler } from '../api/anfrage';
import { werkbankApi } from '../api/werkbank';
import { Aufklapper, Etikett, Feld, HakenFeld, Knopf, type KnopfErgebnis } from '../bausteine';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { sprache } from '../../../shared/src/sprache';
import { t, tn } from '../sprache';
import { groesse } from './Eingangsordner';
import { Kopf } from './Kopf';
import { FortschrittAnzeige, LaufendeInstallation } from './PaketFortschritt';
import type { PaketFortschritt } from '../../../shared/src/pakete';

/** Beispiel-E-Mail zum Herunterladen (#1918, #1884): erfunden, liegt der Oberfläche bei. */
const BEISPIEL_EMAIL = '/demodaten/beispiel-email.eml';

/**
 * Demo-Daten (#1918, ersetzt die Beispiel-Ablage #988): stimmige, erfundene Ablagen aus dem öffentlichen Demo-Satz in
 * dms-grundlagen. Eine Karte je Persona, aufklappbar ihre Lebensläufe; mehrere wählbar. Vor dem Laden steht da, welche
 * Pakete mitkommen – ohne eigene Wahl, wie beim Installieren. Ohne Internet: die ZIP selbst hochladen. Entfernen nimmt
 * nur Unverändertes weg.
 *
 * Aus dem Netz kommt nichts ungefragt (#2313): Die Seite erklärt erst, woher die Demo-Daten kommen und wie groß sie sind;
 * das Verzeichnis holt der Knopf. Von selbst geht das nur, wenn „Was Ablago darf“ es erlaubt.
 */
export function DemodatenPanel() {
  const d = useDaten();
  const [stand, setStand] = useState<DemodatenStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [wahl, setWahl] = useState<string[]>([]);
  const [plan, setPlan] = useState<DemodatenPlan | null>(null);
  const [planFehler, setPlanFehler] = useState<string>();
  const [ruftAb, setRuftAb] = useState(false);
  // Einmal abgerufen, bleibt die Auswahl nach dem Laden und Entfernen stehen (der Server merkt sie sich nur kurz).
  const abgerufen = useRef(false);
  const neu = useCallback(async (abrufen = abgerufen.current) => {
    try {
      const s = await werkbankApi.demodaten(abrufen);
      abgerufen.current = !!s.verzeichnis;
      setStand(s);
      setFehler(undefined);
      return s;
    } catch (e) {
      setFehler((e as Error).message);
      return null;
    }
  }, []);
  const abrufen = useCallback(async () => {
    setRuftAb(true);
    await neu(true);
    setRuftAb(false);
  }, [neu]);
  useEffect(() => {
    void neu().then((s) => {
      if (s?.vonSelbst && !s.verzeichnis) void abrufen();
    });
  }, [neu, abrufen]);

  // Plan zur Auswahl: welche Pakete mitkommen. Bei jeder Änderung neu, die letzte Antwort gilt.
  useEffect(() => {
    setPlan(null);
    setPlanFehler(undefined);
    if (!wahl.length) return;
    let aktuell = true;
    werkbankApi.demodatenPlan(wahl).then(
      (p) => aktuell && setPlan(p),
      (e: Error) => aktuell && setPlanFehler(e.message),
    );
    return () => {
      aktuell = false;
    };
  }, [wahl]);

  const eintraege = stand?.verzeichnis?.eintraege ?? [];
  const personas = eintraege.filter((e) => e.art === 'persona');

  const [fortschritt, setFortschritt] = useState<PaketFortschritt | null>(null);
  async function laden(): Promise<KnopfErgebnis> {
    try {
      const r = await werkbankApi.demodatenLaden(wahl, plan?.rechteStand ?? null, setFortschritt);
      setWahl([]);
      await neu();
      await d.neuLaden();
      return ergebnis(r);
    } catch (e) {
      // Der Plan hat sich geändert (z. B. ein Paket kam inzwischen anders): neu zeigen, Lena bestätigt noch einmal.
      const neuerPlan = e instanceof ApiFehler && e.status === 409 ? (e.details as { plan?: DemodatenPlan } | undefined)?.plan : undefined;
      if (neuerPlan) setPlan((p) => (p ? { ...p, ...neuerPlan } : p));
      throw e;
    } finally {
      setFortschritt(null);
    }
  }
  async function entfernen(): Promise<KnopfErgebnis> {
    const r = await werkbankApi.demodatenEntfernen();
    await neu();
    await d.neuLaden();
    const text = t('werkbank.demodaten.entfernt', { anzahl: r.entfernt });
    if (!r.behalten.length) return { art: 'gut', text };
    return {
      art: 'info',
      text: `${text} ${t('werkbank.demodaten.behalten', { anzahl: r.behalten.length, titel: r.behalten.map((b) => b.titel).join(', ') })}`,
    };
  }
  async function paketBeispieleEntfernen(): Promise<KnopfErgebnis> {
    const r = await werkbankApi.beispielAblageEntfernen();
    await neu();
    await d.neuLaden();
    return { art: 'gut', text: t('werkbank.demodaten.entfernt', { anzahl: r.entfernt }) };
  }

  const v = stand?.verzeichnis;
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.bereich.demodaten.name')} hilfe="werkbank.demodaten">
        <p className="leise">{t('werkbank.demodaten.text')}</p>
      </Kopf>
      {fehler && (
        <div className="hinweis schlecht">
          <p>{fehler}</p>
        </div>
      )}
      {!stand ? (
        !fehler && <p className="leise">{t('werkbank.demodaten.lade')}</p>
      ) : (
        <>
          <LaufendeInstallation art="demodaten" fertig={neu} />
          {stand.geladen.length > 0 && (
            <section className="blatt stapel" aria-labelledby="demodaten-geladen">
              <h2 className="h3" id="demodaten-geladen">
                {t('werkbank.demodaten.geladen')} <Etikett>{t('werkbank.demodaten.chip')}</Etikett>
              </h2>
              <ul className="stapel">
                {stand.geladen.map((g) => (
                  <li key={`${g.id}-${g.zeit}`}>
                    <strong>{g.titel}</strong>{' '}
                    <span className="leise">{t('werkbank.demodaten.geladen.zeile', { mappen: g.mappen, post: g.post })}</span>
                  </li>
                ))}
              </ul>
              {d.zaehler.neuePost && (
                <p>
                  {tn('werkbank.demodaten.geladen.post', {
                    link: (
                      <Link to={`/ablage/${d.zaehler.neuePost}`} className="verweis">
                        {t('werkbank.demodaten.geladen.post.link')}
                      </Link>
                    ),
                  })}
                </p>
              )}
              <div className="knoepfe">
                <Knopf
                  art="gefahr"
                  symbol="geloescht"
                  onClick={entfernen}
                  rueckfrage={{
                    titel: t('werkbank.demodaten.entfernen.frage'),
                    text: t('werkbank.demodaten.entfernen.rueckfrage'),
                    ja: t('werkbank.demodaten.entfernen'),
                  }}>
                  {t('werkbank.demodaten.entfernen')}
                </Knopf>
              </div>
            </section>
          )}

          <section className="blatt stapel" aria-labelledby="demodaten-waehlen">
            <h2 className="h3" id="demodaten-waehlen">
              {t('werkbank.demodaten.waehlen')}
            </h2>
            {!v ? (
              <Vorstellung fehler={stand.fehler} ruftAb={ruftAb} abrufen={abrufen} />
            ) : (
              <>
                <p>{t('werkbank.demodaten.waehlen.text')}</p>
                <ul className="demodaten-personas">
                  {personas.map((p) => (
                    <PersonaKarte key={p.id} persona={p} alle={eintraege} wahl={wahl} setWahl={setWahl} />
                  ))}
                </ul>
                {wahl.length > 0 && <PlanAnzeige plan={plan} fehler={planFehler} />}
                <FortschrittAnzeige stand={fortschritt} />
                <div className="knoepfe">
                  <Knopf
                    art="haupt"
                    gesperrt={!wahl.length ? t('werkbank.demodaten.laden.erst-waehlen') : !plan ? t('werkbank.demodaten.plan.lade') : false}
                    onClick={laden}>
                    {t('werkbank.demodaten.laden')}
                  </Knopf>
                </div>
              </>
            )}
          </section>

          <ZipHochladen neu={neu} offenAmAnfang={!v} />

          <section className="blatt stapel" aria-labelledby="demodaten-email">
            <h2 className="h3" id="demodaten-email">
              {t('werkbank.demodaten.email')}
            </h2>
            <div className="demodaten-email">
              <EmailZiehen />
              <p>{t('werkbank.demodaten.email.text')}</p>
            </div>
            <p>
              <a className="verweis" href={BEISPIEL_EMAIL} download="beispiel-email.eml">
                {t('werkbank.demodaten.email.laden')}
              </a>
            </p>
          </section>

          {stand.paketBeispiele > 0 && (
            <section className="blatt stapel" aria-labelledby="demodaten-pakete">
              <h2 className="h3" id="demodaten-pakete">
                {t('werkbank.demodaten.paketbeispiele')}
              </h2>
              <p>{t('werkbank.demodaten.paketbeispiele.text', { anzahl: stand.paketBeispiele })}</p>
              <div className="knoepfe">
                <Knopf
                  art="gefahr"
                  symbol="geloescht"
                  onClick={paketBeispieleEntfernen}
                  rueckfrage={{
                    titel: t('werkbank.demodaten.paketbeispiele.frage'),
                    text: t('werkbank.demodaten.entfernen.rueckfrage'),
                    ja: t('werkbank.demodaten.paketbeispiele.entfernen'),
                  }}>
                  {t('werkbank.demodaten.paketbeispiele.entfernen')}
                </Knopf>
              </div>
            </section>
          )}

          <p className="leise klein">
            {tn('werkbank.demodaten.quelle', {
              link: (
                <a className="verweis" href={DEMODATEN_REPO} target="_blank" rel="noreferrer">
                  dms-grundlagen
                </a>
              ),
              lizenz: v?.lizenz.name ?? 'CC BY 4.0',
            })}
          </p>
        </>
      )}
    </div>
  );
}

/** Bevor etwas aus dem Netz kommt (#2313): was die Demo-Daten sind, woher sie kommen, wie groß – und der Knopf zum Abrufen. */
function Vorstellung({ fehler, ruftAb, abrufen }: { fehler: string | null; ruftAb: boolean; abrufen: () => Promise<void> }) {
  return (
    <>
      <ul>
        <li>{t('werkbank.demodaten.vorher.inhalt')}</li>
        <li>
          {tn('werkbank.demodaten.vorher.herkunft', {
            link: (
              <a className="verweis" href={DEMODATEN_REPO} target="_blank" rel="noreferrer">
                dms-grundlagen
              </a>
            ),
          })}
        </li>
        <li>{t('werkbank.demodaten.vorher.groesse')}</li>
        <li>{t('werkbank.demodaten.vorher.entfernen')}</li>
      </ul>
      <p>
        <a className="verweis" href={demodatenHilfe(sprache())} target="_blank" rel="noreferrer">
          {t('werkbank.demodaten.vorher.ansehen')}
        </a>
      </p>
      {fehler && !ruftAb && (
        <div className="hinweis info" role="alert">
          <p>{t('werkbank.demodaten.offline')}</p>
        </div>
      )}
      {ruftAb && (
        <p className="leise" role="status">
          {t('werkbank.demodaten.abrufen.laeuft')}
        </p>
      )}
      <div className="knoepfe">
        <Knopf art="haupt" gesperrt={ruftAb ? t('werkbank.demodaten.abrufen.laeuft') : false} onClick={abrufen}>
          {t('werkbank.demodaten.abrufen')}
        </Knopf>
      </div>
    </>
  );
}

function ergebnis(r: DemodatenLadenErgebnis): KnopfErgebnis {
  const text = [
    t('werkbank.demodaten.geladen.ergebnis', { mappen: r.mappen, post: r.post }),
    r.pakete.length ? t('werkbank.demodaten.geladen.pakete', { anzahl: r.pakete.length }) : '',
  ]
    .filter(Boolean)
    .join(' ');
  if (!r.hinweise.length) return { art: 'gut', text };
  return { art: 'warn', text: `${text} ${t('werkbank.demodaten.geladen.hinweise', { hinweise: r.hinweise.join(' · ') })}` };
}

/** Kurztitel eines Lebenslaufs: „Lena: Handyvertrag“ → „Handyvertrag“. */
const kurz = (e: DemodatenEintrag) => e.titel.replace(/^[^:]+:\s*/, '');

function PersonaKarte({
  persona,
  alle,
  wahl,
  setWahl,
}: {
  persona: DemodatenEintrag;
  alle: DemodatenEintrag[];
  wahl: string[];
  setWahl: (f: (w: string[]) => string[]) => void;
}) {
  const [offen, setOffen] = useState(false);
  const laeufe = useMemo(() => alle.filter((e) => e.art === 'lebenslauf' && e.persona === persona.persona), [alle, persona.persona]);
  const ganz = wahl.includes(persona.id);
  const id = `demodaten-${persona.id}`;
  const umschalten = (x: string, an: boolean) =>
    setWahl((w) => {
      const ohne = w.filter((y) => y !== x);
      // Die ganze Persona schließt ihre Lebensläufe ein.
      if (x === persona.id && an) return [...ohne.filter((y) => !laeufe.some((l) => l.id === y)), x];
      return an ? [...ohne, x] : ohne;
    });
  return (
    <li className="demodaten-persona">
      <HakenFeld
        beschriftung={persona.titel}
        hinweis={`${persona.beschreibung} ${t('werkbank.demodaten.umfang', { dokumente: persona.dokumente, groesse: groesse(persona.groesse) })}`}>
        <input type="checkbox" checked={ganz} onChange={(e) => umschalten(persona.id, e.target.checked)} />
      </HakenFeld>
      {laeufe.length > 0 && (
        <>
          <Aufklapper form="zeile" offen={offen} umschalten={() => setOffen(!offen)} steuert={id}>
            {t('werkbank.demodaten.lebenslaeufe', { anzahl: laeufe.length })}
          </Aufklapper>
          {offen && (
            <ul id={id} className="stapel demodaten-laeufe">
              {laeufe.map((l) => (
                <li key={l.id}>
                  <HakenFeld
                    beschriftung={kurz(l)}
                    hinweis={[l.untertitel, t('werkbank.demodaten.umfang', { dokumente: l.dokumente, groesse: groesse(l.groesse) })]
                      .filter(Boolean)
                      .join(' · ')}>
                    <input
                      type="checkbox"
                      checked={ganz || wahl.includes(l.id)}
                      disabled={ganz}
                      onChange={(e) => umschalten(l.id, e.target.checked)}
                    />
                  </HakenFeld>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </li>
  );
}

/** Was mitkommt (#1918): die Pakete, die Ablago beim Laden installiert – ohne eigene Wahl, wie beim Installieren (#1816). */
function PlanAnzeige({ plan, fehler }: { plan: DemodatenPlan | null; fehler?: string }) {
  if (fehler)
    return (
      <div className="hinweis schlecht" role="alert">
        <p>{fehler}</p>
      </div>
    );
  if (!plan) return <p className="leise">{t('werkbank.demodaten.plan.lade')}</p>;
  return (
    <div className="stapel" aria-live="polite">
      <p>
        {plan.pakete.length
          ? t('werkbank.demodaten.plan.pakete', { anzahl: plan.pakete.length, pakete: plan.pakete.map((p) => p.name).join(', ') })
          : t('werkbank.demodaten.plan.keine')}
      </p>
      {plan.nicht.length > 0 && (
        <div className="hinweis warn">
          <p>{t('werkbank.demodaten.plan.nicht')}</p>
          <ul>
            {[...new Set(plan.nicht.map((n) => n.grund))].map((grund) => (
              <li key={grund}>
                {plan.nicht
                  .filter((n) => n.grund === grund)
                  .map((n) => n.id)
                  .join(', ')}
                : {grund}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Ohne Internet: eine heruntergeladene ZIP hochladen – erst zeigen, was mitkommt, dann laden. */
function ZipHochladen({ neu, offenAmAnfang }: { neu: () => Promise<unknown>; offenAmAnfang: boolean }) {
  const d = useDaten();
  const [offen, setOffen] = useState(offenAmAnfang);
  const [datei, setDatei] = useState<File | null>(null);
  const [plan, setPlan] = useState<DemodatenPlan | null>(null);
  const [fortschritt, setFortschritt] = useState<PaketFortschritt | null>(null);
  async function pruefen(): Promise<KnopfErgebnis | void> {
    if (!datei) return;
    const r = await werkbankApi.demodatenDatei(datei);
    if (r.plan) setPlan(r.plan);
  }
  async function laden(): Promise<KnopfErgebnis> {
    const r = await werkbankApi.demodatenDatei(datei!, plan?.rechteStand ?? null, setFortschritt).finally(() => setFortschritt(null));
    setDatei(null);
    setPlan(null);
    await neu();
    await d.neuLaden();
    return ergebnis(r.ergebnis!);
  }
  return (
    <section className="blatt stapel" aria-labelledby="demodaten-zip">
      <h2 className="h3" id="demodaten-zip">
        <Aufklapper offen={offen} umschalten={() => setOffen(!offen)} steuert="demodaten-zip-inhalt">
          {t('werkbank.demodaten.zip')}
        </Aufklapper>
      </h2>
      {offen && (
        <div id="demodaten-zip-inhalt" className="stapel">
          <p>
            {tn('werkbank.demodaten.zip.text', {
              link: (
                <a className="verweis" href={`${DEMODATEN_REPO}/releases/latest`} target="_blank" rel="noreferrer">
                  {t('werkbank.demodaten.zip.link')}
                </a>
              ),
            })}
          </p>
          <Feld beschriftung={t('werkbank.demodaten.zip.datei')}>
            {(v) => (
              <input
                {...v}
                type="file"
                accept=".zip,application/zip"
                onChange={(x) => {
                  setDatei(x.target.files?.[0] ?? null);
                  setPlan(null);
                }}
              />
            )}
          </Feld>
          {plan && <PlanAnzeige plan={plan} />}
          <FortschrittAnzeige stand={fortschritt} />
          <div className="knoepfe">
            {plan ? (
              <Knopf art="haupt" onClick={laden}>
                {t('werkbank.demodaten.laden')}
              </Knopf>
            ) : (
              <Knopf gesperrt={!datei ? t('werkbank.demodaten.zip.erst-datei') : false} onClick={pruefen}>
                {t('werkbank.demodaten.zip.pruefen')}
              </Knopf>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** Kleines Bild (#1884): eine E-Mail aus dem Mailprogramm ins Ablago-Fenster ziehen. Nur Formen, keine fremden Logos. */
function EmailZiehen() {
  return (
    <svg className="demodaten-bild" viewBox="0 0 160 90" role="img" aria-label={t('werkbank.demodaten.email.bild')}>
      <rect x="4" y="10" width="62" height="70" rx="4" fill="none" stroke="currentColor" strokeWidth="2" opacity=".5" />
      <rect x="12" y="20" width="46" height="8" rx="2" fill="currentColor" opacity=".25" />
      <rect x="12" y="34" width="46" height="8" rx="2" fill="currentColor" opacity=".6" />
      <rect x="12" y="48" width="46" height="8" rx="2" fill="currentColor" opacity=".25" />
      <path d="M62 38 C 85 20, 100 20, 112 36" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
      <path d="M106 30 l7 7 l-9 3" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="94" y="10" width="62" height="70" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="94" y="10" width="62" height="12" rx="4" fill="currentColor" opacity=".15" />
      <rect x="108" y="44" width="34" height="22" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M108 46 l17 11 l17 -11" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
