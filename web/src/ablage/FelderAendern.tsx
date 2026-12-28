/**
 * Felder für mehrere Mappen auf einmal ändern (#1414): Feld wählen, neuer Wert (Eingabe wie das echte Feld), nur leere
 * füllen, überschreiben oder leeren. Die Vorschau zählt gesetzte und leere Felder, nennt Ausgelassene und die
 * Automatisierungen, die laufen werden; die Rückfrage vor dem Start fasst das zusammen. Der Lauf geht im Hintergrund
 * weiter, auch wenn das Fenster zu ist – am Ende kommt eine Benachrichtigung.
 */
import { useEffect, useState } from 'react';
import { feldLabel } from '../../../shared/src/beschriftung';
import { AENDER_MODI, type AenderModus, type AuslassEintrag, type MehrereAendernLauf } from '../../../shared/src/mehrere-aendern';
import type { Bezuege } from '../api/mappen';
import { mehrereAendernApi, type MehrereAendernVorschau } from '../api/mehrere-aendern';
import { Feld, FeldGruppe, Knopf, Knopfleiste } from '../bausteine';
import { Link } from '../ort';
import { gebietsschema } from '../../../shared/src/sprache';
import { rueckfrage } from '../rueckfrage';
import { titelOder } from '../seiten';
import { t, tn } from '../sprache';
import { ausRoh, type Roh } from '../werte';
import { FeldEingabe } from './mappe-formular/FeldEingabe';

const zahl = (n: number) => n.toLocaleString(gebietsschema());
const uhrzeit = (iso: string) =>
  new Date(iso).toLocaleString(gebietsschema(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Darf die Person „Felder ändern …“? Einmal je Seite gefragt. */
export function useDarfMehrereAendern(): boolean {
  const [darf, setDarf] = useState(false);
  useEffect(() => {
    let ab = false;
    void mehrereAendernApi.darf().then((x) => !ab && setDarf(x));
    return () => {
      ab = true;
    };
  }, []);
  return darf;
}

/** Eine nicht geänderte Mappe mit Grund; „zwischendurch“ mit Uhrzeit, „nicht übernommen“ mit Weg zur Automatisierung. */
function Grund({ e }: { e: AuslassEintrag }) {
  return (
    <li>
      <Link to={`/ablage/suche/${e.id}`} className="verweis">
        {titelOder(e.titel)}
      </Link>
      : {e.text}
      {e.zeit ? ` (${uhrzeit(e.zeit)})` : ''}
      {e.automatisierung && (
        <>
          {' '}
          <Link to={`/werkbank/automatisierungen/${e.automatisierung}`} className="verweis">
            {t('ablage.felderaendern.verlauf')}
          </Link>
        </>
      )}
    </li>
  );
}

/** Stand und Ergebnis eines Laufs; „Trotzdem überschreiben“ für die zwischendurch geänderten. */
function LaufStand({ lauf, nochmal }: { lauf: MehrereAendernLauf; nochmal(ids: string[]): void }) {
  const zwischendurch = lauf.liste.filter((e) => e.grund === 'zwischendurch').map((e) => e.id);
  if (lauf.zustand === 'laeuft')
    return (
      <>
        <p role="status">{t('ablage.felderaendern.laeuft', { erledigt: zahl(lauf.erledigt), gesamt: zahl(lauf.gesamt) })}</p>
        <progress max={lauf.gesamt} value={lauf.erledigt} />
        <p className="leise klein">{t('ablage.felderaendern.hintergrund')}</p>
      </>
    );
  return (
    <>
      <p role="status">
        {t(`ablage.felderaendern.ende.${lauf.zustand as Exclude<typeof lauf.zustand, 'laeuft'>}`)}{' '}
        {t('ablage.felderaendern.ergebnis', {
          geaendert: zahl(lauf.geaendert),
          nicht: zahl(lauf.nichtUebernommen),
          ausgelassen: zahl(lauf.ausgelassen),
        })}
      </p>
      {lauf.liste.length > 0 && (
        <details>
          <summary>{t('ablage.felderaendern.nicht-geaendert', { anzahl: lauf.nichtUebernommen + lauf.ausgelassen })}</summary>
          <ul className="klein">
            {lauf.liste.map((e) => (
              <Grund key={e.id} e={e} />
            ))}
          </ul>
        </details>
      )}
      {zwischendurch.length > 0 && (
        <p>
          <Knopf onClick={() => nochmal(zwischendurch)}>{t('ablage.felderaendern.trotzdem', { anzahl: zwischendurch.length })}</Knopf>
        </p>
      )}
    </>
  );
}

/** Zählung, Ausgelassene und Automatisierungen der Vorschau. */
function Zaehlung({ v, modus }: { v: NonNullable<MehrereAendernVorschau['feld']>; modus: AenderModus }) {
  return (
    <div className="klein">
      <p>{t('ablage.felderaendern.zaehlung', { gesetzt: zahl(v.gesetzt), leer: zahl(v.leer) })}</p>
      <p>
        <strong>{t('ablage.felderaendern.werden-geaendert', { anzahl: v.aendern, zahl: zahl(v.aendern) })}</strong>
        {v.ausgelassen > 0 && ` ${t(`ablage.felderaendern.ausgelassen.${modus}`, { zahl: zahl(v.ausgelassen) })}`}
      </p>
      {v.liste.length > 0 && (
        <details>
          <summary>{t('ablage.felderaendern.ausgelassen-liste')}</summary>
          <ul>
            {v.liste.map((e) => (
              <Grund key={e.id} e={e} />
            ))}
          </ul>
        </details>
      )}
      {v.automatisierungen.length > 0 && (
        <div className="hinweis">
          <p>{t('ablage.felderaendern.automatisierungen', { anzahl: v.automatisierungen.length })}</p>
          <ul>
            {v.automatisierungen.map((a) => (
              <li key={a.id}>
                {a.name}
                {a.aussen && <strong> {t('ablage.felderaendern.nach-aussen')}</strong>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Die Zählung gilt für die Art der Änderung, mit der sie geholt wurde – nicht für einen Klick, der noch unterwegs ist. */
type Vorschau = MehrereAendernVorschau & { modus: AenderModus };

/** Feld, Art der Änderung, neuer Wert und die Zählung dazu. */
function FeldWahl({
  v,
  feld,
  setFeld,
  modus,
  setModus,
  roh,
  setRoh,
}: {
  v: Vorschau;
  feld: string;
  setFeld(f: string): void;
  modus: AenderModus;
  setModus(m: AenderModus): void;
  roh: Roh | undefined;
  setRoh(r: Roh | undefined): void;
}) {
  const [bekannt, setBekannt] = useState<Bezuege>({});
  const def = v.felder.find((f) => f.key === feld)?.feld;
  return (
    <>
      <Feld beschriftung={t('ablage.felderaendern.feld')}>
        <select
          value={feld}
          onChange={(e) => {
            setFeld(e.target.value);
            setRoh(undefined);
          }}>
          <option value="">{t('ablage.felderaendern.feld-waehlen')}</option>
          {v.felder.map((f) => (
            <option key={f.key} value={f.key}>
              {feldLabel(f.feld)}
            </option>
          ))}
        </select>
      </Feld>
      {def && (
        <>
          <FeldGruppe beschriftung={t('ablage.felderaendern.wie')} className="wahl">
            {AENDER_MODI.map((m) => (
              <label key={m} className="haken">
                <input type="radio" name="modus" checked={modus === m} onChange={() => setModus(m)} />
                <span>{t(`ablage.felderaendern.modus.${m}`)}</span>
              </label>
            ))}
          </FeldGruppe>
          {modus !== 'leeren' && (
            <FeldEingabe
              feld={{ ...def, pflicht: false }}
              roh={roh}
              setze={setRoh}
              bekannt={bekannt}
              merke={(id, b) => setBekannt((x) => ({ ...x, [id]: b }))}
              neuesFormular={() => null}
            />
          )}
          {v.feld && <Zaehlung v={v.feld} modus={v.modus} />}
        </>
      )}
    </>
  );
}

const ergebnisText = (lauf: MehrereAendernLauf | null) =>
  lauf && lauf.zustand !== 'laeuft'
    ? t('ablage.felderaendern.ergebnis', {
        geaendert: zahl(lauf.geaendert),
        nicht: zahl(lauf.nichtUebernommen),
        ausgelassen: zahl(lauf.ausgelassen),
      })
    : undefined;

export function FelderAendern({ ids: start, fertig }: { ids: string[]; fertig(meldung?: string): void }) {
  const [ids, setIds] = useState(start);
  const [v, setV] = useState<Vorschau | null>(null);
  const [feld, setFeld] = useState('');
  const [modus, setModus] = useState<AenderModus>('ueberschreiben');
  const [roh, setRoh] = useState<Roh>();
  const [lauf, setLauf] = useState<MehrereAendernLauf | null>(null);
  const [fehler, setFehler] = useState<string>();
  const def = v?.felder.find((f) => f.key === feld)?.feld;
  const wert = def && modus !== 'leeren' ? ausRoh(def, roh) : null;
  const wertText = JSON.stringify(wert);

  // Vorschau: erst die Felder, mit gewähltem Feld die Zählung (kurz verzögert, solange getippt wird).
  useEffect(() => {
    let ab = false;
    const uhr = setTimeout(
      () =>
        void mehrereAendernApi.vorschau({ ids, ...(feld ? { feld, modus, wert } : {}) }).then(
          (x) => !ab && setV({ ...x, modus }),
          (x: unknown) => !ab && setFehler((x as Error).message),
        ),
      feld ? 300 : 0,
    );
    return () => {
      ab = true;
      clearTimeout(uhr);
    };
  }, [ids.join(','), feld, modus, wertText]); // eslint-disable-line react-hooks/exhaustive-deps -- Auswahl und Wert als Text verglichen

  // Stand des Laufs jede Sekunde, bis er fertig ist.
  const laeuft = lauf?.zustand === 'laeuft';
  useEffect(() => {
    if (!laeuft || !lauf) return;
    const uhr = setInterval(() => void mehrereAendernApi.stand(lauf.id).then(setLauf, () => undefined), 1000);
    return () => clearInterval(uhr);
  }, [laeuft, lauf?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- nur Start und Ende des Laufs zählen

  async function starten() {
    if (!def || !v?.feld) return;
    const autos = v.feld.automatisierungen;
    const ok = await rueckfrage({
      titel: t('ablage.felderaendern.frage', { feld: feldLabel(def) }),
      text: [
        t('ablage.felderaendern.werden-geaendert', { anzahl: v.feld.aendern, zahl: zahl(v.feld.aendern) }),
        v.feld.ausgelassen ? t(`ablage.felderaendern.ausgelassen.${modus}`, { zahl: zahl(v.feld.ausgelassen) }) : '',
        autos.length
          ? t('ablage.felderaendern.frage-automatisierungen', {
              namen: autos.map((a) => `„${a.name}“${a.aussen ? ` (${t('ablage.felderaendern.nach-aussen')})` : ''}`).join(', '),
            })
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      ja: t('ablage.felderaendern.ja'),
    });
    if (!ok) return;
    try {
      setFehler(undefined);
      setLauf(await mehrereAendernApi.starte({ ids, feld, modus, wert }));
    } catch (x) {
      setFehler((x as Error).message);
    }
  }

  const schliessen = () => fertig(ergebnisText(lauf));

  return (
    <section
      className="exportdialog blatt"
      role="dialog"
      aria-label={t('ablage.felderaendern.titel', { anzahl: ids.length, zahl: zahl(ids.length) })}>
      <div className="blattkopf zeile-zwischen">
        <h2 className="h3">{tn('ablage.felderaendern.titel', { anzahl: ids.length, zahl: zahl(ids.length) })}</h2>
        <Knopf onClick={schliessen}>{t('ablage.felderaendern.schliessen')}</Knopf>
      </div>
      {fehler && <p className="fehlertext">{fehler}</p>}
      {lauf ? (
        <>
          <LaufStand
            lauf={lauf}
            nochmal={(x) => {
              setIds(x);
              setLauf(null);
              setModus('ueberschreiben');
            }}
          />
          {laeuft && (
            <Knopf onClick={() => void mehrereAendernApi.abbrechen(lauf.id).catch((x: unknown) => setFehler((x as Error).message))}>
              {t('ablage.felderaendern.abbrechen')}
            </Knopf>
          )}
        </>
      ) : !v ? (
        <p className="leise klein">{t('ablage.felderaendern.lade')}</p>
      ) : !v.felder.length ? (
        <p>{t('ablage.felderaendern.keine-felder')}</p>
      ) : (
        <>
          <p className="leise klein">{t('ablage.felderaendern.erklaerung')}</p>
          <FeldWahl v={v} feld={feld} setFeld={setFeld} modus={modus} setModus={setModus} roh={roh} setRoh={setRoh} />
          <Knopfleiste>
            <Knopf onClick={schliessen}>{t('ablage.felderaendern.abbrechen-dialog')}</Knopf>
            <Knopf
              art="haupt"
              gesperrt={!v.feld?.aendern ? t('ablage.felderaendern.nichts-zu-tun') : undefined}
              onClick={() => void starten()}>
              {v.feld
                ? t('ablage.felderaendern.aendern', { anzahl: v.feld.aendern, zahl: zahl(v.feld.aendern) })
                : t('ablage.felderaendern.aendern-ohne-feld')}
            </Knopf>
          </Knopfleiste>
        </>
      )}
    </section>
  );
}
