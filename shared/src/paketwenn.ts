/**
 * Eigene Wenn-Karten aus Paketen (#1318, `code.wenn_karten`): Ein Paket meldet im Manifest Ereignisse an, z. B. „Neue
 * Rechnung erkannt“; Verwaltende knüpfen Automatisierungen daran. Hier stehen die Form im Manifest, das Lesen und Prüfen,
 * die Wenn-Karte der Automatisierung („Paket: …“) mit Platzhaltern, Kurzform und Problemen.
 *
 * Sicherheit (Schnittstelle vor dem Bau durchgesehen):
 * - **Nur das Paket selbst** löst seine Karten aus – über sein Dienstkonto (`POST /api/v1/pakete/wenn/{karte}`); andere
 *   Konten bekommen 403, fremde Karten 404.
 * - **Werte nur wie angemeldet:** nur die Schlüssel der Anmeldung, nur Text, Zahl oder Ja/Nein, Text gekürzt und ohne
 *   Steuerzeichen ({@link paketWennWerte}). In Automatisierungen sind sie Platzhalter – nie Feldschlüssel, nie Code.
 * - **Mappe nur, wenn angemeldet:** Nennt die Karte Mappentypen, muss jede Auslösung eine Mappe eines dieser Typen nennen,
 *   die das Paket lesen darf; sonst hat die Automatisierung keine Mappe (wie „Aufruf von außen“).
 * - **Bremse:** höchstens {@link PAKET_WENN_GRENZEN}.jeMinute Auslösungen je Paket und Minute; was darüber liegt und
 *   jede Ablehnung steht im Verlauf des Pakets.
 */
import { ALLE_TYPEN, PAKET_ID } from './kennungen';
import { t } from './texte';

/** Grenzen der Wenn-Karten aus Paketen. */
export const PAKET_WENN_GRENZEN = {
  /** Karten je Paket. */
  karten: 10,
  /** Werte je Karte. */
  werte: 10,
  /** Länge eines Textwerts (Zeichen); längere werden gekürzt. */
  wert: 500,
  /** Auslösungen je Paket und Minute (alle Karten zusammen); darüber lehnt Ablago ab (429). */
  jeMinute: 30,
} as const;
export const PAKET_WENN_WERTTYPEN = ['text', 'zahl', 'janein'] as const;
export type PaketWennWerttyp = (typeof PAKET_WENN_WERTTYPEN)[number];

/** Eine Wenn-Karte im Manifest: Schlüssel, Name, Beschreibung, mitgegebene Werte und – wenn mit Mappe – Mappentypen. */
export interface PaketWennKarte {
  schluessel: string;
  name: string;
  beschreibung?: string;
  werte?: Array<{ schluessel: string; name: string; typ: PaketWennWerttyp }>;
  /** Mappentypen der Mappe, die jede Auslösung nennt (Schlüssel wie in `code.rechte`); fehlt = ohne Mappe. */
  mappentypen?: string[];
}

const NAME = /^[a-z][a-z0-9_]{0,39}$/;
/** Namen, die schon Platzhalter sind – ein Wert darf sie nicht überdecken (wie beim Aufruf von außen). */
const RESERVIERT = ['heute', 'automatisierung', 'zeitpunkt', 'titel', 'mappentyp', 'datum', 'tage', 'benutzer', 'paket'];

/**
 * `code.wenn_karten` lesen: höchstens {@link PAKET_WENN_GRENZEN}.karten, je Karte Schlüssel und Name Pflicht, Werte mit
 * Schlüssel, Name und Typ, Mappentypen nur solche, die das Paket lesen darf (`lesen`, schon mit `schreiben` vereint).
 */
export function liesWennKarten(roh: unknown, lesen: string[], fehler: string[]): PaketWennKarte[] {
  if (roh === undefined) return [];
  if (!Array.isArray(roh)) {
    fehler.push(t('gemeinsam.pakete.code-wenn-karten-liste'));
    return [];
  }
  if (roh.length > PAKET_WENN_GRENZEN.karten)
    fehler.push(t('gemeinsam.pakete.code-wenn-karten-max', { anzahl: PAKET_WENN_GRENZEN.karten }));
  const aus: PaketWennKarte[] = [];
  for (const [i, k] of roh.slice(0, PAKET_WENN_GRENZEN.karten).entries()) {
    const karte = liesWennKarte(k, i, lesen, fehler);
    if (!karte) continue;
    if (aus.some((y) => y.schluessel === karte.schluessel)) {
      fehler.push(t('gemeinsam.pakete.code-wenn-karten-doppelt', { schluessel: karte.schluessel }));
      continue;
    }
    aus.push(karte);
  }
  return aus;
}

/** Für `liesCode`: die gelesenen Karten als Teil des Codes (leer = nichts). */
export const wennKartenTeil = (l: PaketWennKarte[]) => (l.length ? { wennKarten: l } : {});

const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : '');

/** Eine Karte: Schlüssel und Name Pflicht, Werte, Mappentypen nur lesbare und nie „*“. */
function liesWennKarte(k: unknown, i: number, lesen: string[], fehler: string[]): PaketWennKarte | null {
  const x = (k && typeof k === 'object' ? k : {}) as Record<string, unknown>;
  const schluessel = text(x.schluessel, 40),
    name = text(x.name, 80),
    beschreibung = text(x.beschreibung, 500);
  if (!NAME.test(schluessel) || !name) {
    fehler.push(t('gemeinsam.pakete.code-wenn-karten-karte', { nr: i + 1 }));
    return null;
  }
  const werte = liesWerte(x.werte, schluessel, fehler);
  const typen = Array.isArray(x.mappentypen) ? x.mappentypen.filter((y): y is string => typeof y === 'string' && !!y) : [];
  if (x.mappentypen !== undefined && !typen.length) fehler.push(t('gemeinsam.pakete.code-wenn-karten-typen', { schluessel }));
  for (const typ of typen)
    if (typ === ALLE_TYPEN || (!lesen.includes(typ) && !lesen.includes(ALLE_TYPEN)))
      fehler.push(t('gemeinsam.pakete.code-wenn-karten-typ', { schluessel, typ }));
  return {
    schluessel,
    name,
    ...(beschreibung ? { beschreibung } : {}),
    ...(werte.length ? { werte } : {}),
    ...(typen.length ? { mappentypen: [...new Set(typen)] } : {}),
  };
}

function liesWerte(roh: unknown, karte: string, fehler: string[]) {
  if (roh === undefined) return [];
  const liste = Array.isArray(roh) ? roh : [];
  if (!Array.isArray(roh) || liste.length > PAKET_WENN_GRENZEN.werte)
    fehler.push(t('gemeinsam.pakete.code-wenn-karten-werte', { schluessel: karte, anzahl: PAKET_WENN_GRENZEN.werte }));
  const aus: NonNullable<PaketWennKarte['werte']> = [];
  for (const [j, f] of liste.slice(0, PAKET_WENN_GRENZEN.werte).entries()) {
    const y = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
    const s = text(y.schluessel, 40),
      n = text(y.name, 80),
      typ = y.typ ?? 'text';
    if (
      !NAME.test(s) ||
      RESERVIERT.includes(s) ||
      !n ||
      !(PAKET_WENN_WERTTYPEN as readonly unknown[]).includes(typ) ||
      aus.some((z) => z.schluessel === s)
    ) {
      fehler.push(t('gemeinsam.pakete.code-wenn-karten-wert', { schluessel: karte, nr: j + 1 }));
      continue;
    }
    aus.push({ schluessel: s, name: n, typ: typ as PaketWennWerttyp });
  }
  return aus;
}

/**
 * Werte einer Auslösung gegen die Anmeldung prüfen: Unbekannte Schlüssel und falsche Typen sind ein Fehler (das Paket
 * erfährt es, der Verlauf zeigt es); Text ohne Steuerzeichen, gekürzt. Fehlende Werte bleiben leer.
 */
export function paketWennWerte(k: PaketWennKarte, roh: unknown): { werte: Record<string, string>; fehler: string | null } {
  const werte: Record<string, string> = {};
  if (roh === undefined || roh === null) return { werte, fehler: null };
  if (typeof roh !== 'object' || Array.isArray(roh)) return { werte, fehler: t('gemeinsam.paketwenn.werte-objekt') };
  for (const [s, v] of Object.entries(roh as Record<string, unknown>)) {
    const a = k.werte?.find((x) => x.schluessel === s);
    if (!a) return { werte: {}, fehler: t('gemeinsam.paketwenn.wert-unbekannt', { wert: s.slice(0, 40) }) };
    if (v === null || v === undefined) continue;
    const passt =
      a.typ === 'janein' ? typeof v === 'boolean' : a.typ === 'zahl' ? typeof v === 'number' && Number.isFinite(v) : typeof v === 'string';
    if (!passt) return { werte: {}, fehler: t('gemeinsam.paketwenn.wert-typ', { wert: s, typ: a.typ }) };
    /* eslint-disable no-control-regex -- Steuerzeichen bewusst entfernen (Text für Aufgaben und Verlauf) */
    werte[s] =
      typeof v === 'string'
        ? v
            .replace(/[\u0000-\u001f\u007f]+/g, ' ')
            .trim()
            .slice(0, PAKET_WENN_GRENZEN.wert)
        : typeof v === 'boolean'
          ? t(v ? 'gemeinsam.paketwenn.ja' : 'gemeinsam.paketwenn.nein')
          : String(v);
    /* eslint-enable no-control-regex */
  }
  return { werte, fehler: null };
}

/* ---------- Die Wenn-Karte in der Automatisierung ---------- */

/**
 * Wenn-Karte „Paket: …“ in einer Automatisierung. `werte` und `mappe` sind die Anmeldung zum Zeitpunkt des Speicherns
 * (Platzhalter und Prüfung ohne Server); ausgelöst wird nur, was das installierte Paket jetzt angemeldet hat.
 * `typ`: nur Mappen dieses Typs (eine Id aus den angemeldeten; leer = alle angemeldeten).
 */
export interface WennPaket {
  art: 'paket';
  paket: string;
  karte: string;
  werte: string[];
  mappe: boolean;
  typ?: string | null;
}
export const istPaketWenn = (w: { art: string }): w is WennPaket => w.art === 'paket';
/** Wenn-Karte ohne Mappe (keine Mappentypen angemeldet): Bedingungen nur auf Merkmale, Empfänger nur Personen und Rollen. */
export const paketWennOhneMappe = (w: { art: string }) => istPaketWenn(w) && !w.mappe;

/** Eine Wenn-Karte eines installierten Pakets für Editor und Prüfung: Mappentypen schon als Ids dieser Ablage. */
export interface KontextWennKarte extends Omit<PaketWennKarte, 'mappentypen'> {
  typen?: string[];
}

export function bereinigePaketWenn(x: Record<string, unknown>): WennPaket {
  const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const werte = (Array.isArray(x.werte) ? x.werte : [])
    .map((v) => s(v, 40))
    .filter((v) => NAME.test(v) && !RESERVIERT.includes(v))
    .slice(0, PAKET_WENN_GRENZEN.werte);
  const typ = s(x.typ, 80);
  return {
    art: 'paket',
    paket: PAKET_ID.test(s(x.paket, 80)) ? s(x.paket, 80) : '',
    karte: NAME.test(s(x.karte, 40)) ? s(x.karte, 40) : '',
    werte: [...new Set(werte)],
    mappe: x.mappe === true,
    ...(x.mappe === true ? { typ: typ || null } : {}),
  };
}

/** Platzhalter der Karte ohne Mappe: Datum, Name, Zeitpunkt und je Wert einer; mit Mappe nur die Werte (dazu kommen die der Mappe). */
export function paketWennPlatzhalter(w: WennPaket): Array<{ key: string; label: string }> {
  const werte = w.werte.map((key) => ({ key, label: t('gemeinsam.paketwenn.platzhalter-wert', { name: key }) }));
  if (w.mappe) return werte;
  return [
    { key: 'heute', label: t('gemeinsam.automatisierung.datum-heute') },
    { key: 'automatisierung', label: t('gemeinsam.automatisierung.name-dieser-automatisierung') },
    { key: 'zeitpunkt', label: t('gemeinsam.paketwenn.zeitpunkt') },
    ...werte,
  ];
}

/** Kurzform: „Paket Rechnungen: Neue Rechnung erkannt“. */
export function paketWennKurz(w: WennPaket, pakete?: Array<{ id: string; name: string; wennKarten?: KontextWennKarte[] }>): string {
  const p = pakete?.find((x) => x.id === w.paket);
  const k = p?.wennKarten?.find((x) => x.schluessel === w.karte);
  return t('gemeinsam.paketwenn.kurz', { paket: p?.name ?? w.paket, karte: k?.name ?? w.karte });
}

/** Probleme der Karte: Paket nicht installiert, Karte nicht (mehr) angemeldet, Mappentyp nicht angemeldet. */
export function paketWennProbleme(w: WennPaket, pakete?: Array<{ id: string; name: string; wennKarten?: KontextWennKarte[] }>): string[] {
  if (!w.paket || !w.karte) return [t('gemeinsam.paketwenn.waehlen')];
  if (!pakete) return [];
  const p = pakete.find((x) => x.id === w.paket);
  if (!p) return [t('gemeinsam.automatisierung.paket-nicht-installiert', { paket: w.paket })];
  const k = p.wennKarten?.find((x) => x.schluessel === w.karte);
  if (!k) return [t('gemeinsam.paketwenn.karte-fehlt', { paket: p.name, karte: w.karte })];
  if (!!k.typen?.length !== w.mappe) return [t('gemeinsam.paketwenn.geaendert', { paket: p.name, karte: k.name })];
  if (w.typ && !k.typen?.includes(w.typ)) return [t('gemeinsam.paketwenn.typ', { karte: k.name })];
  return [];
}

/** Lauf-Daten für den Verlauf: Werte sehen nur, wer Automatisierungen verwaltet (wie beim Aufruf von außen, #679). */
export function paketWennLaufFuer<L extends { art: string; daten: Record<string, unknown> }>(l: L, darf: (bereich: string) => boolean): L {
  if (l.art !== 'paket' || darf('automatisierungen') || !('werte' in l.daten)) return l;
  return { ...l, daten: Object.fromEntries(Object.entries(l.daten).filter(([k]) => k !== 'werte')) };
}
