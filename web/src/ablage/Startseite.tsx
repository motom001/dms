import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { datumDe, type Termin } from '../../../shared/src/fristen';
import type { StartKachel } from '../../../shared/src/startkacheln';
import { t, tn } from '../sprache';
import { aufgabenApi } from '../api/aufgaben';
import { mappenApi } from '../api/mappen';
import { useDaten } from '../daten';
import { useHandbuch } from '../Hilfe';
import { Listenkopf } from '../Listenkopf';
import { useKonto } from '../konto';
import { Link, useOrt } from '../ort';
import { titelOder } from '../seiten';
import { neuePost } from './NeuePost';
import { istTouch, postFotografieren } from './PostKamera';
import { Symbol } from '../Symbol';
import { darfPostAnlegen } from '../../../shared/src/model';
import { gebietsschema } from '../../../shared/src/sprache';
import { sichtName } from '../../../shared/src/beschriftung';
import { Kachel, Knopf } from '../bausteine';
import { useNachsehenAnzahl } from './Nachsehen';
import { KennenlernenAngebot } from '../kennenlernen/Drumherum';
import { KennenlernenLaufHinweis } from '../kennenlernen/Fertig';
import { GefragtHinweis } from '../kennenlernen/Gefragt';
import { KennenlernenMerkliste } from '../kennenlernen/Merkliste';
import { ThemenKarte, useThemenAngebot } from '../kennenlernen/ThemenKarte';
import { MappeKachel, SichtListeKachel, SichtZahlKachel } from './StartKacheln';
import { StartRaster, type KachelZusatz } from './StartRaster';

/**
 * Startseite der Ablage (#334), ruhig seit #1219: Begrüßung, vier Kacheln mit je einer Zahl und „Zuletzt geöffnet“.
 * Gesucht wird im Feld oben in der Kopfzeile (#1218); Fragen, Tipp des Tages und Handbuch stehen im Assistenten unten
 * rechts (#1219). Die Kacheln (Baustein Kachel, #1271) sind einheitlich neutral, nur die Zahl steht in der Akzentfarbe;
 * grün mit Haken nur, wenn leer „erledigt“ heißt – „Noch keine Favoriten“ steht leise (#1271).
 * Zu erledigen, Neue Post, Nächster Termin (#725, öffnet den Monat), eine wählbare Kachel (Favoriten oder eine Ansicht) und
 * „Zuletzt geöffnet“ (daneben „Alle anzeigen ›“ öffnet die Liste der letzten 25, #940). In einer leeren
 * Installation stattdessen drei Einstiege. Solange noch keine eigene Post da ist (nur Beispiele aus Paketen), steht oben
 * „Leg deinen ersten Brief ab“ mit Foto, Datei und weiteren Wegen (#1999).
 * Abschalten: im Profil (Einstellung „startseite“). Welche Kacheln in welcher Reihenfolge und Größe (#2142): „Startseite
 * anpassen“ unten auf der Seite (StartRaster.tsx), gespeichert in „startseite_kacheln“ (shared/src/startkacheln.ts); die
 * frühere Wahl der vierten Kachel („startseite_kachel“) wird beim ersten Lesen übernommen. Dazu kommen jede Ansicht als
 * Zahl oder Liste und angeheftete Mappen (StartKacheln.tsx).
 *
 * Ohne geöffnete Mappe nutzt sie Mitte und rechten Bereich zusammen (#429, `breit`): ein Raster mit vier Spalten, in
 * dem jede Kachel einen festen Schlüssel (`data-kachel`) hat. Mit geöffneter Mappe steht sie wie jede Liste in der Mitte.
 */
type Startdaten = { zuletzt: Array<{ id: string; typId: string; titel: string; am: string | null }>; leer: boolean; erstePost?: boolean };

/** Kachel „Nächster Termin“ (#725): Datum und Mappe des nächsten Termins; öffnet den Monat in „Zu erledigen“. */
function TerminKachel() {
  const d = useDaten();
  // Nächster Termin (#725): eigene Aufgaben mit Datum, Erinnerungen, Fristen an lesbaren Mappen.
  const [z, setZ] = useState<{ termin: Termin | null; ueberfaellig: number } | null>(null);
  const terminStand = useRef(-1);
  useEffect(() => {
    let aktuell = true;
    const nachgeladen = terminStand.current === d.stand;
    terminStand.current = d.stand;
    aufgabenApi.naechsterTermin().then(
      (x) => {
        if (aktuell) setZ(x);
      },
      () => {
        if (aktuell && !nachgeladen) setZ({ termin: null, ueberfaellig: 0 });
      },
    );
    return () => {
      aktuell = false;
    };
  }, [d.stand, d.frisch]);
  const zumMonat = () => {
    if (d.einstellungen.erledigen_ansicht !== 'monat' && d.einstellungen.erledigen_ansicht !== 'jahr')
      d.setzeEinstellung('erledigen_ansicht', 'monat');
  };
  const x = z?.termin;
  return (
    <Kachel
      name="termin"
      anker="startseite.termin"
      vorher={zumMonat}
      to="/ablage/eingang"
      titel={t('termine.kachel')}
      wert={!z ? null : x ? datumDe(x.datum) : 0}
      leer={t('termine.kachel.leer')}
      leerGut
      unter={x && `${t.frei(`termine.art.${x.art}`)}: ${titelOder(x.mappeTitel)}`}
      zusatz={!!z?.ueberfaellig && t('termine.kachel.ueberfaellig', { anzahl: z.ueberfaellig })}
    />
  );
}

/** Zahlen kommen nach (#512): bis dahin „…“ in der Kachel – ebenso, solange sie nach der eigenen Änderung neu gezählt werden (#1878). */
function useZahl() {
  const d = useDaten();
  return (n: number, sicht?: string) => (d.zahlenDa && !(sicht && d.zahlVeraltet('sicht', sicht)) ? n : null);
}

function ZuErledigenKachel() {
  const d = useDaten();
  const zahl = useZahl();
  return (
    <Kachel
      name="eingang"
      anker="startseite.zu-erledigen"
      to="/ablage/eingang"
      titel={t('ablage.startseite.zu-erledigen')}
      wert={zahl(d.zaehler.eingang)}
      leer={t('ablage.startseite.nichts-zu-erledigen')}
      leerGut
      unter={t('ablage.startseite.aufgaben-und-mappen-an')}
    />
  );
}

/** Neue Post; ohne Sicht „Neue Post“ (kein Paket mit Post) gibt es sie nicht. */
function PostKachel({ kamera }: { kamera: boolean }) {
  const d = useDaten();
  const zahl = useZahl();
  const postSicht = d.zaehler.neuePost ? d.sicht(d.zaehler.neuePost) : undefined;
  if (!postSicht) return null;
  const postZahl = d.zaehler.sichten?.[postSicht.id] ?? 0;
  return (
    <Kachel
      name="post"
      anker="startseite.neue-post"
      to={`/ablage/${postSicht.id}`}
      titel={sichtName(postSicht)}
      wert={zahl(postZahl, postSicht.id)}
      leer={t('ablage.startseite.keine-neue-post')}
      leerGut
      unter={t('ablage.startseite.noch-nicht-zugeordnet')}
      // Leer (#1999): ein Satz, wie Post hineinkommt (`unter` steht nur bei einer Zahl).
      zusatz={d.zahlenDa && !postZahl && (kamera ? t('ablage.startseite.post-wie.touch') : t('ablage.startseite.post-wie'))}
    />
  );
}

function FavoritenKachel() {
  const d = useDaten();
  const zahl = useZahl();
  return (
    <Kachel
      name="favoriten"
      to="/ablage/favoriten"
      titel={t('ablage.startseite.favoriten')}
      wert={zahl(d.zaehler.favoriten ?? 0)}
      leer={t('ablage.startseite.noch-keine-der-stern')}
    />
  );
}

type Zuletzt = Startdaten['zuletzt'];

/** Zuletzt geöffnet (#940, #1219): klein 3, sonst 5 Mappen; daneben „Alle anzeigen ›“ zur Liste der letzten 25. */
function ZuletztKachel({
  zuletzt,
  offen,
  klein,
  bereich,
  loslassen,
}: {
  zuletzt: Zuletzt;
  offen?: string;
  klein: boolean;
  bereich: RefObject<HTMLElement | null>;
  loslassen(): void;
}) {
  const d = useDaten();
  return (
    <section
      className="zuletzt"
      data-kachel="zuletzt"
      ref={bereich}
      aria-labelledby="zuletzt-titel"
      onPointerLeave={loslassen}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) loslassen();
      }}>
      <div className="zl-kopf">
        <h2 id="zuletzt-titel" className="h3">
          {t('ablage.startseite.zuletzt-geoeffnet')}
        </h2>
        <Link to="/ablage/zuletzt" className="verweis klein" anker="startseite.zuletzt">
          {t('ablage.startseite.alle-anzeigen')}
        </Link>
      </div>
      <ul className="mappenliste">
        {zuletzt.slice(0, klein ? 3 : 5).map((m) => (
          <li key={m.id}>
            <Link to={`/ablage/start/${m.id}`} className={`eintrag ${offen === m.id ? 'an' : ''}`}>
              <span className="titel">{titelOder(m.titel)}</span>
              <span className="unter">{d.typ(m.typId)?.name ?? ''}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Eine gespeicherte Ansicht als Zahl oder Liste; eine Ansicht, die der Benutzer nicht (mehr) sieht, fehlt. */
function SichtKachel({ k, name }: { k: Extract<StartKachel, { art: 'sicht' }>; name: string }) {
  const d = useDaten();
  const sicht = d.sicht(k.id);
  if (!sicht || sicht.aus) return null;
  return k.darstellung === 'liste' ? (
    <SichtListeKachel sicht={sicht} groesse={k.groesse} name={name} />
  ) : (
    <SichtZahlKachel sicht={sicht} name={name} />
  );
}

/** „Leg deinen ersten Brief ab“ (#1999): Foto (nur mit Touch), Datei und ein Verweis auf die weiteren Wege ins Handbuch. */
function ErsterBrief({ kamera, waehlen }: { kamera: boolean; waehlen: () => void }) {
  const handbuch = useHandbuch();
  return (
    <section className="blatt stapel erster-brief" aria-labelledby="erster-brief-titel">
      <h2 id="erster-brief-titel" className="h3">
        {t('ablage.startseite.erster-brief')}
      </h2>
      <p>{kamera ? t('ablage.startseite.erster-brief.text.touch') : t('ablage.startseite.erster-brief.text')}</p>
      <div className="knoepfe links">
        {kamera && (
          <Knopf art="haupt" symbol="kamera" onClick={() => postFotografieren()}>
            {t('ablage.startseite.erster-brief.foto')}
          </Knopf>
        )}
        <Knopf art={kamera ? 'neben' : 'haupt'} onClick={waehlen}>
          {t('ablage.startseite.erster-brief.datei')}
        </Knopf>
      </div>
      <a className="verweis klein" href={handbuch('benutzer', 'post/#neue-post')} target="_blank" rel="noreferrer">
        {t('ablage.startseite.erster-brief.weitere')}
      </a>
    </section>
  );
}

export function Startseite({ offen, breit = false }: { offen?: string; breit?: boolean }) {
  const d = useDaten();
  const handbuch = useHandbuch();
  const ort = useOrt();
  // Anpassen-Modus (#2142, #2206): auch über „?anpassen“ (Rundgang, Handbuch); der Knopf steht im Kopf.
  const [anpassen, setAnpassen] = useState(() => ort.suche.has('anpassen'));
  const heute = new Date().toLocaleDateString(gebietsschema(), { weekday: 'long', day: 'numeric', month: 'long' });
  const [daten, setDaten] = useState<Startdaten | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  // Von selbst nachgeladen (#919, `d.frisch`): ruhig wechseln. Die alten Werte bleiben stehen, bis die neuen da sind;
  // ein Fehler beim Nachladen lässt sie stehen. „Zuletzt geöffnet“ sortiert nicht unter dem Mauszeiger oder dem Fokus um.
  const zuletzt = useRef<HTMLElement>(null);
  const zurueck = useRef<Startdaten | null>(null);
  const startStand = useRef(-1);
  useEffect(() => {
    let aktuell = true;
    // Gleicher `stand`, anderes `frisch`: nachgeladen, nicht neu aufgebaut.
    const nachgeladen = startStand.current === d.stand;
    startStand.current = d.stand;
    mappenApi.startseite().then(
      (x) => {
        if (!aktuell) return;
        if (nachgeladen && zuletzt.current?.matches(':hover, :focus-within')) zurueck.current = x;
        else {
          zurueck.current = null;
          setDaten(x);
        }
      },
      () => {
        if (aktuell && !nachgeladen) setDaten({ zuletzt: [], leer: false });
      },
    );
    return () => {
      aktuell = false;
    };
  }, [d.stand, d.frisch]);
  const loslassen = () => {
    if (zurueck.current) {
      setDaten(zurueck.current);
      zurueck.current = null;
    }
  };

  const themen = useThemenAngebot();
  // „Zum Nachsehen“ (#1568): ein Hinweis, solange Ablago etwas von sich aus übernommen hat, das noch niemand angesehen hat.
  const nachsehen = useNachsehenAnzahl();
  const postTyp = d.typen.find((mappentyp) => mappentyp.system === 'post');
  const kamera = istTouch() && darfPostAnlegen(postTyp) && !!postTyp?.register.some((r) => r.art === 'dokumente');
  // Erster Brief (#1999): nur, wenn es schon Mappen gibt (sonst die drei Einstiege) und Post angelegt werden darf.
  const ersterBrief = !!daten?.erstePost && !daten.leer && darfPostAnlegen(postTyp);

  /** Inhalt einer Kachel (#2142); `null` = gibt es für diesen Benutzer gerade nicht. */
  const inhalt = (k: StartKachel, name: string, z: KachelZusatz): ReactNode => {
    if (k.art === 'sicht') return <SichtKachel k={k} name={name} />;
    if (k.art === 'mappe')
      return z.unlesbar ? null : <MappeKachel id={k.id} groesse={k.groesse} name={name} fehlt={z.fehlt} titel={z.titel} />;
    if (k.art === 'zuletzt')
      return daten?.zuletzt.length ? (
        <ZuletztKachel zuletzt={daten.zuletzt} offen={offen} klein={k.groesse === 'klein'} bereich={zuletzt} loslassen={loslassen} />
      ) : null;
    if (k.art === 'post') return <PostKachel kamera={kamera} />;
    if (k.art === 'termin') return <TerminKachel />;
    return k.art === 'eingang' ? <ZuErledigenKachel /> : <FavoritenKachel />;
  };

  return (
    <>
      <StartKopf heute={heute} anpassbar={!!daten && !daten.leer && !anpassen} anpassen={() => setAnpassen(true)} />
      <div className={`listenrumpf startseite${breit ? ' start-breit' : ''}`}>
        {/* Handy (#490): mit einem Tipp in die Kamera – mehrseitig, ein PDF, eine Post. Nur mit Touch. */}
        {kamera && !ersterBrief && (
          <Knopf art="haupt" className="pk-start" onClick={() => postFotografieren()}>
            {tn('ablage.startseite.post-fotografieren', { symbol: <Symbol name="kamera" /> })}
          </Knopf>
        )}
        <GefragtHinweis />
        <KennenlernenLaufHinweis />
        {themen.angebot ? <ThemenKarte angebot={themen.angebot} /> : <KennenlernenAngebot />}
        <KennenlernenMerkliste />
        {nachsehen > 0 && (
          <div className="hinweis nachsehen-hinweis" role="status">
            <p>
              {t('ablage.startseite.nachsehen', { anzahl: nachsehen })}{' '}
              <Link to="/ablage/nachsehen" className="verweis">
                {t('ablage.startseite.nachsehen-link')}
              </Link>
            </p>
          </div>
        )}
        <input
          ref={datei}
          type="file"
          multiple
          hidden
          accept="application/pdf,image/*"
          onChange={(e) => {
            neuePost([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        {/* #1999: drei Wege zum ersten Brief – Hineinziehen geht überall (PostAblage), Foto nur mit Touch. */}
        {ersterBrief && <ErsterBrief kamera={kamera} waehlen={() => datei.current?.click()} />}
        {daten?.leer ? (
          <Einstiege
            waehlen={() => datei.current?.click()}
            verwalten={themen.sonstPakete}
            handbuch={handbuch('benutzer', 'erste-schritte/')}
          />
        ) : (
          <StartRaster inhalt={inhalt} anpassen={anpassen} setAnpassen={setAnpassen} />
        )}
      </div>
    </>
  );
}

/** Kopf der Startseite: Gruß mit Datum, rechts der Knopf „Anpassen“ (#2206, Leitsatz 7) statt eines Verweises unter den Kacheln. */
function StartKopf({ heute, anpassbar, anpassen }: { heute: string; anpassbar: boolean; anpassen(): void }) {
  const { ich } = useKonto();
  return (
    <Listenkopf titel={t('ablage.startseite.gruss', { name: ich.name?.split(/\s+/)[0] || ich.email })} beschreibung={heute}>
      {anpassbar && (
        <Knopf art="neben" title={t('ablage.startseite.anpassen')} onClick={anpassen} data-anker="startseite.anpassen">
          {t('ablage.startseite.anpassen.knopf')}
        </Knopf>
      )}
    </Listenkopf>
  );
}

/** In einer leeren Installation: drei Einstiege statt der Kacheln. */
function Einstiege({ waehlen, verwalten, handbuch }: { waehlen(): void; verwalten: boolean; handbuch: string }) {
  return (
    <div className="einstiege">
      <p>{t('ablage.startseite.noch-ist-die-ablage')}</p>
      {/* Kachel als Sonderform des Knopfs (#1269); eigener Baustein „Kachel“ folgt in #1270. */}
      <Knopf art="eigen" className="kachel post" onClick={waehlen}>
        <span className="kacheltitel">{t('ablage.startseite.erste-post-ablegen')}</span>
        <span className="kachelunter">{t('ablage.startseite.brief-scannen-oder-fotografieren')}</span>
      </Knopf>
      {/* #818: Wer verwalten darf, kommt darüber in den Verwaltungsmodus. */}
      {verwalten && (
        <Link to="/werkbank/pakete" className="kachel ruhig">
          <span className="kacheltitel">{t('ablage.startseite.paket-haushalt-installieren')}</span>
          <span className="kachelunter">{t('ablage.startseite.fertige-mappentypen-fuer-konten')}</span>
        </Link>
      )}
      <a href={handbuch} target="_blank" rel="noreferrer" className="kachel ruhig">
        <span className="kacheltitel">{t('ablage.startseite.hilfe-so-faengst-du')}</span>
        <span className="kachelunter">{t('ablage.startseite.die-ersten-schritte-im')}</span>
      </a>
    </div>
  );
}
