import { useEffect, useState } from 'react';
import type { Mappentyp } from '../../../shared/src/model';
import { mappenApi, type Bezuege, type Zusammenfuehrvorschau } from '../api/mappen';
import { HakenFeld, Knopf } from '../bausteine';
import { geheZu } from '../ort';
import { titelOder } from '../seiten';
import { t } from '../sprache';
import { MappenWahlKern } from './mappe-formular/MappenWahl';

/**
 * Doppelte zusammenführen (#1554), Menü „Mappe“ → „Mit anderer zusammenführen …“: die zweite Mappe desselben Typs
 * suchen, Vorschau ansehen, je Feld mit verschiedenen Werten wählen, welcher bleibt. Diese Mappe bleibt; die andere
 * kommt mit ihren Dokumenten, Notizen und Verweisen hierher und danach in den Papierkorb.
 */
export function Zusammenfuehren({
  typ,
  mappeId,
  titel,
  sicht,
  schliessen,
  neuLaden,
}: {
  typ: Mappentyp;
  mappeId: string;
  titel: string;
  sicht: string;
  schliessen(): void;
  neuLaden(): Promise<void>;
}) {
  const [mit, setMit] = useState('');
  const [bekannt, setBekannt] = useState<Bezuege>({});
  const [v, setV] = useState<Zusammenfuehrvorschau | null>(null);
  const [wahl, setWahl] = useState<Record<string, 'bleibt' | 'geht'>>({});
  const [fehler, setFehler] = useState<string>();
  const [laeuft, setLaeuft] = useState(false);

  useEffect(() => {
    setV(null);
    setWahl({});
    setFehler(undefined);
    if (!mit) return;
    let aktuell = true;
    mappenApi.zusammenfuehrVorschau(mappeId, mit).then(
      (r) => aktuell && setV(r),
      (e: Error) => aktuell && setFehler(e.message),
    );
    return () => {
      aktuell = false;
    };
  }, [mappeId, mit]);

  async function los() {
    if (!v) return;
    setLaeuft(true);
    setFehler(undefined);
    try {
      await mappenApi.zusammenfuehren(mappeId, { mit, felder: wahl });
      await neuLaden();
      schliessen();
      geheZu(`/ablage/${sicht}/${mappeId}`);
    } catch (e) {
      setFehler((e as Error).message);
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <section className="blatt" aria-label={t('ablage.zusammenfuehren.titel')}>
      <div className="blattkopf zeile-zwischen">
        <h2 className="h3">{t('ablage.zusammenfuehren.titel')}</h2>
        <Knopf onClick={schliessen}>{t('ablage.zusammenfuehren.schliessen')}</Knopf>
      </div>
      <p className="leise klein">{t('ablage.zusammenfuehren.erklaerung', { titel: titelOder(titel) })}</p>
      <MappenWahlKern
        id="zusammenfuehren-mit"
        neuesFormular={() => null}
        ziel={typ}
        mehrfach={false}
        wert={mit || undefined}
        eigeneId={mappeId}
        bekannt={bekannt}
        merke={(id, b) => setBekannt((x) => ({ ...x, [id]: b }))}
        setze={(x) => setMit(typeof x === 'string' && x !== mappeId ? x : '')}
        ohneAnlegen
        platzhalter={t('ablage.zusammenfuehren.suchen')}
        eingabeLabel={t('ablage.zusammenfuehren.suchen')}
      />
      {v && <Vorschau v={v} wahl={wahl} setWahl={setWahl} />}
      {fehler && (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      )}
      <div className="knoepfe">
        <Knopf onClick={schliessen}>{t('ablage.zusammenfuehren.abbrechen')}</Knopf>
        <Knopf
          art="gefahr"
          symbol="bezug"
          gesperrt={!v ? t('ablage.zusammenfuehren.erst-waehlen') : (v.grund ?? null)}
          laeuft={laeuft}
          rueckfrage={{
            titel: t('ablage.zusammenfuehren.frage', { titel: titelOder(v?.geht.titel ?? '') }),
            text: t('ablage.zusammenfuehren.frage-text'),
            ja: t('ablage.zusammenfuehren.ja'),
          }}
          onClick={() => void los()}>
          {t('ablage.zusammenfuehren.ja')}
        </Knopf>
      </div>
    </section>
  );
}

/** Was zusammenkommt: je Feld mit verschiedenen Werten die Wahl, dazu Dokumente, Notizen, Aufgaben und Verweise. */
function Vorschau({
  v,
  wahl,
  setWahl,
}: {
  v: Zusammenfuehrvorschau;
  wahl: Record<string, 'bleibt' | 'geht'>;
  setWahl(f: (w: Record<string, 'bleibt' | 'geht'>) => Record<string, 'bleibt' | 'geht'>): void;
}) {
  const leer = t('ablage.zusammenfuehren.leer');
  return (
    <>
      {v.felder.length ? (
        <table className="tabelle klein">
          <thead>
            <tr>
              <th scope="col">{t('ablage.zusammenfuehren.feld')}</th>
              <th scope="col">{titelOder(v.bleibt.titel)}</th>
              <th scope="col">{titelOder(v.geht.titel)}</th>
            </tr>
          </thead>
          <tbody>
            {v.felder.map((f) => (
              <tr key={f.key}>
                <th scope="row">{f.label}</th>
                {(['bleibt', 'geht'] as const).map((seite) => (
                  <td key={seite}>
                    <HakenFeld beschriftung={(seite === 'bleibt' ? f.bleibtText : f.gehtText) || leer} className="klein">
                      <input
                        type="radio"
                        name={`zf-${f.key}`}
                        checked={(wahl[f.key] ?? 'bleibt') === seite}
                        onChange={() => setWahl((w) => ({ ...w, [f.key]: seite }))}
                      />
                    </HakenFeld>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="klein">{t('ablage.zusammenfuehren.felder-gleich')}</p>
      )}
      <p className="klein" role="status">
        {t('ablage.zusammenfuehren.kommt-mit', {
          dokumente: v.dokumente,
          notizen: v.notizen,
          aufgaben: v.aufgaben,
          verweise: v.verweise + v.post,
        })}
      </p>
    </>
  );
}
