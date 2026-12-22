import { useCallback, useEffect, useState } from 'react';
import {
  AUSSEN_GRENZEN,
  platzhalterErlaubt,
  platzhalterFuer,
  zielProblem,
  type AutomatisierungAnsicht,
  type AussenZiel,
  type Inhaltsstufe,
  type WennKarte,
} from '../../../shared/src/automatisierung';
import type { Mappentyp } from '../../../shared/src/model';
import { gebietsschema } from '../../../shared/src/sprache';
import { automatisierungApi, type AussenZustellung } from '../api/automatisierung';
import { Bereich, Etikett, etikettArt, Feld, HakenFeld, type Klappe, Knopf, type PlatzhalterGruppe } from '../bausteine';
import { t } from '../sprache';

/**
 * Nach außen (#671) in der Werkbank: der Verlauf der Zustellungen (ohne Inhalte), die Liste der freigegebenen Ziele
 * (Werkbank → Automatisierungen → Ziele nach außen) und die Platzhalter einer Automatisierung. Die Karten „URL aufrufen“
 * und „E-Mail senden“ stehen in automatisierungen/saetze/aussen.tsx. Prüfen und Zustellen macht der Server.
 */

const zeit = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'short', timeStyle: 'short' }) : '';

/**
 * Platzhalter einer Automatisierung gruppiert (#1177): „Allgemein“ (Mappe, Datum, Personen aus dem Ereignis …) und die
 * Felder des Mappentyps unter seinem Namen – für den Baustein Platzhalter. Bei „URL aufrufen“ nur die, die zur
 * Inhaltsstufe passen.
 */
export function platzhalterGruppen(wenn: WennKarte, typ: Mappentyp | null, stufe?: Inhaltsstufe): PlatzhalterGruppe[] {
  const liste = platzhalterFuer(wenn, typ).filter((p) => !stufe || platzhalterErlaubt(p.key, stufe, wenn));
  const feld = new Set((typ?.felder ?? []).map((f) => f.key));
  return [
    {
      name: t('automatisierung.ui.platzhalter.allgemein'),
      eintraege: liste.filter((p) => !feld.has(p.key)).map((p) => ({ key: p.key, text: p.label })),
    },
    ...(typ ? [{ name: typ.name, eintraege: liste.filter((p) => feld.has(p.key)).map((p) => ({ key: p.key, text: p.label })) }] : []),
  ];
}

/* ---------- Zustellungen ---------- */

const ZUSTAND_ART: Record<string, string> = { zugestellt: 'gut', aufgegeben: 'schlecht', offen: 'info', verworfen: 'leise' };

/** Zustellungen nach außen einer Automatisierung (#671): Ziel, Zustand, Status bzw. Fehler – nie Inhalte. */
export function Zustellungen({ a, klappe }: { a: AutomatisierungAnsicht; klappe: Klappe }) {
  const [liste, setListe] = useState<AussenZustellung[] | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setListe(await automatisierungApi.automatisierungZustellungen(a.id));
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, [a.id]);
  useEffect(() => {
    void laden();
    const z = setInterval(() => void laden(), 10_000);
    return () => clearInterval(z);
  }, [laden]);
  return (
    <Bereich
      id="zustellungen"
      titel={t('automatisierung.ui.zustellungen')}
      klappe={klappe}
      kurz={
        liste?.length
          ? t('automatisierung.ui.bereich.zuletzt', { zeit: zeit(liste[0].erstellt) })
          : t('automatisierung.ui.zustellungen.leer')
      }>
      <p className="leise klein">{t('automatisierung.ui.zustellungen.text')}</p>
      {fehler && <p className="fehlertext">{fehler}</p>}
      {!liste ? (
        <p className="leise">{t('automatisierung.ui.lade')}</p>
      ) : !liste.length ? (
        <p className="leise">{t('automatisierung.ui.zustellungen.leer')}</p>
      ) : (
        <table className="aenderungen">
          <thead>
            <tr>
              <th>{t('automatisierung.ui.zustellungen.wann')}</th>
              <th>{t('automatisierung.ui.zustellungen.ziel')}</th>
              <th>{t('automatisierung.ui.zustellungen.zustand')}</th>
              <th>{t('automatisierung.ui.schritte.einzelheiten')}</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((z) => (
              <tr key={z.id}>
                <td>{zeit(z.erstellt)}</td>
                <td className="mono">{z.ziel}</td>
                <td>
                  <Etikett art={etikettArt(ZUSTAND_ART[z.zustand] ?? '')}>{t.frei(`automatisierung.ui.zustellungen.${z.zustand}`)}</Etikett>
                </td>
                <td className={z.fehler || z.status ? '' : 'leise'}>
                  {[
                    z.status ? `HTTP ${z.status}` : '',
                    z.fehler ?? '',
                    z.versuche > 1 ? t('automatisierung.ui.zustellungen.versuche', { anzahl: z.versuche }) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Bereich>
  );
}

/* ---------- Ziele nach außen ---------- */

/** Werkbank → Automatisierungen → Ziele nach außen (#671): nur an diese Adressen ruft „URL aufrufen“. */
export function AussenZiele({ nachher }: { nachher: () => void }) {
  const [ziele, setZiele] = useState<AussenZiel[] | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [sendet, setSendet] = useState(false);
  useEffect(() => {
    void automatisierungApi.automatisierungZiele().then(
      (r) => setZiele(r.ziele.length ? r.ziele : [{ adresse: '', heimnetz: false }]),
      (e: Error) => setMeldung({ art: 'schlecht', text: e.message }),
    );
  }, []);
  if (!ziele)
    return meldung ? (
      <div className="hinweis schlecht">
        <p>{meldung.text}</p>
      </div>
    ) : (
      <p className="leise">{t('automatisierung.ui.lade')}</p>
    );
  const setzeZiel = (i: number, z: Partial<AussenZiel>) => setZiele(ziele.map((x, j) => (j === i ? { ...x, ...z } : x)));
  const speichern = async () => {
    setSendet(true);
    setMeldung(undefined);
    try {
      const r = await automatisierungApi.automatisierungZieleSetzen(ziele.filter((z) => z.adresse.trim()));
      setZiele(r.ziele.length ? r.ziele : [{ adresse: '', heimnetz: false }]);
      setMeldung({
        art: r.betroffen.length ? 'schlecht' : 'gut',
        text: r.betroffen.length
          ? t('automatisierung.ui.ziele.betroffen', { namen: r.betroffen.map((x) => `„${x.name}“`).join(', ') })
          : t('automatisierung.ui.ziele.gespeichert'),
      });
      nachher();
    } catch (e) {
      setMeldung({ art: 'schlecht', text: (e as Error).message });
    } finally {
      setSendet(false);
    }
  };
  return (
    <div className="editorform">
      <div className="mappenkopf">
        <p className="ueber">{t('automatisierung.ui.ueber')}</p>
        <h1>{t('automatisierung.ui.ziele')}</h1>
        <p className="leise">{t('automatisierung.ui.ziele.text')}</p>
      </div>
      {meldung && (
        <div className={`hinweis ${meldung.art}`} role="status">
          <p>{meldung.text}</p>
        </div>
      )}
      <div className="stapel">
        {ziele.map((z, i) => {
          const problem = z.adresse.trim() ? zielProblem(z.adresse, z.heimnetz) : null;
          return (
            <section key={i} className="karte offen" aria-label={z.adresse || t('automatisierung.ui.ziele.adresse')}>
              <Feld
                beschriftung={t('automatisierung.ui.ziele.adresse')}
                fehler={problem ?? undefined}
                hinweis={t('automatisierung.ui.ziele.adresse.hilfe')}
                className="breit">
                <input
                  className="mono"
                  value={z.adresse}
                  maxLength={AUSSEN_GRENZEN.adresse}
                  placeholder="https://hooks.example.org/ablago"
                  onChange={(x) => setzeZiel(i, { adresse: x.target.value })}
                />
              </Feld>
              <HakenFeld beschriftung={t('automatisierung.ui.ziele.heimnetz')} hinweis={t('automatisierung.ui.ziele.heimnetz.hilfe')}>
                <input type="checkbox" checked={z.heimnetz} onChange={(x) => setzeZiel(i, { heimnetz: x.target.checked })} />
              </HakenFeld>
              {z.heimnetz && (
                <div className="hinweis warn">
                  <p>{t('automatisierung.ui.ziele.heimnetz.warnung')}</p>
                </div>
              )}
              <Feld beschriftung={t('automatisierung.ui.ziele.notiz')} optional className="breit">
                <input value={z.notiz ?? ''} maxLength={200} onChange={(x) => setzeZiel(i, { notiz: x.target.value })} />
              </Feld>
              {z.erstellt && <p className="leise klein">{t('automatisierung.ui.ziele.seit', { zeit: zeit(z.erstellt) })}</p>}
              <div className="knoepfe">
                <Knopf groesse="klein" symbol="schliessen" onClick={() => setZiele(ziele.filter((_, j) => j !== i))}>
                  {t('automatisierung.ui.entfernen')}
                </Knopf>
              </div>
            </section>
          );
        })}
      </div>
      {/* „+ Ziel“ in eigener Zeile (#1213): klein neben dem Hauptknopf wurde er auf dessen Höhe gestreckt. */}
      {ziele.length < AUSSEN_GRENZEN.ziele && (
        <div className="knoepfe links">
          <Knopf groesse="klein" onClick={() => setZiele([...ziele, { adresse: '', heimnetz: false }])}>
            {t('automatisierung.ui.ziele.hinzu')}
          </Knopf>
        </div>
      )}
      <div className="knoepfe">
        <Knopf
          art="haupt"
          laeuft={sendet}
          gesperrt={ziele.some((z) => z.adresse.trim() && zielProblem(z.adresse, z.heimnetz))}
          onClick={() => speichern()}>
          {t('automatisierung.ui.ziele.speichern')}
        </Knopf>
      </div>
      <p className="leise klein">{t('automatisierung.ui.ziele.schutz', { sekunden: AUSSEN_GRENZEN.zeitlimitS })}</p>
    </div>
  );
}
