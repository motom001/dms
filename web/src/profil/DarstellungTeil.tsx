import { useState } from 'react';
import { FAVORIT_ERWAEHNT, FAVORIT_ERWAEHNT_WAHL, favoritErwaehntWahl } from '../../../shared/src/erwaehnen';
import { ZusammenfassungEinstellen } from './Zusammenfassung';
import { kontoApi } from '../api/konto';
import { bereicheZuruecksetzen } from '../bereiche';
import { useDaten } from '../daten';
import { GRUNDLAGEN, leseSchrift, SCHRIFTEN, setzeSchrift, type Schrift } from '../design';
import { Farbfelder } from '../werkbank/Designs';
import { useKonto } from '../konto';
import { Hilfe } from '../Hilfe';
import { Link } from '../ort';
import { t, tn } from '../sprache';
import { FeldGruppe, Knopf, Schalter, Umschalter } from '../bausteine';
import type { ProfilZustand } from './useProfil';
import { browserMeldungAn, browserMeldungErlaubnis, setzeBrowserMeldung, TAB_NEUES, tabNeuesAn } from '../tabzeichen';

/** Mein Konto → Darstellung (#1279 aus Profil.tsx gezogen, seit #1826 je Unterpunkt). */
export function DesignBlatt() {
  const d = useDaten();
  return (
    <div className="blatt">
      <h2 className="h3">{t('profil.profil.design')}</h2>
      <p className="leise">{t('profil.profil.gilt-fuer-dein-konto')}</p>
      <FeldGruppe beschriftung={t('profil.profil.design')} beschriftungVerbergen>
        <div className="designwahl">
          <label>
            <input
              type="radio"
              name="design"
              checked={!d.einstellungen.design || !d.designs.some((x) => x.id === d.einstellungen.design)}
              onChange={() => d.setzeEinstellung('design', null)}
            />
            <span className="nm">
              <strong>{t('profil.profil.standard')}</strong>
              <span className="leise klein">
                {t('profil.profil.zurzeit')} {d.designs.find((x) => x.id === d.standardDesign)?.name ?? '–'}
              </span>
            </span>
          </label>
          {d.designs.map((x) => (
            <label key={x.id}>
              <input
                type="radio"
                name="design"
                checked={d.einstellungen.design === x.id}
                onChange={() => d.setzeEinstellung('design', x.id)}
              />
              <span className="nm">
                <strong>{x.name}</strong>
                <span className="leise klein">
                  <Farbfelder d={x} /> {GRUNDLAGEN[x.grundlage]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </FeldGruppe>
    </div>
  );
}

/** #420: Die Startseite steuert, was du siehst – deshalb unter Darstellung. */
export function StartseiteBlatt() {
  const d = useDaten();
  return (
    <div className="blatt" data-anker="konto.startseite">
      <h2 className="h3">{t('profil.profil.startseite')}</h2>
      <p className="leise">{t('profil.profil.die-startseite-der-ablage')}</p>
      <Schalter
        an={d.einstellungen.startseite !== false}
        setze={(an) => d.setzeEinstellung('startseite', an ? null : false)}
        beschriftung={t('profil.profil.mit-der-startseite-beginnen')}
        hinweis={t('profil.profil.aus-nach-der-anmeldung')}
      />
      {/* #2142: Kacheln wählt man auf der Startseite selbst („Startseite anpassen“), nicht mehr hier. */}
      {d.einstellungen.startseite !== false && (
        <p className="leise">
          {t('profil.profil.kacheln-auf-der-startseite')}{' '}
          <Link to="/ablage/start?anpassen" className="verweis">
            {t('ablage.startseite.anpassen')}
          </Link>
        </p>
      )}
      {/* Tipp des Tages (#832): an (Vorgabe) oder aus; „Ablago entdecken“ zeigt alle Tipps trotzdem. */}
      <div data-anker="konto.tipps">
        <Schalter
          an={d.einstellungen.tipps !== false}
          setze={(an) => d.setzeEinstellung('tipps', an ? null : false)}
          beschriftung={t('entdecken.konto.tipps')}
          hinweis={t('entdecken.konto.tipps.hilfe')}
        />
      </div>
    </div>
  );
}

/** Neues hervorheben (#1826): geänderte Mappen in Listen und Neues im Tab – beides Punkte, die auf Neues zeigen. */
export function HervorhebenBlatt() {
  const d = useDaten();
  return (
    <>
      {/* #725: Darstellung, keine Benachrichtigung – deshalb hier statt unter Benachrichtigungen. */}
      <div className="blatt">
        <h2 className="h3">{t('profil.profil.geaenderte-mappen')}</h2>
        <Schalter
          an={d.einstellungen.geaenderte_hervorheben !== false}
          setze={(an) => d.setzeEinstellung('geaenderte_hervorheben', an ? null : false)}
          beschriftung={t('profil.profil.geaenderte-favoriten-und-eigene')}
          hinweis={t('profil.profil.mit-einem-punkt-vor')}
        />
      </div>

      {/* #1625: Zahl im Titel und Punkt im Symbol des Tabs (#922) – je Konto, Vorgabe an. */}
      <div className="blatt" data-anker="konto.tab-neues">
        <h2 className="h3">{t('profil.profil.tab-neues-titel')}</h2>
        <Schalter
          an={tabNeuesAn(d.einstellungen)}
          setze={(an) => d.setzeEinstellung(TAB_NEUES, an ? null : false)}
          beschriftung={t('profil.profil.tab-neues')}
          hinweis={t('profil.profil.tab-neues-hinweis')}
        />
        {/* #2196: Die Benachrichtigung des Browsers steht unter Benachrichtigungen; hier nur der Weg dorthin. */}
        <p className="leise klein">
          {tn('profil.profil.browser-meldung-woanders', {
            link: (
              <Link to="/profil/benachrichtigungen/browser" className="verweis">
                {t('profil.profil.browser-meldung-woanders-link')}
              </Link>
            ),
          })}
        </p>
      </div>
    </>
  );
}

export function SpaltenBlatt({ z }: { z: ProfilZustand }) {
  const { ich } = useKonto();
  const { ansicht, setAnsicht } = z;
  return (
    <div className="blatt">
      <h2 className="h3">{t('profil.profil.darstellung-auf-diesem-geraet')}</h2>
      <p className="leise">{t('profil.profil.die-breite-der-bereiche')}</p>
      <div className="knoepfe">
        <Knopf
          symbol="zuruecksetzen"
          onClick={() => {
            bereicheZuruecksetzen(ich.id);
            setAnsicht(true);
          }}>
          {t('profil.profil.standard-darstellung')}
        </Knopf>
      </div>
      {ansicht && (
        <p className="gutertext" role="status">
          {t('profil.profil.breiten-zurueckgesetzt')}
        </p>
      )}
    </div>
  );
}

export function EntwicklerBlatt({ z }: { z: ProfilZustand }) {
  const { aktualisieren } = useKonto();
  const { entwickler, setEntwickler } = z;
  return (
    <div className="blatt">
      <h2 className="h3">{t('profil.profil.entwicklermodus')}</h2>
      <p className="leise">{t('profil.profil.zeigt-unten-rechts-bei')}</p>
      <Schalter
        an={entwickler}
        beschriftung={t('profil.profil.zeitmessung-anzeigen')}
        setze={(an) => {
          setEntwickler(an);
          void kontoApi
            .entwicklermodus(an)
            .then(aktualisieren)
            .catch(() => setEntwickler(!an));
        }}
      />
    </div>
  );
}

/** Mein Konto → Benachrichtigungen (seit #1826 je Unterpunkt): tägliche Zusammenfassung und Favoriten. */
export function ZusammenfassungBlatt() {
  return (
    <div className="blatt" data-anker="konto.zusammenfassung">
      <h2 className="h3">{tn('profil.profil.aufgaben', { hilfe: <Hilfe ort="profil.benachrichtigungen" /> })}</h2>
      <p className="leise">
        {tn('profil.profil.mappen-mit-offenen-aufgaben', { b: <strong>{t('profil.profil.taegliche-zusammenfassung')}</strong> })}
      </p>
      <ZusammenfassungEinstellen />
    </div>
  );
}

/**
 * Mein Konto → Benachrichtigungen → Im Browser – auf diesem Gerät (#922 Stufe 2, seit #2196 hier statt unter
 * Darstellung): je Gerät, nur nach Zustimmung, ohne Inhalt. Braucht „Neues im Tab“ (Darstellung), das die Zahl zählt.
 */
export function BrowserBlatt() {
  const d = useDaten();
  const { ich } = useKonto();
  const [meldung, setMeldung] = useState(() => browserMeldungAn(ich.id));
  const erlaubnis = browserMeldungErlaubnis();
  return (
    <div className="blatt" data-anker="konto.browser-meldung">
      <h2 className="h3">{t('profil.gliederung.browser')}</h2>
      {/* #922 Stufe 2: Benachrichtigung des Browsers – je Gerät, nur nach Zustimmung, ohne Inhalt. */}
      <Schalter
        an={meldung && tabNeuesAn(d.einstellungen)}
        gesperrt={!tabNeuesAn(d.einstellungen) || erlaubnis === 'fehlt'}
        setze={async (an) => {
          await setzeBrowserMeldung(ich.id, an);
          setMeldung(an);
        }}
        beschriftung={t('profil.profil.browser-meldung')}
        hinweis={
          erlaubnis === 'fehlt'
            ? t('profil.profil.browser-meldung-fehlt')
            : erlaubnis === 'denied'
              ? t('profil.profil.browser-meldung-abgelehnt')
              : t('profil.profil.browser-meldung-hinweis')
        }
      />
      {!tabNeuesAn(d.einstellungen) && (
        <p className="hinweis info">
          {tn('profil.profil.browser-meldung-braucht-tab', {
            link: (
              <Link to="/profil/darstellung/hervorheben" className="verweis">
                {t('profil.profil.browser-meldung-braucht-tab-link')}
              </Link>
            ),
          })}
        </p>
      )}
    </div>
  );
}

/** Favorit = Abo (#422): Stern an einer Mappe heißt auch „bei Änderungen benachrichtigen“. */
export function FavoritenBlatt() {
  const { favoritenBenachrichtigung } = useKonto();
  const d = useDaten();
  return (
    <div className="blatt" id="favoriten">
      <h2 className="h3">{tn('profil.profil.favoriten-2', { hilfe: <Hilfe ort="profil.favoriten" /> })}</h2>
      <p className="leise">{tn('profil.profil.was-dir-wichtig-ist', { b: <strong>{t('profil.profil.eine')}</strong> })}</p>
      {/* #506: Hat die Werkbank die Benachrichtigung für dich abgeschaltet, fehlt der Schalter; die Einstellung bleibt. */}
      {favoritenBenachrichtigung ? (
        <Schalter
          an={d.einstellungen.favoriten_benachrichtigen !== false}
          setze={(an) => d.setzeEinstellung('favoriten_benachrichtigen', an ? null : false)}
          beschriftung={t('profil.profil.bei-aenderungen-an-meinen')}
        />
      ) : (
        <p className="hinweis info">{t('profil.favoriten.abgeschaltet')}</p>
      )}
      {/* Erwähnen mit @ (#889): Wird ein Favorit in einer Notiz oder einem Feld erwähnt – sofort, täglich, nie. */}
      <p id="favorit-erwaehnt">{t('profil.favoriten.erwaehnt.hilfe')}</p>
      <Umschalter
        wert={favoritErwaehntWahl(d.einstellungen[FAVORIT_ERWAEHNT])}
        setze={(x) => d.setzeEinstellung(FAVORIT_ERWAEHNT, x === 'zusammenfassung' ? null : x)}
        beschriftung={t('profil.favoriten.erwaehnt')}
        wahlen={FAVORIT_ERWAEHNT_WAHL.map((w) => ({ wert: w, text: t(`profil.favoriten.erwaehnt.${w}`) }))}
      />
    </div>
  );
}

/** Schriftgröße je Gerät (#69: aus dem Benutzermenü hierher). */
export function SchriftWahl() {
  const { ich } = useKonto();
  const [schrift, setSchrift] = useState<Schrift>(() => leseSchrift(ich.id));
  return (
    <div className="blatt" data-anker="konto.schrift">
      <h2 className="h3">{t('profil.profil.schriftgroesse-auf-diesem-geraet')}</h2>
      <p className="leise">{t('profil.profil.gilt-nur-fuer-das')}</p>
      {/* Umschalter (#1215, C17): jede Wahl in ihrer eigenen Schriftgröße. */}
      <Umschalter
        beschriftung={t('profil.profil.schriftgroesse')}
        wert={schrift}
        setze={(k) => {
          setSchrift(k);
          setzeSchrift(ich.id, k);
        }}
        wahlen={(Object.keys(SCHRIFTEN) as Schrift[]).map((k) => ({
          wert: k,
          text: <span style={{ fontSize: `${13 * SCHRIFTEN[k].skala}px` }}>{SCHRIFTEN[k].name}</span>,
        }))}
      />
    </div>
  );
}
