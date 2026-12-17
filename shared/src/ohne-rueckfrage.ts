/**
 * Ohne Rückfrage ablegen nur je Mappentyp (#1695): Bei „Alles erledigen, ich prüfe danach“ (#1568) legt Ablago Post nur
 * bei den Mappentypen selbst ab, bei denen die Erkennung an der eigenen Ablage nachweislich gut ist. Bei allen anderen
 * legt es vor – auch wenn die Einstellung „Alles erledigen“ an ist. Reine Teile für Server, Oberfläche und Tests.
 *
 * - **Gemessen im Selbsttest (#1675):** mindestens `BEISPIELE_MIN` geprüfte Mappen des Typs und „sicher, aber falsch“
 *   unter `FEHLER_MAX` – gezählt in beide Richtungen: Mappen des Typs, die Ablago „sicher“ einem anderen gab, und
 *   Mappen anderer Typen, die es „sicher“ diesem Typ gab.
 * - **Zurück auf „vorlegen“ (#1676):** Werden im Korrektur-Protokoll Korrekturen bei einem Typ häufiger (ab
 *   `KORREKTUREN_ZURUECK` „sichere“ Vorschläge dieses Typs, bei denen jemand einen anderen wählte, in `KORREKTUREN_TAGE`
 *   Tagen nach dem Selbsttest), legt Ablago wieder vor – bis ein neuer Selbsttest den Typ erneut bestätigt.
 * - **Immer „vorlegen“** stellt der Administrator einen Typ mit „Hier nie automatisch zuordnen“ (#1639); das prüft der
 *   Server vorher (`automatischErlaubt`).
 */
import { SICHER_AB } from './klassifizierung';
import type { Korrektur } from './korrekturen';
import type { SelbsttestErgebnis } from './selbsttest';

/** So viele geprüfte Mappen eines Typs braucht der Selbsttest mindestens. */
export const BEISPIELE_MIN = 20;
/** „Sicher, aber falsch“ muss darunter liegen (Anteil an den geprüften Mappen des Typs). */
const FEHLER_MAX = 0.01;
/** Ab so vielen Korrekturen eines „sicheren“ Vorschlags … */
export const KORREKTUREN_ZURUECK = 2;
/** … in so vielen Tagen legt Ablago bei diesem Typ wieder vor. */
export const KORREKTUREN_TAGE = 30;

/**
 * Ob Ablago bei einem Typ ohne Rückfrage ablegt, und warum (nicht) – nur Kennungen und Zahlen, die Oberfläche macht den
 * Satz daraus.
 * - `frei`: der Selbsttest hat genug Beispiele und kaum Fehler.
 * - `kein-selbsttest`: Es gibt keinen Selbsttest, oder er ist älter als diese Regel (ohne Zählung in beide Richtungen).
 * - `zu-wenige`: weniger als `BEISPIELE_MIN` geprüfte Mappen dieses Typs.
 * - `fehler`: „sicher, aber falsch“ zu oft.
 * - `korrekturen`: seit dem Selbsttest zu oft korrigiert – zurück auf „vorlegen“.
 */
export interface OhneRueckfrage {
  stand: 'frei' | 'kein-selbsttest' | 'zu-wenige' | 'fehler' | 'korrekturen';
  /** Geprüfte Mappen dieses Typs im Selbsttest. */
  beispiele?: number;
  /** „Sicher, aber falsch“ in beide Richtungen. */
  fehler?: number;
  /** Korrekturen „sicherer“ Vorschläge dieses Typs seit dem Selbsttest (in `KORREKTUREN_TAGE` Tagen). */
  korrekturen?: number;
}

/** Korrekturen „sicherer“ Vorschläge dieses Typs: Ablago schlug ihn sicher vor, gewählt wurde ein anderer. */
export function sichereKorrekturen(typId: string, liste: readonly Korrektur[], ab: string): number {
  return liste.filter((k) => k.am >= ab && k.typ?.vorgeschlagen === typId && k.typ.stufe >= SICHER_AB && k.typ.gewaehlt !== typId).length;
}

/** Wie `ohneRueckfrage`, für einen Typ. `jetzt` für die Frist der Korrekturen. */
export function ohneRueckfrage(
  typId: string,
  selbsttest: SelbsttestErgebnis | null,
  korrekturen: readonly Korrektur[],
  jetzt: Date,
): OhneRueckfrage {
  const t = selbsttest?.jeTyp.find((x) => x.typId === typId);
  // Ältere Ergebnisse zählen nur in eine Richtung – dann lieber neu messen.
  if (!selbsttest || selbsttest.abgebrochen || (t && t.sicherFalschAls === undefined)) return { stand: 'kein-selbsttest' };
  const beispiele = t?.platz1.von ?? 0;
  if (beispiele < BEISPIELE_MIN) return { stand: 'zu-wenige', beispiele };
  const fehler = (t?.sicherFalsch ?? 0) + (t?.sicherFalschAls ?? 0);
  if (fehler / beispiele >= FEHLER_MAX) return { stand: 'fehler', beispiele, fehler };
  const frist = new Date(jetzt.getTime() - KORREKTUREN_TAGE * 86_400_000).toISOString();
  const n = sichereKorrekturen(typId, korrekturen, selbsttest.am > frist ? selbsttest.am : frist);
  if (n >= KORREKTUREN_ZURUECK) return { stand: 'korrekturen', beispiele, fehler, korrekturen: n };
  return { stand: 'frei', beispiele, fehler };
}

/** Für die Werkbank: je Typ des Selbsttests und je weiterem Typ (`typIds`). */
export function ohneRueckfrageJeTyp(
  typIds: readonly string[],
  selbsttest: SelbsttestErgebnis | null,
  korrekturen: readonly Korrektur[],
  jetzt: Date,
): Record<string, OhneRueckfrage> {
  const ids = new Set([...typIds, ...(selbsttest?.jeTyp.map((x) => x.typId) ?? [])]);
  return Object.fromEntries([...ids].map((id) => [id, ohneRueckfrage(id, selbsttest, korrekturen, jetzt)]));
}
