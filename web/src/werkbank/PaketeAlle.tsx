import { useMemo, useState } from 'react';
import { Fenster, FensterSchritt, FensterSchritte, Knopf, KnopfLink } from '../bausteine';
import { useDaten } from '../daten';
import { Hilfe } from '../Hilfe';
import { geheZu, Link } from '../ort';
import { rundeLaeuft, usePaketRunde, zeigeRunde } from '../paket-runde';
import { t } from '../sprache';
import { frischSichern } from '../verwaltungsmodus';
import { Kopf } from './Kopf';
import { brauchtFrisch, VorschauBlock, type VorschauAntwort } from './PaketVorschau';
import { aktualisierePaket, RUNDEN_HELFER } from './pakete/aktualisieren';
import { useVorschauen, type Eintrag, type LadeStand } from './pakete/alle-lauf';
import { starteRunde, vergissRunde, type Auftrag } from './pakete/alle-runde';
import { ALLE } from './pakete/pfade';
import { RundeFenster } from './pakete/runde-fenster';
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
 * Die Vorschau lädt einmal beim Öffnen, mit Fortschritt je Paket (#2311, pakete/alle-lauf.ts). Die Runde läuft in diesem Tab
 * weiter, auch wenn das Fenster zu ist (#2501, pakete/alle-runde.ts); braucht ein Umbau erst die neue Version eines anderen
 * Pakets der Runde, kommt er danach mit eigener Vorschau.
 */

/** Warnung für Pakete außerhalb des offiziellen Katalogs – wie beim einzelnen Update. */
const warnung = (e: Eintrag) => (e.fremd ? t('werkbank.pakete.aus-dem-katalog', { wert: e.u.quelle }) : null);

/** Seite und Fenster: Läuft eine Runde oder ist sie gerade fertig, zeigt es sie – sonst die Vorschau. */
export function AlleAktualisieren({ z }: { z: PaketeZustand }) {
  const r = usePaketRunde();
  const hier = `/werkbank/pakete/${ALLE}`;
  if (!r || (!rundeLaeuft(r) && r.pfad !== hier)) return <VorschauFenster z={z} pfad={hier} />;
  return (
    <div className="einspaltig">
      <AlleKopf />
      <RundeFenster
        r={r}
        weiter={vergissRunde}
        schliessen={() => {
          zeigeRunde(false);
          vergissRunde();
          geheZu('/werkbank/pakete');
        }}
      />
    </div>
  );
}

const AlleKopf = () => <Kopf titel={t('werkbank.pakete.alle.titel')} ueber={t('werkbank.pakete.pakete')} hilfe="werkbank.pakete.alle" />;

/** Ein Paket der Vorschau als Auftrag der Runde. */
const alsAuftrag = (e: Eintrag, x: VorschauAntwort | null | undefined, spaeter: boolean): Auftrag => ({
  id: e.u.id,
  neueId: e.id,
  name: e.u.name,
  von: e.u.installiert,
  auf: e.u.neu,
  abhaengigkeiten: e.abhaengigkeiten,
  frisch: brauchtFrisch(x),
  spaeter,
  aktualisiere: () => aktualisierePaket(e.u.id, e.u.neu, x),
});

function VorschauFenster({ z, pfad }: { z: PaketeZustand; pfad: string }) {
  const d = useDaten();
  const [antworten, setAntworten] = useState<Record<string, VorschauAntwort | null>>({});
  // Die Runde steht fest, sobald das Fenster offen ist: Die Vorschau gilt für genau diese Updates.
  const [updates] = useState(() => z.updates);
  const { geladen, laden } = useVorschauen(updates, z.stand?.katalogUrl);
  const reihe = geladen ?? [];
  const moeglich = reihe.filter(geht);
  // Je Paket eine feste Rückmeldung für den Block – sonst meldet er bei jedem Zeichnen.
  const ids = moeglich.map((e) => e.u.id).join('\n');
  const melder = useMemo(
    () => Object.fromEntries(ids.split('\n').map((id) => [id, (x: VorschauAntwort | null) => setAntworten((a) => ({ ...a, [id]: x }))])),
    [ids],
  );
  const offen = moeglich.filter((e) => !antworten[e.u.id]);
  const bereit = moeglich.filter((e) => antworten[e.u.id]);
  const los = async () => {
    // Die frische Anmeldung für Umbauten jetzt, solange die Person davorsitzt – nicht mitten in der Runde.
    if (bereit.some((e) => brauchtFrisch(antworten[e.u.id])) && !(await frischSichern())) return;
    const nicht = reihe.filter((e) => !geht(e));
    // Läuft ohne das Fenster weiter; es verschwindet, sobald die Runde beginnt.
    void starteRunde(
      {
        pfad,
        auftraege: moeglich.map((e) => alsAuftrag(e, antworten[e.u.id], !antworten[e.u.id])),
        sichern: bereit.some((e) => antworten[e.u.id]?.sichern),
        nicht: nicht.filter((e) => !e.danach).map((e) => ({ id: e.u.id, name: e.u.name, auf: e.u.neu, grund: grundVon(e) })),
        danach: nicht.flatMap((e) => (e.danach ? [{ id: e.u.id, name: e.u.name, auf: e.u.neu, braucht: e.danach }] : [])),
      },
      RUNDEN_HELFER,
    ).then(() => d.neuLaden());
  };

  const zu = () => geheZu('/werkbank/pakete');
  if (!z.stand || !updates.length)
    return (
      <div className="einspaltig">
        <AlleKopf />
        <p className="leise">{!z.kataloge ? t('werkbank.pakete.alle.erst-suchen') : t('werkbank.pakete.alle.nichts')}</p>
        <div className="knoepfe">
          <KnopfLink to="/werkbank/pakete">{t('werkbank.pakete.alle.zurueck')}</KnopfLink>
        </div>
      </div>
    );
  return (
    <div className="einspaltig">
      <AlleKopf />
      {/* Die Seite selbst ist die Adresse des Fensters: Zurück verlässt sie, also kein eigener Eintrag im Verlauf. */}
      <Fenster
        titel={t('werkbank.pakete.alle.fenster-titel', { anzahl: updates.length })}
        einleitung={t('werkbank.pakete.alle.text')}
        schliessen={zu}
        verlauf={false}
        hinweis={geladen ? fussHinweis(offen) : undefined}
        knoepfe={
          <Knoepfe
            moeglich={geladen ? moeglich.length : updates.length}
            laedt={!geladen}
            offen={offen}
            bereit={bereit.length}
            zu={zu}
            los={los}
          />
        }>
        {geladen ? <Vorschauen reihe={reihe} melder={melder} /> : <LadeFortschritt staende={laden} />}
      </Fenster>
    </div>
  );
}

const geht = (e: Eintrag) => !!e.v && !e.probleme.length;
/** Warum ein Update gerade nicht geht. */
const grundVon = (e: Eintrag) => e.fehler ?? e.probleme.join(' ');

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

/** Der Satz über den Knöpfen: warum ein Paket später kommen kann. */
function fussHinweis(offen: Eintrag[]) {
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
  los(): Promise<void>;
}) {
  return (
    <>
      <Knopf onClick={zu}>{t('werkbank.pakete.abbrechen')}</Knopf>
      {offen.length > 0 && bereit > 0 && (
        <Knopf onClick={los}>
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
        onClick={los}>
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
  const nicht = reihe.filter((e) => !geht(e) && !e.danach);
  const danach = reihe.filter((e) => !geht(e) && e.danach);
  const moeglich = reihe.filter(geht);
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
        {danach.map((e) => (
          <FensterSchritt key={e.u.id} zustand="wartet" titel={t('werkbank.pakete.alle.danach-titel', { name: e.u.name, auf: e.u.neu })}>
            {t('werkbank.pakete.alle.danach-text', { name: reihe.find((x) => x.id === e.danach)?.u.name ?? e.danach ?? '' })}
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
                  {e.u.neu}: {grundVon(e)}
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
