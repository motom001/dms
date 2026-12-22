import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { feldLabel, registerName, typBeschreibung, typName } from '../../../shared/src/beschriftung';
import { SICHER_AB, type Einschaetzung, type Klassbeleg, type Klassifizierung } from '../../../shared/src/klassifizierung';
import { formatiere, istLeer, type Feld, type Mappentyp } from '../../../shared/src/model';
import { mappenApi, type Bezuege, type MappeDetails } from '../api/mappen';
import type { TypVorschlaege } from '../api/werkbank';
import { Knopf, Mehrfachauswahl, Umschalter } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { Link } from '../ort';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { FEIN_ZIEL } from '../werkbank/uebersicht/Feinabstimmung';
import { titelOder } from '../seiten';
import { t } from '../sprache';
import { ErkennungMelden, NetzStand } from './NetzHilfe';
import { MappenWahl } from './MappeFormular';
import { stammdatenZuerst } from './stammdaten';
import { WasHaengtDaran } from './WasHaengtDaran';
import { belegText, WieSicher } from './WieSicher';

/**
 * „Wohin gehört das?“ auf der Seite „Dokument übernehmen“ (#1217): Zuerst die Wahl im Umschalter – Neue Mappe ·
 * Vorhandene Mappe · Nur erledigen –, darunter nur, was zu dieser Wahl gehört, unten ein Hauptknopf passend zur Wahl.
 * So hebelt nichts unten aus, was oben gewählt ist. Vorschläge stehen als Knöpfe (Chips) ohne Prozent da.
 */

export type Ziel = 'neu' | 'vorhanden' | 'erledigen';

/** Eine vorgeschlagene vorhandene Mappe (aus dem Abgleich, den auch das automatische Zuordnen nutzt). */
export interface MappenVorschlag {
  id: string;
  typId: string;
  titel: string;
}

/** Höchstens so viele Vorschläge als Chips (Vorgabe Thomas: immer die besten drei). */
const CHIPS = 3;
/** Zuordnen (#1690): je Mappentyp so viele Treffer, darunter „Weitere anzeigen (…)“; geladen werden bis zu `JE_TYP_LADEN`. */
const JE_GRUPPE = 3;
const JE_TYP_LADEN = 10;
/** Kurzansicht einer vorhandenen Mappe: so viele gefüllte Felder. */
const KURZ_FELDER = 4;
/** Felder, die sich in einer Zeile nicht sinnvoll zeigen lassen. */
const OHNE_KURZ = new Set(['referenz', 'passwort', 'tabelle', 'zusammengesetzt']);

const kurz = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()} …` : s);
const kurzText = (x: Mappentyp) => kurz(typBeschreibung(x).split(/(?<=[.!?])\s/)[0] ?? '');

/** Kopf mit Umschalter; darunter der Teil zur Wahl. */
export function WohinGehoert({ ziel, setZiel, children }: { ziel: Ziel; setZiel(z: Ziel): void; children: ReactNode }) {
  return (
    <section className="ue-wohin" aria-labelledby="ue-wohin-titel" data-anker="uebernehmen.wohin">
      <div className="ue-wohin-kopf">
        <h2 className="ue-wohin-titel" id="ue-wohin-titel">
          {t('ablage.uebernehmen.wohin')}
        </h2>
        <Umschalter
          wert={ziel}
          setze={setZiel}
          beschriftung={t('ablage.uebernehmen.wohin')}
          anker="uebernehmen.ziel"
          schmalUntereinander
          wahlen={[
            { wert: 'neu', text: t('ablage.uebernehmen.ziel.neu') },
            { wert: 'vorhanden', text: t('ablage.uebernehmen.ziel.vorhanden') },
            { wert: 'erledigen', text: t('ablage.uebernehmen.ziel.erledigen') },
          ]}
        />
      </div>
      {children}
    </section>
  );
}

/** Vorschläge als Knöpfe: gewählt mit Haken und `aria-pressed`, ein zweiter Klick wählt ab. */
function Chips({
  liste,
  gewaehlt,
  waehle,
}: {
  liste: Array<{ id: string; text: string }>;
  gewaehlt?: string;
  waehle(id: string | null): void;
}) {
  return (
    <div className="ue-chips" role="group" aria-labelledby="ue-vorschlaege">
      <p className="ue-chips-titel" id="ue-vorschlaege">
        {t('ablage.uebernehmen.vorschlaege')}
      </p>
      <div className="ue-chips-liste">
        {liste.map((x) => {
          const an = x.id === gewaehlt;
          return (
            <Knopf
              key={x.id}
              className="ue-chip"
              aria-pressed={an}
              symbol={an ? 'haken' : undefined}
              onClick={() => waehle(an ? null : x.id)}>
              {x.text}
            </Knopf>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Neue Mappe: „Mappentyp suchen …“ und die besten drei Typen der Erkennung als Chips – auch bei geringer Sicherheit,
 * ohne Prozent. Ein Typ, der über die Suche gewählt ist, steht gewählt dazu. Darunter, woran Ablago ihn erkennt.
 */
export function NeueMappeWahl({
  ziele,
  zielTyp,
  klass,
  felder,
  waehle,
}: {
  ziele: Mappentyp[];
  zielTyp?: Mappentyp;
  klass: (Klassifizierung & { bezuege: Bezuege }) | null | undefined;
  /** Was für den gewählten Typ ausgelesen wurde – nur für „Erkennung melden“ (#2347). */
  felder?: TypVorschlaege | null;
  waehle(id: string | null): void;
}) {
  const [eingabe, setEingabe] = useState('');
  const [offen, setOffen] = useState(false);
  const such = eingabe.trim().toLocaleLowerCase();
  const liste = ziele.filter(
    (x) => !such || typName(x).toLocaleLowerCase().includes(such) || typBeschreibung(x).toLocaleLowerCase().includes(such),
  );
  const beste = [...(klass?.typen ?? [])]
    .filter((x) => ziele.some((z) => z.id === x.typId))
    .sort((a, b) => b.sicherheit - a.sicherheit)
    .slice(0, CHIPS)
    .map((x) => x.typId);
  if (zielTyp && !beste.includes(zielTyp.id)) beste.push(zielTyp.id);
  const chips = beste
    .map((id) => ziele.find((z) => z.id === id))
    .filter((x): x is Mappentyp => !!x)
    .map((x) => ({ id: x.id, text: typName(x) }));
  const ohneTyp = keinTypText(klass, zielTyp);
  return (
    <div className="ue-wahl">
      <Mehrfachauswahl
        name={t('ablage.uebernehmen.typ-suchen')}
        eingabeLabel={t('ablage.uebernehmen.typ-suchen')}
        platzhalter={t('ablage.uebernehmen.typ-suchen')}
        eingabe={eingabe}
        setEingabe={setEingabe}
        offen={offen}
        setOffen={setOffen}
        vorschlaege={liste.map((x) => ({
          id: x.id,
          text: (
            <span className="ue-typ">
              <strong>{typName(x)}</strong>
              {kurzText(x) && <span className="leise klein"> {kurzText(x)}</span>}
            </span>
          ),
        }))}
        leerText={ziele.length ? t('ablage.uebernehmen.kein-typ-passt') : t('ablage.uebernehmen.keine-typen')}
        waehle={(id) => {
          waehle(id);
          setEingabe('');
          setOffen(false);
        }}
        gewaehlt={[]}
        entferne={() => waehle(null)}
      />
      {ohneTyp && <p className="leise klein ue-kein-typ">{ohneTyp}</p>}
      {klass === undefined && !chips.length ? (
        <p className="leise klein">{t('ablage.uebernehmen.erkenne')}</p>
      ) : chips.length ? (
        <Chips liste={chips} gewaehlt={zielTyp?.id} waehle={waehle} />
      ) : (
        !ohneTyp && <p className="leise klein">{t('ablage.uebernehmen.kein-typ-vorschlag')}</p>
      )}
      <NetzStand klass={klass} />
      {klass && <Woran klass={klass} zielTyp={zielTyp} ziele={ziele} felder={felder} />}
    </div>
  );
}

/**
 * Woran Ablago den Typ erkennt. Unsicher: gleich zeigen, woran es liegt. Sicher: die Gründe stehen zugeklappt unter
 * „Wie sicher ist Ablago?“ (#2350).
 */
function Woran({
  klass,
  zielTyp,
  ziele,
  felder,
}: {
  klass: Klassifizierung & { bezuege: Bezuege };
  zielTyp?: Mappentyp;
  ziele: Mappentyp[];
  felder?: TypVorschlaege | null;
}) {
  const einschaetzung = klass.typen.find((x) => x.typId === zielTyp?.id);
  const vorgeschlagen = !!klass.vorschlag && klass.vorschlag.typId === zielTyp?.id;
  const sicher = vorgeschlagen && (einschaetzung?.sicherheit ?? 0) >= Math.max(SICHER_AB, klass.schwelle ?? 0);
  return (
    <>
      {einschaetzung && !sicher && <TypBelege e={einschaetzung} vorgeschlagen={vorgeschlagen} bezuege={klass.bezuege} />}
      {!sicher && <WegHinweise klass={klass} />}
      <WieSicher klass={klass} zielTyp={zielTyp} ziele={ziele}>
        {sicher && <WegHinweise klass={klass} />}
        <ErkennungMelden klass={klass} zielTyp={zielTyp} felder={felder} />
      </WieSicher>
    </>
  );
}

/** Was ein Weg der Erkennung zu sagen hat, etwa warum die KI nicht gefragt wurde. */
function WegHinweise({ klass }: { klass: Klassifizierung }) {
  const { ich } = useKonto();
  return (klass.wege ?? [])
    .filter((w) => w.hinweis)
    .map((w, i) => (
      <p key={`h${i}`} className="leise klein ue-weg-hinweis">
        {w.hinweis}
        {/* Gesperrt für Dienste im Netz (#1635): ein Klick zur Feinabstimmung – für alle, die sie ändern dürfen. */}
        {w.stand === 'gesperrt' && hatGesamt(ich) && (
          <>
            {' '}
            <Link to={FEIN_ZIEL} className="verweis">
              {t('pakete.ki.zur-feinabstimmung')}
            </Link>
          </>
        )}
      </p>
    ));
}

/**
 * Kein passender Mappentyp (#1694): nichts vorgewählt – der Satz, warum; die Chips bleiben zum Wählen. Null, sobald ein
 * Typ gewählt ist oder es einen Vorschlag gibt.
 */
function keinTypText(klass: Pick<Klassifizierung, 'keinTyp'> | null | undefined, zielTyp?: Mappentyp): string | null {
  if (!klass?.keinTyp || zielTyp) return null;
  return klass.keinTyp.grund === 'werbung' ? t('ablage.uebernehmen.kein-typ-werbung') : t('ablage.uebernehmen.kein-typ-belege');
}

/** Woran Ablago den Typ erkennt (#939): je Weg ein Beleg – Paket mit Begründung und Zitat, Überschrift, wiedergefundene Mappe. */
function TypBelege({ e, vorgeschlagen, bezuege }: { e: Einschaetzung; vorgeschlagen: boolean; bezuege: Bezuege }) {
  const text = (b: Klassbeleg) => belegText(b, bezuege);
  return (
    <div className="ue-typbelege leise klein" aria-label={t('ablage.uebernehmen.woran-typ')}>
      <p>{vorgeschlagen ? t('ablage.uebernehmen.vorschlag-sicherheit') : t('ablage.uebernehmen.woran-typ')}</p>
      <ul>
        {e.belege.map((b, i) => (
          <li key={`${b.weg}:${i}`}>
            {text(b)}
            {b.zitat && <> {t('ablage.uebernehmen.beleg-zitat', { zitat: b.zitat })}</>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Vorhandene Mappe: „Mappe suchen …“ über alle Mappentypen, in die Dokumente passen – ohne vorherige Typwahl; als
 * Chips die Mappen, die die Erkennung im Brief wiedergefunden hat (Absender, Vertrags- oder Kundennummer). Nach der
 * Wahl eine Kurzansicht der Mappe.
 *
 * Die Treffer stehen je Mappentyp unter einer Überschrift mit Anzahl (#1690), Stammdaten (Organisation, Person, Konto,
 * Vertrag …) vor Belegen, je Typ drei und darunter „Weitere anzeigen (…)“. So geht die Bank nicht unter 200
 * Kontoauszügen unter.
 */
export function VorhandeneMappeWahl({
  ziele,
  vorschlaege,
  wahl,
  setze,
  bekannt,
  merke,
}: {
  ziele: Mappentyp[];
  vorschlaege: MappenVorschlag[] | null;
  wahl: string;
  setze(id: string): void;
  bekannt: Bezuege;
  merke(id: string, b: { titel: string; typId: string }): void;
}) {
  const d = useDaten();
  const geordnet = stammdatenZuerst(ziele, d.typen);
  const zieleKey = geordnet.map((x) => x.id).join(',');
  // Je Typ eine Seite (#1690), damit jeder Typ seine Treffer und seine Anzahl bekommt; nur Typen, in die Dokumente passen.
  const quelle = useCallback(
    async (suche: string) => {
      const ids = zieleKey.split(',').filter(Boolean);
      // Scheitert ein Typ, fehlt nur er – die übrigen Treffer bleiben.
      const geladen = await Promise.allSettled(ids.map((id) => mappenApi.seite(`typ:${id}`, 0, JE_TYP_LADEN, suche)));
      const seiten = geladen.flatMap((r, i) => (r.status === 'fulfilled' ? [{ id: ids[i], ...r.value }] : []));
      return {
        mappen: seiten.flatMap((r) => r.mappen),
        gesamt: seiten.reduce((n, r) => n + r.gesamt, 0),
        jeTyp: Object.fromEntries(seiten.map((r) => [r.id, r.gesamt])),
      };
    },
    [zieleKey],
  );
  if (!ziele.length) return <p className="leise klein">{t('ablage.uebernehmen.keine-typen')}</p>;
  const chips = (vorschlaege ?? []).map((x) => ({
    id: x.id,
    text: [titelOder(x.titel), typName(ziele.find((z) => z.id === x.typId)!)].join(' · '),
  }));
  const waehleChip = (id: string | null) => {
    const v = vorschlaege?.find((x) => x.id === id);
    if (v) merke(v.id, { titel: v.titel, typId: v.typId });
    setze(id ?? '');
  };
  return (
    <div className="ue-wahl">
      <MappenWahl
        id="ue-vorhanden"
        ziel={geordnet[0]}
        ziele={geordnet}
        jeGruppe={JE_GRUPPE}
        mehrfach={false}
        wert={wahl || undefined}
        bekannt={bekannt}
        merke={merke}
        setze={(v) => setze(typeof v === 'string' ? v : '')}
        ohneAnlegen
        quelle={quelle}
        platzhalter={t('ablage.uebernehmen.mappe-suchen')}
        eingabeLabel={t('ablage.uebernehmen.mappe-suchen')}
      />
      {vorschlaege === null ? (
        <p className="leise klein">{t('ablage.uebernehmen.erkenne')}</p>
      ) : chips.length ? (
        <Chips liste={chips} gewaehlt={wahl} waehle={waehleChip} />
      ) : (
        <p className="leise klein">{t('ablage.uebernehmen.keine-mappe-vorschlag')}</p>
      )}
      {wahl ? (
        <Kurzansicht
          id={wahl}
          ziele={geordnet}
          waehle={(n) => {
            merke(n.id, { titel: n.titel, typId: n.typId });
            setze(n.id);
          }}
        />
      ) : (
        <p className="leise klein ue-leer">{t('ablage.uebernehmen.erst-mappe-waehlen')}</p>
      )}
    </div>
  );
}

/**
 * Kurzansicht der gewählten Mappe: Typ, Titel, ein paar gefüllte Felder und wohin die Dokumente kommen; darunter „Was
 * hängt daran?“ (#1691) – verwandte Mappen, direkt als Ziel wählbar.
 */
function Kurzansicht({
  id,
  ziele,
  waehle,
}: {
  id: string;
  ziele: Mappentyp[];
  waehle(n: { id: string; typId: string; titel: string }): void;
}) {
  const d = useDaten();
  const [x, setX] = useState<MappeDetails | 'fehlt' | null>(null);
  // Nach einer Wahl im Baum (#1691) springt der Fokus auf den Titel der neuen Mappe – der Baum wird neu aufgebaut, und
  // Tastatur und Bildschirmleser sollen gleich hören, was jetzt gewählt ist.
  const titel = useRef<HTMLParagraphElement>(null);
  const fokusNachLaden = useRef(false);
  useEffect(() => {
    if (!x || x === 'fehlt' || !fokusNachLaden.current) return;
    fokusNachLaden.current = false;
    titel.current?.focus();
  }, [x]);
  useEffect(() => {
    let aktuell = true;
    setX(null);
    mappenApi.mappe(id).then(
      (r) => aktuell && setX(r),
      () => aktuell && setX('fehlt'),
    );
    return () => {
      aktuell = false;
    };
  }, [id]);
  const typ = x && x !== 'fehlt' ? d.typ(x.mappe.typId) : undefined;
  if (!x || x === 'fehlt' || !typ)
    return <p className="leise klein">{x === 'fehlt' ? t('ablage.uebernehmen.gibt-es-nicht') : t('ablage.uebernehmen.lade')}</p>;
  const felder = typ.felder.filter((f: Feld) => !OHNE_KURZ.has(f.typ) && !istLeer(x.mappe.werte[f.key])).slice(0, KURZ_FELDER);
  const reg = typ.register.find((r) => r.art === 'dokumente');
  return (
    <div className="ue-kurz" aria-label={titelOder(x.mappe.titel)}>
      <p className="ueber">{typName(typ)}</p>
      <p className="ue-kurz-titel" ref={titel} tabIndex={-1}>
        {titelOder(x.mappe.titel)}
      </p>
      {felder.length > 0 && (
        <dl className="ue-kurz-felder">
          {felder.map((f) => (
            <div key={f.key}>
              <dt>{feldLabel(f)}</dt>
              <dd>{formatiere(f, x.mappe.werte[f.key])}</dd>
            </div>
          ))}
        </dl>
      )}
      {reg && (
        <p className="leise klein">
          {t('ablage.uebernehmen.kurz-register', {
            register: registerName(reg),
            anzahl: x.dokumente.filter((y) => y.registerKey === reg.key).length,
          })}
        </p>
      )}
      <p className="leise klein">{t('ablage.uebernehmen.vorhanden-aufloesen')}</p>
      <WasHaengtDaran
        details={x}
        ziele={ziele}
        waehle={(n) => {
          fokusNachLaden.current = true;
          waehle(n);
        }}
      />
    </div>
  );
}

/** Nur erledigen: ein Satz, was geschieht. */
export function NurErledigen() {
  return <p className="ue-erledigen">{t('ablage.uebernehmen.nur-erledigen')}</p>;
}

/**
 * Ein Hauptknopf unten (Leitsatz 1), passend zur Wahl: „Zu „…“ legen“ bzw. „Erledigt“; bei „Neue Mappe“ ohne Typ ein
 * blasses „Mappe anlegen“ (Leitsatz 6) – mit Typ übernimmt die Speicherleiste der Mappe.
 */
export function ZielLeiste({ text, tu }: { text: string; tu?: () => Promise<void> }) {
  return (
    <div className="speicherleiste ue-leiste">
      <span className="status" />
      <div className="knoepfe">
        <Knopf art="haupt" gesperrt={!tu} onClick={tu}>
          {text}
        </Knopf>
      </div>
    </div>
  );
}
