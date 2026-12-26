import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { sucheApi } from '../api/suche';
import { FragAblage } from '../ablage/FragAblage';
import { Knopf, Umschalter } from '../bausteine';
import { beiAnkerGesucht } from '../entdecken/stand';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import { Figur } from './Figur';
import { AuftraegeListe, useAuftragLaeuft } from './Auftraege';
import { HandbuchSuche } from './Handbuch';
import { TippKarte } from './Tipps';
import { useVorstellung } from './vorstellung';
import s from './Begleiter.module.css';

/**
 * Assistent unten rechts (#1219), auf jeder Seite: ein runder Knopf mit der Mappe als Figur, der ein kleines Fenster
 * öffnet – **Fragen · Tipps · Handbuch · Aufträge** (Baustein `Umschalter`).
 *
 * - Springt nicht, winkt nicht. Von selbst öffnet er sich nur, wenn der Tipp des Tages etwas vorstellt (#2398): klein, beim
 *   Tipp, ohne den Fokus zu nehmen – höchstens einmal am Tag und jeden Tipp nur einmal („gezeigt“).
 * - **Fragen** gibt es nur mit einem Paket für „Frag deine Ablage“ (#444); das Gespräch bleibt beim Seitenwechsel
 *   erhalten, bis zum Neuladen.
 * - **Handbuch**: in der Ablage das Benutzerhandbuch, in der Werkbank das Admin-Handbuch – aus dem Suchverzeichnis des
 *   mitgelieferten Handbuchs, ohne Netz nach draußen.
 * - **Aufträge** (#2507): was Ablago im Hintergrund erledigt und zuletzt erledigt hat – nur für Menschen, die verwalten
 *   dürfen. Läuft etwas aus diesem Tab, trägt der Knopf einen Punkt.
 * - Tastatur: Der Knopf ist erreichbar; beim Öffnen geht der Fokus ins Fenster, mit „×“ oder Esc zurück zum Knopf.
 * - Sucht ein Tipp oder Rundgang eine Stelle im Fenster (`startseite.fragen`, `startseite.tipp`,
 *   `startseite.feld-art`), öffnet es sich dafür – nur, weil die Person den Tipp angeklickt hat.
 * - Immer an derselben Stelle (#1283): unten rechts – in Ablage, Werkbank und Konto. Am Handy liegt das Fenster als
 *   Blatt unten über die volle Breite; der Knopf hat schmal überall einen eigenen Streifen unten (verdeckt weder Inhalt
 *   noch die Speicherleiste), breit ebenso, sobald eine Speicherleiste da ist. Ohne Speicherleiste lässt sich breit in
 *   jeder rollbaren Fläche über ihn hinaus rollen (Platz `--platz-begleiter`).
 */
type Reiter = 'fragen' | 'tipps' | 'handbuch' | 'auftraege';

/** Gibt es „Frag deine Ablage“? Einmal je Laden der Seite gefragt. */
let fragenStand: Promise<{ verfuegbar: boolean; paket: string | null }> | null = null;
function useFragen() {
  const [x, setX] = useState<{ verfuegbar: boolean; paket: string | null } | null>(null);
  useEffect(() => {
    let aktuell = true;
    fragenStand ??= sucheApi.fragenVerfuegbar().catch(() => ({ verfuegbar: false, paket: null }));
    void fragenStand.then((y) => {
      if (aktuell) setX(y);
    });
    return () => {
      aktuell = false;
    };
  }, []);
  return x;
}

/** Welcher Reiter im Fenster: gewählt, sonst „Fragen“ (wenn es sie gibt), sonst „Tipps“. */
const reiterVon = (gewaehlt: Reiter | null, fragenDa: boolean): Reiter =>
  gewaehlt === 'fragen' && !fragenDa ? 'tipps' : (gewaehlt ?? (fragenDa ? 'fragen' : 'tipps'));

/** Tipp oder Rundgang sucht eine Stelle im Fenster (#1002-Muster): welcher Reiter – null = irgendeiner. */
const reiterFuerAnker = (anker: readonly string[]): Reiter | null | undefined =>
  anker.includes('assistent.auftraege')
    ? 'auftraege'
    : anker.includes('startseite.fragen')
      ? 'fragen'
      : anker.includes('startseite.tipp')
        ? 'tipps'
        : anker.includes('startseite.feld-art')
          ? null
          : undefined;

/** Der runde Knopf; läuft etwas aus diesem Tab oder wartet es auf die Person (#2507), trägt er einen Punkt und sagt es. */
function AssistentKnopf({ ref, sichtbar, onClick }: { ref: Ref<HTMLButtonElement>; sichtbar: boolean; onClick(): void }) {
  const laeuft = useAuftragLaeuft();
  const punkt = sichtbar ? null : laeuft;
  const text = sichtbar ? t('oberflaeche.begleiter.schliessen') : t('oberflaeche.begleiter.oeffnen');
  return (
    <Knopf
      ref={ref}
      art="eigen"
      className={s.knopf}
      aria-expanded={sichtbar}
      aria-haspopup="dialog"
      nurSymbol={punkt ? `${text} – ${t(`oberflaeche.begleiter.punkt.${punkt}`)}` : text}
      onClick={onClick}>
      <Figur />
      {punkt && <span className={[s.punkt, punkt === 'wartet' && s.wartet].filter(Boolean).join(' ')} />}
    </Knopf>
  );
}

/** Die Wahlen im Kopf: „Fragen“ nur mit passendem Paket, „Aufträge“ nur für Menschen, die verwalten dürfen. */
const wahlenFuer = (fragenDa: boolean, darf: boolean): Array<{ wert: Reiter; text: string }> => [
  ...(fragenDa ? [{ wert: 'fragen' as const, text: t('oberflaeche.begleiter.fragen') }] : []),
  { wert: 'tipps', text: t('oberflaeche.begleiter.tipps') },
  { wert: 'handbuch', text: t('oberflaeche.begleiter.handbuch') },
  ...(darf ? [{ wert: 'auftraege' as const, text: t('oberflaeche.begleiter.auftraege') }] : []),
];

/** Darf die Person hier verwalten? In der Vertretung nicht. */
function useDarfVerwalten(): boolean {
  const { verwaltungsmodus, vertretung } = useKonto();
  return verwaltungsmodus.darf && !vertretung;
}

export function Begleiter({ werkbank }: { werkbank: boolean }) {
  const fragen = useFragen();
  const darf = useDarfVerwalten();
  // `offen`: von der Person geöffnet. Stellt der Assistent etwas vor (#2398), steht das Fenster klein beim Tipp.
  const [offen, setOffen] = useState(false);
  const vorstellung = useVorstellung(offen);
  const klein = !!vorstellung.tipp;
  const sichtbar = offen || klein;
  const [gewaehlt, setGewaehlt] = useState<Reiter | null>(null);
  const [eingabe, setEingabe] = useState('');
  const knopf = useRef<HTMLButtonElement>(null);
  const fenster = useRef<HTMLDivElement>(null);
  const titelId = useId();
  const fragenDa = !!fragen?.verfuegbar;
  const reiter = klein ? 'tipps' : reiterVon(gewaehlt, fragenDa);

  // Am Handy ist der Knopf unter dem Blatt ausgeblendet – erst nach dem Schließen bekommt er den Fokus zurück.
  const zurueck = useRef(false);
  const zu = () => {
    vorstellung.weg();
    setOffen(false);
  };
  const schliesse = () => {
    zurueck.current = true;
    zu();
  };
  // Wer einen Reiter wählt, benutzt den Assistenten: Ab da ist er offen wie immer.
  const waehle = (r: Reiter) => {
    vorstellung.weg();
    setGewaehlt(r);
    setOffen(true);
  };
  // Fokus zurück zum Knopf erst nach dem Abbau des Fensters (am Handy ist der Knopf bis dahin ausgeblendet) – und
  // noch einmal im nächsten Bild, falls der Browser den Fokus beim Entfernen auf <body> gesetzt hat.
  useEffect(() => {
    if (sichtbar || !zurueck.current) return;
    zurueck.current = false;
    knopf.current?.focus();
    const bild = requestAnimationFrame(() => {
      if (document.activeElement !== knopf.current) knopf.current?.focus();
    });
    return () => cancelAnimationFrame(bild);
  }, [sichtbar]);
  // Fokus ins Fenster, sobald die Person es öffnet – nicht, wenn es sich für einen Tipp selbst öffnet.
  useEffect(() => {
    if (offen && !fenster.current?.contains(document.activeElement)) fenster.current?.focus();
  }, [offen]);
  useEffect(
    () =>
      beiAnkerGesucht((anker) => {
        const r = reiterFuerAnker(anker);
        if (r === undefined) return;
        if (r) setGewaehlt(r);
        setOffen(true);
      }),
    [],
  );

  const wahlen = wahlenFuer(fragenDa, darf);

  return (
    <div className={[s.begleiter, sichtbar && s.offen].filter(Boolean).join(' ')} data-begleiter="">
      {/* Der Rahmen steht immer da: Nur so liest ein Screenreader den Tipp vor, sobald er erscheint. */}
      <div role="status" className="sr">
        {vorstellung.tipp?.text}
      </div>
      {sichtbar && (
        <div
          ref={fenster}
          className={[s.fenster, klein && s.klein].filter(Boolean).join(' ')}
          role="dialog"
          aria-labelledby={titelId}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !e.defaultPrevented) {
              e.preventDefault();
              schliesse();
            }
          }}>
          <h2 id={titelId} className="sr">
            {t('oberflaeche.begleiter.titel')}
          </h2>
          <div className={s.kopf}>
            <Umschalter
              wert={reiter}
              setze={waehle}
              wahlen={wahlen}
              beschriftung={t('oberflaeche.begleiter.titel')}
              anker="startseite.feld-art"
            />
            <Knopf art="eigen" nurSymbol={t('oberflaeche.begleiter.schliessen')} className={s.zu} onClick={schliesse}>
              <Symbol name="schliessen" />
            </Knopf>
          </div>
          <div className={s.inhalt}>
            {reiter === 'fragen' && <FragAblage eingabe={eingabe} setEingabe={setEingabe} paket={fragen?.paket ?? null} />}
            {reiter === 'tipps' && <TippKarte vonSelbst={klein} schliessen={zu} fertig={schliesse} />}
            {reiter === 'handbuch' && <HandbuchSuche handbuch={werkbank ? 'admin' : 'benutzer'} />}
            {reiter === 'auftraege' && darf && <AuftraegeListe schliessen={zu} />}
          </div>
        </div>
      )}
      <div className={s.ort} data-anker="assistent">
        <AssistentKnopf ref={knopf} sichtbar={sichtbar} onClick={() => (sichtbar ? schliesse() : setOffen(true))} />
      </div>
    </div>
  );
}
