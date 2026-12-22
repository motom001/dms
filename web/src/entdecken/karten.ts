import { TIPP_BEREICHE, type EntdeckenStand, type Rundgang, type TippAnzeige, type TippBereich } from '../../../shared/src/entdecken';
import { t } from '../sprache';

/**
 * Der Karteikasten „Ablago entdecken“ (#2405) ohne Oberfläche: Adressen, Reihenfolge der Karten, Schlagworte, Suche und
 * die Stelle für die Skizze „Hier findest du es“. Alles folgt aus dem, was der Server für die Person liefert.
 */

/** Seiten des Karteikastens: Heute, Rundgänge oder ein Thema. */
export type Fach = 'heute' | 'rundgaenge' | TippBereich;

export interface EntdeckenOrt {
  fach: Fach;
  /** Schlüssel des gewählten Tipps bzw. Rundgangs. */
  wahl?: string;
  /** Schritt am Handy, wie bei Mein Konto: Start (Kacheln), Liste oder Karte. */
  ebene: 'bereiche' | 'liste' | 'mappe';
}

const istThema = (x: string | undefined): x is TippBereich => TIPP_BEREICHE.includes(x as TippBereich);

/** `/entdecken`, `/entdecken/<fach>` und `/entdecken/<fach>/<schluessel>`; Unbekanntes führt zu „Heute für dich“. */
export function entdeckenOrt(teile: readonly string[]): EntdeckenOrt {
  const [, fach, roh] = teile;
  if (fach !== 'heute' && fach !== 'rundgaenge' && !istThema(fach)) return { fach: 'heute', ebene: 'bereiche' };
  if (!roh) return { fach, ebene: 'liste' };
  let wahl = roh;
  try {
    wahl = decodeURIComponent(roh);
  } catch {
    /* kaputte Adresse: so suchen, wie sie dasteht */
  }
  return { fach, wahl, ebene: 'mappe' };
}

export const entdeckenPfad = (fach?: Fach, schluessel?: string) =>
  ['/entdecken', fach, schluessel && encodeURIComponent(schluessel)].filter(Boolean).join('/');

/** Überschrift einer Karte; Tipps aus Paketen und eigene haben keine – dort steht der Satz selbst. */
export const tippTitel = (x: TippAnzeige) => x.titel ?? x.text;

/** Offene zuerst, dann die bekannten – je in der Reihenfolge der Liste. */
export const offeneZuerst = (tipps: readonly TippAnzeige[]) => [
  ...tipps.filter((x) => !x.ausgeblendet),
  ...tipps.filter((x) => x.ausgeblendet),
];

/** So viele Tipps stehen unter „Als Nächstes“. */
const NAECHSTE = 3;

/** „Heute für dich“: der Tipp des Tages (wenn es heute einen gibt), die nächsten offenen Tipps und ein Rundgang. */
export function heuteFuerDich(stand: EntdeckenStand): { tipp?: TippAnzeige; naechste: TippAnzeige[]; rundgang?: Rundgang } {
  const offen = stand.tipps.filter((x) => !x.ausgeblendet);
  const tipp = stand.tipp ? offen.find((x) => x.schluessel === stand.tipp!.schluessel) : undefined;
  // Was gerade etwas zeigt (#2398) und Neues zuerst, sonst je Thema einer: So sind die drei nicht alle über dieselbe
  // Stelle. Was noch wartet, steht nur unter seinem Thema.
  const rest = offen.filter((x) => x !== tipp && !x.wartet);
  const themen = new Set(tipp ? [tipp.bereich] : []);
  const bunt = rest.filter((x) => !themen.has(x.bereich) && themen.add(x.bereich));
  const naechste = [...new Set([...rest.filter((x) => x.gilt), ...rest.filter((x) => x.neu), ...bunt, ...rest])].slice(0, NAECHSTE);
  return { tipp, naechste, rundgang: stand.rundgaenge.find((r) => !stand.gesehen.includes(r.schluessel)) };
}

/* ---------- Schlagworte ---------- */

export type Schlagwort = 'neu' | 'handy' | 'handbuch' | 'rundgang' | 'verwalten' | 'paket';

const PASST: Record<Schlagwort, (x: TippAnzeige) => boolean> = {
  neu: (x) => x.neu,
  // Wer verwaltet, sitzt dafür am Rechner; am Handy hilft das Schlagwort dort niemandem.
  handy: (x) => x.handy && !x.verwalten,
  handbuch: (x) => !!x.handbuch,
  rundgang: (x) => !!x.rundgang,
  // Im Thema „Verwalten“ trüge es jede Karte.
  verwalten: (x) => x.verwalten && x.bereich !== 'verwalten',
  paket: (x) => !!x.paket,
};
const SCHLAGWORTE = Object.keys(PASST) as Schlagwort[];

export const schlagworteVon = (x: TippAnzeige) => SCHLAGWORTE.filter((w) => PASST[w](x));
export const schlagwortText = (w: Schlagwort, x?: TippAnzeige) => (w === 'paket' && x?.paket ? x.paket : t(`entdecken.seite.wort.${w}`));

/** Schlagworte zum Filtern: nur, was es in dieser Liste gibt. */
export const filterFuer = (tipps: readonly TippAnzeige[]) =>
  SCHLAGWORTE.map((wort) => ({ wort, anzahl: tipps.filter(PASST[wort]).length })).filter((x) => x.anzahl > 0);

export const mitSchlagwort = (tipps: readonly TippAnzeige[], wort: Schlagwort | null) => (wort ? tipps.filter(PASST[wort]) : [...tipps]);

/** Suche über alle Themen: jedes Wort steht in Überschrift, Satz, Name des Themens oder des Pakets. */
export function sucheTipps(tipps: readonly TippAnzeige[], such: string): TippAnzeige[] {
  const woerter = such.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return tipps.filter((x) => {
    const text = [x.titel, x.text, t.frei(`entdecken.bereich.${x.bereich}`), x.paket].join(' ').toLowerCase();
    return woerter.every((w) => text.includes(w));
  });
}

/* ---------- Hier findest du es ---------- */

export type Stelle = 'suche' | 'ansichten' | 'liste' | 'mappe' | 'neu' | 'konto' | 'werkbank' | 'assistent';

/** Anfang eines Ankers (`anker.yaml`) → Stelle in der Skizze; der erste, der passt, gilt. */
const STELLEN: ReadonlyArray<[string, Stelle]> = [
  ['startseite.suche', 'suche'],
  ['startseite.fragen', 'assistent'],
  ['startseite.feld-art', 'assistent'],
  ['assistent', 'assistent'],
  ['navigation.', 'ansichten'],
  ['zu-erledigen.', 'liste'],
  ['nachsehen.', 'liste'],
  ['liste', 'liste'],
  ['mappe', 'mappe'],
  ['neu', 'neu'],
  ['benutzermenue', 'konto'],
  ['konto.', 'konto'],
  ['werkbank.', 'werkbank'],
];

/** Wo die Stelle eines Tipps auf dem Bildschirm liegt; null, wenn er ins Handbuch oder in einen Rundgang führt. */
export function stelleVon(x: TippAnzeige): Stelle | null {
  const anker = x.ziel?.anker;
  if (!anker || x.handbuch || x.rundgang) return null;
  return STELLEN.find(([anfang]) => anker.startsWith(anfang))?.[1] ?? null;
}
