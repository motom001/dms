import { useEffect, useState } from 'react';
import type { Auftrag } from '../../../../shared/src/auftrag';
import { fortschrittText } from '../../../../shared/src/auftrag';
import { datumText } from '../../../../shared/src/archiv';
import { typName } from '../../../../shared/src/beschriftung';
import { berichtText, type DiagnoseErgebnis, type Grund } from '../../../../shared/src/postdiagnose';
import { betriebApi } from '../../api/betrieb';
import { sucheApi } from '../../api/suche';
import { Aufklapper, Knopf } from '../../bausteine';
import { useDaten } from '../../daten';
import { Link } from '../../ort';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';

type Anzeige = DiagnoseErgebnis & { titel: Record<string, string> };
const prozent = (n: number, von: number) => (von ? Math.round((n / von) * 100) : 0);
const grund = (g: Grund) => t(`werkbank.texterkennung.neuepost.grund.${g}`);

/**
 * „Warum liegt das in Neue Post?“ (#1879): Startet einen Auftrag, der jede Post in „Neue Post“ prüft, als würde sie
 * zugeordnet, und zeigt, woran es am häufigsten hängt – Gründe, passende Pakete aus dem Katalog, Nummern ohne Mappe,
 * je Jahr und die einzelne Post mit Link. Nur lesen; „Bericht kopieren/speichern“ gibt nur Zahlen und Gründe aus.
 * Zugeklappt; geladen wird erst beim Aufklappen.
 */
export function NeuePost() {
  const d = useDaten();
  const [offen, setOffen] = useState(false);
  const [e, setE] = useState<Anzeige | null | undefined>(undefined);
  const [auftrag, setAuftrag] = useState<Auftrag | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const laden = () => sucheApi.postdiagnose().then(setE, (x: Error) => setMeldung({ art: 'schlecht', text: x.message }));
  useEffect(() => {
    if (!offen || e !== undefined) return;
    void laden();
    betriebApi.auftrag().then(
      (a) => {
        if (a?.art === 'postdiagnose' && a.status === 'laeuft') setAuftrag(a);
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
      setAuftrag(await sucheApi.postdiagnoseStarten());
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
  // Nur Zahlen und Gründe: Mappentypen aus Paketen mit ihrer Kennung, eigene nur nummeriert.
  const bericht = () =>
    e
      ? berichtText(e, (id) => {
          const x = d.typ(id);
          return x?.paket && x.schluessel ? x.schluessel : null;
        })
      : '';
  async function kopieren() {
    try {
      await navigator.clipboard.writeText(bericht());
      setMeldung({ art: 'gut', text: t('werkbank.texterkennung.neuepost.kopiert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  function speichern() {
    if (!e) return;
    const link = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([bericht()], { type: 'text/plain;charset=utf-8' })),
      download: `neue-post-${e.am.slice(0, 10)}.txt`,
    });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }
  async function loeschen() {
    try {
      await sucheApi.postdiagnoseLoeschen();
      setE(null);
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  const laeuft = auftrag?.status === 'laeuft';
  const typ = (id: string | null) => {
    const x = id ? d.typ(id) : undefined;
    return x ? typName(x) : t('werkbank.texterkennung.neuepost.kein-typ');
  };
  return (
    <section className="aufklappbereich" id="neue-post" data-anker="werkbank.erkennung.neuepost">
      <Aufklapper offen={offen} steuert="neue-post-inhalt" umschalten={() => setOffen(!offen)}>
        <span>{t('werkbank.texterkennung.neuepost.titel')}</span>
        <span className="leise klein">{t('werkbank.texterkennung.neuepost.kurz')}</span>
      </Aufklapper>
      {offen && (
        <div id="neue-post-inhalt" className="aufklappinhalt">
          <p className="leise klein">{t('werkbank.texterkennung.neuepost.text')}</p>
          {laeuft && (
            <p className="leise" role="status">
              {fortschrittText(auftrag)}
            </p>
          )}
          <div className="knoepfe">
            <Knopf art="haupt" gesperrt={laeuft} onClick={() => void starte()}>
              {t('werkbank.texterkennung.neuepost.starten')}
            </Knopf>
            {laeuft && (
              <Knopf symbol="verboten" laeuft={auftrag.abgebrochen} onClick={() => void abbrechen()}>
                {t('werkbank.texterkennung.neuepost.abbrechen')}
              </Knopf>
            )}
          </div>
          {e === null && !laeuft && <p className="leise">{t('werkbank.texterkennung.neuepost.leer')}</p>}
          {e && (
            <>
              <h3>{t('werkbank.texterkennung.neuepost.ergebnis', { datum: datumText(e.am.slice(0, 10)), von: d.person(e.von) })}</h3>
              <p>
                {e.bestand
                  ? t('werkbank.texterkennung.neuepost.umfang', { geprueft: e.geprueft, bestand: e.bestand })
                  : t('werkbank.texterkennung.neuepost.leer-post')}
                {e.abgebrochen && ` ${t('werkbank.texterkennung.neuepost.abgebrochen')}`}
              </p>
              {e.katalog === 'fehlt' && <p className="leise klein">{t('werkbank.texterkennung.neuepost.ohne-katalog')}</p>}
              <Einzelheiten e={e} typ={typ} />
              <div className="knoepfe">
                <Knopf groesse="klein" onClick={() => void kopieren()}>
                  {t('werkbank.texterkennung.neuepost.kopieren')}
                </Knopf>
                <Knopf groesse="klein" onClick={speichern}>
                  {t('werkbank.texterkennung.neuepost.speichern')}
                </Knopf>
                <Knopf groesse="klein" gesperrt={laeuft} onClick={() => void loeschen()}>
                  {t('werkbank.texterkennung.neuepost.loeschen')}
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

/** Gründe, passende Pakete, Nummern ohne Mappe, je Jahr und die einzelne Post mit Link. */
function Einzelheiten({ e, typ }: { e: Anzeige; typ(id: string | null): string }) {
  if (!e.geprueft) return null;
  return (
    <>
      <h4>{t('werkbank.texterkennung.neuepost.gruende')}</h4>
      <p className="leise klein">{t('werkbank.texterkennung.neuepost.gruende.erklaert')}</p>
      <ul>
        {e.gruende.map((g) => (
          <li key={g.grund}>
            {t('werkbank.texterkennung.neuepost.grund-zeile', {
              grund: grund(g.grund),
              prozent: prozent(g.haupt, e.geprueft),
              anzahl: g.haupt,
              alle: g.alle,
            })}
          </li>
        ))}
      </ul>
      {e.jePaket.length > 0 && (
        <>
          <h4>{t('werkbank.texterkennung.neuepost.pakete')}</h4>
          <ul>
            {e.jePaket.map((p) => (
              <li key={`${p.paket}:${p.typ}`}>
                {t('werkbank.texterkennung.neuepost.paket-zeile', { typ: p.name, paket: p.paket, anzahl: p.anzahl })}{' '}
                <Link to={`/werkbank/pakete/${encodeURIComponent(p.paket)}`} className="verweis klein">
                  {t('werkbank.texterkennung.neuepost.paket-ansehen')}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {e.nummernArten.some((n) => n.ohneMappe > 0) && (
        <>
          <h4>{t('werkbank.texterkennung.neuepost.nummern')}</h4>
          <ul>
            {e.nummernArten
              .filter((n) => n.ohneMappe > 0)
              .map((n) => (
                <li key={n.art}>
                  {t('werkbank.texterkennung.neuepost.nummer-zeile', { art: n.art, ohneMappe: n.ohneMappe, anzahl: n.anzahl })}
                </li>
              ))}
          </ul>
        </>
      )}
      {e.jeJahr.length > 1 && (
        <details>
          <summary>{t('werkbank.texterkennung.neuepost.jahre')}</summary>
          <ul>
            {e.jeJahr.map((j) => (
              <li key={String(j.jahr)}>
                {t('werkbank.texterkennung.neuepost.jahr-zeile', {
                  jahr: j.jahr ?? t('werkbank.texterkennung.neuepost.ohne-jahr'),
                  anzahl: j.anzahl,
                  grund: grund(j.haupt),
                })}
              </li>
            ))}
          </ul>
        </details>
      )}
      {e.faelle.length > 0 && (
        <details>
          <summary>{t('werkbank.texterkennung.neuepost.faelle', { anzahl: e.faelle.length })}</summary>
          <ul>
            {/* Nummer wie im Bericht (#1879): So lässt sich über einen Brief reden. */}
            {e.faelle.map((f, i) => (
              <li key={f.post}>
                <span className="leise klein">{i + 1}.</span>{' '}
                <Link to={`/ablage/mappe/${f.post}`} className="verweis">
                  {titelOder(e.titel[f.post])}
                </Link>{' '}
                <span className="leise klein">
                  {typ(f.typ)}
                  {f.typ ? ` (${Math.round(f.sicherheit * 100)} %)` : ''} · {f.gruende.map(grund).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
