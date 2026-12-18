import { AnsichtSymbol } from '../Symbol';
import { KONTO_SYMBOLE } from '../werkbank/bereichsymbole';
import { darfVerwalten, hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { bereichName } from '../../../shared/src/werkbankansicht';
import { Dreiteilung } from '../bereiche';
import { Link } from '../ort';
import { Listenkopf } from '../Listenkopf';
import { Symbol } from '../Symbol';
import { StillerRundgangHinweis } from '../entdecken/besuch';
import { letzteAblage } from './rueckweg';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { useProfilZustand } from './useProfil';
import { ort, useGliederung, type Gruppe } from './gliederung';
import { emailAnzeige } from '../../../shared/src/schutzart';

/**
 * Mein Konto (#69) in der Dreiteilung wie Ablage und Werkbank (#1826): links die Gruppen, in der Mitte die Unterpunkte
 * der gewählten Gruppe, rechts das Formular. Am Handy Schritt für Schritt, mit dem Weg zurück oben in jeder Spalte.
 * Gliederung und Adressen: gliederung.tsx.
 */
export function Profil({ teile = [] }: { teile?: string[] }) {
  const { laufwerk } = useKonto();
  const gliederung = useGliederung(laufwerk);
  const { gruppe, punkt, gewaehlt, ebene } = ort(gliederung, teile);
  // Am Rechner zeigt /profil Konto → Name, am Handy die Gruppen (`an-vorgabe` statt `an`, profil.css).
  // Eingaben bleiben beim Wechsel der Gruppen und Unterpunkte erhalten (#1279).
  const z = useProfilZustand();
  const mitte = gruppe.punkte.length > 0;
  return (
    <Dreiteilung ort="konto" ebene={ebene} mitte={mitte} offen={`${gruppe.k}/${punkt?.k ?? ''}`}>
      <aside className="spalte sichten" aria-label={t('profil.profil.bereiche-des-profils')}>
        {/* #1302: von jeder Seite in „Mein Konto“ ein sichtbarer Weg zurück – zur zuletzt besuchten Seite der Ablage. */}
        <p className="zurueck-ablage">
          <Link to={letzteAblage()} className="verweis" anker="konto.zurueck">
            <Symbol name="pfeil-links" /> {t('profil.profil.zurueck-zur-ablage')}
          </Link>
        </p>
        {/* #1523: stiller Hinweis auf den Rundgang „Mein Konto“ beim ersten Besuch – startet nicht von selbst. */}
        <StillerRundgangHinweis seite="konto" />
        <Wer />
        <nav className="sichtliste kontoleiste">
          {gliederung.map((g) => (
            <Link
              key={g.k}
              to={`/profil/${g.k}`}
              className={`sicht ${g !== gruppe ? '' : ebene === 'bereiche' ? 'an-vorgabe' : 'an'}`}
              anker={g.anker ?? `konto.bereich:${g.k}`}>
              <AnsichtSymbol name={KONTO_SYMBOLE[g.k]} className="leistensymbol" />
              <span className="nm">{g.name}</span>
            </Link>
          ))}
        </nav>
      </aside>
      <section className="spalte liste" aria-label={gruppe.name}>
        <Zurueck to="/profil" text={t('oberflaeche.app.mein-konto')} />
        <Unterpunkte gruppe={gruppe} offen={gewaehlt ? punkt?.k : undefined} erster={punkt?.k} />
      </section>
      <section className="spalte mappe" aria-label={punkt && mitte ? punkt.titel : gruppe.name}>
        {mitte ? (
          <Zurueck to={`/profil/${gruppe.k}`} text={gruppe.name} />
        ) : (
          <Zurueck to="/profil" text={t('oberflaeche.app.mein-konto')} />
        )}
        <div className="einspaltig schmal konto-formular">{mitte ? punkt?.inhalt(z) : gruppe.seite?.()}</div>
      </section>
    </Dreiteilung>
  );
}

/** Wer bin ich? Oben links: Name, E-Mail-Adresse und – wer verwalten darf – welche Bereiche. */
function Wer() {
  const { ich } = useKonto();
  return (
    <div className="konto-wer">
      <h2 className="h3">{t('oberflaeche.app.mein-konto')}</h2>
      <p className="leise klein">
        <strong>{ich.name || ich.email}</strong>
        {ich.name && emailAnzeige(ich.email) && (
          <>
            <br />
            {ich.email}
          </>
        )}
      </p>
      {darfVerwalten(ich) && (
        <p className="leise klein">
          {t('profil.verwaltung.titel')}:{' '}
          {hatGesamt(ich) ? t('werkbank.verwaltungsrecht.chip.gesamt') : (ich.verwaltung ?? []).map(bereichName).join(', ')}
        </p>
      )}
    </div>
  );
}

/**
 * Mitte: die Unterpunkte der Gruppe. Am Rechner ist ohne Wahl der erste geöffnet und deshalb hervorgehoben
 * (`an-vorgabe`, profil.css) – am Handy steht die Liste dann allein da, ohne Hervorhebung.
 */
function Unterpunkte({ gruppe, offen, erster }: { gruppe: Gruppe; offen?: string; erster?: string }) {
  if (!gruppe.punkte.length) return null;
  return (
    <>
      <Listenkopf titel={gruppe.name} beschreibung={gruppe.beschreibung} className="konto-kopf" />
      <ul className="mappenliste kontopunkte">
        {gruppe.punkte.map((x) => (
          <li key={x.k}>
            <Link
              to={`/profil/${gruppe.k}/${x.k}`}
              className={`eintrag werk ${x.k === offen ? 'an' : !offen && x.k === erster ? 'an-vorgabe' : ''}`}>
              <span className="titel">{x.titel}</span>
              <span className="unter">{x.unter}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Am Handy (#1826) oben in jeder Spalte der Weg einen Schritt zurück; am Rechner unsichtbar. */
function Zurueck({ to, text }: { to: string; text: string }) {
  return (
    <p className="konto-zurueck">
      <Link to={to} className="verweis zur-liste">
        <Symbol name="pfeil-links" /> {text}
      </Link>
    </p>
  );
}
