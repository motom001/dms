import {
  dienstTextIn,
  STANDORT_NICHT_GENANNT,
  kostetEtwas,
  type Kostenart,
  type PaketDienst,
  type RechtePunkt,
  type RechtHilfe,
} from '../../../../shared/src/pakete';
import type { PaketVorschau } from '../../api/pakete';
import { sprache } from '../../../../shared/src/sprache';
import { t } from '../../sprache';

/**
 * Paket installieren in Schritten (#1515): welche Schritte nötig sind und was in jedem noch fehlt – nur aus dem Plan des
 * Servers (Prüfung Sicherheit, Punkt 1), die Oberfläche rechnet nichts dazu. Und die Kurzfassung der Rechte in einfachen
 * Sätzen: feste Texte je Art des Rechts, nie Text des Paketautors (Punkt 4).
 */

type SchrittSchluessel = 'uebersicht' | 'herkunft' | 'rechte' | 'namen' | 'beispiele' | 'automatisierungen' | 'einstellungen';
export interface AblaufSchritt {
  schluessel: SchrittSchluessel;
  name: string;
  /** Was in diesem Schritt noch fehlt – leer: „Weiter“ geht. */
  offen: string[];
}

/** Was die Schritte aus dem Zustand der Fragen brauchen (Ausschnitt von FragenZustand, damit der Test ohne React auskommt). */
export interface SchrittEingabe {
  herkunftBestaetigen: boolean;
  herkunftOk: boolean;
  erstmals: number;
  herausgeberOk: boolean;
  mitCode: number;
  /** Heikle Rechte (Netz, Inhalte an Dienste, Verwaltung, Sicherungen): eigener Haken. */
  heikel: number;
  heikelOk: boolean;
  /** Namen schon vergeben (#1123): null = kein Konflikt, kein Schritt; true = noch offen. */
  namenOffen: boolean | null;
  beispiele: number;
  automatisierungen: number;
  einstellungen: number;
  offenePflicht: string[];
  adressen: number;
  adresseOk: boolean;
}

export function ablaufSchritte(e: SchrittEingabe): AblaufSchritt[] {
  const s: AblaufSchritt[] = [];
  if (e.herkunftBestaetigen || e.erstmals)
    s.push({
      schluessel: 'herkunft',
      name: t('pakete.ablauf.schritt.herkunft'),
      offen: (e.herkunftBestaetigen && !e.herkunftOk) || (e.erstmals && !e.herausgeberOk) ? [t('pakete.ablauf.fehlt.herkunft')] : [],
    });
  if (e.mitCode)
    s.push({
      schluessel: 'rechte',
      name: t('pakete.ablauf.schritt.rechte'),
      offen: e.heikel && !e.heikelOk ? [t('pakete.ablauf.fehlt.heikel')] : [],
    });
  if (e.namenOffen !== null)
    s.push({ schluessel: 'namen', name: t('pakete.ablauf.schritt.namen'), offen: e.namenOffen ? [t('pakete.ablauf.fehlt.namen')] : [] });
  if (e.beispiele) s.push({ schluessel: 'beispiele', name: t('pakete.ablauf.schritt.beispiele'), offen: [] });
  if (e.automatisierungen) s.push({ schluessel: 'automatisierungen', name: t('pakete.ablauf.schritt.automatisierungen'), offen: [] });
  if (e.einstellungen)
    s.push({
      schluessel: 'einstellungen',
      name: t('pakete.ablauf.schritt.einstellungen'),
      offen: [
        ...(e.offenePflicht.length ? [t('pakete.ablauf.fehlt.einstellungen', { namen: e.offenePflicht.join(', ') })] : []),
        ...(e.adressen && !e.adresseOk ? [t('pakete.ablauf.fehlt.adresse')] : []),
      ],
    });
  return s;
}

/**
 * Installieren ohne Umwege (#2646): Eigene Schritte haben nur Entscheidungen, ohne die es nicht geht – Herkunft, Namen,
 * Pflicht-Einstellungen. Zuletzt eine Übersicht mit den Rechten; Beispiele und Automatisierungen stehen dort zum Ändern.
 */
export function schritteMitUebersicht(e: SchrittEingabe): AblaufSchritt[] {
  const eigene: SchrittSchluessel[] = ['herkunft', 'namen', 'einstellungen'];
  return [
    ...ablaufSchritte(e).filter((s) => eigene.includes(s.schluessel)),
    {
      schluessel: 'uebersicht',
      name: t('pakete.ablauf.schritt.uebersicht'),
      offen: e.heikel && !e.heikelOk ? [t('pakete.ablauf.fehlt.heikel')] : [],
    },
  ];
}

/** Was ein Plan von der Person braucht (Ausschnitt, damit der Test ohne die ganze Vorschau auskommt). */
export interface PlanFragen {
  probleme: string[];
  ausgelassen?: unknown[];
  herkunftBestaetigen: boolean;
  rechte: { bestaetigen: boolean };
  pakete: ReadonlyArray<{
    einstellungen: unknown[];
    vorschau: {
      probleme: string[];
      laeufer?: { bestaetigen: boolean } | null;
      herausgeberBestaetigen?: string | null;
      dienste?: { gesundheit?: string } | null;
      typen: ReadonlyArray<{ konflikt: string | null }>;
      sichten: ReadonlyArray<{ konflikt: string | null }>;
    };
  }>;
}

/**
 * Gibt es nichts zu entscheiden (#2646)? Dann beginnt „Installieren“ sofort. Rechte überspringt das nie: Will auch nur ein
 * Paket welche, kommt die Übersicht.
 */
export const nichtsZuEntscheiden = (p: PlanFragen): boolean =>
  p.pakete.length > 0 &&
  !p.probleme.length &&
  !p.ausgelassen?.length &&
  !p.herkunftBestaetigen &&
  !p.rechte.bestaetigen &&
  p.pakete.every(
    ({ einstellungen, vorschau: v }) =>
      !einstellungen.length &&
      !v.probleme.length &&
      !v.laeufer?.bestaetigen &&
      !v.herausgeberBestaetigen &&
      !v.dienste?.gesundheit &&
      ![...v.typen, ...v.sichten].some((x) => x.konflikt),
  );

// ---------------------------------------------------------------------------------------------------------------
// Kurzfassung der Rechte

/**
 * Einstufung je Art des Rechts (Prüfung Sicherheit, Punkt A): vollständig über alle Arten – ein neues Recht ohne
 * Einstufung kompiliert nicht. `satz`: harmlos, ein fester Satz; `heikel`: eigener Satz über dem Haken, nie nur im
 * Aufklapper; `netz`: hängt an den Zielen. Die Schnittstellen arbeiten im Haus und fassen sich in „weitere Funktionen“.
 */
type Einstufung = { satz: () => string } | { heikel: () => string } | 'netz';
const sonst = { satz: () => t('pakete.ablauf.kurz.sonst') };
const EINSTUFUNG: Record<RechtHilfe, Einstufung> = {
  'pakete.recht.lesen': { satz: () => t('pakete.ablauf.kurz.lesen') },
  'pakete.recht.schreiben': { satz: () => t('pakete.ablauf.kurz.schreiben') },
  'pakete.recht.dokumente': { satz: () => t('pakete.ablauf.kurz.dokumente') },
  'pakete.recht.berechnet': { satz: () => t('pakete.ablauf.kurz.berechnet') },
  'pakete.ereignisse': { satz: () => t('pakete.ablauf.kurz.ereignisse') },
  'pakete.zeitplan': { satz: () => t('pakete.ablauf.kurz.zeitplan') },
  'pakete.recht.netz': 'netz',
  'pakete.recht.adresse': 'netz',
  'pakete.recht.einrichtung': { heikel: () => t('pakete.ablauf.kurz.einrichtung') },
  'pakete.recht.nachweise': { heikel: () => t('pakete.ablauf.kurz.nachweise') },
  'pakete.recht.sicherung': { heikel: () => t('pakete.ablauf.kurz.sicherung') },
  'pakete.ki': { heikel: () => t('pakete.ablauf.kurz.ki') },
  'pakete.recht.vektoren': sonst,
  'pakete.recht.antworten': sonst,
  'pakete.recht.erkennen': sonst,
  'pakete.recht.texterkennung': sonst,
  'pakete.recht.umwandeln': sonst,
  'pakete.recht.volltext': sonst,
  'pakete.recht.archivfassung': sonst,
  'pakete.recht.uebersetzen': sonst,
  'pakete.recht.klassifizieren': sonst,
  'pakete.recht.hinweise': sonst,
  'pakete.recht.leerseiten': sonst,
  'pakete.recht.anlagen': sonst,
  'pakete.recht.codes': sonst,
  'pakete.recht.nach-aussen': { heikel: () => t('pakete.ablauf.kurz.nach-aussen') },
};

export interface Kurzfassung {
  /** Einfache Sätze, was das Paket tut – ohne die heiklen. */
  saetze: string[];
  /** Heikle Punkte als eigene Sätze („Schickt Daten an api.example.org.“). */
  heikel: string[];
}

export function kurzfassung(punkte: readonly RechtePunkt[]): Kurzfassung {
  const saetze: string[] = [];
  const heikel: string[] = [];
  const dazu = (l: string[], x: string) => void (l.includes(x) || l.push(x));
  for (const p of punkte) {
    const e = Object.hasOwn(EINSTUFUNG, p.hilfe) ? EINSTUFUNG[p.hilfe] : undefined;
    if (e === 'netz') {
      const ziele = p.ziele ?? [];
      if (ziele.length) dazu(heikel, t('pakete.ablauf.kurz.netz', { ziele: ziele.join(', ') }));
      else if (p.ziele) dazu(saetze, t('pakete.ablauf.kurz.ohne-netz'));
      // Ohne Angabe (älterer Server): nicht raten – der Punkt steht vollständig da, und er gilt als heikel.
      else dazu(heikel, p.text);
    } else if (e && 'satz' in e) dazu(saetze, e.satz());
    else if (e) dazu(heikel, e.heikel());
    // Unbekannt (neuerer Server): nicht still harmlos, sondern heikel mit vollem Text.
    else dazu(heikel, p.text);
  }
  // „Nutzt weitere Funktionen“ ans Ende, „Kommt nicht ins Internet“ ganz ans Ende.
  const ende = [t('pakete.ablauf.kurz.sonst'), t('pakete.ablauf.kurz.ohne-netz')];
  saetze.sort((a, b) => ende.indexOf(a) - ende.indexOf(b));
  return { saetze, heikel };
}

/** Ein Satz und die Pakete, für die er gilt. */
export interface SatzVon {
  satz: string;
  namen: string[];
}
/** Gleiche Sätze mehrerer Pakete zusammengefasst, in der Reihenfolge des ersten Vorkommens. */
export function zusammengefasst(l: ReadonlyArray<{ name: string; saetze: readonly string[] }>): SatzVon[] {
  const erg = new Map<string, string[]>();
  for (const { name, saetze } of l) for (const s of saetze) erg.set(s, [...new Set([...(erg.get(s) ?? []), name])]);
  return [...erg].map(([satz, namen]) => ({ satz, namen }));
}

/**
 * Rechte mehrerer Pakete für die Übersicht (#2646): was Mappen und Dokumente liest oder ändert, je Satz einmal mit den
 * Paketen; alles andere in einer Zeile. Heikles steht getrennt darüber (heikleSaetze in fragen.tsx).
 */
export function uebersichtRechte(l: ReadonlyArray<{ name: string; rechte: readonly RechtePunkt[] }>) {
  const alle = l.map((p) => ({ name: p.name, saetze: kurzfassung(p.rechte).saetze }));
  const ohneNetz = t('pakete.ablauf.kurz.ohne-netz');
  const inhalte = [t('pakete.ablauf.kurz.lesen'), t('pakete.ablauf.kurz.schreiben'), t('pakete.ablauf.kurz.dokumente')];
  const saetze = zusammengefasst(alle);
  return {
    inhalte: saetze.filter((x) => inhalte.includes(x.satz)),
    sonst: saetze.filter((x) => !inhalte.includes(x.satz) && x.satz !== ohneNetz).map((x) => x.satz),
    /** Keines der Pakete kommt ins Internet. */
    ohneNetz: alle.length > 0 && alle.every((p) => p.saetze.includes(ohneNetz)),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Paket aktualisieren in Schritten (#1817)

type UpdateSchluessel = 'herkunft' | 'rechte' | 'umbau' | 'namen' | 'aenderungen';
export interface UpdateSchritt {
  schluessel: UpdateSchluessel;
  name: string;
  offen: string[];
}

/** Was die Schritte eines Updates aus Vorschau und Zustand brauchen (ohne React, für den Test). */
export interface UpdateEingabe {
  /** Herkunft bestätigen (nicht geprüfte Quelle) bzw. erstmals ein Herausgeber (#1084): ein Haken für beides. */
  herkunft: boolean;
  herkunftOk: boolean;
  /** Die Rechte des Codes haben sich geändert (laut Server). */
  rechteGeaendert: boolean;
  /** Davon neu dazugekommene heikle Punkte: nur dann ein Haken. */
  heikelNeu: number;
  heikelOk: boolean;
  umbau: boolean;
  umbauOk: boolean;
  /** Namen schon vergeben: null = kein Konflikt, kein Schritt; true = noch offen. */
  namenOffen: boolean | null;
}

/**
 * Schritte eines Updates (#1817) – nur aus der Vorschau des Servers: Herkunft, Rechte (nur wenn geändert), Umbau, Namen
 * und zuletzt immer „Was sich ändert“ mit dem Knopf „Aktualisieren“. Ohne Fragen bleibt nur dieser eine Schritt.
 */
export function updateSchritte(e: UpdateEingabe): UpdateSchritt[] {
  const s: UpdateSchritt[] = [];
  if (e.herkunft)
    s.push({
      schluessel: 'herkunft',
      name: t('pakete.ablauf.schritt.herkunft'),
      offen: e.herkunftOk ? [] : [t('pakete.ablauf.fehlt.herkunft')],
    });
  if (e.rechteGeaendert)
    s.push({
      schluessel: 'rechte',
      name: t('pakete.ablauf.schritt.rechte'),
      offen: e.heikelNeu && !e.heikelOk ? [t('pakete.ablauf.fehlt.heikel')] : [],
    });
  if (e.umbau)
    s.push({ schluessel: 'umbau', name: t('pakete.update.schritt.umbau'), offen: e.umbauOk ? [] : [t('pakete.update.fehlt.umbau')] });
  if (e.namenOffen !== null)
    s.push({ schluessel: 'namen', name: t('pakete.ablauf.schritt.namen'), offen: e.namenOffen ? [t('pakete.ablauf.fehlt.namen')] : [] });
  s.push({ schluessel: 'aenderungen', name: t('pakete.update.schritt.aenderungen'), offen: [] });
  return s;
}

const KOSTENARTEN_TEXT: Record<Kostenart, () => string> = {
  kostenlos: () => t('pakete.kosten.kostenlos'),
  freikontingent: () => t('pakete.kosten.freikontingent'),
  einmalig: () => t('pakete.kosten.einmalig'),
  abo: () => t('pakete.kosten.abo'),
  nutzung: () => t('pakete.kosten.nutzung'),
};

/** Kosten eines Dienstes (#2431): „laufende Kosten (Abo) – 5 € im Monat“. */
function kostenSatz(d: PaketDienst): string {
  const text = dienstTextIn(d.kostenText, sprache());
  return d.kosten.map((k) => KOSTENARTEN_TEXT[k]()).join(', ') + (text ? ` – ${text}` : '');
}

/** Die Angaben zu einem Dienst als Sätze, ohne die Links: Anbieter, Server und Daten (#2449), Kosten. */
export function dienstSaetze(d: PaketDienst): string[] {
  const daten = dienstTextIn(d.daten, sprache());
  const land = d.serverstandort;
  return [
    t('werkbank.pakete.dienst.anbieter', { anbieter: d.anbieter, ort: d.ort }),
    ...(land === STANDORT_NICHT_GENANNT
      ? [t('werkbank.pakete.dienst.server-unbekannt')]
      : land
        ? [t('werkbank.pakete.dienst.server', { land })]
        : []),
    ...(daten ? [t('werkbank.pakete.dienst.daten', { daten })] : []),
    t('werkbank.pakete.dienst.kosten', { kosten: kostenSatz(d) }),
  ];
}

/** Heikler Punkt zu Anbieter und Kosten (#2431), wenn der Server dazu (neu) nachfragt; sonst keiner. */
export function dienstHeikel(v: Pick<PaketVorschau, 'paket' | 'laeufer'>): string[] {
  const d = v.paket.dienst;
  if (!d || !v.laeufer?.dienstNeu) return [];
  return [
    kostetEtwas(d)
      ? t('pakete.ablauf.kurz.kosten', { anbieter: d.anbieter, kosten: kostenSatz(d) })
      : t('pakete.ablauf.kurz.anbieter', { anbieter: d.anbieter }),
  ];
}

/**
 * Heikle Punkte, die mit dem Update neu dazukommen (#1817): die heiklen Sätze der neuen Rechte ohne die, die es vorher
 * schon gab. Ohne `vorher` (älterer Server) gelten alle heiklen als neu – lieber einmal zu oft fragen.
 */
export function neueHeikle(rechte: readonly RechtePunkt[], vorher: readonly RechtePunkt[] | undefined): string[] {
  const jetzt = kurzfassung(rechte).heikel;
  if (!vorher) return jetzt;
  const alt = new Set(kurzfassung(vorher).heikel);
  return jetzt.filter((x) => !alt.has(x));
}

/**
 * Was „Was Ablago darf“ in diesem Plan nicht erlaubt (#2645): diese Pakete und alles Gewählte, das sie braucht – und wie
 * viele der gewählten ohne sie noch gehen.
 */
export function ohneNichtErlaubte(
  pakete: ReadonlyArray<{ id: string; fuer: string[]; gewaehlt: boolean; vorschau: { fehlercodes?: string[] } }>,
) {
  const weg = new Set(pakete.filter((p) => p.vorschau.fehlercodes?.includes('darf')).map((p) => p.id));
  // Ein Set wächst beim Durchlaufen mit: So kommen auch die dran, die ein Paket erst über ein anderes brauchen.
  for (const id of weg) for (const f of pakete.find((p) => p.id === id)?.fuer ?? []) weg.add(f);
  return { weg: [...weg], bleibt: pakete.filter((p) => p.gewaehlt && !weg.has(p.id)).length };
}
