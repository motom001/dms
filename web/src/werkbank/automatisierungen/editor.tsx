import { AUTOMATISIERUNG_GRENZEN, aussenKarten, istVerwaist, REIHENFOLGE, type Kontextdaten } from '../../../../shared/src/automatisierung';
import { automatisierungApi } from '../../api/automatisierung';
import { Bereich, Fassungen, Feld, Knopf, Schalter } from '../../bausteine';
import { geheZu, Link, loeseWache } from '../../ort';
import { t } from '../../sprache';
import { Speicherleiste } from '../../Speicherleiste';
import { Zustellungen } from '../AutomatisierungAussen';
import { Ablauf } from './ablauf';
import { LaeuftAls, mitgeliefertSperre, Probleme } from './editor-teile';
import { useEditor, type EditorZustand } from './editor-zustand';
import { TestErgebnis, TestFenster, useTesten } from './testen';
import { Verlauf } from './verlauf';
import type { AutomatisierungenZustand } from './zustand';

/**
 * Editor einer Automatisierung (#675, #2310): eine Seite von oben nach unten – Kopf mit Schalter, Name, der Ablauf als
 * Karten, die sich wie Sätze lesen (Wenn, Und, Dann, Sonst), darunter weitere Angaben und, wenn gespeichert, Verlauf,
 * Zustellungen und Fassungen. Unten „Testen“ und „Speichern“.
 */

type X = EditorZustand;

/** Kopf (#709, #1082, #706, #1173): Hinweise, Kurzform mit Position, Schalter an einer Stelle, Kopieren. */
function EditorKopf({ x, z }: { x: X; z: AutomatisierungenZustand }) {
  const { a, neu, e, setE, aktion } = x;
  const gleiche = z.stand!.automatisierungen.filter((y) => y.ausloeser === (a?.ausloeser ?? '') && y.aktiv);
  const position = a ? gleiche.findIndex((y) => y.id === a.id) + 1 : 0;
  return (
    <div className="mappenkopf">
      <p className="ueber">{t('automatisierung.ui.ueber')}</p>
      <h1>{neu ? t('automatisierung.ui.neu.titel') : a!.name}</h1>
      {/* Kann nie laufen, weil das Konto „Automatisierung“ den Mappentyp nicht lesen darf (#709): Hinweis mit Weg zum Testlauf (#710). */}
      {/* „Paket nach Zeitplan ausführen“ läuft ins Leere (#1082): Paket entfernt oder ohne das Ereignis – kein Fehler. */}
      {a?.leer?.map((x) => (
        <div key={x} className="hinweis warn" role="status">
          <p>{x}</p>
        </div>
      ))}
      {a?.rechte && (
        <div className="hinweis warn" role="status">
          <p>
            {a.rechte.text}{' '}
            <Link
              to={`/werkbank/typen/${a.rechte.typId}${a.rechte.kontoId ? `?testkonto=${a.rechte.kontoId}` : ''}#testlauf`}
              className="verweis">
              {t('automatisierung.ui.rechte.link')}
            </Link>
          </p>
        </div>
      )}
      {a && (
        <p className="leise">
          {a.kurz}
          {position > 0 && gleiche.length > 1 && <> · {t('automatisierung.ui.position', { nr: position, anzahl: gleiche.length })}</>}
        </p>
      )}
      {/* An/aus an einer Stelle (#706): neu wirkt der Schalter mit dem Speichern, sonst sofort. Er steht immer hier (#1173):
          angehalten ist er aus, der Grund steht einmal daneben, und Wieder-Einschalten ist das Umlegen. Keine Meldung
          danach – der Schalter zeigt den Zustand selbst; nur ein Fehler steht am Schalter. */}
      <div className="zeile handlungen">
        <Schalter
          an={a ? a.aktiv && !a.angehalten : e.aktiv}
          beschriftung={t('automatisierung.ui.schalter')}
          beschriftungVerbergen
          hinweis={a?.aktiv && a.angehalten ? a.angehalten.text : neu ? t('automatisierung.ui.schalter.neu') : undefined}
          setze={(an) => {
            if (!a) {
              setE({ ...e, aktiv: an });
              return;
            }
            return automatisierungApi.automatisierungSchalten(a.id, an).then(() => z.laden());
          }}
        />
        {a && (
          <Knopf
            onClick={() =>
              aktion(async () => {
                const x = await automatisierungApi.automatisierungKopieren(a.id);
                geheZu(`/werkbank/automatisierungen/${x.id}`);
              }, t('automatisierung.ui.kopiert'))
            }>
            {t('automatisierung.ui.kopieren')}
          </Knopf>
        )}
      </div>
    </div>
  );
}

/** Name über dem Ablauf (#2310): er sagt, worum es geht. */
function Name({ x }: { x: X }) {
  const { e, setE, probleme } = x;
  return (
    <>
      <Feld beschriftung={t('automatisierung.ui.name')}>
        <input
          id="auto-name"
          value={e.name}
          maxLength={AUTOMATISIERUNG_GRENZEN.name}
          onChange={(y) => setE({ ...e, name: y.target.value })}
          required
        />
      </Feld>
      <Probleme liste={probleme} ort="grunddaten" />
    </>
  );
}

/** Weitere Angaben: Reihenfolge und Beschreibung – selten gebraucht, deshalb unter dem Ablauf. */
function WeitereAngaben({ x }: { x: X }) {
  const { e, setE, klappe } = x;
  return (
    <Bereich
      id="grunddaten"
      titel={t('automatisierung.ui.bereich.weitere')}
      klappe={klappe('grunddaten')}
      kurz={t('automatisierung.ui.bereich.reihenfolge', { reihenfolge: e.reihenfolge })}>
      <div className="raster">
        <Feld
          beschriftung={
            <>
              {t('automatisierung.ui.reihenfolge')} <small>{t('automatisierung.ui.reihenfolge.hilfe')}</small>
            </>
          }>
          <input
            id="auto-reihenfolge"
            type="number"
            min={REIHENFOLGE.min}
            max={REIHENFOLGE.max}
            value={e.reihenfolge}
            onChange={(y) => setE({ ...e, reihenfolge: Number(y.target.value) })}
          />
        </Feld>
        <Feld beschriftung={t('automatisierung.ui.beschreibung.feld')} className="breit">
          <textarea rows={2} value={e.beschreibung} onChange={(y) => setE({ ...e, beschreibung: y.target.value })} />
        </Feld>
      </div>
    </Bereich>
  );
}

/** Speicherleiste mit „Testen“ und Löschen – mitgelieferte (#1174) statt Löschen mit Erklärung. */
function Leiste({ x, k, testen }: { x: X; k: Kontextdaten; testen: () => void }) {
  const { a, ent, sendet, probleme, meldung, aktion } = x;
  return (
    <Speicherleiste
      ent={ent}
      gegenstand={t('automatisierung.ui.gegenstand')}
      sendet={sendet}
      ungueltig={probleme.length > 0}
      formular="auto-formular"
      meldung={meldung?.art === 'schlecht' ? meldung : undefined}
      weitere={
        <Knopf
          gesperrt={a ? false : { titel: t('automatisierung.ui.testen'), grund: t('automatisierung.ui.testen.erst-speichern') }}
          onClick={testen}>
          {t('automatisierung.ui.testen')}
        </Knopf>
      }
      loeschen={
        a
          ? {
              text: t('automatisierung.ui.loeschen'),
              rueckfrage: {
                titel: t('automatisierung.ui.loeschen.frage', { name: a.name }),
                text: t('automatisierung.ui.loeschen.text'),
                ja: t('automatisierung.ui.loeschen'),
              },
              onClick: () => {
                void aktion(async () => {
                  await automatisierungApi.automatisierungLoeschen(a.id);
                  loeseWache();
                  geheZu('/werkbank/automatisierungen', true);
                }, t('automatisierung.ui.geloescht'));
              },
              // Mitgeliefert (#1174): nicht löschbar – das Paket legte sie wieder an. Statt eines fehlenden Knopfs die Erklärung.
              // Verwaist (#1586: Paket weg oder Stand ungültig) lässt sie sich löschen – sonst eine Sackgasse.
              gesperrt: a.herkunft === 'eigen' || istVerwaist(a, a.probleme, k.pakete) ? null : mitgeliefertSperre(a, k),
            }
          : undefined
      }
    />
  );
}

export function AutomatisierungEditor({ z, id }: { z: AutomatisierungenZustand; id: string }) {
  const x = useEditor(z, id);
  const { k, neu, a, b, hatFehler, meldung, speichern, ent, klappe, probleme } = x;
  const test = useTesten(x, () => void z.laden());
  if (!k)
    return z.fehler ? (
      <div className="hinweis schlecht">
        <p>{z.fehler}</p>
      </div>
    ) : (
      <p className="leise">{t('automatisierung.ui.lade')}</p>
    );
  if (!neu && !a)
    return (
      <div className="platzhalter">
        <p>{t('automatisierung.nicht-gefunden')}</p>
      </div>
    );
  return (
    <div className="editorform automatisierung">
      <EditorKopf x={x} z={z} />
      {meldung && (
        <div className={`hinweis ${meldung.art}`}>
          <p>{meldung.text}</p>
        </div>
      )}
      <form
        id="auto-formular"
        className="editorform"
        onSubmit={(x) => {
          x.preventDefault();
          void speichern();
        }}
        onKeyDown={ent.tasten}>
        <Name x={x} />
        <LaeuftAls a={a} k={k} />
        <TestErgebnis test={test} />
        <Ablauf x={x} k={k} z={z} test={test} />
        {!x.e.dann.length && <Probleme liste={probleme} ort="dann" />}
        {b.leiste(hatFehler, t('automatisierung.ui.bereiche'))}
        <WeitereAngaben x={x} />
      </form>
      {a && (
        <>
          <Verlauf a={a} k={k} d={x.d.typ} klappe={klappe('verlauf')} />
          {aussenKarten(a).length > 0 && <Zustellungen a={a} klappe={klappe('zustellungen')} />}
          <Fassungen art="automatisierung" eintrag={a.id} stand={a.version} nachher={() => z.laden()} klappe={klappe('fassungen')} />
        </>
      )}
      <Leiste x={x} k={k} testen={() => test.oeffne()} />
      <TestFenster x={x} k={k} test={test} />
    </div>
  );
}
