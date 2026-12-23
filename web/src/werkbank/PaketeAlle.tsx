import { useCallback, useMemo, useState } from 'react';
import { Fenster, FensterSchritt, FensterSchritte, Knopf, KnopfLink } from '../bausteine';
import { haengenAn } from '../../../shared/src/pakete';
import { paketeApi } from '../api/pakete';
import { useDaten } from '../daten';
import { Hilfe } from '../Hilfe';
import { geheZu, Link } from '../ort';
import { t } from '../sprache';
import { archivNeuText } from './paket-vorschau/teile';
import { Kopf } from './Kopf';
import { alsMeldung, sicherungVorher, VorschauBlock, type Meldung, type VorschauAntwort } from './PaketVorschau';
import { useVorschauen, zaehler, type Eintrag, type Lauf, type LadeStand, type Zaehler } from './pakete/alle-lauf';
import { useMitlaufen } from './pakete/mitlaufen';
import type { PaketeZustand } from './paketeZustand';

/**
 * „Alle aktualisieren“ (#1168): alle Pakete mit neuerer Version in einem Rutsch – eine gemeinsame Vorschau, Reihenfolge
 * aus den Abhängigkeiten (erst das, wovon andere abhängen; Ergänzungen nach dem Hauptpaket), Fortschritt je Paket und
 * am Ende eine Zusammenfassung. Aufgeklappt ist nur, was eine Entscheidung braucht (neue Rechte, Umbau, Herausgeber neu,
 * Herkunft, Namenskonflikt); dieselben Bestätigungen wie beim einzelnen Update bleiben Pflicht. Scheitert ein Paket,
 * laufen die übrigen weiter – nur die, die davon abhängen, fallen weg.
 *
 * Im großen Fenster (#2184): Schritte in der Mitte, Hinweis und Knöpfe unten fest. Fehlt bei einem Paket noch eine
 * Bestätigung, hält das die anderen nicht auf: „13 aktualisieren, Trennblatt später“ steht neben „Alle 14 aktualisieren“.
 * Was später kommt, und was davon abhängt, bleibt auf seiner Version.
 *
 * Die Vorschau lädt einmal beim Öffnen, mit Fortschritt je Paket; Zusammenfassung und Fortschritt zählen aus dem Lauf
 * selbst (#2311, pakete/alle-lauf.ts).
 */

/** Zustand ohne eigenen Text (fertig, Fehler und ausgelassen bringen ihren mit). */
const ZUSTAND: Record<Lauf['zustand'], () => string> = {
  wartet: () => t('werkbank.pakete.alle.wartet'),
  laeuft: () => t('werkbank.pakete.alle.laeuft'),
  fertig: () => '',
  fehler: () => '',
  ausgelassen: () => '',
};
/** Warnung für Pakete außerhalb des offiziellen Katalogs – wie beim einzelnen Update. */
const warnung = (e: Eintrag) => (e.fremd ? t('werkbank.pakete.aus-dem-katalog', { wert: e.u.quelle }) : null);

/** Ein Paket der Runde aktualisieren, mit den Antworten aus seiner Vorschau; Ergebnis als Zustand mit Text. */
async function aktualisiere(e: Eintrag, x: VorschauAntwort | null | undefined): Promise<Lauf> {
  try {
    const r = await paketeApi.paketAktualisieren(e.u.id, e.u.neu, x?.bestaetigt, x?.rechteBestaetigt, {
      automatisierungen: x?.automatisierungen,
      herausgeberBestaetigt: x?.herausgeberBestaetigt,
      umbauBestaetigt: x?.umbauBestaetigt,
      umbauEntscheidungen: x?.umbauEntscheidungen,
      sichtenErsetzen: x?.sichtenErsetzen,
      typTeileErsetzen: x?.typTeileErsetzen,
      felderBehalten: x?.felderBehalten,
      archivNeu: x?.archivNeu,
    });
    return {
      zustand: 'fertig',
      text: [t('werkbank.pakete.alle.fertig', { version: r.version }), archivNeuText(r.archivNeu)].filter(Boolean).join(' '),
    };
  } catch (f) {
    const m = alsMeldung(f);
    return { zustand: 'fehler', text: m.text, gruende: m.gruende };
  }
}

export function AlleAktualisieren({ z }: { z: PaketeZustand }) {
  const d = useDaten();
  const [antworten, setAntworten] = useState<Record<string, VorschauAntwort | null>>({});
  const [lauf, setLauf] = useState<Record<string, Lauf> | null>(null);
  const [fertig, setFertig] = useState(false);
  const [meldung, setMeldung] = useState<Meldung>();
  // Die Runde steht fest, sobald sie anfängt: Updates während der Runde ändern die Liste nicht mehr.
  const [updates] = useState(() => z.updates);
  const { geladen, laden } = useVorschauen(updates, z.stand?.katalogUrl);
  const reihe = geladen ?? [];
  const moeglich = reihe.filter((e) => e.v && !e.probleme.length);
  // Je Paket eine feste Rückmeldung für den Block – sonst meldet er bei jedem Zeichnen.
  const ids = moeglich.map((e) => e.u.id).join('\n');
  const melder = useMemo(
    () => Object.fromEntries(ids.split('\n').map((id) => [id, (x: VorschauAntwort | null) => setAntworten((a) => ({ ...a, [id]: x }))])),
    [ids],
  );
  const offen = moeglich.filter((e) => !antworten[e.u.id]);

  const bereit = moeglich.filter((e) => antworten[e.u.id]);
  const los = useCallback(
    async (nurBereite: boolean) => {
      setMeldung(undefined);
      const spaeter = nurBereite ? moeglich.filter((e) => !antworten[e.u.id]) : [];
      const stand: Record<string, Lauf> = Object.fromEntries(moeglich.map((e) => [e.u.id, { zustand: 'wartet' as const }]));
      for (const e of spaeter) stand[e.u.id] = { zustand: 'ausgelassen', text: t('werkbank.pakete.alle.spaeter') };
      const zeige = () => setLauf({ ...stand });
      zeige();
      // „Vorher sichern“ (#702) einmal für alle Umbauten; scheitert die Sicherung, läuft nichts.
      if (moeglich.some((e) => !spaeter.includes(e) && antworten[e.u.id]?.sichern)) {
        const f = await sicherungVorher();
        if (f) {
          setMeldung({ art: 'schlecht', text: f });
          setLauf(null);
          return;
        }
      }
      // Was später kommt, zählt für die Abhängigen wie nicht aktualisiert.
      const gescheitert: string[] = spaeter.map((e) => e.id);
      for (const e of moeglich) {
        if (spaeter.includes(e)) continue;
        // Hängt es an einem gescheiterten Paket (#646), fällt es weg – die übrigen laufen weiter.
        const an = haengenAn(moeglich, gescheitert).get(e.id);
        if (an) {
          stand[e.u.id] = {
            zustand: 'ausgelassen',
            text: t('werkbank.pakete.alle.braucht', { name: moeglich.find((x) => x.id === an)?.u.name ?? an }),
          };
          zeige();
          continue;
        }
        stand[e.u.id] = { zustand: 'laeuft' };
        zeige();
        stand[e.u.id] = await aktualisiere(e, antworten[e.u.id]);
        if (stand[e.u.id]!.zustand === 'fehler') gescheitert.push(e.id);
        zeige();
      }
      await z.laden();
      await d.neuLaden();
      setFertig(true);
    },
    [moeglich, antworten, z, d],
  );

  const zu = () => geheZu('/werkbank/pakete');
  const kopf = <Kopf titel={t('werkbank.pakete.alle.titel')} ueber={t('werkbank.pakete.pakete')} hilfe="werkbank.pakete.alle" />;
  if (!z.stand || !updates.length)
    return (
      <div className="einspaltig">
        {kopf}
        <p className="leise">{!z.kataloge ? t('werkbank.pakete.alle.erst-suchen') : t('werkbank.pakete.alle.nichts')}</p>
        <div className="knoepfe">
          <KnopfLink to="/werkbank/pakete">{t('werkbank.pakete.alle.zurueck')}</KnopfLink>
        </div>
      </div>
    );
  const laeuft = !!lauf && !fertig;
  const n = zaehler(lauf);
  return (
    <div className="einspaltig">
      {kopf}
      {/* Die Seite selbst ist die Adresse des Fensters: Zurück verlässt sie, also kein eigener Eintrag im Verlauf. */}
      <Fenster
        titel={t('werkbank.pakete.alle.fenster-titel', { anzahl: updates.length })}
        einleitung={fertig ? <Summe n={n} /> : t('werkbank.pakete.alle.text')}
        schliessen={laeuft ? undefined : zu}
        verlauf={false}
        hinweis={fussHinweis({ meldung, fertig, n, offen: geladen && !lauf ? offen : [] })}
        knoepfe={
          fertig ? (
            <Knopf art="haupt" onClick={zu}>
              {t('werkbank.pakete.alle.weiter')}
            </Knopf>
          ) : lauf ? undefined : (
            <Knoepfe
              moeglich={geladen ? moeglich.length : updates.length}
              laedt={!geladen}
              offen={offen}
              bereit={bereit.length}
              zu={zu}
              los={los}
            />
          )
        }>
        {!geladen ? (
          <LadeFortschritt staende={laden} />
        ) : lauf ? (
          <Fortschritt reihe={moeglich} lauf={lauf} />
        ) : (
          <Vorschauen reihe={reihe} melder={melder} />
        )}
      </Fenster>
    </div>
  );
}

/** Solange die Vorschau lädt (#2311): wie viele Pakete schon geprüft sind, aufklappbar je Paket. */
function LadeFortschritt({ staende }: { staende: LadeStand[] }) {
  const fertig = staende.filter((x) => x.zustand !== 'laedt').length;
  return (
    <div className="stapel">
      <p role="status">{t('werkbank.pakete.alle.lade-fortschritt', { fertig, anzahl: staende.length })}</p>
      <progress max={staende.length} value={fertig} aria-label={t('werkbank.pakete.alle.fortschritt')} />
      <details>
        <summary>{t('werkbank.pakete.alle.lade-details')}</summary>
        <p className="leise">{t('werkbank.pakete.alle.lade-text')}</p>
        <ul>
          {staende.map((x) => (
            <li key={x.id}>
              {x.name} {x.von} → {x.auf}: {t(`werkbank.pakete.alle.lade-${x.zustand}`)}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** Die Zusammenfassung oben im Fenster, sobald die Runde fertig ist. */
function Summe({ n }: { n: Zaehler }) {
  return (
    <span role="status">
      {t('werkbank.pakete.alle.summe', { anzahl: n('fertig') })}
      {n('fehler') > 0 && ` ${t('werkbank.pakete.alle.summe-fehler', { anzahl: n('fehler') })}`}
      {n('ausgelassen') > 0 && ` ${t('werkbank.pakete.alle.summe-ausgelassen', { anzahl: n('ausgelassen') })}`}
    </span>
  );
}

/** Der Satz über den Knöpfen: ein Fehler, was nicht geklappt hat, oder warum ein Paket später kommen kann. */
function fussHinweis({ meldung, fertig, n, offen }: { meldung: Meldung | undefined; fertig: boolean; n: Zaehler; offen: Eintrag[] }) {
  if (meldung)
    return (
      <span className="fehlertext" role="alert">
        {meldung.text}
      </span>
    );
  if (fertig) return n('fehler') + n('ausgelassen') > 0 ? t('werkbank.pakete.alle.summe-einzeln') : undefined;
  if (!offen.length) return undefined;
  return offen.length === 1
    ? t('werkbank.pakete.alle.ohne-zustimmung', { name: offen[0]!.u.name })
    : t('werkbank.pakete.alle.offen', { anzahl: offen.length });
}

/**
 * Abbrechen, „13 aktualisieren, Trennblatt später“ (nur solange etwas offen ist und anderes bereit) und „Alle 14
 * aktualisieren“, gesperrt bis alles bestätigt ist – der Hauptknopf zuletzt.
 */
function Knoepfe({
  moeglich,
  laedt,
  offen,
  bereit,
  zu,
  los,
}: {
  moeglich: number;
  /** Die Vorschau lädt noch: Der Hauptknopf nennt schon alle, ist aber gesperrt. */
  laedt: boolean;
  offen: Eintrag[];
  bereit: number;
  zu(): void;
  los(nurBereite: boolean): Promise<void>;
}) {
  return (
    <>
      <Knopf onClick={zu}>{t('werkbank.pakete.abbrechen')}</Knopf>
      {offen.length > 0 && bereit > 0 && (
        <Knopf onClick={() => los(true)}>
          {offen.length === 1
            ? t('werkbank.pakete.alle.einige-spaeter-name', { anzahl: bereit, name: offen[0]!.u.name })
            : t('werkbank.pakete.alle.einige-spaeter', { anzahl: bereit, offen: offen.length })}
        </Knopf>
      )}
      <Knopf
        art="haupt"
        gesperrt={
          laedt
            ? t('werkbank.pakete.alle.lade-gesperrt')
            : !moeglich || (offen.length > 0 && t('werkbank.pakete.alle.offen', { anzahl: offen.length }))
        }
        onClick={() => los(false)}>
        {t('werkbank.pakete.alle.alle-n', { anzahl: moeglich })}
      </Knopf>
    </>
  );
}

/**
 * Die gemeinsame Vorschau als Schritte: was ohne Rückfrage läuft (die Liste auf Klick), je Paket mit Entscheidung eine
 * Karte mit Nummer, darunter, was gerade nicht geht.
 */
function Vorschauen({ reihe, melder }: { reihe: Eintrag[]; melder: Record<string, (x: VorschauAntwort | null) => void> }) {
  const nicht = reihe.filter((e) => !e.v || e.probleme.length);
  const moeglich = reihe.filter((e) => e.v && !e.probleme.length);
  const entscheiden = moeglich.filter((e) => e.entscheiden);
  const rest = moeglich.filter((e) => !e.entscheiden);
  return (
    <>
      <FensterSchritte beschriftung={t('werkbank.pakete.alle.reihenfolge')}>
        {rest.length > 0 && (
          <FensterSchritt zustand="fertig" titel={t('werkbank.pakete.alle.ohne-rueckfrage', { anzahl: rest.length })}>
            <p>{t('werkbank.pakete.alle.ohne-text')}</p>
            <details>
              <summary>{t('werkbank.pakete.alle.liste', { anzahl: rest.length })}</summary>
              {rest.map((e) => (
                <details key={e.u.id} className="blatt">
                  <summary>
                    <strong>{e.u.name}</strong> {e.u.installiert} → {e.u.neu}
                  </summary>
                  <VorschauBlock v={e.v!} warnung={warnung(e)} ohne={e.geloest} melde={melder[e.u.id]} />
                </details>
              ))}
            </details>
          </FensterSchritt>
        )}
        {entscheiden.map((e, i) => (
          <FensterSchritt
            key={e.u.id}
            zustand="frage"
            nr={i + 1}
            titel={t('werkbank.pakete.alle.braucht-dich', { name: e.u.name, von: e.u.installiert, auf: e.u.neu })}>
            <section aria-label={e.u.name}>
              <VorschauBlock v={e.v!} warnung={warnung(e)} ohne={e.geloest} melde={melder[e.u.id]} />
            </section>
          </FensterSchritt>
        ))}
        {nicht.length > 0 && (
          <FensterSchritt zustand="fehler" titel={t('werkbank.pakete.alle.nicht-moeglich')}>
            <ul>
              {nicht.map((e) => (
                <li key={e.u.id}>
                  <Link to={`/werkbank/pakete/${e.u.id}`} className="verweis">
                    {e.u.name}
                  </Link>{' '}
                  {e.u.neu}: {e.fehler ?? e.probleme.join(' ')}
                </li>
              ))}
            </ul>
          </FensterSchritt>
        )}
      </FensterSchritte>
      <p className="leise klein">
        {t('werkbank.pakete.alle.einzeln')} <Hilfe ort="werkbank.pakete.alle" />
      </p>
    </>
  );
}

const SCHRITT = { wartet: 'wartet', laeuft: 'laeuft', fertig: 'fertig', fehler: 'fehler', ausgelassen: 'wartet' } as const;

/** Fortschritt je Paket als Schritte, das laufende bleibt im Blick (#2383); die Zusammenfassung steht oben im Fenster. */
function Fortschritt({ reihe, lauf }: { reihe: Eintrag[]; lauf: Record<string, Lauf> }) {
  const laufend = useMitlaufen(reihe.find((e) => lauf[e.u.id]?.zustand === 'laeuft')?.u.id);
  return (
    <FensterSchritte beschriftung={t('werkbank.pakete.alle.fortschritt')}>
      {reihe.map((e) => {
        const l = lauf[e.u.id] ?? { zustand: 'wartet' };
        return (
          <FensterSchritt
            key={e.u.id}
            zustand={SCHRITT[l.zustand]}
            titel={
              <span ref={l.zustand === 'laeuft' ? laufend : undefined} data-zustand={l.zustand}>
                {e.u.name} {e.u.installiert} → {e.u.neu}
              </span>
            }>
            <span className={l.zustand === 'fehler' ? 'fehlertext' : undefined}>{l.text ?? ZUSTAND[l.zustand]()}</span>
            {!!l.gruende?.length && (
              <ul>
                {l.gruende.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            )}
          </FensterSchritt>
        );
      })}
    </FensterSchritte>
  );
}
