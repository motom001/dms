import { useEffect, useState } from 'react';
import type { Auftrag } from '../../../../shared/src/auftrag';
import { fortschrittText } from '../../../../shared/src/auftrag';
import { datumText } from '../../../../shared/src/archiv';
import { typName } from '../../../../shared/src/beschriftung';
import {
  prozent,
  STICHPROBE,
  zahlenText,
  type Quote,
  type SelbsttestErgebnis,
  type SelbsttestUmfang,
} from '../../../../shared/src/selbsttest';
import { BEISPIELE_MIN, KORREKTUREN_TAGE, type OhneRueckfrage } from '../../../../shared/src/ohne-rueckfrage';
import { betriebApi } from '../../api/betrieb';
import { sucheApi } from '../../api/suche';
import { Aufklapper, Feld, HakenFeld, Knopf } from '../../bausteine';
import { useDaten } from '../../daten';
import { Link } from '../../ort';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';

type Anzeige = SelbsttestErgebnis & { titel: Record<string, string>; ohneRueckfrage?: Record<string, OhneRueckfrage> };
const p = (q: Quote) => `${prozent(q)} %`;

/**
 * Selbsttest (#1675, Expertenmodus): Wie gut erkennt Ablago die eigene Ablage? Startet einen Auftrag, der je abgelegter Mappe
 * so tut, als wäre sie neue Post, und vergleicht. Nur lesen, nichts verlässt das Gerät (ohne Sprachmodell, außer ausdrücklich
 * gewählt). Oben die Zahlen, darunter je Typ, Verwechslungen, je Feld und die Fehlgriffe mit Link; „Zahlen kopieren“ gibt
 * nur Zahlen aus. Zugeklappt; geladen wird erst beim Aufklappen.
 */
export function Selbsttest() {
  const d = useDaten();
  const [offen, setOffen] = useState(false);
  const [e, setE] = useState<Anzeige | null | undefined>(undefined);
  const [auftrag, setAuftrag] = useState<Auftrag | null>(null);
  const [umfang, setUmfang] = useState<SelbsttestUmfang>('stichprobe');
  const [ki, setKi] = useState(false);
  const [paket, setPaket] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const laden = () => sucheApi.selbsttest().then(setE, (x: Error) => setMeldung({ art: 'schlecht', text: x.message }));
  useEffect(() => {
    if (!offen || e !== undefined) return;
    void laden();
    // Mit Sprachmodell nur, wenn für „Aus Dokument ausfüllen“ ein Paket gewählt ist.
    sucheApi.erkennungStand().then(
      (s) => setPaket(s.pakete.find((x) => x.id === s.standard.paket)?.name ?? null),
      () => {},
    );
    // Läuft schon einer (z. B. nach dem Neuladen der Seite)? Dann seinen Stand zeigen.
    betriebApi.auftrag().then(
      (a) => {
        if (a?.art === 'selbsttest' && a.status === 'laeuft') setAuftrag(a);
      },
      () => {},
    );
  }, [offen, e]);
  useEffect(() => {
    if (auftrag?.status !== 'laeuft') return;
    const x = setInterval(
      () =>
        void betriebApi.auftrag().then((a) => {
          setAuftrag(a);
          if (a?.status === 'fehler') setMeldung({ art: 'schlecht', text: a.fehler ?? '' });
          if (a?.status !== 'laeuft') void laden();
        }),
      1000,
    );
    return () => clearInterval(x);
  }, [auftrag?.status]);
  async function starte() {
    setMeldung(undefined);
    try {
      setAuftrag(await sucheApi.selbsttestStarten(umfang, ki && !!paket));
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  async function abbrechen() {
    if (!auftrag) return;
    try {
      setAuftrag(await betriebApi.auftragAbbrechen(auftrag.id));
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  async function schwelleUebernehmen(s: number) {
    try {
      await sucheApi.erkennungSchwelle(s);
      setMeldung({ art: 'gut', text: t('werkbank.texterkennung.schwelle.gespeichert', { prozent: Math.round(s * 100) }) });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  async function kopieren() {
    if (!e) return;
    // Nur Zahlen: Mappentypen aus Paketen mit ihrer Kennung, eigene nur nummeriert – ihre Namen können Persönliches verraten.
    const text = zahlenText(e, (id) => {
      const x = d.typ(id);
      return x?.paket && x.schluessel ? x.schluessel : null;
    });
    try {
      await navigator.clipboard.writeText(text);
      setMeldung({ art: 'gut', text: t('werkbank.texterkennung.selbsttest.kopiert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  async function loeschen() {
    try {
      await sucheApi.selbsttestLoeschen();
      setE(null);
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  const laeuft = auftrag?.status === 'laeuft';
  const typ = (id: string | null | undefined) => {
    const x = id ? d.typ(id) : undefined;
    return x ? typName(x) : t('werkbank.texterkennung.selbsttest.kein-typ');
  };
  const feldName = (typId: string, key: string) => d.typ(typId)?.felder.find((f) => f.key === key)?.label ?? key;
  return (
    <section className="aufklappbereich" id="selbsttest" data-anker="werkbank.erkennung.selbsttest">
      <Aufklapper offen={offen} steuert="selbsttest-inhalt" umschalten={() => setOffen(!offen)}>
        <span>{t('werkbank.texterkennung.selbsttest.titel')}</span>
        <span className="leise klein">{t('werkbank.texterkennung.selbsttest.kurz')}</span>
      </Aufklapper>
      {offen && (
        <div id="selbsttest-inhalt" className="aufklappinhalt">
          <p className="leise klein">{t('werkbank.texterkennung.selbsttest.text')}</p>
          <Feld beschriftung={t('werkbank.texterkennung.selbsttest.umfang')}>
            <select value={umfang} disabled={laeuft} onChange={(x) => setUmfang(x.target.value as SelbsttestUmfang)}>
              <option value="stichprobe">{t('werkbank.texterkennung.selbsttest.stichprobe', { anzahl: STICHPROBE })}</option>
              <option value="alle">{t('werkbank.texterkennung.selbsttest.alle')}</option>
            </select>
          </Feld>
          {paket && (
            <HakenFeld
              beschriftung={t('werkbank.texterkennung.selbsttest.ki', { paket })}
              hinweis={t('werkbank.texterkennung.selbsttest.ki.hinweis')}>
              <input type="checkbox" checked={ki} disabled={laeuft} onChange={(x) => setKi(x.target.checked)} />
            </HakenFeld>
          )}
          {laeuft && (
            <p className="leise" role="status">
              {fortschrittText(auftrag)}
            </p>
          )}
          <div className="knoepfe">
            <Knopf art="haupt" gesperrt={laeuft} onClick={() => void starte()}>
              {t('werkbank.texterkennung.selbsttest.starten')}
            </Knopf>
            {laeuft && (
              <Knopf symbol="verboten" laeuft={auftrag.abgebrochen} onClick={() => void abbrechen()}>
                {t('werkbank.texterkennung.selbsttest.abbrechen')}
              </Knopf>
            )}
          </div>
          {e === null && !laeuft && <p className="leise">{t('werkbank.texterkennung.selbsttest.leer')}</p>}
          {e && (
            <>
              <h3>{t('werkbank.texterkennung.selbsttest.ergebnis', { datum: datumText(e.am.slice(0, 10)), von: d.person(e.von) })}</h3>
              <p>
                {t('werkbank.texterkennung.selbsttest.umfang-text', {
                  geprueft: e.geprueft,
                  bestand: e.bestand,
                  uebersprungen: e.uebersprungen,
                  ki: e.mitKi ? t('werkbank.texterkennung.selbsttest.mit-ki') : t('werkbank.texterkennung.selbsttest.ohne-ki'),
                })}
                {e.abgebrochen && ` ${t('werkbank.texterkennung.selbsttest.abgebrochen')}`}
              </p>
              <ul>
                <li>
                  {t('werkbank.texterkennung.selbsttest.platz1', {
                    prozent: p(e.typ.platz1),
                    richtig: e.typ.platz1.richtig,
                    von: e.typ.platz1.von,
                  })}
                </li>
                <li>{t('werkbank.texterkennung.selbsttest.top3', { prozent: p(e.typ.top3) })}</li>
                <li>
                  <strong>
                    {t('werkbank.texterkennung.selbsttest.sicher-falsch', {
                      prozent: `${prozent(e.typ.sicherFalsch, e.geprueft)} %`,
                      anzahl: e.typ.sicherFalsch,
                    })}
                  </strong>{' '}
                  <span className="leise klein">{t('werkbank.texterkennung.selbsttest.sicher-falsch.erklaert')}</span>
                </li>
              </ul>
              <Schwelle e={e} uebernehmen={(s) => void schwelleUebernehmen(s)} />
              <Einzelheiten e={e} typ={typ} feldName={feldName} />
              <div className="knoepfe">
                <Knopf groesse="klein" onClick={() => void kopieren()}>
                  {t('werkbank.texterkennung.selbsttest.kopieren')}
                </Knopf>
                <Knopf groesse="klein" gesperrt={laeuft} onClick={() => void loeschen()}>
                  {t('werkbank.texterkennung.selbsttest.loeschen')}
                </Knopf>
              </div>
            </>
          )}
          {meldung && (
            <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
              {meldung.text}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Je Mappentyp, Verwechslungen, je Feld und die Fehlgriffe mit Link (nur Mappen, die die Person lesen darf). */
function Einzelheiten({
  e,
  typ,
  feldName,
}: {
  e: Anzeige;
  typ(id: string | null | undefined): string;
  feldName(typId: string, key: string): string;
}) {
  return (
    <>
      {e.jeTyp.length > 0 && (
        <table className="tabelle klein">
          <thead>
            <tr>
              <th>{t('werkbank.texterkennung.selbsttest.spalte-typ')}</th>
              <th>{t('werkbank.texterkennung.selbsttest.spalte-mappen')}</th>
              <th>{t('werkbank.texterkennung.selbsttest.spalte-platz1')}</th>
              <th>{t('werkbank.texterkennung.selbsttest.spalte-sicher-falsch')}</th>
              <th>{t('werkbank.texterkennung.selbsttest.spalte-ohne-rueckfrage')}</th>
            </tr>
          </thead>
          <tbody>
            {e.jeTyp.map((x) => (
              <tr key={x.typId}>
                <td>{typ(x.typId)}</td>
                <td>{x.platz1.von}</td>
                <td>{p(x.platz1)}</td>
                <td>{x.sicherFalsch + (x.sicherFalschAls ?? 0)}</td>
                <td>{ohneRueckfrageText(e.ohneRueckfrage?.[x.typId])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {e.verwechslungen.length > 0 && (
        <>
          <h4>{t('werkbank.texterkennung.selbsttest.verwechslungen')}</h4>
          <ul>
            {e.verwechslungen.map((v) => (
              <li key={`${v.erwartet}>${v.bekommen}`}>
                {t('werkbank.texterkennung.selbsttest.verwechslung', {
                  erwartet: typ(v.erwartet),
                  bekommen: typ(v.bekommen),
                  anzahl: v.anzahl,
                })}
              </li>
            ))}
          </ul>
        </>
      )}
      {e.jeFeld.length > 0 && (
        <details>
          <summary>{t('werkbank.texterkennung.selbsttest.felder')}</summary>
          <table className="tabelle klein">
            <thead>
              <tr>
                <th>{t('werkbank.texterkennung.selbsttest.spalte-feld')}</th>
                <th>{t('werkbank.texterkennung.selbsttest.spalte-richtig')}</th>
                <th>{t('werkbank.texterkennung.selbsttest.spalte-falsch')}</th>
                <th>{t('werkbank.texterkennung.selbsttest.spalte-fehlt')}</th>
                <th>{t('werkbank.texterkennung.selbsttest.spalte-sicher-falsch')}</th>
              </tr>
            </thead>
            <tbody>
              {e.jeFeld.map((f) => (
                <tr key={`${f.typId}>${f.feld}`}>
                  <td>
                    {feldName(f.typId, f.feld)} <span className="leise">({typ(f.typId)})</span>
                  </td>
                  <td>{f.richtig}</td>
                  <td>{f.falsch}</td>
                  <td>{f.fehlt}</td>
                  <td>{f.sicherFalsch}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {e.fehlgriffe.length > 0 && (
        <details>
          <summary>{t('werkbank.texterkennung.selbsttest.fehlgriffe', { anzahl: e.fehlgriffe.length })}</summary>
          <ul>
            {e.fehlgriffe.map((f, i) => (
              <li key={`${f.mappe}:${f.art}:${f.feld ?? ''}:${i}`}>
                <Link to={`/ablage/mappe/${f.mappe}`} className="verweis">
                  {titelOder(e.titel[f.mappe])}
                </Link>{' '}
                <span className="leise klein">
                  {f.art === 'typ'
                    ? t('werkbank.texterkennung.selbsttest.fehlgriff-typ', {
                        erwartet: typ(f.typId),
                        bekommen: typ(f.bekommen),
                        prozent: Math.round((f.sicherheit ?? 0) * 100),
                      })
                    : t(
                        f.ergebnis === 'fehlt'
                          ? 'werkbank.texterkennung.selbsttest.fehlgriff-fehlt'
                          : f.sicher
                            ? 'werkbank.texterkennung.selbsttest.fehlgriff-sicher'
                            : 'werkbank.texterkennung.selbsttest.fehlgriff-falsch',
                        {
                          feld: feldName(f.typId, f.feld ?? ''),
                        },
                      )}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/**
 * Ohne Rückfrage ablegen (#1695): ob Ablago bei „Alles erledigen, ich prüfe danach“ in diesem Typ selbst anlegt, und warum
 * (nicht).
 */
function ohneRueckfrageText(o: OhneRueckfrage | undefined): string {
  if (!o) return t('werkbank.texterkennung.selbsttest.ohne-rueckfrage.kein-selbsttest');
  return t(`werkbank.texterkennung.selbsttest.ohne-rueckfrage.${o.stand}`, {
    beispiele: o.beispiele ?? 0,
    mindestens: BEISPIELE_MIN,
    fehler: o.fehler ?? 0,
    korrekturen: o.korrekturen ?? 0,
    tage: KORREKTUREN_TAGE,
  });
}

/** Vorschlag für die Schwelle (#1645): bei welcher „sicher, aber falsch“ unter 1 % läge – und was das an Vorschlägen kostet. */
function Schwelle({ e, uebernehmen }: { e: SelbsttestErgebnis; uebernehmen(s: number): void }) {
  const s = e.schwelle;
  const pz = (x: number) => Math.round(x * 1000) / 10;
  if (!e.geprueft) return null;
  if (s.vorschlag === null)
    return (
      <p className="leise">
        {s.erreichbar
          ? t('werkbank.texterkennung.selbsttest.schwelle-passt')
          : t('werkbank.texterkennung.selbsttest.schwelle-unerreichbar')}
      </p>
    );
  return (
    <div className="hinweis info">
      <p>
        {t('werkbank.texterkennung.selbsttest.schwelle-vorschlag', {
          schwelle: Math.round(s.vorschlag * 100),
          jetzt: pz(s.sicherFalschJetzt),
          dann: pz(s.sicherFalschDann),
          vorschlagJetzt: pz(s.vorschlagJetzt),
          vorschlagDann: pz(s.vorschlagDann),
        })}
      </p>
      <Knopf groesse="klein" onClick={() => uebernehmen(s.vorschlag!)}>
        {t('werkbank.texterkennung.selbsttest.schwelle-uebernehmen', { schwelle: Math.round(s.vorschlag * 100) })}
      </Knopf>
    </div>
  );
}
