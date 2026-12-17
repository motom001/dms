/**
 * Reiter „Ausprobieren“ (#1004): Datei hochladen oder ein vorhandenes Dokument wählen (#1313) und sehen, was das Paket
 * damit tun würde – ohne dass sich in der Ablage etwas ändert. Ein vorhandenes Dokument liest Ablago mit den Rechten
 * der Person, die ausprobiert (Leserecht, Pflicht-Stempel wie beim Herunterladen). Gleich aufgebaut bei allen Paketen, die im Manifest `code.ausprobieren` nennen. Ausprobiert wird mit
 * den gerade eingetragenen, noch nicht gespeicherten Einstellungen; die Datei bleibt im Browser und im Arbeitsspeicher
 * des Servers und wird danach verworfen.
 */
import { useEffect, useMemo, useState } from 'react';
import type { Dokument } from '../../../shared/src/model';
import { inAllgemeinerSuche } from '../../../shared/src/model';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { dateiartPasst, type ProbeAntwort } from '../../../shared/src/paketreiter';
import { gebietsschema } from '../../../shared/src/sprache';
import { ApiFehler } from '../api/anfrage';
import { mappenApi, type Bezuege } from '../api/mappen';
import { paketeApi } from '../api/pakete';
import { MappenWahl } from '../ablage/MappeFormular';
import { useDaten } from '../daten';
import { Etikett, Feld, Knopf, Umschalter } from '../bausteine';
import { useUngespeichert } from '../ort';
import { t } from '../sprache';
import { paketEntwurf } from './PaketEinstellungen';

/** Datei als Base64 (ohne „data:…,“ davor). */
const alsBase64 = (f: File) =>
  new Promise<string>((ok, nein) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => nein(r.error ?? new Error('Datei'));
    r.readAsDataURL(f);
  });
/** Erzeugte Datei als Adresse im Browser zum Ansehen und Herunterladen. */
const alsAdresse = (d: { typ: string; daten: string }) =>
  URL.createObjectURL(new Blob([Uint8Array.from(atob(d.daten), (c) => c.charCodeAt(0))], { type: d.typ }));

/** Was der Probelauf ergab: Zustand, Dauer und Speicher, Zeilen, Seitenhinweise, erzeugte Dateien. */
function Ergebnis({ e }: { e: ProbeAntwort }) {
  const adressen = useMemo(() => e.dateien.map(alsAdresse), [e]);
  useEffect(
    () => () => {
      for (const a of adressen) URL.revokeObjectURL(a);
    },
    [adressen],
  );
  const s = (Math.round(e.ms / 100) / 10).toLocaleString(gebietsschema());
  return (
    <section className="blatt stapel" aria-labelledby="probe-ergebnis" data-anker="pakete.ausprobieren.ergebnis">
      <h2 className="h3" id="probe-ergebnis">
        {t('pakete.probe.ergebnis')}
      </h2>
      <p>
        {e.ok ? <Etikett art="gut">{t('pakete.probe.ok')}</Etikett> : <Etikett art="schlecht">{t('pakete.probe.fehler')}</Etikett>}{' '}
        <span className="leise klein">{t('pakete.probe.messung', { sekunden: s, mb: e.speicherMB })}</span>
      </p>
      {e.gestempelt && <p className="leise klein">{t('pakete.probe.gestempelt')}</p>}
      {e.fehler && (
        <p className="fehlertext" role="alert">
          {e.fehler}
        </p>
      )}
      {e.zeilen.length > 0 && (
        <ul className="klein">
          {e.zeilen.map((z, i) => (
            <li key={i}>{z}</li>
          ))}
        </ul>
      )}
      {e.seiten.length > 0 && (
        <ul className="klein" aria-label={t('pakete.probe.seiten')}>
          {e.seiten.map((x, i) => (
            <li key={i}>
              <strong>{t('pakete.probe.seite', { seite: x.seite })}</strong> {x.text}
            </li>
          ))}
        </ul>
      )}
      {e.ok && !e.zeilen.length && !e.seiten.length && !e.dateien.length && !e.dateienZurueckgehalten && (
        <p className="leise">{t('pakete.probe.nichts')}</p>
      )}
      {!!e.dateienZurueckgehalten && (
        <p className="hinweis klein">{t('pakete.probe.zurueckgehalten', { anzahl: e.dateienZurueckgehalten })}</p>
      )}
      {e.dateien.length > 0 && (
        <ul className="klein">
          {e.dateien.map((d, i) => (
            <li key={i}>
              {d.name} ·{' '}
              <a className="verweis" href={adressen[i]} target="_blank" rel="noreferrer">
                {t('pakete.probe.ansehen')}
              </a>{' '}
              ·{' '}
              <a className="verweis" href={adressen[i]} download={d.name}>
                {t('pakete.probe.herunterladen')}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Vorhandenes Dokument wählen (#1313): erst die Mappe wie in einem Verweisfeld (alle Mappentypen der Suche, nur was die
 * Person lesen darf), dann eines ihrer Dokumente, dessen Dateiart das Paket nimmt.
 */
function VorhandenesDokument({ dateiarten, wert, setze }: { dateiarten: readonly string[]; wert: string; setze: (id: string) => void }) {
  const d = useDaten();
  const ziele = useMemo(() => d.typen.filter((x) => !x.system && inAllgemeinerSuche(x)), [d.typen]);
  const [mappe, setMappe] = useState('');
  const [bekannt, setBekannt] = useState<Bezuege>({});
  const [dokumente, setDokumente] = useState<Dokument[] | null>(null);
  useEffect(() => {
    setDokumente(null);
    if (!mappe) return;
    let aktuell = true;
    mappenApi
      .mappe(mappe)
      .then((m) => {
        if (!aktuell) return;
        const passend = m.dokumente.filter((x) => dateiartPasst(dateiarten, x.mime));
        setDokumente(passend);
        if (passend.length === 1) setze(passend[0].id);
      })
      .catch(() => aktuell && setDokumente([]));
    return () => {
      aktuell = false;
    };
  }, [mappe, dateiarten, setze]);
  if (!ziele.length) return null;
  return (
    <>
      <Feld beschriftung={t('pakete.probe.mappe')} hinweis={t('pakete.probe.mappe.hinweis')} id="probe-mappe">
        {(x) => (
          <MappenWahl
            id={x.id}
            ziel={ziele[0]}
            ziele={ziele}
            mehrfach={false}
            wert={mappe || undefined}
            bekannt={bekannt}
            ohneAnlegen
            platzhalter={t('pakete.probe.mappe.suchen')}
            merke={(id, y) => setBekannt((b) => ({ ...b, [id]: y }))}
            setze={(y) => {
              setMappe(typeof y === 'string' ? y : '');
              setze('');
            }}
          />
        )}
      </Feld>
      {mappe && dokumente && !dokumente.length && (
        <p className="leise klein">{t('pakete.probe.keine-passenden', { arten: dateiarten.join(', ') })}</p>
      )}
      {mappe && !!dokumente?.length && (
        <Feld beschriftung={t('pakete.probe.dokument')} id="probe-dokument">
          {(v) => (
            <select {...v} value={wert} onChange={(x) => setze(x.target.value)}>
              <option value="">{t('pakete.probe.dokument.waehlen')}</option>
              {dokumente.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
        </Feld>
      )}
    </>
  );
}

export function PaketAusprobieren({ inst, zuEinstellungen }: { inst: InstalliertesPaket; zuEinstellungen: () => void }) {
  const pr = inst.laeufer?.reiter?.ausprobieren;
  const [quelle, setQuelle] = useState<'datei' | 'vorhanden'>('datei');
  const [datei, setDatei] = useState<File | null>(null);
  const [dokument, setDokument] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  const [e, setE] = useState<ProbeAntwort | null>(null);
  const entwurf = paketEntwurf(inst.id);
  // Ungespeicherte Einstellungen bleiben hier offen: Wer den Reiter verlässt (außer zu den Einstellungen), wird gefragt.
  useUngespeichert(!!entwurf);
  if (!pr) return null;
  const passt = !datei || dateiartPasst(pr.dateiarten, datei.type);
  const bereit = quelle === 'datei' ? !!datei && passt : !!dokument;
  async function los() {
    if (!bereit) return;
    setLaeuft(true);
    setFehler('');
    setE(null);
    try {
      setE(
        await paketeApi.paketAusprobieren(
          inst.id,
          quelle === 'vorhanden'
            ? { dokument, werte: paketEntwurf(inst.id) }
            : {
                name: datei!.name,
                typ: datei!.type,
                daten: await alsBase64(datei!),
                werte: paketEntwurf(inst.id),
              },
        ),
      );
    } catch (x) {
      const ff = x instanceof ApiFehler ? (x.details as { felderFehler?: Record<string, string> } | undefined)?.felderFehler : undefined;
      setFehler(ff ? `${(x as Error).message} ${Object.values(ff).join(' ')}` : (x as Error).message);
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <div className="stapel">
      <section className="blatt stapel" aria-labelledby="probe-titel" data-anker="pakete.ausprobieren">
        <h2 className="h3" id="probe-titel">
          {t('pakete.probe.titel')}
        </h2>
        <p className="leise klein">{pr.hilfe ?? t('pakete.probe.text')}</p>
        <p className="klein">
          {entwurf ? (
            <>
              {t('pakete.probe.mit-entwurf')} <Knopf onClick={zuEinstellungen}>{t('pakete.probe.zu-einstellungen')}</Knopf>
            </>
          ) : inst.einstellungen ? (
            t('pakete.probe.mit-gespeicherten')
          ) : null}
        </p>
        <Umschalter
          wert={quelle}
          setze={(w) => {
            setQuelle(w);
            setE(null);
            setFehler('');
          }}
          beschriftung={t('pakete.probe.quelle')}
          anker="pakete.ausprobieren.quelle"
          schmalUntereinander
          wahlen={[
            { wert: 'datei', text: t('pakete.probe.quelle.datei') },
            { wert: 'vorhanden', text: t('pakete.probe.quelle.vorhanden') },
          ]}
        />
        {quelle === 'datei' ? (
          <Feld
            beschriftung={t('pakete.probe.datei')}
            hinweis={t('pakete.probe.datei.hinweis', { arten: pr.dateiarten.join(', ') })}
            fehler={passt ? undefined : t('pakete.probe.art-passt-nicht')}>
            {(v) => (
              <input
                {...v}
                type="file"
                accept={pr.dateiarten.join(',')}
                onChange={(x) => {
                  setDatei(x.target.files?.[0] ?? null);
                  setE(null);
                  setFehler('');
                }}
              />
            )}
          </Feld>
        ) : (
          <VorhandenesDokument
            dateiarten={pr.dateiarten}
            wert={dokument}
            setze={(id) => {
              setDokument(id);
              setE(null);
              setFehler('');
            }}
          />
        )}
        <div className="knoepfe">
          <Knopf art="haupt" gesperrt={!bereit} laeuft={laeuft} onClick={() => void los()}>
            {t('pakete.probe.los')}
          </Knopf>
        </div>
        <p className="leise klein">{t(quelle === 'datei' ? 'pakete.probe.verworfen' : 'pakete.probe.vorhanden.text')}</p>
        {fehler && (
          <div className="hinweis schlecht" role="alert">
            <p>{fehler}</p>
          </div>
        )}
      </section>
      {e && <Ergebnis e={e} />}
    </div>
  );
}
