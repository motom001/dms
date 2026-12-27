import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { darfErstellen, kannAusPost, type Mappentyp, type Wert, type Werte } from '../../../../shared/src/model';
import { staerksterWeg } from '../../../../shared/src/korrekturen';
import type { Bezuege, MappeDetails } from '../../api/mappen';
import { Dreiteilung } from '../../bereiche';
import { useDaten } from '../../daten';
import { t } from '../../sprache';
import { AufgabenHinweis } from '../Aufgaben';
import { BrueckeKontext } from '../bruecke';
import { useAlsFragbereich } from '../fragbereich';
import { titelOder } from '../../seiten';
import { useLeerseiten } from '../Leerseiten';
import { useBrueckeZustand } from './bruecke-zustand';
import { useErkannt, useKlassifizierung, useMarken, useVorschlagStart, useWoerter } from './erkennung';
import { BereichOben, useBereich } from './bereich';
import { useDokumentnamen } from './dokumentname';
import { EbenenRahmen, ebenenKlassen, useEbenen } from './ebenen';
import { erkennungsDokumente, postDokumente } from './hilfen';
import { MitteDokumente, MitteKopf } from './Mitte';
import { usePostWege } from './post-wege';
import { Rechts } from './Rechts';
import { GelesenVorschau, NeuesDokument, QuellenWahl, useVerknuepfteDokumente, type NurGelesen } from './quellen';
import { NeuKopf } from './teile';
import { useFolge, useReihe, useVorausladen, useWohin } from './wohin';

/**
 * Die Seite „Dokument übernehmen“ (#934) mit geladener Mappe (Post an eine Rolle, #2245: oben die Aufgabe mit „Übernehmen“): links die Ansichten, in der Mitte die Dokumente mit
 * Rahmen, rechts die Mappe. Laden und Speichern stehen in den Hooks daneben, die Teile der Seite in Mitte und Rechts.
 */
export function Uebernehmen({
  details,
  typ,
  sicht,
  links,
  neuLaden,
  dokumentWunsch,
}: {
  details: MappeDetails;
  typ: Mappentyp;
  sicht: string;
  links: ReactNode;
  neuLaden: () => Promise<void>;
  dokumentWunsch: string | null;
}) {
  const d = useDaten();
  const m = details.mappe;
  const post = typ.system === 'post';
  // Dokumente in der Mitte: bei Post alle untereinander, an einer Mappe das gewählte (sonst das neueste mit Text).
  const mitText = details.dokumente.filter((x) => x.ocr?.stand === 'fertig');
  const [dokId, setDokId] = useState(
    () => dokumentWunsch ?? [...mitText].sort((a, b) => b.erstellt.localeCompare(a.erstellt))[0]?.id ?? details.dokumente[0]?.id,
  );
  // „Aus Dokument ausfüllen“ an einer Mappe (#1494): auch Dokumente verknüpfter Mappen, oder eine neue Datei nur gelesen.
  const fremde = useVerknuepfteDokumente(details, typ, !post);
  const [gelesen, setGelesen] = useState<NurGelesen | null>(null);
  const alleDoks = useMemo(() => [...details.dokumente, ...fremde.flatMap((q) => q.dokumente)], [details.dokumente, fremde]);
  // Gemerkt (#1255): Ein neues Array je Darstellung ließ die Rahmen bei jedem Tastendruck neu suchen.
  const doks = useMemo(
    () => (post ? postDokumente({ dokumente: details.dokumente }) : gelesen ? [] : alleDoks.filter((x) => x.id === dokId)),
    [post, details.dokumente, alleDoks, dokId, gelesen],
  );
  // „Frag deine Ablage“ (#2404): bei Post nur in ihr, mit allen Dokumenten; an einer Mappe im gewählten Dokument.
  const [gewaehltesDok] = post ? [] : doks;
  useAlsFragbereich(
    gewaehltesDok
      ? { art: 'dokument', id: gewaehltesDok.id, name: gewaehltesDok.name }
      : { art: 'mappe', id: m.id, name: titelOder(m.titel), post },
  );
  const erkennDoks = erkennungsDokumente(doks);
  // Original-E-Mail (#999): geht mit dem Dokument, an dem sie hängt (Vorgabe). Sie enthält alle Anhänge der Mail –
  // abgewählt bleibt sie als eigenes Dokument in der Post.
  const [eml, setEml] = useState(true);
  const mitDoks = useMemo(() => details.dokumente.filter((x) => eml || !x.originalEmail).map((x) => x.id), [details.dokumente, eml]);
  const emlAus = eml ? {} : { originalEmail: false as const };
  // Leerseiten (#997): nur bei Post – die Wahl je Seite gilt sofort, gelöscht wird erst beim Übernehmen.
  const leer = useLeerseiten(doks);
  const erkennKey = erkennDoks.map((x) => x.id).join(',');

  // „Wohin gehört das?“ (nur Post): Typen mit „Kann aus Post angelegt werden“, in denen ich anlegen darf (#937).
  const ziele = useMemo(() => d.typen.filter((x) => kannAusPost(x) && darfErstellen(x)), [d.typen]);
  const { klass, zielId, setZielId, setGewaehlt } = useKlassifizierung(post, typ, erkennKey, ziele);
  const zielTyp = zielId ? d.typ(zielId) : undefined;
  const erkanntDok = useErkannt(zielTyp, erkennKey, post, m.id);
  // Nur gelesen (#1494): Die Vorschläge der Datei stehen rechts, ohne Rahmen im Dokument.
  const erkannt = useMemo(
    () => (gelesen ? { typId: typ.id, vorschlaege: gelesen.r, abgleich: null } : erkanntDok),
    [gelesen, erkanntDok, typ.id],
  );
  const { woerter, dokKey } = useWoerter(doks);
  const vorschlagStart = useVorschlagStart(zielTyp, erkannt, post, m.werte);
  const marken = useMarken(zielTyp, vorschlagStart, erkannt, woerter, doks);
  const { bruecke, hervor, setHervor, meldung, setMeldung, insAktive } = useBrueckeZustand(zielTyp, erkannt, marken);
  // Was „Wohin gehört das?“ vorgeschlagen hat (#1681, #1676): Daraus lernt die Erkennung; das Korrektur-Protokoll hält es fest.
  const vorgeschlagen = useMemo(
    () =>
      klass
        ? { typId: klass.vorschlag?.typId ?? null, sicherheit: klass.vorschlag?.sicherheit ?? 0, weg: staerksterWeg(klass.vorschlag) }
        : undefined,
    [klass],
  );
  const wohin = useWohin(details, post, erkennKey);
  // Name in der Mappe (#2598): nur bei Post, die in eine Mappe geht.
  const { lage: namenslage, namen } = useDokumentnamen(post, doks, erkennKey, wohin, zielTyp);
  const wege = usePostWege({ details, typ, sicht, doks, mitDoks, emlAus, neuLaden, setMeldung, namen, vorgeschlagen });
  const folge = useFolge(post, doks, dokKey, zielId, ziele);
  const reihe = useReihe(post, m.id);
  // Der nächste Brief steht beim Weiterklicken schon bereit (#2348); der offene geht vor.
  useVorausladen(reihe.reihe, m.id, !!erkannt, d.typen);
  // Verknüpfte Mappe in der rechten Spalte anlegen (#1596): nur bei Post mit „Neue Mappe“ und gewähltem Mappentyp.
  const ebenen = useEbenen(m.id, zielTyp, post && wohin.ziel === 'neu' && !!zielTyp);
  const klassen = ebenenKlassen(ebenen);
  // Bereich markieren (#1597): wo rechts ein Formular steht – an einer Mappe, bei Post mit „Neue Mappe“.
  const bereich = useBereich(ebenen, !gelesen && (!post || (wohin.ziel === 'neu' && !!zielTyp)), m.id);

  const kopf = useCallback(
    (werte: Werte, bek: Bezuege) => (zielTyp ? <NeuKopf typ={zielTyp} werte={werte} bekannt={bek} /> : null),
    [zielTyp],
  );
  const zuordnen = useMemo(() => {
    const reg = zielTyp?.register.find((r) => r.art === 'dokumente')?.key;
    return {
      post: m.id,
      register: reg,
      dokumente: mitDoks,
      kopieren: false,
      vorschlag: {} as Record<string, Wert>,
      details,
      namen,
      ...(eml ? {} : { originalEmail: false as const }),
      // Was „Wohin gehört das?“ vorgeschlagen hat (#1681): Daraus lernt die Erkennung, wenn du einen anderen Typ wählst.
      ...(vorgeschlagen ? { vorgeschlagen } : {}),
    };
  }, [m.id, mitDoks, zielTyp, eml, vorgeschlagen, details, namen]);
  // Original herunterladen, wenn es sich nicht anzeigen lässt (#1211): mit Exportrecht, ohne Pflicht-Stempel.
  const herunterladen = details.exportierbar !== false && typ.stempel?.modus !== 'pflicht';

  return (
    <BrueckeKontext.Provider value={bruecke}>
      <Dreiteilung ort="uebernehmen" ebene="uebernehmen" offen={m.id}>
        {links}
        <section
          className={`spalte liste ue-mitte ${klassen.mitte}`.trim()}
          aria-label={t('ablage.uebernehmen.dokument')}
          data-anker="uebernehmen.dokument">
          <MitteKopf
            post={post}
            m={m}
            sicht={sicht}
            reihe={reihe}
            wahl={
              <>
                <QuellenWahl
                  eigene={mitText}
                  fremde={fremde}
                  dokId={gelesen ? undefined : dokId}
                  setDokId={(id) => {
                    setGelesen(null);
                    setDokId(id);
                  }}
                />
                <NeuesDokument details={details} typ={typ} neuLaden={neuLaden} gespeichert={setDokId} gelesen={setGelesen} />
              </>
            }
          />
          {post && <AufgabenHinweis aufgaben={details.aufgaben.filter((a) => a.rolle || a.vorherRolle)} neuLaden={neuLaden} />}
          {gelesen && <GelesenVorschau x={gelesen} />}
          {!post && !gelesen && !doks.length && <p className="leise">{t('ablage.uebernehmen.quelle-hinweis')}</p>}
          <MitteDokumente
            post={post}
            doks={doks}
            meldung={meldung}
            blatt={{
              woerter,
              marken,
              hervor,
              setHervor,
              insAktive,
              leer,
              herunterladen,
              bereich,
              namen: namenslage,
            }}
            folge={folge}
            eml={eml}
            setEml={setEml}
            abtrennen={wege.abtrennen}
            hochladen={wege.hochladen}
          />
        </section>

        <section className={`spalte mappe ue-rechts ${klassen.rechts}`.trim()} aria-label={t('ablage.ablage.mappe')} data-anker="mappe">
          <EbenenRahmen eb={ebenen} oben={<BereichOben b={bereich} />}>
            <Rechts
              details={details}
              typ={typ}
              sicht={sicht}
              neuLaden={neuLaden}
              wohin={wohin}
              ziele={ziele}
              zielTyp={zielTyp}
              klass={klass}
              typWaehlen={(x) => {
                setGewaehlt(true);
                setZielId(x);
              }}
              erkannt={erkannt}
              vorschlagStart={vorschlagStart}
              zuordnen={zuordnen}
              kopf={kopf}
              inVorhandene={wege.inVorhandene}
              ohneMappe={wege.ohneMappe}
            />
          </EbenenRahmen>
        </section>
      </Dreiteilung>
    </BrueckeKontext.Provider>
  );
}
