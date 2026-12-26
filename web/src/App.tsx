import { useEffect, useId, useRef, useState } from 'react';
import { abwesenheitWirkt } from '../../shared/src/model';
import { heuteIn } from '../../shared/src/sichten';
import { leseSchrift, wendeSchriftAn } from './design';
import { kontoApi } from './api/konto';
import { Etikett, Knopf, KnopfLink } from './bausteine';
import { Symbol } from './Symbol';
import { Ablage } from './ablage/Ablage';
import { useDaten } from './daten';
import { useKonto } from './konto';
import { geheZu, Link, useOrt } from './ort';
import { Messpanel } from './Messpanel';
import { logoUrl, Marke, schriftzugVon } from './Marke';
import { ApiDoku } from './profil/ApiDoku';
import { KontoFenster } from './profil/KontoFenster';
import { ablageUnterKonto, letzteAblage, merkeAblage, merkeVorEntdecken } from './profil/rueckweg';
import { Werkbank } from './werkbank/Werkbank';
import { GeradeImModus } from './werkbank/GeradeImModus';
import { Verwaltungsbalken } from './verwaltungsbalken';
import { WartungsBanner } from './wartung';
import { NeuKnopf, PostAblage } from './ablage/NeuePost';
import { SucheOben } from './ablage/SucheOben';
import { Begleiter } from './begleiter/Begleiter';
import { PostKamera } from './ablage/PostKamera';
import { Teilen } from './ablage/Teilen';
import { ErreichbarkeitsBanner, useBeiWiederErreichbar } from './erreichbar';
import { Pikto } from './piktogramme';
import { UeberDms } from './UeberDms';
import { ADMIN_START, startseiteVon } from '../../shared/src/startseite';
import { t, tn } from './sprache';
import { gebietsschema } from '../../shared/src/sprache';
import { EntdeckenFenster } from './entdecken/EntdeckenFenster';
import { RundgangAnzeige } from './entdecken/Rundgang';
import { EntdeckenWerkzeuge } from './entdecken/werkzeuge';
import { Kennenlernen } from './kennenlernen/Kennenlernen';
import { RundgangFrage, useKennenlernenBeimBesuch } from './kennenlernen/Drumherum';
import { useRundgangBeimBesuch } from './entdecken/besuch';
import {
  browserMeldungAn,
  setzeTabSymbol,
  tabNeuesAn,
  tabTitel,
  tabZahl,
  useBrowserMeldung,
  useHintergrundStand,
  BROWSER_MELDUNG_GEAENDERT,
} from './tabzeichen';
import { emailAnzeige } from '../../shared/src/schutzart';
import { Profilbild } from './profil/Profilbild';
import { AuftragFertigZeilen, useAuftragWache } from './AuftragFertig';
import { useAuftragFertig } from './auftrag-fertig';
import { PaketRundeZeile, rundeMeldetSich } from './PaketRundeZeile';
import { usePaketRunde } from './paket-runde';

export function App() {
  const { pfad, suche } = useOrt();
  const d = useDaten();
  const {
    ich,
    abmelden,
    vertretung,
    hinweise,
    linkHinweise,
    aktualisieren,
    version,
    zweifaktor,
    passkey,
    verwaltung,
    verwaltungsmodus,
    verwalten,
    verwaltungBeenden,
  } = useKonto();
  // Nach einem Ausfall (#122): gemeinsame Daten neu holen; „Ansicht neu laden“ baut den Inhalt neu auf.
  const [ansicht, setAnsicht] = useState(0);
  const [suchplatz, setSuchplatz] = useState<HTMLElement | null>(null);
  useBeiWiederErreichbar(() => void d.neuLaden());
  // Verwaltungsmodus (#819): Der Server liefert `rolle: 'admin'` nur, solange er läuft.
  const admin = ich.rolle === 'admin';
  const teile = pfad.split('/').filter(Boolean);
  const bereich = teile[0] === 'werkbank' || teile[0] === 'profil' ? teile[0] : teile[0] === 'api-doku' ? 'profil' : 'ablage';
  // Titel und Symbol im Browser-Tab aus dem Design (#72).
  const marke = schriftzugVon(d.meinDesign) || 'Ablago';
  const symbol = logoUrl(d.meinDesign);
  const entdeckenSeite = teile[0] === 'entdecken';
  const kontoFenster = teile[0] === 'profil';
  // Neues im Tab (#922): Zahl im Titel, Punkt im Symbol – nur Zahlen, nicht in Vertretung; im Hintergrund einmal je Minute.
  // Abschaltbar je Konto (#1625): dann weder Zahl noch Punkt noch Nachfragen im Hintergrund.
  const tabAn = !vertretung && tabNeuesAn(d.einstellungen);
  const neu = tabAn ? tabZahl(d.zaehler) : 0;
  useHintergrundStand(tabAn && d.geladen, d.auffrischen);
  // Stufe 2: Benachrichtigung des Browsers – nur auf Wunsch je Gerät, ohne Inhalt, nicht im Verwaltungsmodus.
  const [meldungAn, setMeldungAn] = useState(() => browserMeldungAn(ich.id));
  useEffect(() => {
    const neuLesen = () => setMeldungAn(browserMeldungAn(ich.id));
    neuLesen();
    addEventListener(BROWSER_MELDUNG_GEAENDERT, neuLesen);
    return () => removeEventListener(BROWSER_MELDUNG_GEAENDERT, neuLesen);
  }, [ich.id]);
  useBrowserMeldung(tabAn && !admin && d.geladen && meldungAn, neu, marke);
  // Fertige Aufträge ruhig melden (#2181): Zeile oben, Punkt im Tab, Benachrichtigung des Browsers – auch im Verwaltungsmodus,
  // denn sie nennt nur, dass ein Auftrag fertig ist. „Neues im Tab“ aus schaltet Punkt und Benachrichtigung mit ab.
  useAuftragWache({ pfad, browserMeldung: tabAn && meldungAn, marke });
  const auftragFertig = useAuftragFertig().fertig.some((f) => f.zeile);
  useEffect(() => {
    document.title = tabTitel(
      `${marke} – ${entdeckenSeite ? t('entdecken.menue') : { ablage: t('oberflaeche.app.ablage'), werkbank: t('oberflaeche.app.werkbank'), profil: t('oberflaeche.app.mein-konto') }[bereich]}`,
      neu,
    );
  }, [marke, bereich, entdeckenSeite, neu]);
  const paketRunde = usePaketRunde();
  const rundeOffen = rundeMeldetSich(paketRunde) && !(paketRunde?.fenster && pfad === paketRunde.pfad);
  const punkt = neu > 0 || (tabAn && (auftragFertig || rundeOffen));
  useEffect(() => {
    void setzeTabSymbol(symbol, punkt);
  }, [symbol, punkt]);
  // Rundgänge von selbst (#831, #1512, #1522, #1523): bei der ersten Anmeldung bzw. beim ersten Besuch von Ablage,
  // Mappe und Werkbank – der Server entscheidet, was aussteht; nie in Vertretung (Regeln in entdecken/besuch.tsx).
  // Davor das Kennenlernen (#2520): Solange es offen ist, startet kein Rundgang.
  const ohneBesuch = !!vertretung || !d.geladen || entdeckenSeite;
  const kennenlernen = useKennenlernenBeimBesuch({ pfad, aus: ohneBesuch });
  useRundgangBeimBesuch({ pfad, aus: ohneBesuch || kennenlernen.haeltAn });
  // Rückweg aus „Mein Konto“ (#1302): die zuletzt besuchte Seite der Ablage.
  useEffect(() => {
    if (teile[0] === 'ablage') merkeAblage(pfad + location.search);
    // Aus „Ablago entdecken“ (#2405) geht es zurück, wo man war – auch in die Werkbank oder in „Mein Konto“.
    if (['ablage', 'werkbank', 'profil'].includes(teile[0])) merkeVorEntdecken(pfad + location.search);
  }, [pfad, suche, bereich, entdeckenSeite]); // eslint-disable-line react-hooks/exhaustive-deps -- teile folgt aus pfad
  // Schriftgröße dieses Geräts (#69: gewählt in Profil → Darstellung). Nur anwenden, nicht speichern: Ob schon eine
  // gewählt wurde, entscheidet über die Frage vor dem ersten Rundgang (#1737).
  useEffect(() => {
    wendeSchriftAn(leseSchrift(ich.id));
  }, [ich.id]);

  useEffect(() => {
    // Startseite (#721, #819): im Verwaltungsmodus die Werkbank, sonst die Ablage.
    if (pfad === '/' || pfad.startsWith('/passwort/')) geheZu(admin && !vertretung ? ADMIN_START : '/ablage', true);
    // Zurück von der erneuten Anmeldung beim Anbieter (#241): Die Anmeldung ist frisch, der Modus beginnt ohne Abfrage.
    else if (teile[0] === 'werkbank' && new URLSearchParams(location.search).has('verwalten') && !admin && verwaltungsmodus.darf) {
      // Auch der Reiter „Werkbank“ ohne Modus kommt hierher (#1948); `?verwalten` fällt aus der Adresse.
      geheZu(pfad, true);
      void verwalten();
    }
    // Frühere Adressen
    else if (teile[0] === 'einrichtung') geheZu(`/werkbank/typen${teile[1] ? `/${teile[1]}` : ''}`, true);
    else if (teile[0] === 'benutzer') geheZu('/werkbank/benutzer', true);
  }, [pfad]); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim Wechsel der Adresse weiterleiten

  let inhalt;
  if (!d.geladen) inhalt = <p className="leise">{t('oberflaeche.app.lade')}</p>;
  else if (bereich === 'werkbank' && !admin)
    inhalt = <OhneModus paket={teile[1] === 'pakete' && new URLSearchParams(location.search).has('installieren')} />;
  else if (bereich === 'werkbank') inhalt = <Werkbank teile={teile} suchplatz={suchplatz} />;
  else if (teile[0] === 'api-doku') inhalt = <ApiDoku />;
  // Teilen → Ablago (#2002): nach dem Teilen aus einer anderen App, nach der Anmeldung.
  else if (teile[0] === 'teilen') inhalt = <Teilen />;
  // Mein Konto (#2198), Ablago entdecken (#2405): großes Fenster, darunter die zuletzt besuchte Seite der Ablage.
  else if (kontoFenster || entdeckenSeite) {
    const unten = new URL(ablageUnterKonto(letzteAblage(), d.einstellungen.startseite !== false), location.origin);
    inhalt = <Ablage teile={unten.pathname.split('/').filter(Boolean)} suche={unten.searchParams} />;
  } else inhalt = <Ablage teile={teile} suche={suche} />;

  return (
    <div className={`rahmen ${entdeckenSeite || kontoFenster ? 'ablage' : bereich}`}>
      {vertretung && (
        <div className="vertretungsbanner" role="alert">
          <p>
            {tn('oberflaeche.app.seit-alles-was-du', {
              b: <strong>{t('oberflaeche.app.du-agierst-als', { adminName: vertretung.adminName, wert: ich.name || ich.email })}</strong>,
              email: ich.email,
              uhrzeit: uhrzeit(vertretung.beginn),
            })}
          </p>
          <Knopf
            groesse="klein"
            onClick={() =>
              kontoApi.vertretungBeenden().then(() => {
                geheZu('/werkbank/benutzer', true);
                return aktualisieren();
              })
            }>
            {t('oberflaeche.app.zurueck-zum-eigenen-konto')}
          </Knopf>
        </div>
      )}
      {!vertretung && (hinweise.length > 0 || linkHinweise.length > 0) && <Hinweise />}
      {/* Technische Aufgaben (#719, #819): außerhalb des Modus nur, dass etwas anliegt – keine Einzelheiten. */}
      {!vertretung && verwaltung && !admin && (
        <div className="hinweisbanner" role="status" id="verwaltung-hinweis">
          <p>{t('konten.verwaltung.hinweis')}</p>
          <Knopf groesse="klein" onClick={verwalten}>
            {t('konten.verwaltung.anmelden')}
          </Knopf>
        </div>
      )}
      {/* #416: Pflicht eingeschaltet, während diese Sitzung lief – weiterarbeiten, aber deutlich darauf hinweisen. */}
      {!vertretung && zweifaktor.ausstehend && (
        <div className="hinweisbanner" role="alert" id="zweifaktor-hinweis">
          <p>{tn('oberflaeche.app.richte-sie-jetzt-ein', { b: <strong>{t('oberflaeche.app.die-zwei-faktor-anmeldung')}</strong> })}</p>
          {!(bereich === 'profil' && teile[2] === 'zwei-faktor') && (
            <KnopfLink to="/profil/sicherheit/zwei-faktor" groesse="klein">
              {t('oberflaeche.app.jetzt-einrichten')}
            </KnopfLink>
          )}
        </div>
      )}
      {/* #811: Passkey vorgeschrieben, während diese Sitzung lief – wie bei der Zwei-Faktor-Anmeldung (#416). */}
      {!vertretung && passkey.ausstehend && (
        <div className="hinweisbanner" role="alert" id="passkey-hinweis">
          <p>{tn('oberflaeche.app.passkey.richte-ihn-ein', { b: <strong>{t('oberflaeche.app.passkey.vorgeschrieben')}</strong> })}</p>
          {!(bereich === 'profil' && teile[2] === 'passkeys') && (
            <KnopfLink to="/profil/sicherheit/passkeys" groesse="klein">
              {t('oberflaeche.app.jetzt-einrichten')}
            </KnopfLink>
          )}
        </div>
      )}
      <ErreichbarkeitsBanner
        version={version}
        ansichtNeuLaden={() => {
          setAnsicht((n) => n + 1);
          void d.neuLaden();
        }}
      />
      <WartungsBanner admin={admin} abgemeldet={() => void aktualisieren()} />
      {/* Verwaltungsmodus (#819, #1252): in Werkbank und Mein Konto eine ruhige Zeile, in der Ablage der rote Balken. */}
      {admin && !vertretung && (
        <Verwaltungsbalken ruhig={bereich !== 'ablage' || entdeckenSeite} stand={verwaltungsmodus} beenden={verwaltungBeenden} />
      )}
      {/* #921: nur in der Werkbank und nur im Modus – wer außer mir gerade auch verwaltet. */}
      {admin && !vertretung && bereich === 'werkbank' && <GeradeImModus />}
      {/* Fertige Aufträge (#2181): ruhig unter den Balken, nicht über dem Verwaltungsmodus. */}
      {!vertretung && <AuftragFertigZeilen />}
      {/* Paket-Updates mit geschlossenem Fenster (#2501): Stand und Weg zurück. */}
      {!vertretung && <PaketRundeZeile />}
      <header className="kopf">
        <Link
          to={startseiteVon(vertretung ? undefined : ich.rolle, d.einstellungen.startseite === false)}
          className="marke"
          anker="kopf.logo"
          title={t('oberflaeche.app.zur-startseite')}>
          <Marke logo={logoUrl(d.meinDesign)} schriftzug={schriftzugVon(d.meinDesign)} />
          <span className="sr">{t('oberflaeche.app.startseite', { wert: schriftzugVon(d.meinDesign) ? '' : schriftzugVon(null) })}</span>
        </Link>
        {/* #819, #1948: Der Reiter „Werkbank“ steht für jede Person, die Ablago verwalten darf – auch außerhalb des Modus.
            Dann wirkt er wie „Ablago verwalten“ im Benutzermenü (`?verwalten`: erneut anmelden, danach im Modus). Die
            Rechtetrennung bleibt: Ohne Modus zeigt die Werkbank nichts, und wer nicht verwalten darf, sieht keinen Reiter. */}
        <nav className="bereiche" aria-label={t('oberflaeche.app.bereiche')} data-anker="kopf.bereiche">
          <Link to="/ablage" className={bereich === 'ablage' ? 'an' : ''}>
            {t('oberflaeche.app.ablage')}
          </Link>
          {(admin || verwaltungsmodus.darf) && !vertretung && (
            <Link to={admin ? '/werkbank' : '/werkbank?verwalten'} className={bereich === 'werkbank' ? 'an' : ''}>
              {t('oberflaeche.app.werkbank')}
            </Link>
          )}
        </nav>
        {/* #1218: ein Suchfeld oben auf jeder Seite; Enter führt in die erweiterte Suche. In der Werkbank (#2409) füllt
            ihre ausführliche Suche den Platz selbst – nur sie kennt die Bereiche, die die Person verwalten darf. */}
        {bereich === 'werkbank' ? <div className="suchplatz" ref={setSuchplatz} /> : d.geladen && <SucheOben />}
        {/* #649: „+ Neu“ nur in der Ablage – in der Werkbank wird eingerichtet, nicht abgelegt. */}
        {bereich === 'ablage' && <NeuKnopf />}
        <div className="konto">
          {/* Quellcode, Version und Lizenz stehen unter Benutzermenü → „Über Ablago“ (#430). */}
          <Benutzermenue an={bereich === 'profil'} abmelden={abmelden} />
        </div>
      </header>
      <main className="rumpf" key={ansicht}>
        {d.fehler && (
          <div className="hinweis schlecht">
            <p>{d.fehler}</p>
            <Knopf groesse="klein" onClick={() => d.neuLaden()}>
              {t('oberflaeche.app.erneut-versuchen')}
            </Knopf>
          </div>
        )}
        {inhalt}
      </main>
      {d.geladen && kontoFenster && <KontoFenster teile={teile} />}
      {d.geladen && entdeckenSeite && <EntdeckenFenster teile={teile} />}
      <PostAblage werkbank={bereich === 'werkbank'} />
      <PostKamera />
      <Kennenlernen />
      <RundgangFrage pfad={pfad} />
      <RundgangAnzeige />
      <EntdeckenWerkzeuge />
      {/* #1219, #1283: Assistent unten rechts auf jeder Seite – in Ablage, Werkbank und Konto an derselben Stelle, am Handy
          mit eigenem Streifen; Fragen, Tipps, Handbuch; öffnet sich nie von selbst. */}
      {d.geladen && <Begleiter werkbank={bereich === 'werkbank'} />}
      {ich.entwicklermodus && <Messpanel />}
    </div>
  );
}

/** Werkbank ohne Verwaltungsmodus (#819): der Weg hinein, für alle anderen ein klarer Satz. */
function OhneModus({ paket }: { paket: boolean }) {
  const { verwaltungsmodus, verwalten } = useKonto();
  if (!verwaltungsmodus.darf)
    return (
      <div className="leer">
        <p>{paket ? t('konten.verwaltung.werkbank.paket') : t('konten.verwaltung.werkbank.nicht')}</p>
      </div>
    );
  return (
    <div className="leer">
      <p>{t('konten.verwaltung.werkbank.text')}</p>
      <Knopf art="haupt" onClick={verwalten}>
        {t('konten.verwaltung.menue.verwalten')}
      </Knopf>
    </div>
  );
}

const uhrzeit = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'short', timeStyle: 'short' });

/** Hinweis an den Benutzer: Ein Administrator hat als er agiert, oder für sein Konto wurde ein Passwort-Link angezeigt. */
function Hinweise() {
  const { hinweise, linkHinweise, aktualisieren } = useKonto();
  const [weg, setWeg] = useState(false);
  if (weg) return null;
  return (
    <div className="hinweisbanner" role="status">
      <div>
        {linkHinweise.length > 0 && (
          <>
            <p>
              <strong>{t('oberflaeche.app.passwort-link.titel')}</strong> {t('oberflaeche.app.passwort-link.text')}
            </p>
            <ul>
              {linkHinweise.map((h) => (
                <li key={h.am}>{t('oberflaeche.app.passwort-link.eintrag', { uhrzeit: uhrzeit(h.am), von: h.von })}</li>
              ))}
            </ul>
          </>
        )}
        {hinweise.length > 0 && (
          <>
            <p>
              {tn('oberflaeche.app.um-einen-fehler-nachzustellen', {
                b: <strong>{t('konten.verwaltende.vertretung', { anzahl: hinweise.length })}</strong>,
              })}
            </p>
            <ul>
              {hinweise.map((h) => (
                <li key={h.id}>
                  {t('oberflaeche.app.bis', {
                    adminName: h.adminName,
                    uhrzeit: uhrzeit(h.beginn),
                    wert: h.ende ? uhrzeit(h.ende) : t('oberflaeche.app.jetzt-noch-nicht-beendet'),
                  })}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <Knopf
        groesse="klein"
        onClick={() => {
          setWeg(true);
          void kontoApi.hinweiseGesehen().then(aktualisieren);
        }}>
        {t('oberflaeche.app.verstanden')}
      </Knopf>
    </div>
  );
}

/**
 * Menü unter dem eigenen Namen (#69, #1331): Mein Konto, Verwalten, Fehler melden, Über Ablago (#430), Abmelden.
 * Leitsatz: Alles zur Hilfe steckt im Assistenten (Handbuch, Tipps, „Ablago entdecken“), das Menü ist für dein Konto.
 */
function Benutzermenue({ an, abmelden }: { an: boolean; abmelden: () => Promise<void> }) {
  const { ich, vertretung, verwaltungsmodus, verwalten, verwaltungBeenden, profilbild } = useKonto();
  const bildStand = profilbild?.an ? profilbild.bild : null;
  const [offen, setOffen] = useState(false);
  const [ueber, setUeber] = useState(false);
  const abwesend = abwesenheitWirkt(ich.abwesenheit, heuteIn());
  const rahmen = useRef<HTMLDivElement>(null);
  const menueId = useId();
  useEffect(() => {
    if (!offen) return;
    const zu = (e: Event) => {
      if (!rahmen.current?.contains(e.target as Node)) setOffen(false);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOffen(false);
    };
    const weg = () => setOffen(false);
    addEventListener('pointerdown', zu);
    addEventListener('keydown', taste);
    addEventListener('popstate', weg);
    return () => {
      removeEventListener('pointerdown', zu);
      removeEventListener('keydown', taste);
      removeEventListener('popstate', weg);
    };
  }, [offen]);
  return (
    <div className="benutzermenue" ref={rahmen}>
      {/* Baustein Knopf (#1215) im Aussehen der Kopfzeile (.textknopf.wer); der Pfeil ist ein Symbol (D5). */}
      {/* Aufklapper (#1215): Links und Handlungen, kein ARIA-Menü – ohne role="menu", das nur Menüpunkte enthalten dürfte. */}
      <Knopf
        art="eigen"
        className={`wer ${an ? 'an' : ''}`}
        data-anker="benutzermenue"
        aria-expanded={offen}
        aria-controls={offen ? menueId : undefined}
        onClick={() => setOffen(!offen)}>
        {profilbild && <Profilbild id={ich.id} name={ich.name || ich.email} stand={bildStand} kante={24} />}
        <span className="wer-name">{ich.name || ich.email}</span>
        {abwesend && (
          <span className="abwesend-punkt" title={t('oberflaeche.app.du-bist-abwesend')} aria-label={t('oberflaeche.app.abwesend')} />
        )}
        <Symbol name="pfeil-unten" />
      </Knopf>
      {offen && <div className="hy-schleier" aria-hidden="true" onClick={() => setOffen(false)} />}
      {offen && (
        <div className="menue" id={menueId}>
          <div className="menuekopf">
            {profilbild && <Profilbild id={ich.id} name={ich.name || ich.email} stand={bildStand} kante={48} />}
            <strong>{ich.name || ich.email}</strong>
            <span className="leise klein">
              {emailAnzeige(ich.email)}
              {verwaltungsmodus.darf
                ? `${emailAnzeige(ich.email) ? ' · ' : ''}${t(verwaltungsmodus.aktiv ? 'konten.verwaltung.menue.aktiv' : 'konten.verwaltung.menue.darf')}`
                : ''}
            </span>
            {vertretung && <Etikett art="warn">{t('oberflaeche.app.als-angemeldet', { wert: ich.name || ich.email })}</Etikett>}
            {abwesend && (
              <KnopfLink to="/profil/abwesenheit" art="link" groesse="klein" className="abwesend-hinweis">
                {t('oberflaeche.app.du-bist-abwesend-2', {
                  wert: ich.abwesenheit?.bis
                    ? t('oberflaeche.app.bis-2', { reverse: ich.abwesenheit.bis.split('-').reverse().join('.') })
                    : '',
                })}
              </KnopfLink>
            )}
          </div>
          {/* #418: Kein „Zurück zum eigenen Konto“ hier – der Rückweg ist nur der gelbe Banner. In Vertretung zeigt
              „Mein Konto“ das Konto des vertretenen Benutzers; damit es nicht verwechselt wird, heißt es dann so. */}
          {/* Jeder Weg nur einmal (#175, #1331): Darstellung, Abwesenheit, Laufwerk usw. sind Bereiche unter „Mein Konto“;
              Handbuch und „Ablago entdecken“ stehen im Assistenten unten rechts. */}
          <Link to="/profil" className="menuepunkt">
            <Pikto name="person" />
            {vertretung ? t('oberflaeche.app.konto-von', { wert: ich.name || ich.email }) : t('oberflaeche.app.mein-konto')}
          </Link>
          {/* #819: direkt unter „Mein Konto“, nur für Personen mit Verwaltungsrecht; im Modus „Verwaltung beenden“. */}
          {verwaltungsmodus.darf &&
            !vertretung &&
            (verwaltungsmodus.aktiv ? (
              <Knopf
                art="eigen"
                id="menue-verwaltung-beenden"
                className="menuepunkt"
                onClick={() => {
                  setOffen(false);
                  void verwaltungBeenden();
                }}>
                <Pikto name="beenden" />
                {t('konten.verwaltung.beenden')}
              </Knopf>
            ) : (
              <Knopf
                art="eigen"
                id="menue-verwalten"
                className="menuepunkt"
                onClick={() => {
                  setOffen(false);
                  void verwalten();
                }}>
                <Pikto name="verwalten" />
                {t('konten.verwaltung.menue.verwalten')}
              </Knopf>
            ))}
          <Link to="/profil/fehler-melden" className="menuepunkt">
            <Pikto name="fehler" />
            {t('oberflaeche.app.fehler-melden')}
          </Link>
          <Knopf
            art="eigen"
            className="menuepunkt"
            onClick={() => {
              setOffen(false);
              setUeber(true);
            }}>
            <Pikto name="info" />
            {t('oberflaeche.app.ueber-ablago')}
          </Knopf>
          <Knopf art="eigen" className="menuepunkt" onClick={abmelden}>
            <Pikto name="abmelden" />
            {t('oberflaeche.app.abmelden')}
          </Knopf>
        </div>
      )}
      {ueber && <UeberDms schliessen={() => setUeber(false)} />}
    </div>
  );
}
