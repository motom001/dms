import type { RechtePunkt } from '../../../../shared/src/pakete';
import type { Hilfeort } from '../../../../shared/src/hilfe';
import { t } from '../../sprache';

/**
 * Paket installieren in Schritten (#1515): welche Schritte nötig sind und was in jedem noch fehlt – nur aus dem Plan des
 * Servers (Prüfung Sicherheit, Punkt 1), die Oberfläche rechnet nichts dazu. Und die Kurzfassung der Rechte in einfachen
 * Sätzen: feste Texte je Art des Rechts, nie Text des Paketautors (Punkt 4).
 */

type SchrittSchluessel = 'herkunft' | 'rechte' | 'namen' | 'beispiele' | 'automatisierungen' | 'einstellungen';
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

// ---------------------------------------------------------------------------------------------------------------
// Kurzfassung der Rechte

/** Feste Sätze je Art des Rechts (Hilfe-Ort aus rechtePunkte); was hier fehlt, fasst „sonst“ zusammen. */
const KURZ: Partial<Record<Hilfeort, () => string>> = {
  'pakete.recht.lesen': () => t('pakete.ablauf.kurz.lesen'),
  'pakete.recht.schreiben': () => t('pakete.ablauf.kurz.schreiben'),
  'pakete.recht.dokumente': () => t('pakete.ablauf.kurz.dokumente'),
  'pakete.recht.berechnet': () => t('pakete.ablauf.kurz.berechnet'),
  'pakete.ereignisse': () => t('pakete.ablauf.kurz.ereignisse'),
  'pakete.zeitplan': () => t('pakete.ablauf.kurz.zeitplan'),
};
/** Heikel (Prüfung Sicherheit, Punkt 3): eigener Satz im Haken, nie nur im Aufklapper. */
const HEIKEL: Partial<Record<Hilfeort, () => string>> = {
  'pakete.recht.einrichtung': () => t('pakete.ablauf.kurz.einrichtung'),
  'pakete.recht.nachweise': () => t('pakete.ablauf.kurz.nachweise'),
  'pakete.recht.sicherung': () => t('pakete.ablauf.kurz.sicherung'),
  'pakete.ki': () => t('pakete.ablauf.kurz.ki'),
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
    if (p.hilfe === 'pakete.recht.netz' || p.hilfe === 'pakete.recht.adresse') {
      const ziele = p.ziele ?? [];
      if (ziele.length) dazu(heikel, t('pakete.ablauf.kurz.netz', { ziele: ziele.join(', ') }));
      else if (p.ziele) dazu(saetze, t('pakete.ablauf.kurz.ohne-netz'));
      // Ohne Angabe (älterer Server): nicht raten – der Punkt steht vollständig im Aufklapper, und er gilt als heikel.
      else dazu(heikel, p.text);
    } else if (HEIKEL[p.hilfe]) dazu(heikel, HEIKEL[p.hilfe]!());
    else dazu(saetze, (KURZ[p.hilfe] ?? (() => t('pakete.ablauf.kurz.sonst')))());
  }
  // „Nutzt weitere Funktionen“ ans Ende, „Kommt nicht ins Internet“ ganz ans Ende.
  const ende = [t('pakete.ablauf.kurz.sonst'), t('pakete.ablauf.kurz.ohne-netz')];
  saetze.sort((a, b) => ende.indexOf(a) - ende.indexOf(b));
  return { saetze, heikel };
}
