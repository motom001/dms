import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { betriebApi, type OrdnerStand, type Schwelle, type SpeicherplatzEinstellung, type SpeicherplatzStand } from '../api/betrieb';
import { Link } from '../ort';
import { useEntwurf } from '../Speicherleiste';
import { Sammelleiste, useSammelleiste, useTeilMelden, type Melde } from './sammelleiste';
import { WARTUNG_GEAENDERT } from '../wartung';
import { einDatentraeger } from '../../../shared/src/werkbankansicht';
import { GrossePdfsVerkleinern } from './Verkleinern';
import { t, tn } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { Kopf } from './Kopf';
import { useKonto } from '../konto-kontext';
import { useWerkbankSchmal } from './rahmen/schmal';
import { Etikett, etikettArt, Feld, Knopf } from '../bausteine';

/**
 * Werkbank → Wartung und Fehlersuche → Systemzustand (#408, früher Einstellungen → Speicherplatz, #116):
 * oben Warnschwelle und Grenze, darunter belegt/frei je fester Ordner (#115). An der Grenze startet
 * der Wartungsmodus von selbst; beenden muss ihn ein Administrator. Darunter die Auslastung (#409, `Auslastung.tsx`),
 * unten große PDFs verkleinern (#393; „Neue PDFs automatisch verkleinern“ seit #1570 bei „PDF bearbeiten“).
 */

const GB = 1024 ** 3;
export const platz = (b: number) =>
  b < GB ? `${Math.round(b / 1024 ** 2).toLocaleString(gebietsschema())} MB` : `${(b / GB).toFixed(1).replace('.', ',')} GB`;
const schwelleText = (s: Schwelle) => `${String(s.wert).replace('.', ',')} ${s.einheit === 'prozent' ? '%' : 'GB'}`;
const ORDNERNAME: Record<string, string> = {
  dateien: t('werkbank.speicherplatz.dateien'),
  geheim: t('werkbank.speicherplatz.schluessel'),
  sicherung: t('werkbank.speicherplatz.sicherungen'),
};
/** Ein Teil der Seite mit Schlüssel, damit die Reihenfolge am Handy wechseln kann, ohne ihn neu anzulegen (#1291). */
type Teil = [string, ReactNode];
const ZUSTAND = {
  ok: { text: t('werkbank.speicherplatz.ausreichend'), art: 'gut' },
  warnung: { text: t('werkbank.speicherplatz.knapp'), art: 'warn' },
  grenze: { text: t('werkbank.speicherplatz.grenze-erreicht'), art: 'schlecht' },
} as const;

export function useSpeicherplatz(offen: boolean) {
  const [stand, setStand] = useState<SpeicherplatzStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setStand(await betriebApi.speicherplatz());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (!offen) return;
    void laden();
    const timer = setInterval(() => void laden(), 30_000);
    return () => clearInterval(timer);
  }, [offen, laden]);
  return { stand, fehler, laden, setStand };
}
export type SpeicherplatzZustand = ReturnType<typeof useSpeicherplatz>;

/** Gleicher Datenträger: nur einmal mit Balken, die anderen verweisen darauf. */
function datentraeger(o: OrdnerStand[]) {
  const erster = new Map<string, OrdnerStand>();
  for (const x of o) if (x.geraet && !erster.has(x.geraet)) erster.set(x.geraet, x);
  return (x: OrdnerStand) => (x.geraet ? erster.get(x.geraet) : undefined);
}

/** Belegt/frei mit Warnschwelle und Grenze. */
function Balken({ o }: { o: OrdnerStand }) {
  if (o.gesamt === null || o.frei === null) return <p className="leise klein">{t('werkbank.speicherplatz.nicht-messbar-ordner-fehlt')}</p>;
  const anteil = o.belegt !== null ? Math.min(100, (o.belegt / o.gesamt) * 100) : 0;
  return (
    <>
      <div className="platzbalken" role="img" aria-label={t('werkbank.speicherplatz.prozent-belegt', { round: Math.round(anteil) })}>
        <span className={o.zustand ?? ''} style={{ width: `${anteil}%` }} />
        {o.warnBytes != null && (
          <i
            className="marke warn"
            style={{ left: `${100 - (o.warnBytes / o.gesamt) * 100}%` }}
            title={t('werkbank.speicherplatz.warnschwelle')}
          />
        )}
        {o.grenzBytes != null && (
          <i
            className="marke grenze"
            style={{ left: `${100 - (o.grenzBytes / o.gesamt) * 100}%` }}
            title={t('werkbank.speicherplatz.grenze')}
          />
        )}
      </div>
      <p className="leise klein">
        {tn('werkbank.speicherplatz.belegt-von', {
          platz: platz(o.belegt ?? 0),
          b: <strong>{t('werkbank.speicherplatz.frei', { platz: platz(o.frei) })}</strong>,
          platz2: platz(o.gesamt),
        })}
      </p>
    </>
  );
}

function SchwelleFeld({ name, wert, aendern, hilfe }: { name: string; wert: Schwelle; aendern: (s: Schwelle) => void; hilfe: string }) {
  return (
    <Feld beschriftung={name} hinweis={hilfe}>
      {(v) => (
        <span className="schwellenfeld">
          <input
            {...v}
            type="number"
            min={0}
            step={0.5}
            max={wert.einheit === 'prozent' ? 90 : 100000}
            value={wert.wert}
            onChange={(e) => aendern({ ...wert, wert: Number(e.target.value) })}
          />
          <select
            value={wert.einheit}
            onChange={(e) => aendern({ ...wert, einheit: e.target.value as Schwelle['einheit'] })}
            aria-label={t('werkbank.speicherplatz.einheit', { name })}>
            <option value="prozent">{t('werkbank.speicherplatz.frei-2')}</option>
            <option value="gb">{t('werkbank.speicherplatz.gb-frei')}</option>
          </select>
        </span>
      )}
    </Feld>
  );
}

export function SpeicherplatzPanel({
  z,
  nachAenderung,
  hinweise,
  auslastung,
  unten,
}: {
  z: SpeicherplatzZustand;
  nachAenderung?: () => void;
  hinweise?: ReactNode;
  auslastung?: ReactNode;
  /** Weitere Abschnitte unten; `melde` meldet einen Editor bei der einen Speicherleiste der Seite an (#1290). */
  unten?: (melde: Melde) => ReactNode;
}) {
  const s = z.stand;
  const { schutzart } = useKonto();
  const [e, setE] = useState<SpeicherplatzEinstellung | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => {
    if (s && !e) setE(s.einstellung);
  }, [s, e]);
  const zuruecksetzen = () => {
    if (s) setE(s.einstellung);
    setMeldung(undefined);
  };
  const ent = useEntwurf(s?.einstellung ?? null, e, { aus: !s || !e, zuruecksetzen });
  // Eine Speicherleiste für die ganze Seite (#1290): Schwellen und KI-Kosten melden sich an.
  const { teile, melde } = useSammelleiste();
  const schmal = useWerkbankSchmal();
  useTeilMelden(melde, 'schwellen', { geaendert: ent.geaendert, sendet: laeuft, speichern: () => speichern(), zuruecksetzen });
  if (!s || !e) return <p className="leise">{z.fehler ?? t('werkbank.speicherplatz.lade')}</p>;

  async function speichern() {
    setLaeuft(true);
    setMeldung(undefined);
    try {
      const neu = await betriebApi.speicherplatzSetzen(e!);
      z.setStand(neu);
      setE(neu.einstellung);
      setMeldung({ art: 'gut', text: t('werkbank.speicherplatz.gespeichert-und-neu-gemessen') });
      nachAenderung?.();
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setLaeuft(false);
    }
  }
  async function wartungBeenden() {
    setLaeuft(true);
    setMeldung(undefined);
    try {
      await betriebApi.wartungAus();
      dispatchEvent(new Event(WARTUNG_GEAENDERT));
      await z.laden();
      nachAenderung?.();
      setMeldung({ art: 'gut', text: t('werkbank.speicherplatz.wartungsmodus-beendet-alle-koennen') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setLaeuft(false);
    }
  }
  const minFrei = Math.min(...s.ordner.map((o) => o.frei ?? Infinity));

  const schwellenTeil: Teil = [
    'schwellen',
    <form
      className="blatt"
      id="schwellen"
      onSubmit={(ev) => {
        ev.preventDefault();
        void speichern();
      }}
      onKeyDown={ent.tasten}>
      <h2 className="h3">{t('werkbank.speicherplatz.schwellen-fuer-den-speicherplatz')}</h2>
      <div className="raster">
        <SchwelleFeld
          name={t('werkbank.speicherplatz.warnschwelle')}
          hilfe={t('werkbank.speicherplatz.hinweis-und-mail')}
          wert={e.warnung}
          aendern={(w) => setE({ ...e, warnung: w })}
        />
        <SchwelleFeld
          name={t('werkbank.speicherplatz.grenze')}
          hilfe={t('werkbank.speicherplatz.hochladen-gesperrt-wartungsmodus')}
          wert={e.grenze}
          aendern={(g) => setE({ ...e, grenze: g })}
        />
      </div>
      <p className="leise klein">{t('werkbank.speicherplatz.gilt-fuer-jeden-ordner')}</p>
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
    </form>,
  ];
  const auslastungTeil: Teil = ['auslastung', auslastung];
  const ordnerTeil: Teil = ['ordner', <OrdnerBlatt s={s} neuMessen={() => void z.laden()} />];

  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.speicherplatz.systemzustand')} ueber={t('werkbank.speicherplatz.werkbank')} hilfe="werkbank.speicherplatz">
        <p className="leise">
          {tn('werkbank.speicherplatz.wie-es-dem-server', {
            b: <strong>{t('werkbank.speicherplatz.speicherplatz')}</strong>,
            b2: <strong>{t('werkbank.speicherplatz.warnschwelle')}</strong>,
            b3: <strong>{t('werkbank.speicherplatz.grenze')}</strong>,
          })}
        </p>
      </Kopf>

      {/* Passwort abgeschaltet (#1964): dauerhaft oben im Systemzustand, solange kein Passwort gilt. */}
      {schutzart === 'ohne' && (
        <div className="hinweis warn">
          <p>
            <strong>{t('profil.anmeldung.ohne.titel')}</strong> {t('profil.anmeldung.abschalten.warnung')}{' '}
            <Link to="/profil/konto/anmeldung" className="verweis">
              {t('profil.anmeldung.einschalten.knopf')}
            </Link>
          </p>
        </div>
      )}

      {s.zustand === 'grenze' && (
        <div className="hinweis schlecht">
          <p>
            {tn('werkbank.speicherplatz.hochladen-ist-gesperrt-schaffe', {
              b: <strong>{t('werkbank.speicherplatz.speicherplatzlimit-erreicht')}</strong>,
              link: (
                <Link to="/werkbank/sicherung" className="verweis">
                  {t('werkbank.speicherplatz.sicherungen')}
                </Link>
              ),
              link2: (
                <Link to="/werkbank/papierkorb" className="verweis">
                  {t('werkbank.speicherplatz.papierkorb')}
                </Link>
              ),
              link3: (
                <a href="#verkleinern" className="verweis">
                  {t('werkbank.speicherplatz.grosse-pdfs-verkleinern')}
                </a>
              ),
              link4: (
                <Link to="/werkbank/wartung#wartungsmodus" className="verweis">
                  {t('werkbank.speicherplatz.wartungsmodus')}
                </Link>
              ),
            })}
          </p>
        </div>
      )}
      {s.zustand === 'warnung' && (
        <div className="hinweis warn">
          <p>
            {tn('werkbank.speicherplatz.noch-arbeiten-alle-normal', {
              b: <strong>{t('werkbank.speicherplatz.der-speicherplatz-wird-knapp')}</strong>,
              schwelleText: schwelleText(s.einstellung.grenze),
            })}
          </p>
        </div>
      )}
      {s.wartungBeenden && (
        <div className="hinweis gut hinweiszeile">
          <p>
            {tn('werkbank.speicherplatz.der-wartungsmodus-wegen-des', {
              b: (
                <strong>
                  {t('werkbank.speicherplatz.wieder-frei', {
                    wert: Number.isFinite(minFrei) ? platz(minFrei) : t('werkbank.speicherplatz.genug-platz'),
                  })}
                </strong>
              ),
            })}
          </p>
          <Knopf art="haupt" groesse="klein" gesperrt={laeuft} onClick={wartungBeenden}>
            {t('werkbank.speicherplatz.wartung-beenden')}
          </Knopf>
        </div>
      )}

      {/* Weitere Hinweise oben (#1189: fehlende eingebaute Werkzeuge). */}
      {hinweise}
      {z.fehler && (
        <div className="hinweis schlecht">
          <p>{z.fehler}</p>
        </div>
      )}
      {/* Auslastung (#409): am Rechner unter den Schwellen, über den Ordnern. Am Handy (#1291) zuerst der Stand – Auslastung
          und Ordner –, die Einstellungen danach; mit Schlüsseln, damit beim Drehen nichts neu anfängt. */}
      {(schmal ? [auslastungTeil, ordnerTeil, schwellenTeil] : [schwellenTeil, auslastungTeil, ordnerTeil]).map(([k, x]) => (
        <Fragment key={k}>{x}</Fragment>
      ))}
      {/* PDF verkleinern (#393): Platz schaffen bei großen Scans. „Neue PDFs automatisch verkleinern“ ist eine Einstellung
          von „PDF bearbeiten“ und steht seit #1570 dort (Pakete → Von Ablago mitgeliefert; von #1190 bis #1570 hier). */}
      <GrossePdfsVerkleinern />
      {unten?.(melde)}
      <Sammelleiste teile={teile} gegenstand={t('werkbank.speicherplatz.einstellungen')} />
    </div>
  );
}

/** Speicherplatz je fester Ordner (#115): belegt/frei, gleicher Datenträger nur einmal mit Balken. */
function OrdnerBlatt({ s, neuMessen }: { s: SpeicherplatzStand; neuMessen: () => void }) {
  const gleicherTraeger = datentraeger(s.ordner);
  const ein = einDatentraeger(s.ordner);
  return (
    <section className="blatt" id="ordner">
      <h2 className="h3">{t('werkbank.speicherplatz.ordner')}</h2>
      <p className="leise klein">{t('werkbank.speicherplatz.die-ordner-im-container')}</p>
      {ein ? (
        <div className="ordnerzeile">
          <div className="zeile-zwischen">
            <strong>
              {t('werkbank.speicherplatz.ein-datentraeger-fuer')}{' '}
              {s.ordner
                .map((o) => ORDNERNAME[o.art] ?? o.pfad)
                .join(', ')
                .replace(/, ([^,]*)$/, ' und $1')}
            </strong>
            {s.ordner[0].zustand && (
              <Etikett art={etikettArt(ZUSTAND[s.ordner[0].zustand].art)}>{ZUSTAND[s.ordner[0].zustand].text}</Etikett>
            )}
          </div>
          <Balken o={s.ordner[0]} />
          <ul className="stapel klein">
            {s.ordner.map((o) => (
              <li key={o.art} id={`ordner-${o.art}`}>
                <span className="mono">{o.pfad}</span> <span className="leise">{o.text}</span>
                {o.volume === false && <span className="fehlertext"> {t('werkbank.speicherplatz.kein-eigenes-volume-geht')}</span>}
              </li>
            ))}
          </ul>
          {s.ordner.some((o) => o.art === 'sicherung') && (
            <div className="hinweis info">
              <p>
                {tn('werkbank.speicherplatz.faellt-sie-aus-sind', {
                  b: <strong>{t('werkbank.speicherplatz.die-sicherungen-liegen-auf')}</strong>,
                })}
              </p>
            </div>
          )}
        </div>
      ) : (
        s.ordner.map((o) => {
          const wie = gleicherTraeger(o);
          return (
            <div key={o.art} id={`ordner-${o.art}`} className="ordnerzeile">
              <div className="zeile-zwischen">
                <span>
                  <span className="mono">{o.pfad}</span> <span className="leise klein">{o.text}</span>
                </span>
                {o.zustand && <Etikett art={etikettArt(ZUSTAND[o.zustand].art)}>{ZUSTAND[o.zustand].text}</Etikett>}
              </div>
              <Balken o={o} />
              {o.gesamt !== null && o.frei !== null && (
                <p className="leise klein">
                  {wie && wie.art !== o.art ? t('werkbank.speicherplatz.gleicher-datentraeger-wie', { pfad: wie.pfad }) : ''}
                  {o.volume === false
                    ? t('werkbank.speicherplatz.kein-eigenes-volume-geht-2', { wert: wie && wie.art !== o.art ? ' · ' : '' })
                    : ''}
                </p>
              )}
            </div>
          );
        })
      )}
      {s.vorschau && s.vorschau.anzahl > 0 && (
        <p className="leise klein">
          {t('werkbank.speicherplatz.davon-vorschaubilder-mit-sie', {
            zahl: s.vorschau.anzahl.toLocaleString(gebietsschema()),
            platz: platz(s.vorschau.bytes),
          })}
        </p>
      )}
      <div className="zeile-zwischen">
        <p className="leise klein">
          {t('werkbank.speicherplatz.gemessen-uhr', {
            uhrzeit: new Date(s.gemessen).toLocaleTimeString(gebietsschema(), { timeStyle: 'short' }),
          })}
        </p>
        <Knopf groesse="klein" onClick={neuMessen}>
          {t('werkbank.speicherplatz.neu-messen')}
        </Knopf>
      </div>
    </section>
  );
}
