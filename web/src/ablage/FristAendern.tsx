import { type ReactNode, useEffect, useState } from 'react';
import { type Archiv, inFrist } from '../../../shared/src/archiv';
import { fristText, GRUND_TEXT_MAX } from '../../../shared/src/loeschprotokoll';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { dokumenteApi } from '../api/dokumente';
import type { MappeDetails } from '../api/mappen';
import { Feld, FeldGruppe, Fenster, Knopf } from '../bausteine';
import { useKonto } from '../konto';
import { t } from '../sprache';

/**
 * Aufbewahrungsfrist aufheben oder neu berechnen (#2594): an einer Mappe oder für alle Mappen eines Typs. Nur „Gesamte
 * Verwaltung“; nach dem Passwort fragt der Aufruf selbst (verwaltungsmodus.tsx). Eine Begründung ist Pflicht, sie steht
 * dauerhaft im Löschprotokoll.
 */
type FristArt = 'neu' | 'aufheben';

/** Das Fenster mit Begründung; `wahl` zeigt darüber, was geschehen soll. */
function GrundFenster(p: {
  titel: string;
  einleitung: string;
  ja: string;
  wahl?: ReactNode;
  schliessen(): void;
  ausfuehren(grund: string): Promise<unknown>;
}) {
  const [grund, setGrund] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const senden = () => {
    if (!grund.trim() || laeuft) return;
    setLaeuft(true);
    setFehler(undefined);
    p.ausfuehren(grund.trim()).then(p.schliessen, (e: unknown) => {
      setFehler((e as Error).message);
      setLaeuft(false);
    });
  };
  return (
    <Fenster
      verlauf={false}
      titel={p.titel}
      einleitung={p.einleitung}
      schliessen={laeuft ? undefined : p.schliessen}
      hinweis={t('ablage.frist.hinweis')}
      knoepfe={
        <>
          <Knopf onClick={p.schliessen} gesperrt={laeuft}>
            {t('ablage.frist.abbrechen')}
          </Knopf>
          <Knopf art="haupt" onClick={senden} gesperrt={!grund.trim() || laeuft}>
            {p.ja}
          </Knopf>
        </>
      }>
      <div className="stapel">
        {p.wahl}
        <Feld beschriftung={t('ablage.frist.begruendung')} hinweis={t('ablage.frist.begruendung.hilfe')}>
          {(v) => <textarea {...v} rows={3} maxLength={GRUND_TEXT_MAX} value={grund} onChange={(ev) => setGrund(ev.target.value)} />}
        </Feld>
        {fehler && (
          <p className="hinweis schlecht" role="alert">
            {fehler}
          </p>
        )}
      </div>
    </Fenster>
  );
}

/** „Frist aufheben …“ an der Mappe, solange sie gesperrt ist. */
export function FristAufheben({ details, neuLaden }: { details: MappeDetails; neuLaden: () => Promise<void> }) {
  const { ich, vertretung } = useKonto();
  const [stand, setStand] = useState<{ frist: string | null; neu: string | null } | null>(null);
  const [art, setArt] = useState<FristArt>('aufheben');
  const [fehler, setFehler] = useState<string>();
  const gesperrt = details.fristBeginntMit !== undefined || inFrist(details.aufbewahrenBis ?? null);
  if (!gesperrt || !hatGesamt(ich) || vertretung) return null;
  const id = details.mappe.id;
  const oeffnen = async () => {
    setFehler(undefined);
    try {
      const s = await dokumenteApi.fristStand(id);
      setArt(s.neu !== s.frist && s.neu !== null ? 'neu' : 'aufheben');
      setStand(s);
    } catch (e) {
      setFehler((e as Error).message);
    }
  };
  const arten: Array<{ wert: FristArt; titel: string; hilfe: string }> = [
    { wert: 'neu', titel: t('ablage.frist.wahl-neu'), hilfe: t('ablage.frist.wahl-neu.hilfe', { frist: fristText(stand?.neu) }) },
    { wert: 'aufheben', titel: t('ablage.frist.wahl-aufheben'), hilfe: t('ablage.frist.wahl-aufheben.hilfe') },
  ];
  return (
    <>
      {' '}
      <Knopf groesse="klein" onClick={() => void oeffnen()}>
        {t('ablage.frist.aufheben')}
      </Knopf>
      {fehler && <span className="hinweis schlecht">{fehler}</span>}
      {stand && (
        <GrundFenster
          titel={t('ablage.frist.titel')}
          einleitung={t('ablage.frist.einleitung', { frist: fristText(stand.frist) })}
          ja={art === 'neu' ? t('ablage.frist.neu-berechnen') : t('ablage.frist.jetzt-aufheben')}
          schliessen={() => setStand(null)}
          ausfuehren={(grund) => dokumenteApi.fristAendern(id, art, grund).then(neuLaden)}
          wahl={
            stand.neu !== stand.frist &&
            stand.neu !== null && (
              <FeldGruppe beschriftung={t('ablage.frist.was')}>
                <div className="feldstapel">
                  {arten.map((a) => (
                    <label key={a.wert} className="haken">
                      <input type="radio" name="frist-art" checked={art === a.wert} onChange={() => setArt(a.wert)} />
                      <span>
                        <span className="haken-titel">{a.titel}</span>
                        <small className="hilfe">{a.hilfe}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </FeldGruppe>
            )
          }
        />
      )}
    </>
  );
}

/**
 * Am Mappentyp: Vorhandene Mappen behalten ihre Frist, auch wenn der Archivmodus kürzer eingestellt oder aus ist. Weicht sie
 * bei einigen ab, steht hier, bei wie vielen – mit dem Knopf, der sie nach der gespeicherten Einstellung neu berechnet.
 */
export function FristenAngleichen({ typId, gespeichert }: { typId: string; gespeichert: Archiv | null }) {
  const { ich, vertretung } = useKonto();
  const darf = hatGesamt(ich) && !vertretung;
  const [mappen, setMappen] = useState(0);
  const [offen, setOffen] = useState(false);
  const [runde, setRunde] = useState(0);
  const stand = JSON.stringify(gespeichert);
  useEffect(() => {
    if (!darf) return;
    let aktuell = true;
    dokumenteApi.fristenAbweichend(typId).then(
      (r) => aktuell && setMappen(r.mappen),
      () => aktuell && setMappen(0),
    );
    return () => {
      aktuell = false;
    };
  }, [typId, stand, runde, darf]);
  if (!darf || !mappen) return null;
  return (
    <div className="hinweis info">
      <p>{gespeichert ? t('ablage.frist.abweichend', { anzahl: mappen }) : t('ablage.frist.abweichend-aus', { anzahl: mappen })}</p>
      <Knopf groesse="klein" onClick={() => setOffen(true)}>
        {t('ablage.frist.angleichen')}
      </Knopf>
      {offen && (
        <GrundFenster
          titel={t('ablage.frist.angleichen.titel')}
          einleitung={
            gespeichert ? t('ablage.frist.angleichen.text', { anzahl: mappen }) : t('ablage.frist.angleichen.text-aus', { anzahl: mappen })
          }
          ja={t('ablage.frist.neu-berechnen')}
          schliessen={() => setOffen(false)}
          ausfuehren={(grund) => dokumenteApi.fristenAngleichen(typId, grund).then(() => setRunde((n) => n + 1))}
        />
      )}
    </div>
  );
}
