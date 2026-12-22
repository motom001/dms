import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Bereich, Feld, HakenFeld, Knopf, Schalter, useBereiche, type BereichListe, type Klappe, type KnopfErgebnis } from '../bausteine';
import type { EingangWarnung } from '../api/betrieb';
import { eingaengeApi, type EingangEinstellung, type EingangKnoten, type EingangStand, type EingangUeberblick } from '../api/eingaenge';
import { Link } from '../ort';
import { Symbol } from '../Symbol';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { t, tn } from '../sprache';
import { ROLLENKENNUNG_MAX } from '../../../shared/src/rollen';
import { gebietsschema } from '../../../shared/src/sprache';
import { Kopf } from './Kopf';
import { useAbStufe } from './stufe';

/**
 * Werkbank → Eingangsordner (#195): Ein/Aus, Prüfabstand, was nach dem Übernehmen geschieht,
 * zuletzt übernommene Dateien und Fehler. Nur sichtbar, wenn /eingang eingebunden ist.
 * Gegliedert wie die übrigen Seiten (#2307): Grunddaten, Verhalten, Überwachung, Stand mit „Jetzt prüfen“.
 * Seit #915: Ordner je Person (nur die vollständige E-Mail-Adresse setzt „Für“) und Überwachung mit Baum je Ordner.
 */

const zeit = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'short', timeStyle: 'medium' });
const tag = (iso: string) => new Date(iso).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' });
export const groesse = (b: number) =>
  b < 1024 ** 2
    ? `${Math.max(1, Math.round(b / 1024)).toLocaleString(gebietsschema())} KB`
    : b < 1024 ** 3
      ? `${Math.round(b / 1024 ** 2).toLocaleString(gebietsschema())} MB`
      : `${(b / 1024 ** 3).toLocaleString(gebietsschema(), { maximumFractionDigits: 1 })} GB`;

/** Baum der Überwachung als Zeilen mit Einrückung. */
function zeilen(k: EingangKnoten, tiefe = 0, aus: Array<{ k: EingangKnoten; tiefe: number }> = []) {
  aus.push({ k, tiefe });
  for (const c of k.kinder) zeilen(c, tiefe + 1, aus);
  return aus;
}

/**
 * Überwachung (#915): je Ordner Anzahl der Dateien, Speicherbedarf und älteste Datei; die Ursache jeder Warnung ist
 * hervorgehoben (zu alt: das Datum; zu groß bzw. zu viele: die Ordner, die mindestens ein Viertel ausmachen;
 * fehler/: die Zeile; zu tief: die Zahl der Dateien, die liegen bleiben).
 */
function Baum({ u, w, e }: { u: EingangUeberblick; w: EingangWarnung[]; e: EingangEinstellung }) {
  const grenzeAlt = Date.now() - (e.warnTage ?? 180) * 86_400_000;
  const z = zeilen(u.baum);
  // Rollt die Tabelle waagerecht, erreicht man sie mit der Tastatur (#1290, axe scrollable-region-focusable).
  return (
    <div className="tabellenrahmen" tabIndex={0} role="region" aria-label={t('werkbank.eingangsordner.baum.beschriftung')}>
      <table className="tabelle klein eo-baum">
        <thead>
          <tr>
            <th>{t('werkbank.eingangsordner.baum.ordner')}</th>
            <th>{t('werkbank.eingangsordner.baum.dateien')}</th>
            <th>{t('werkbank.eingangsordner.baum.groesse')}</th>
            <th>{t('werkbank.eingangsordner.baum.aelteste')}</th>
          </tr>
        </thead>
        <tbody>
          {z.map(({ k, tiefe }) => {
            const fehlerZeile = w.includes('fehler') && /^fehler(\/|$)/i.test(k.pfad) && k.dateien > 0;
            const alt = w.includes('alt') && !!k.aeltester && Date.parse(k.aeltester) < grenzeAlt;
            const viel = w.includes('anzahl') && k.dateien * 4 >= u.dateien;
            const gross = w.includes('groesse') && k.bytes * 4 >= u.bytes;
            return (
              <tr key={k.pfad || '/'} className={fehlerZeile ? 'eo-hervor' : undefined}>
                <td style={{ paddingLeft: `${8 + tiefe * 16}px` }}>
                  <code>{k.pfad ? `${k.name}/` : 'eingang/'}</code>
                  {k.zuTief > 0 && (
                    <span className="eo-hervor-text klein"> {t('werkbank.eingangsordner.baum.zu-tief', { anzahl: k.zuTief })}</span>
                  )}
                </td>
                <td className={viel ? 'eo-hervor-text' : undefined}>{k.dateien.toLocaleString(gebietsschema())}</td>
                <td className={gross ? 'eo-hervor-text' : undefined}>{k.dateien ? groesse(k.bytes) : '–'}</td>
                <td className={alt ? 'eo-hervor-text' : undefined}>{k.aeltester ? tag(k.aeltester) : '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function useEingangsordner(offen: boolean) {
  const [stand, setStand] = useState<EingangStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setStand(await eingaengeApi.eingangsordner());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);
  useEffect(() => {
    if (!offen) return;
    const timer = setInterval(() => void laden(), 10_000);
    return () => clearInterval(timer);
  }, [offen, laden]);
  return { stand, fehler, laden, setStand };
}
export type EingangZustand = ReturnType<typeof useEingangsordner>;

export function EingangsordnerPanel({ z }: { z: EingangZustand }) {
  const s = z.stand;
  if (!s) return <p className="leise">{z.fehler ?? t('werkbank.eingangsordner.lade')}</p>;
  if (!s.vorhanden || !s.einstellung)
    return (
      <div className="einspaltig">
        <Kopf
          titel={t('werkbank.eingangsordner.eingangsordner')}
          ueber={t('werkbank.eingangsordner.werkbank')}
          hilfe="werkbank.eingangsordner">
          <p className="leise">{tn('werkbank.eingangsordner.es-ist-kein-eingangsordner', { code: <code>{'/eingang'}</code> })}</p>
        </Kopf>
      </div>
    );
  return <Seite z={z} s={s} gespeichert={s.einstellung} />;
}

const kennungenVon = (s: EingangStand): Record<string, string> => Object.fromEntries((s.rollen ?? []).map((r) => [r.id, r.kennung]));

type OrdnerBereich = 'grunddaten' | 'verhalten' | 'ueberwachung' | 'stand';
const ordnerBereiche = (): BereichListe<OrdnerBereich> => [
  ['grunddaten', t('werkbank.eingangsordner.grunddaten')],
  ['verhalten', t('werkbank.eingangsordner.verhalten')],
  ['ueberwachung', t('werkbank.eingangsordner.ueberwachung')],
  ['stand', t('werkbank.eingangsordner.stand')],
];

function Seite({ z, s, gespeichert }: { z: EingangZustand; s: Stand; gespeichert: EingangEinstellung }) {
  const [e, setE] = useState(gespeichert);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [sendet, setSendet] = useState(false);
  // Ordnername je Rolle (#2245): gehört zur Rolle, wird aber hier mit gespeichert.
  const [kennungen, setKennungen] = useState(kennungenVon(s));
  const ent = useEntwurf(
    { e: gespeichert, kennungen: kennungenVon(s) },
    { e, kennungen },
    {
      zuruecksetzen: () => {
        setE(gespeichert);
        setKennungen(kennungenVon(s));
        setMeldung(undefined);
      },
    },
  );
  // Die Übersicht springt zu „Ordner je Person“ (#1187); „Zuletzt übernommen“ behält seinen Anker.
  const b = useBereiche(ordnerBereiche(), 'eingangsordner', 'seite', {
    offen: true,
    marken: { personen: 'verhalten', uebernommen: 'stand' },
  });
  async function speichern() {
    setSendet(true);
    try {
      for (const r of s.rollen ?? []) {
        const neu = kennungen[r.id]?.trim();
        if (neu !== undefined && neu !== r.kennung) await eingaengeApi.eingangsordnerKennung(r.id, neu);
      }
      const n = await eingaengeApi.eingangsordnerSetzen(e);
      z.setStand(n);
      setKennungen(kennungenVon(n));
      setE(n.einstellung ?? e);
      setMeldung({ art: 'gut', text: t('werkbank.eingangsordner.gespeichert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setSendet(false);
    }
  }
  async function personen() {
    setSendet(true);
    try {
      const r = await eingaengeApi.eingangsordnerPersonen();
      z.setStand(r.stand);
      setMeldung({ art: 'gut', text: t('werkbank.eingangsordner.personen.angelegt', { anzahl: r.angelegt.length }) });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setSendet(false);
    }
  }
  // „Jetzt prüfen“ (#986): Ergebnis und Fehler stehen am Knopf, nicht oben auf der Seite.
  async function jetzt(): Promise<KnopfErgebnis> {
    const r = await eingaengeApi.eingangsordnerPruefen();
    z.setStand(r.stand);
    return {
      art: 'gut',
      text: r.uebernommen
        ? t('werkbank.eingangsordner.dateien-uebernommen', { anzahl: r.uebernommen })
        : t('werkbank.eingangsordner.geprueft-nichts-fertiges-gefunden'),
    };
  }
  return (
    <div className="einspaltig">
      <Kopf
        titel={t('werkbank.eingangsordner.eingangsordner')}
        ueber={t('werkbank.eingangsordner.werkbank')}
        hilfe="werkbank.eingangsordner">
        <p className="leise">
          {tn('werkbank.eingangsordner.jede-fertige-datei-im', {
            code: <code>{s.pfad}</code>,
            code2: <code>{t('werkbank.eingangsordner.eingang-lena')}</code>,
          })}
        </p>
      </Kopf>
      {hinweise(s, meldung)}
      {b.leiste(undefined, t('werkbank.eingangsordner.bereiche'))}
      <form
        className="editorform"
        onSubmit={(x) => {
          x.preventDefault();
          void speichern();
        }}
        onKeyDown={ent.tasten}>
        <Grunddaten e={e} setE={setE} klappe={b.klappe('grunddaten')} />
        <Verhalten s={s} e={e} setE={setE} klappe={b.klappe('verhalten')} sendet={sendet} personen={personen}>
          <Rollenordner s={s} e={e} setE={setE} kennungen={kennungen} setKennungen={setKennungen} />
        </Verhalten>
        <Ueberwachung s={s} e={e} setE={setE} klappe={b.klappe('ueberwachung')} />
        <OrdnerStand s={s} klappe={b.klappe('stand')} geaendert={ent.geaendert} jetzt={jetzt} />
        <Speicherleiste ent={ent} gegenstand={t('werkbank.eingangsordner.einstellungen')} sendet={sendet} />
      </form>
    </div>
  );
}

type Stand = NonNullable<EingangZustand['stand']>;
type SetzeE = (e: EingangEinstellung) => void;

const fuerRolle = (ordner: string) => /^rolle-/i.test(ordner);

/** Ein Ordner, der zu niemandem gehört: ein Personenordner (#915) oder ein Ordner einer Rolle (#2245). */
export function OrdnerOhneInhaber({ ordner }: { ordner: string }) {
  return fuerRolle(ordner) ? (
    <>
      <strong>{t('werkbank.eingangsordner.ohne-rolle', { ordner })}</strong> {t('werkbank.eingangsordner.ohne-rolle.text')}
    </>
  ) : (
    <>
      <strong>{t('werkbank.eingangsordner.ohne-person', { ordner })}</strong> {t('werkbank.eingangsordner.ohne-person.text')}
    </>
  );
}

/** Ein Ordner, der sich nicht mit umbenennen ließ. */
export function OrdnerUmbenennen({ alt, neu }: { alt: string; neu: string }) {
  return (
    <>
      <strong>{t('werkbank.eingangsordner.umbenennen', { alt, neu })}</strong>{' '}
      {fuerRolle(neu) ? t('werkbank.eingangsordner.umbenennen.rolle') : t('werkbank.eingangsordner.umbenennen.text')}
    </>
  );
}

/** Meldung und Hinweise: ruht, andere Instanz, Ordner ohne Person, Ordner umbenennen. */
function hinweise(s: Stand, meldung: { art: 'gut' | 'schlecht'; text: string } | undefined) {
  return (
    <>
      {meldung && (
        <div className={`hinweis ${meldung.art}`}>
          <p>{meldung.text}</p>
        </div>
      )}
      {s.pausiert && (
        <div className="hinweis warn">
          <p>{t('werkbank.eingangsordner.ruht-gerade', { pausiert: s.pausiert })}</p>
        </div>
      )}
      {s.andereInstanz && (
        <div className="hinweis warn">
          <p>{t('werkbank.eingangsordner.eine-andere-instanz-von')}</p>
        </div>
      )}
      {(s.ohnePerson ?? []).map((o) => (
        <div key={o} className="hinweis warn">
          <p>
            <OrdnerOhneInhaber ordner={o} />
          </p>
        </div>
      ))}
      {(s.umbenennen ?? []).map((x) => (
        <div key={x.neu} className="hinweis warn">
          <p>
            <OrdnerUmbenennen {...x} />
          </p>
        </div>
      ))}
    </>
  );
}

/** Grunddaten: an/aus und Prüfabstand. */
function Grunddaten({ e, setE, klappe }: { e: EingangEinstellung; setE: SetzeE; klappe: Klappe }) {
  return (
    <Bereich id="grunddaten" titel={t('werkbank.eingangsordner.grunddaten')} klappe={klappe}>
      <Schalter
        id="eingang-aktiv"
        an={e.aktiv}
        setze={(an) => setE({ ...e, aktiv: an })}
        beschriftung={t('werkbank.eingangsordner.schalter')}
      />
      <div className="raster">
        <Feld beschriftung={t('werkbank.eingangsordner.pruefabstand')} hinweis={t('werkbank.eingangsordner.in-sekunden-5-bis')}>
          <input
            id="eingang-abstand"
            type="number"
            min={5}
            max={3600}
            value={e.abstand}
            onChange={(x) => setE({ ...e, abstand: Number(x.target.value) })}
          />
        </Feld>
      </div>
    </Bereich>
  );
}

/** Verhalten: was nach dem Übernehmen geschieht, Doppelte, Ordner je Person (#1187). */
function Verhalten({
  s,
  e,
  setE,
  klappe,
  sendet,
  personen,
  children,
}: {
  s: Stand;
  e: EingangEinstellung;
  setE: SetzeE;
  klappe: Klappe;
  sendet: boolean;
  personen: () => Promise<void>;
  /** Ordner für Rollen (#2245), zwischen dem Haken und „Jetzt anlegen“. */
  children: ReactNode;
}) {
  return (
    <Bereich id="verhalten" titel={t('werkbank.eingangsordner.verhalten')} klappe={klappe}>
      <div className="raster">
        <Feld beschriftung={t('werkbank.eingangsordner.nach-dem-uebernehmen')}>
          <select
            id="eingang-nachher"
            value={e.nachher}
            onChange={(x) => setE({ ...e, nachher: x.target.value as EingangEinstellung['nachher'] })}>
            <option value="erledigt">{t('werkbank.eingangsordner.in-erledigt-verschieben')}</option>
            <option value="loeschen">{t('werkbank.eingangsordner.loeschen')}</option>
          </select>
        </Feld>
      </div>
      <HakenFeld
        beschriftung={t('werkbank.eingangsordner.doppelte-dateien-ueberspringen')}
        hinweis={t('werkbank.eingangsordner.liegt-genau-diese-datei')}>
        <input
          type="checkbox"
          checked={e.doppelteUeberspringen === true}
          onChange={(x) => setE({ ...e, doppelteUeberspringen: x.target.checked })}
        />
      </HakenFeld>
      {/* Ordner je Person (#1187): kein eigener Abschnitt mehr – die Erklärung steht einmal am Haken (mehr im Handbuch),
        darunter eine kurze Zeile, nur wenn es etwas zu tun gibt. `#personen` bleibt Sprungziel der Übersicht. */}
      <div id="personen">
        <HakenFeld
          beschriftung={t('werkbank.eingangsordner.ordner-automatisch')}
          hinweis={t('werkbank.eingangsordner.ordner-automatisch.text')}
          hilfe="werkbank.eingangsordner.personen">
          <input
            id="eingang-automatisch"
            type="checkbox"
            checked={e.ordnerAutomatisch === true}
            onChange={(x) => setE({ ...e, ordnerAutomatisch: x.target.checked })}
          />
        </HakenFeld>
        {children}
        {(s.ohneOrdner ?? 0) > 0 && (
          <div className="hakenzeile">
            <span>
              <Symbol name="info" />
              {t(s.einstellung?.rollen?.length ? 'werkbank.eingangsordner.personen.ohne-rollen' : 'werkbank.eingangsordner.personen.ohne', {
                anzahl: s.ohneOrdner ?? 0,
              })}
            </span>
            <Knopf gesperrt={sendet} onClick={() => void personen()}>
              {t('werkbank.eingangsordner.personen.anlegen')}
            </Knopf>
          </div>
        )}
      </div>
    </Bereich>
  );
}

/**
 * Ordner für Rollen (#2245): nur für die angehakten, je Rolle der Name des Ordners. Zu sehen ab der Stufe „Selbständig“
 * (oder wenn schon einer angehakt ist) und nur, wenn es eigene Rollen gibt.
 */
function Rollenordner({
  s,
  e,
  setE,
  kennungen,
  setKennungen,
}: {
  s: Stand;
  e: EingangEinstellung;
  setE: SetzeE;
  kennungen: Record<string, string>;
  setKennungen: (k: Record<string, string>) => void;
}) {
  const ab = useAbStufe('selbstaendig');
  const rollen = s.rollen ?? [];
  const an = e.rollen ?? [];
  if (!rollen.length || (!ab && !an.length)) return null;
  return (
    <fieldset id="rollen" className="eigenschaft">
      <legend>{t('werkbank.eingangsordner.rollen')}</legend>
      <p className="leise klein">{t('werkbank.eingangsordner.rollen.text')}</p>
      {rollen.map((r) => (
        <div key={r.id}>
          <HakenFeld beschriftung={r.name}>
            <input
              type="checkbox"
              checked={an.includes(r.id)}
              onChange={(x) => setE({ ...e, rollen: x.target.checked ? [...an, r.id] : an.filter((y) => y !== r.id) })}
            />
          </HakenFeld>
          {an.includes(r.id) && (
            <Feld
              beschriftung={t('werkbank.eingangsordner.rollen.name', { rolle: r.name })}
              hinweis={`eingang/rolle-${kennungen[r.id] || r.kennung}/`}>
              <input
                value={kennungen[r.id] ?? r.kennung}
                maxLength={ROLLENKENNUNG_MAX}
                spellCheck={false}
                onChange={(x) => setKennungen({ ...kennungen, [r.id]: x.target.value })}
              />
            </Feld>
          )}
        </div>
      ))}
    </fieldset>
  );
}

/** Ab wann gewarnt wird: Tage, Größe, Zahl der Dateien. */
function warnen(e: EingangEinstellung, setE: SetzeE) {
  return (
    <>
      <h3 className="h4">{t('werkbank.eingangsordner.warnen')}</h3>
      <p className="leise klein">{t('werkbank.eingangsordner.warnen.text')}</p>
      <div className="raster">
        <Feld beschriftung={t('werkbank.eingangsordner.warn-tage')}>
          <input
            id="eingang-warn-tage"
            type="number"
            min={0}
            max={3650}
            value={e.warnTage ?? 180}
            onChange={(x) => setE({ ...e, warnTage: Number(x.target.value) })}
          />
        </Feld>
        <Feld beschriftung={t('werkbank.eingangsordner.warn-gb')}>
          <input
            id="eingang-warn-gb"
            type="number"
            min={0}
            step="0.1"
            value={e.warnGb ?? 2}
            onChange={(x) => setE({ ...e, warnGb: Number(x.target.value) })}
          />
        </Feld>
        <Feld beschriftung={t('werkbank.eingangsordner.warn-dateien')}>
          <input
            id="eingang-warn-dateien"
            type="number"
            min={0}
            value={e.warnDateien ?? 100}
            onChange={(x) => setE({ ...e, warnDateien: Number(x.target.value) })}
          />
        </Feld>
      </div>
    </>
  );
}

/** Überwachung (#915): Warnungen, der Baum je Ordner und ab wann gewarnt wird. */
function Ueberwachung({ s, e, setE, klappe }: { s: Stand; e: EingangEinstellung; setE: SetzeE; klappe: Klappe }) {
  return (
    <Bereich id="ueberwachung" titel={t('werkbank.eingangsordner.ueberwachung')} klappe={klappe}>
      {!s.ueberblick ? (
        <p className="leise">{t('werkbank.eingangsordner.ueberwachung.noch-nicht')}</p>
      ) : (
        <>
          {(s.warnungen ?? []).length > 0 && (
            <div className="hinweis warn">
              <ul>
                {(s.warnungen ?? []).map((w) => (
                  <li key={w}>
                    {t.frei(`werkbank.eingangsordner.warnung.${w}`, {
                      anzahl: w === 'fehler' ? s.ueberblick!.fehler : s.ueberblick!.dateien,
                      tage: e.warnTage ?? 180,
                      groesse: groesse(s.ueberblick!.bytes),
                      zahl: (w === 'fehler' ? s.ueberblick!.fehler : s.ueberblick!.dateien).toLocaleString(gebietsschema()),
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="leise klein">{t('werkbank.eingangsordner.ueberwachung.text', { zeit: zeit(s.ueberblick.berechnet) })}</p>
          <Baum u={s.ueberblick} w={s.warnungen ?? []} e={s.einstellung ?? e} />
          {s.ueberblick.gekuerzt && <p className="leise klein">{t('werkbank.eingangsordner.ueberwachung.gekuerzt')}</p>}
          {s.ueberblick.zuTief > 0 && (
            <p className="leise klein">{t('werkbank.eingangsordner.ueberwachung.zu-tief', { anzahl: s.ueberblick.zuTief })}</p>
          )}
        </>
      )}
      {warnen(e, setE)}
    </Bereich>
  );
}

/** Der Zustand in einem Satz, wie beim Postfach. */
function Zustandssatz({ s }: { s: Stand }) {
  if (!s.einstellung?.aktiv)
    return (
      <p className="zustandssatz" data-zustand="aus">
        {t('werkbank.eingangsordner.zustand.aus')}
      </p>
    );
  if (!s.letztePruefung)
    return (
      <p className="zustandssatz" data-zustand="neu">
        {t('werkbank.eingangsordner.zustand.noch-nicht')}
      </p>
    );
  return (
    <p className="zustandssatz" data-zustand="laeuft">
      <Symbol name="haken" /> {t('werkbank.eingangsordner.zustand.laeuft', { zeit: zeit(s.letztePruefung) })}
    </p>
  );
}

/** Stand (#2307, wie beim Postfach): Zustandssatz, „Jetzt prüfen“, noch nicht fertig, Fehler und zuletzt übernommen. */
function OrdnerStand({
  s,
  klappe,
  geaendert,
  jetzt,
}: {
  s: Stand;
  klappe: Klappe;
  geaendert: boolean;
  jetzt: () => Promise<KnopfErgebnis>;
}) {
  return (
    <Bereich
      id="stand"
      titel={t('werkbank.eingangsordner.stand')}
      klappe={klappe}
      kurz={
        s.letztePruefung
          ? t('werkbank.eingangsordner.zuletzt', { zeit: zeit(s.letztePruefung) })
          : t('werkbank.eingangsordner.zustand.noch-nicht')
      }>
      <Zustandssatz s={s} />
      <div className="knoepfe">
        <Knopf
          gesperrt={geaendert && t('werkbank.eingangsordner.erst-speichern')}
          onClick={jetzt}
          laeuftText={t('werkbank.eingangsordner.prueft')}>
          {t('werkbank.eingangsordner.jetzt-pruefen')}
        </Knopf>
      </div>
      <dl className="eigenschaften">
        <dt>{t('werkbank.eingangsordner.noch-nicht-fertig')}</dt>
        <dd>
          {s.wartend ?? 0} {s.wartend === 1 ? t('werkbank.eingangsordner.datei') : t('werkbank.eingangsordner.dateien')}{' '}
          <span className="leise klein">{t('werkbank.eingangsordner.werden-uebernommen-sobald-sie')}</span>
        </dd>
      </dl>
      {(s.fehler ?? []).length > 0 && (
        <>
          <h3 className="h4">{t('werkbank.eingangsordner.fehler')}</h3>
          <ul>
            {(s.fehler ?? []).map((f) => (
              <li key={`${f.datei}-${f.zeit}`}>
                <strong>{f.datei}</strong> ({zeit(f.zeit)}): {f.grund}
              </li>
            ))}
          </ul>
          <p className="leise klein">
            {tn('werkbank.eingangsordner.abgelehnte-dateien-liegen-in', { code: <code>{t('werkbank.eingangsordner.fehler-2')}</code> })}
          </p>
        </>
      )}
      <Uebernommen s={s} />
    </Bereich>
  );
}

/** Zuletzt übernommen, mit Link zur Post. */
function Uebernommen({ s }: { s: Stand }) {
  return (
    <div id="uebernommen">
      <h3 className="h4">{t('werkbank.eingangsordner.zuletzt-uebernommen')}</h3>
      {!(s.uebernommen ?? []).length ? (
        <p className="leise">{t('werkbank.eingangsordner.noch-nichts-uebernommen')}</p>
      ) : (
        <ul className="sitzungsliste festhoehe">
          {(s.uebernommen ?? []).map((u) => (
            <li key={`${u.datei}-${u.zeit}`}>
              <span>
                <strong>{u.datei}</strong> <span className="leise klein">{zeit(u.zeit)}</span>
              </span>
              {u.mappeId && (
                <Link to={`/ablage/eingang/${u.mappeId}`} className="verweis klein">
                  {t('werkbank.eingangsordner.post-oeffnen')}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
