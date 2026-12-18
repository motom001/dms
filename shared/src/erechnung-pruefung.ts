/**
 * E-Rechnung prüfen und lesbar anzeigen über den Zusatzdienst (#2140): Was Server und Oberfläche über das Ergebnis
 * teilen. Den Dienst (Validator und Visualisierung der KoSIT) gibt es als Beispiel in deploy/beispiele/e-rechnung; ohne
 * ihn bleibt alles wie bisher (erkennen und vorbelegen aus #1043, die Datei selbst als XML).
 *
 * Die Antwort des Dienstes gilt als nicht vertrauenswürdig: `liesPruefung` nimmt nur bekannte Felder, kürzt Texte und
 * begrenzt die Zahl der Meldungen.
 */

/** gueltig = die Prüfregeln nehmen die Rechnung an; fehler = sie lehnen sie ab; ohne-regeln = für dieses Profil gibt es keine Regeln. */
const PRUEFERGEBNISSE = ['gueltig', 'fehler', 'ohne-regeln'] as const;
type ERechnungErgebnis = (typeof PRUEFERGEBNISSE)[number];
const MELDUNGSSTUFEN = ['fehler', 'warnung', 'hinweis'] as const;
export type Meldungsstufe = (typeof MELDUNGSSTUFEN)[number];

/** Höchstens so viele Meldungen übernehmen (der Dienst schickt höchstens 200). */
const PRUEF_MELDUNGEN_MAX = 200;

interface Pruefmeldung {
  stufe: Meldungsstufe;
  /** Kennung der Regel, z. B. BR-DE-1 oder ein Fehler im XML-Schema (cvc-…). */
  code: string;
  text: string;
  /** Zeile im XML, wenn bekannt. */
  zeile?: number;
}

export interface Pruefung {
  ergebnis: ERechnungErgebnis;
  /** Nach welchen Regeln geprüft wurde, z. B. „EN16931 XRechnung (CII)“; leer bei ohne-regeln. */
  regelwerk: string;
  /** Stand der Prüfregeln, z. B. „Validator Configuration XRechnung 3.0.2“. */
  konfiguration: string;
  meldungen: Pruefmeldung[];
  /** Meldungen über PRUEF_MELDUNGEN_MAX hinaus (nur gezählt). */
  weitereMeldungen: number;
  /** Wann geprüft (ISO). */
  am: string;
}

/** Was die Oberfläche zu einem Dokument erfährt (GET /api/dokumente/:id/erechnung). */
export interface ERechnungStand {
  /** Ist ein Zusatzdienst eingetragen? Ohne ihn fragt der Server nichts weiter (dann ist `erechnung` unbekannt: false). */
  dienst: boolean;
  /** Ist das Dokument eine E-Rechnung (XML-Datei oder ZUGFeRD/Factur-X im PDF)? */
  erechnung: boolean;
  pruefung?: Pruefung;
  /** Der Dienst war nicht erreichbar oder hat nicht geantwortet – verständlicher Satz. */
  fehler?: string;
}

/** Einstellung „Zusatzdienst E-Rechnung“ (Werkbank → Pakete → E-Rechnung). */
export interface ERechnungEinstellung {
  /** Adresse des Dienstes, z. B. http://e-rechnung:8080; leer = aus. */
  adresse: string;
}
/** Antwort von „Verbindung testen“ und Stand in der Werkbank. */
export interface ERechnungDienstStatus {
  validator: string;
  konfiguration: string;
  konfigurationStand: string;
  visualisierung: string;
}

const text = (v: unknown, max: number) =>
  typeof v === 'string'
    ? [...v]
        .map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c))
        .join('')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';
const ganz = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e9 ? v : undefined);

/** Antwort von POST /pruefen des Dienstes lesen; null, wenn sie nicht passt. */
export function liesPruefung(roh: unknown, am: string): Pruefung | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<string, unknown>;
  if (!(PRUEFERGEBNISSE as readonly unknown[]).includes(r.ergebnis)) return null;
  const liste = Array.isArray(r.meldungen) ? r.meldungen : [];
  const meldungen: Pruefmeldung[] = liste.slice(0, PRUEF_MELDUNGEN_MAX).flatMap((m) => {
    if (!m || typeof m !== 'object') return [];
    const x = m as Record<string, unknown>;
    const stufe = (MELDUNGSSTUFEN as readonly unknown[]).includes(x.stufe) ? (x.stufe as Meldungsstufe) : 'hinweis';
    const zeile = ganz(x.zeile);
    const t = text(x.text, 2000);
    return t ? [{ stufe, code: text(x.code, 100), text: t, ...(zeile ? { zeile } : {}) }] : [];
  });
  return {
    ergebnis: r.ergebnis as ERechnungErgebnis,
    regelwerk: text(r.regelwerk, 200),
    konfiguration: text(r.konfiguration, 200),
    meldungen,
    weitereMeldungen: (ganz(r.weitereMeldungen) ?? 0) + Math.max(0, liste.length - PRUEF_MELDUNGEN_MAX),
    am,
  };
}

/** Antwort von GET /status des Dienstes lesen; null, wenn es nicht dieser Dienst ist. */
export function liesDienstStatus(roh: unknown): ERechnungDienstStatus | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<string, unknown>;
  if (r.dienst !== 'ablago-e-rechnung') return null;
  return {
    validator: text(r.validator, 40),
    konfiguration: text(r.konfiguration, 200),
    konfigurationStand: text(r.konfigurationStand, 40),
    visualisierung: text(r.visualisierung, 40),
  };
}

/** Zahl der Meldungen je Stufe (für „3 Fehler, 1 Warnung“). */
export function zaehleMeldungen(p: Pruefung): Record<Meldungsstufe, number> {
  const z: Record<Meldungsstufe, number> = { fehler: 0, warnung: 0, hinweis: 0 };
  for (const m of p.meldungen) z[m.stufe]++;
  return z;
}

/**
 * Lesbare Ansicht der KoSIT für Ablago aufbereiten: alle Reiter untereinander zeigen – ohne Skript schalten die Reiter
 * nicht um – und Skript-Elemente zu `<template>` machen, deren Inhalt der Browser nie ausführt. Das ist kein Filter:
 * Schutz gibt die Auslieferung (CSP `default-src 'none'` mit `sandbox`, im iframe `sandbox=""`), die keinerlei Skript
 * zulässt, auch keine on…-Attribute. Der Rest bleibt, wie die KoSIT ihn baut.
 */
export function ansichtOhneSkripte(html: string): string {
  const stil =
    '<style>.menue{display:none!important}.divHide{display:block!important}' +
    '#details,#zusaetze,#anlagen,#laufzettel{margin-top:2rem;border-top:1px solid #ccc;padding-top:1rem}</style>';
  const ohne = html.replace(/<(\/?)script(?=[\s>/])/gi, '<$1template');
  return /<\/head>/i.test(ohne) ? ohne.replace(/<\/head>/i, `${stil}</head>`) : stil + ohne;
}
