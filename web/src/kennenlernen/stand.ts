import { useEffect, useSyncExternalStore } from 'react';
import {
  benenneUm,
  type Gefragt,
  type GefragtStand,
  type KennenlernenAntwort,
  type KennenlernenEingerichtet,
  type KennenlernenStand,
} from '../../../shared/src/kennenlernen-stand';
import type { KennenlernenAntwortMitLauf, Thema } from '../../../shared/src/kennenlernen-pakete';
import { ApiFehler } from '../api/anfrage';
import { kontoApi } from '../api/konto';

/**
 * Stand des Kennenlernens in der Oberfläche (#2520): ein gemeinsamer Stand für das Fenster, das Angebot auf der
 * Startseite und die Frage nach dem Rundgang. Jede Antwort geht gleich zum Server; geht das einmal schief, nimmt die
 * nächste alles mit. Dasselbe Fenster führt auch durch Fragen, die jemand weitergegeben hat (#2523).
 */
type Gespraech = NonNullable<KennenlernenAntwort['gespraech']>;
interface Ansicht extends KennenlernenAntwortMitLauf {
  /** Schon gefragt, ob es ein Gespräch gibt? Bis dahin startet kein Rundgang. */
  geladen: boolean;
  offen: boolean;
  /** Im Fenster stehen weitergegebene Fragen, nicht das eigene Gespräch. */
  fremd: boolean;
  /** Seite, mit der es losgeht, statt dort weiterzumachen: „Mehr erzählen“ beginnt bei den Themen. */
  anfang?: string;
  /** Das Fenster ging gerade zu: Jetzt fragt Ablago nach dem Rundgang. */
  danach: boolean;
  fehler: boolean;
}

let ansicht: Ansicht = { geladen: false, gespraech: null, liste: [], offen: false, fremd: false, danach: false, fehler: false };
let laden: Promise<void> | null = null;
const hoerer = new Set<() => void>();
const setze = (x: Partial<Ansicht>) => {
  ansicht = { ...ansicht, ...x };
  for (const h of hoerer) h();
};

/** `aus`: in Vertretung oder bevor die Daten da sind – dann fragt Ablago nicht. */
export function useKennenlernen(aus = false): Ansicht {
  const x = useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => {
        hoerer.delete(h);
      };
    },
    () => ansicht,
  );
  useEffect(() => {
    if (aus || ansicht.geladen) return;
    laden ??= kontoApi.kennenlernen().then(
      (a) => {
        setze({ ...a, geladen: true });
        if (unterwegs(a.lauf)) void begleiteLauf();
      },
      () => setze({ geladen: true }),
    );
  }, [aus]);
  return x;
}

/** Holt alles neu; nur, wenn das Fenster zu ist – sonst wechselte mitten darin das Gespräch. */
async function neuLaden() {
  await schreibt;
  setze(await kontoApi.kennenlernen());
}

const sende = ({ gespraech, gefragt }: Ansicht, fremd: boolean): Promise<unknown> | undefined => {
  if (fremd) return gefragt ? kontoApi.gefragtMerken(gefragt.paket, gefragt.von.id, gefragt.stand) : undefined;
  return gespraech ? kontoApi.kennenlernenMerken(gespraech.paket, gespraech.stand) : undefined;
};

/** Schreibt nacheinander, damit eine langsame ältere Antwort keine neuere überholt. */
let schreibt: Promise<void> = Promise.resolve();
function schreibe(fremd: boolean, x: Partial<GefragtStand>) {
  const { gespraech, gefragt } = ansicht;
  if (fremd && gefragt) setze({ gefragt: { ...gefragt, stand: { ...gefragt.stand, ...x } } });
  else if (!fremd && gespraech) setze({ gespraech: { ...gespraech, stand: { ...gespraech.stand, ...x } } });
  else return;
  schreibt = schreibt.then(async () => {
    await sende(ansicht, fremd)?.then(
      () => ansicht.fehler && setze({ fehler: false }),
      () => setze({ fehler: true }),
    );
  });
}

/** Der Vorname steht fest (#2625): Wo die Person sich schon selbst gewählt hat, zieht er nach. */
export function benenneMichUm(alt: string, neu: string) {
  const g = ansicht.gespraech;
  if (g && neu && alt !== neu) merke({ antworten: benenneUm(g.fragen, g.stand.antworten, alt, neu) });
}

export const merke = (x: Partial<KennenlernenStand>) => schreibe(ansicht.offen && ansicht.fremd, x);

/** Öffnet das Gespräch. Gemerkt wird sofort „pause“: Von selbst öffnet es sich nur dieses eine Mal. */
export function oeffneKennenlernen(anfang?: string) {
  const g = ansicht.gespraech;
  if (!g || ansicht.offen) return;
  setze({ offen: true, fremd: false, danach: false, anfang });
  // Eingerichtet bleibt eingerichtet, auch wenn jemand noch etwas dazu erzählt.
  if (g.stand.zustand === 'neu' || g.stand.zustand === 'allein') merke({ zustand: 'pause' });
}

export function schliesseKennenlernen(zustand: 'pause' | 'allein' | 'fertig') {
  if (ansicht.fremd) return schliesseGefragt();
  merke({ zustand });
  setze({ offen: false, danach: true });
}

/** „Später weiter“ und Esc: Es geht beim nächsten Mal hier weiter. */
export const pausiere = () => schliesseKennenlernen(ansicht.gespraech?.stand.zustand === 'fertig' ? 'fertig' : 'pause');

/** Richtet ein, was vorgeschlagen und nicht abgewählt ist; vorher muss alles gemerkt sein. */
export async function richteEin(): Promise<KennenlernenEingerichtet | null> {
  const g = ansicht.gespraech;
  if (!g) return null;
  await schreibt;
  const x = await kontoApi.kennenlernenEinrichten(g.paket);
  const stand: Gespraech['stand'] = { ...g.stand, zustand: 'fertig', ergebnis: x.ergebnis };
  // Das Gespräch bleibt offen stehen; neu ist, was auf der Startseite steht.
  setze({ ...(await kontoApi.kennenlernen()), gespraech: { ...g, stand } });
  return x;
}

/* ---------- „So einrichten“ im Hintergrund (#2656) ---------- */

const TAKT_MS = 1000;
/** Ohne Internet (#2639) wartet Ablago Minuten bis Stunden: Dann genügt jeder dreißigste Takt. */
const TAKTE_WARTET = 30;
/** So lange ohne Antwort des Servers (Neustart, kein Netz), bis die Anzeige aufgibt; der Lauf geht weiter. */
const OHNE_ANTWORT_MAX = 300;
let begleitet = false;

const wartet = (l: Ansicht['lauf']) => l?.zustand === 'wartet';
/** Es läuft oder wartet darauf, von selbst weiterzugehen. */
const unterwegs = (l: Ansicht['lauf']) => l?.zustand === 'laeuft' || wartet(l);

/** Ein Lauf ging zu Ende oder wartet jetzt: Startseite und Ergebnis neu holen. */
async function uebernimmLauf(lauf: Ansicht['lauf']) {
  const neu = await kontoApi.kennenlernen();
  // Solange das Fenster offen ist, bleibt sein Gespräch stehen; neu ist nur, was eingerichtet ist.
  const g = ansicht.gespraech;
  const ergebnis = neu.gespraech?.paket === g?.paket ? neu.gespraech?.stand.ergebnis : undefined;
  const fertig = g && { ...g, stand: { ...g.stand, ...(ergebnis ? { ergebnis } : {}) } };
  setze({ ...neu, lauf, ...(ansicht.offen ? { gespraech: fertig } : {}) });
}

const abgemeldet = (e: unknown) => e instanceof ApiFehler && (e.status === 401 || e.status === 403);

/** Fragt den Stand ab, bis der Lauf endet; danach ist auch die Startseite neu. */
async function begleiteLauf() {
  if (begleitet) return;
  begleitet = true;
  let ohneAntwort = 0;
  let takte = 0;
  while (ohneAntwort < OHNE_ANTWORT_MAX) {
    await new Promise((r) => setTimeout(r, TAKT_MS));
    const vorher = ansicht.lauf;
    if (!unterwegs(vorher)) break;
    if (wartet(vorher) && ++takte % TAKTE_WARTET) continue;
    try {
      const lauf = await kontoApi.kennenlernenLauf();
      ohneAntwort = 0;
      // Weggeräumt oder neu gestartet, während die Antwort unterwegs war.
      if (ansicht.lauf !== vorher) continue;
      if (lauf?.zustand === 'laeuft' || (wartet(lauf) && wartet(vorher))) {
        setze({ lauf });
      } else await uebernimmLauf(lauf);
    } catch (e) {
      if (abgemeldet(e)) break;
      ohneAntwort++;
    }
  }
  begleitet = false;
}

/** Holt Pakete und legt Mappen an, auch wenn das Fenster zugeht. Vorher muss alles gemerkt sein. */
export async function richteImHintergrundEin(zugestimmt: string[]) {
  const g = ansicht.gespraech;
  if (!g) return;
  await schreibt;
  await kontoApi.kennenlernenStarten(g.paket, zugestimmt);
  // Wie nach dem Einrichten im Fenster: Schließen heißt ab jetzt „fertig“, nicht „später weiter“.
  setze({ lauf: { paket: g.paket, zustand: 'laeuft' }, gespraech: { ...g, stand: { ...g.stand, zustand: 'fertig' } } });
  void begleiteLauf();
}

/** Die Pakete zu gewählten Themen, ohne Gespräch (#2637). */
export async function starteThemen(themen: Thema[], zugestimmt: string[]) {
  await kontoApi.themenStarten(themen, zugestimmt);
  setze({ lauf: { paket: '', zustand: 'laeuft' } });
  void begleiteLauf();
}

/** Das Ergebnis ist gesehen und räumt sich weg; was noch wartet, bleibt. */
export function laufVorbei() {
  if (ansicht.lauf && !unterwegs(ansicht.lauf)) raeumeWeg();
}

/** „Nicht mehr warten“ (#2639). */
export function warteNicht() {
  if (ansicht.lauf?.zustand === 'wartet') raeumeWeg();
}

function raeumeWeg() {
  setze({ lauf: null });
  // Klappt es nicht, steht es beim nächsten Laden noch einmal da.
  kontoApi.kennenlernenLaufGesehen().catch(() => undefined);
}

/** Einen Vorschlag an- oder abwählen. */
export function schalteUm(schluessel: string, an: boolean) {
  const stand = ansicht.fremd ? ansicht.gefragt?.stand : ansicht.gespraech?.stand;
  const ohne = (stand?.ohne ?? []).filter((x) => x !== schluessel);
  merke({ ohne: an ? ohne : [...ohne, schluessel] });
}

/** Das Land einer vorgeschlagenen Mappe (#2641); `null`: das der Ablage. */
export function setzeLand(schluessel: string, land: string | null) {
  const { [schluessel]: _alt, ...andere } = ansicht.gespraech?.stand.laender ?? {};
  merke({ laender: land ? { ...andere, [schluessel]: land } : andere });
}

export async function entferne(paket: string, schluessel: string, von?: string) {
  await kontoApi.kennenlernenEntfernen(paket, schluessel, von);
  setze({ liste: ansicht.liste.filter((x) => x.paket !== paket || x.von !== von || x.schluessel !== schluessel) });
}

export const danachVorbei = () => setze({ danach: false });

/* ---------- Weitergegebene Fragen (#2523) ---------- */

/** „Klar“ oder „Weitermachen“ am Hinweis. */
export function oeffneGefragt() {
  if (!ansicht.gefragt || ansicht.offen) return;
  setze({ offen: true, fremd: true, danach: false });
  merke({ zustand: 'pause' });
}

/** „Später“: Der Hinweis bleibt stehen, nur kürzer. */
export const gefragtSpaeter = () => schreibe(true, { zustand: 'pause' });

function schliesseGefragt() {
  setze({ offen: false, fremd: false });
  // Ohne Verbindung bleibt der bisherige Stand stehen, bis die Seite neu lädt.
  neuLaden().catch(() => undefined);
}

/** Legt an oder gibt die Antwort als Vorschlag zurück. Danach bleibt das Fenster mit dem Ergebnis stehen. */
export async function richteGefragtEin({ paket, von }: Gefragt, abgeben: boolean): Promise<KennenlernenEingerichtet> {
  await schreibt;
  return kontoApi.gefragtEinrichten(paket, von.id, abgeben);
}

const dann =
  <A extends unknown[], R>(f: (...a: A) => Promise<R>) =>
  async (...a: A): Promise<R> => {
    const r = await f(...a);
    await neuLaden();
    return r;
  };
export const lehneAb = dann(({ paket, von }: Gefragt) => kontoApi.gefragtAblehnen(paket, von.id));
export const nimmZurueck = dann(kontoApi.kennenlernenZuruecknehmen);
export const ordneZu = dann(kontoApi.kennenlernenKonto);
export const blendeAus = dann((paket: string, ort: string) => kontoApi.kennenlernenEntfernen(paket, `weiter:${ort}`));
export const uebernimm = dann(kontoApi.kennenlernenUebernehmen);
