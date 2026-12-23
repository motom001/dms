import type { ReactNode } from 'react';
import { Etikett, Schalter } from '../../bausteine';
import type { MitgelieferterAnbieter } from '../../../../shared/src/leistungen';
import { KATALOG_LINK_REL } from '../../../../shared/src/pakete';
import { darfVerlassen } from '../../ort';
import { rueckfrage } from '../../rueckfrage';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { Kopf } from '../Kopf';
import { PaketFlaeche, PaketReiter, useReiterAdresse, type PaketReiterArt } from '../pakete/reiter';
import { Herausgeber } from '../PaketVorschau';
import { dateitypenText, folgeDesAusschaltens, type MitgeliefertZustand } from './zustand';

const REITER_ALLE: PaketReiterArt[] = ['uebersicht', 'einstellungen'];
const REITER_OHNE: PaketReiterArt[] = ['uebersicht'];
/** Abschnitte der Übersicht mit Sprungmarke; jede andere steht in den Einstellungen. */
const UEBERSICHT = new Set(['macht', 'schalter']);

/**
 * Seite eines mitgelieferten Anbieters (#1570) unter Werkbank → Pakete, aufgebaut wie die eines Pakets (#2390): Übersicht
 * (was er macht, Schalter an/aus nach Muster A7, kein Entfernen) und seine Einstellungen – die aus den früheren Bereichen (Suche und Volltext, Archivfassung, andere
 * Dateitypen, „Neue PDFs automatisch verkleinern“) hierher umgezogen sind (`children`). Vor dem Ausschalten sagt eine
 * Rückfrage die Folge, ob es Ersatz gibt, und führt in den Katalog; ausgeschaltet steht das oben auf der Seite.
 */
export function MitgeliefertSeite({
  z,
  id,
  darfSchalten,
  children,
}: {
  z: MitgeliefertZustand;
  id: string;
  darfSchalten: boolean;
  children?: ReactNode;
}) {
  // Dieselben Register wie bei einem Paket (#2390). Sprungmarken alter Adressen (#1570) zeigen in die Einstellungen.
  const liste = children ? REITER_ALLE : REITER_OHNE;
  const marke = location.hash.slice(1);
  const { reiter, setze } = useReiterAdresse(liste, children && marke && !UEBERSICHT.has(marke) ? 'einstellungen' : 'uebersicht');
  const wechsel = (r: typeof reiter) =>
    void darfVerlassen().then((ok) => {
      if (ok) setze(r);
    });
  if (z.fehler)
    return (
      <div className="hinweis schlecht">
        <p>{z.fehler}</p>
      </div>
    );
  if (!z.stand) return <p className="leise">{t('werkbank.pakete.mitgeliefert.lade')}</p>;
  const a = z.stand.mitgeliefert.find((x) => x.id === id);
  if (!a)
    return (
      <div className="leer">
        <p>{t('werkbank.pakete.mitgeliefert.unbekannt')}</p>
      </div>
    );
  return (
    <div className="einspaltig paketseite">
      <Kopf
        ueber={t('werkbank.pakete.mitgeliefert.ueber')}
        hilfe="werkbank.pakete.mitgeliefert"
        titel={
          <>
            {a.name}
            <Herausgeber wer="app.ablago" geprueft />
            {!a.an && (
              <>
                {' '}
                <Etikett title={t('werkbank.pakete.mitgeliefert.aus.titel')}>{t('werkbank.pakete.mitgeliefert.aus')}</Etikett>
              </>
            )}
          </>
        }>
        <p className="leise">{t('werkbank.pakete.mitgeliefert.text')}</p>
      </Kopf>
      <PaketReiter reiter={reiter} liste={liste} setze={wechsel} />
      <PaketFlaeche reiter={reiter}>
        {reiter === 'einstellungen' ? (
          children
        ) : (
          <>
            <IstAus a={a} />
            <Angaben />
            <Macht a={a} />
            <Verwalten a={a} z={z} darfSchalten={darfSchalten} />
          </>
        )}
      </PaketFlaeche>
    </div>
  );
}

function KatalogLink({ href }: { href: string }) {
  return (
    <a className="verweis" href={href} target="_blank" rel={KATALOG_LINK_REL}>
      {t('werkbank.pakete.mitgeliefert.katalog')} <Symbol name="extern" />
    </a>
  );
}

/** „Paket verwalten“ mit dem Schalter (Muster A7): Einschalten sofort, Ausschalten erst nach der Rückfrage mit Folge und Ersatz. */
function Verwalten({ a, z, darfSchalten }: { a: MitgelieferterAnbieter; z: MitgeliefertZustand; darfSchalten: boolean }) {
  const f = folgeDesAusschaltens(a);
  const setze = async (an: boolean) => {
    if (!an) {
      const ja = await rueckfrage({
        titel: t('werkbank.pakete.mitgeliefert.ausschalten.titel', { name: a.name }),
        ja: t('werkbank.pakete.mitgeliefert.ausschalten.ja'),
        text: (
          <>
            {f.folge} {f.ersatz} <KatalogLink href={f.katalog} />
          </>
        ),
      });
      if (!ja) return;
    }
    await z.schalten(a.id, an);
  };
  return (
    <section className="blatt" id="schalter" aria-labelledby="paket-verwalten-titel" data-anker="werkbank.pakete.mitgeliefert.schalter">
      <h2 className="h3" id="paket-verwalten-titel">
        {t('werkbank.pakete.verwalten.titel')}
      </h2>
      <Schalter
        an={a.an}
        setze={setze}
        gesperrt={!darfSchalten}
        beschriftung={t('werkbank.pakete.mitgeliefert.schalter')}
        hinweis={darfSchalten ? t('werkbank.pakete.mitgeliefert.schalter.hinweis') : t('werkbank.pakete.mitgeliefert.schalter.nur-pakete')}
      />
    </section>
  );
}

/** Ausgeschaltet: oben in der Übersicht, was fehlt und wer es macht – wie bei einem angehaltenen Paket. */
function IstAus({ a }: { a: MitgelieferterAnbieter }) {
  if (a.an) return null;
  const f = folgeDesAusschaltens(a);
  return (
    <div className="hinweis warn" role="status">
      <p>
        {t('werkbank.pakete.mitgeliefert.ist-aus', { folge: f.folge, ersatz: f.ersatz })} <KatalogLink href={f.katalog} />
      </p>
    </div>
  );
}

/** Angaben wie bei jedem Paket: woher es kommt und wie es aktuell bleibt – mit Ablago selbst. */
function Angaben() {
  return (
    <section className="blatt" aria-labelledby="paket-angaben-titel">
      <h2 className="h3" id="paket-angaben-titel">
        {t('werkbank.pakete.angaben')}
      </h2>
      <dl className="eigenschaften">
        <dt>{t('werkbank.pakete.herkunft')}</dt>
        <dd>{t('werkbank.pakete.mitgeliefert.herkunft')}</dd>
        <dt>{t('werkbank.pakete.mitgeliefert.updates')}</dt>
        <dd>{t('werkbank.pakete.mitgeliefert.updates.wert')}</dd>
      </dl>
    </section>
  );
}

/** Was er macht: Tätigkeiten als Verben mit Dateitypen; technische Namen nur aufgeklappt für Fachleute. */
function Macht({ a }: { a: MitgelieferterAnbieter }) {
  return (
    <section className="blatt" id="macht">
      <h2 className="h3">{t('werkbank.pakete.mitgeliefert.bietet')}</h2>
      <table className="tabelle klein">
        <thead>
          <tr>
            <th>{t('werkbank.pakete.mitgeliefert.taetigkeit')}</th>
            <th>{t('werkbank.pakete.mitgeliefert.dateitypen')}</th>
          </tr>
        </thead>
        <tbody>
          {a.taetigkeiten.map((x) => (
            <tr key={x.leistung}>
              <td>{x.name}</td>
              <td>
                {dateitypenText(x.dateitypen)}
                {x.nur.map((n) => (
                  <span key={n} className="leise">
                    {' – '}
                    {t('werkbank.pakete.mitgeliefert.nur', { text: n })}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="klein">
        <summary>{t('werkbank.pakete.mitgeliefert.fachleute')}</summary>
        <ul>
          {a.taetigkeiten.map((x) => (
            <li key={x.leistung}>
              <code>{x.leistung}</code>
            </li>
          ))}
          <li>
            <code>{a.id}</code>
          </li>
        </ul>
      </details>
    </section>
  );
}
