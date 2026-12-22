/**
 * Korrektur-Protokoll (#1676): Beim Zuordnen von Post merkt sich Ablago je Dokument „vorgeschlagen → gewählt“ für Mappentyp,
 * Mappe und Felder, mit Stufe (Sicherheit) und Weg. Daraus zeigt die Werkbank die Trefferquote der letzten 30 Tage. Reine
 * Teile für Server, Oberfläche und Tests.
 *
 * Gespeichert sind nur Kennungen (Mappentyp, Mappe, Feld), die Stufe und ob ein Wert übernommen, geändert oder abgelehnt
 * wurde – **keine Werte aus Dokumenten**. Es liegt in der Einstellung `korrekturprotokoll` (Sicherung und Vollexport), bleibt
 * höchstens zwölf Monate und lässt sich in der Werkbank löschen. Keine Telemetrie: nichts verlässt das Gerät.
 */
import type { Sicherheit } from './erkennung';
import type { Weg } from './klassifizierung';

/** Schlüssel der Einstellung. */
export const KORREKTUREN_EINSTELLUNG = 'korrekturprotokoll';
/** So lange bleibt ein Eintrag (Monate). */
const KORREKTUREN_MONATE = 12;
/** Höchstens so viele Einträge; die ältesten fallen zuerst weg. */
export const KORREKTUREN_MAX = 5000;
/** Zeitraum der Trefferquote (Tage). */
const QUOTE_TAGE = 30;
/** Höchstens so viele Felder je Eintrag. */
const FELDER_MAX = 100;

const WEGE: readonly Weg[] = [
  'aehnlichkeit',
  'ki',
  'kern',
  'abgleich',
  'absender',
  'erkennbar',
  'gelernt',
  'auswahl',
  'code',
  'steckbrief',
];
const STUFEN: readonly Sicherheit[] = ['hoch', 'mittel', 'niedrig'];
const FELD_ERGEBNISSE = ['uebernommen', 'geaendert', 'abgelehnt'] as const;
type FeldErgebnis = (typeof FELD_ERGEBNISSE)[number];

/** Ein Feld: Was Ablago vorschlug, wurde übernommen, geändert oder abgelehnt (zurückgenommen). */
export interface FeldKorrektur {
  feld: string;
  ergebnis: FeldErgebnis;
  stufe?: Sicherheit;
}

/** Ein Eintrag je zugeordneter Post. */
export interface Korrektur {
  id: string;
  /** Wann (ISO). */
  am: string;
  /** Wer (Benutzer-Id). */
  von: string | null;
  /** Die Mappe, in die die Post kam. */
  ziel: string;
  /** Mappentyp: vorgeschlagen (null = keiner über der Schwelle) mit Stufe und stärkstem Weg, gewählt. */
  typ?: { vorgeschlagen: string | null; stufe: number; weg?: Weg; gewaehlt: string };
  /** Mappe: vorgeschlagene Zielmappe (null = keine), gewählt; `neu`: neu angelegt. */
  mappe?: { vorgeschlagen: string | null; gewaehlt: string; neu?: boolean };
  /** Felder einer neuen Mappe aus „Aus Dokument ausfüllen“. */
  felder?: FeldKorrektur[];
}

const istObjekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const kennung = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 200;

/** Felder aus der Eingabe der Oberfläche: nur Felder des Typs, nur bekannte Ergebnisse und Stufen. */
export function bereinigeFelder(roh: unknown, erlaubt: ReadonlySet<string>): FeldKorrektur[] {
  if (!Array.isArray(roh)) return [];
  const erg: FeldKorrektur[] = [];
  const schon = new Set<string>();
  for (const x of roh.slice(0, FELDER_MAX * 2)) {
    if (!istObjekt(x) || typeof x.feld !== 'string' || !erlaubt.has(x.feld) || schon.has(x.feld)) continue;
    if (!FELD_ERGEBNISSE.includes(x.ergebnis as FeldErgebnis)) continue;
    schon.add(x.feld);
    erg.push({
      feld: x.feld,
      ergebnis: x.ergebnis as FeldErgebnis,
      ...(STUFEN.includes(x.stufe as Sicherheit) ? { stufe: x.stufe as Sicherheit } : {}),
    });
    if (erg.length >= FELDER_MAX) break;
  }
  return erg;
}

/** Stärkster Weg eines Typs aus „Wohin gehört das?“: der Beleg mit der höchsten Sicherheit. */
export const staerksterWeg = (t: { belege?: ReadonlyArray<{ weg: Weg; sicherheit: number }> } | null | undefined): Weg | undefined =>
  [...(t?.belege ?? [])].sort((a, b) => b.sicherheit - a.sicherheit)[0]?.weg;

/** Was die Oberfläche beim Zuordnen für das Protokoll mitschickt. */
export interface ProtokollEingabe {
  vorgeschlagen: { typId: string | null; sicherheit: number; weg?: Weg } | null;
  /** Die Zielmappe ist eben aus dieser Post angelegt worden. */
  neu?: boolean;
  felder?: FeldKorrektur[];
}

/** Was vor dem Zuordnen an der Post liegt: vorgeschlagene Zielmappe und – vorberechnet – der Vorschlag für den Typ. */
export interface VorDemZuordnen {
  ziel: string | null;
  typ: { typId: string | null; stufe: number; weg?: Weg } | null;
}

/** Vorschlag für den Typ aus der Eingabe der Oberfläche; ohne Eingabe der vorberechnete. */
function vorschlagAus(v: unknown, vorher: VorDemZuordnen | null, typen: ReadonlySet<string>): VorDemZuordnen['typ'] {
  if (!istObjekt(v)) return vorher?.typ ?? null;
  const s = v.sicherheit;
  return {
    typId: kennung(v.typId) && typen.has(v.typId) ? v.typId : null,
    stufe: typeof s === 'number' && s >= 0 && s <= 1 ? Math.round(s * 100) / 100 : 0,
    weg: bereinigeWeg(v.weg),
  };
}

/**
 * Ein Eintrag aus der Eingabe der Oberfläche (`protokoll`) und dem, was vor dem Zuordnen an der Post lag. Felder nur bei einer
 * neuen Mappe und nur Felder des Typs (`felder`); der vorgeschlagene Typ nur, wenn es ihn gibt (`typen`) – sonst `null`.
 */
export function korrekturAus(
  roh: unknown,
  o: {
    id: string;
    am: string;
    von: string | null;
    ziel: string;
    typId: string;
    felder: ReadonlySet<string>;
    typen: ReadonlySet<string>;
    vorher: VorDemZuordnen | null;
  },
): Korrektur {
  const p = istObjekt(roh) ? roh : {};
  const v = vorschlagAus(p.vorgeschlagen, o.vorher, o.typen);
  const neu = p.neu === true;
  const felder = neu ? bereinigeFelder(p.felder, o.felder) : [];
  return {
    id: o.id,
    am: o.am,
    von: o.von,
    ziel: o.ziel,
    ...(v ? { typ: { vorgeschlagen: v.typId, stufe: v.stufe, ...(v.weg ? { weg: v.weg } : {}), gewaehlt: o.typId } } : {}),
    mappe: { vorgeschlagen: o.vorher?.ziel ?? null, gewaehlt: o.ziel, ...(neu ? { neu: true } : {}) },
    ...(felder.length ? { felder } : {}),
  };
}

/** Weg aus der Eingabe: nur bekannte. */
const bereinigeWeg = (x: unknown): Weg | undefined => (WEGE.includes(x as Weg) ? (x as Weg) : undefined);

/** Protokoll aus der Einstellung lesen; Ungültiges fällt weg. */
export function liesKorrekturen(v: unknown): Korrektur[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (x): x is Korrektur =>
      istObjekt(x) && kennung(x.id) && typeof x.am === 'string' && kennung(x.ziel) && (!!x.typ || !!x.mappe || !!x.felder),
  );
}

/** Ältere als zwölf Monate fallen weg, dann höchstens KORREKTUREN_MAX (die neuesten bleiben). */
export function aufgeraeumt(liste: readonly Korrektur[], jetzt: Date): Korrektur[] {
  const grenze = new Date(jetzt);
  grenze.setMonth(grenze.getMonth() - KORREKTUREN_MONATE);
  const g = grenze.toISOString();
  const rest = liste.filter((k) => k.am >= g);
  return rest.length > KORREKTUREN_MAX ? [...rest].sort((a, b) => a.am.localeCompare(b.am)).slice(-KORREKTUREN_MAX) : rest;
}

/** Zähler: richtig (übernommen) von gemessen. */
export interface Treffer {
  richtig: number;
  von: number;
}

/** Trefferquote für die Werkbank. */
export interface Trefferquote {
  tage: number;
  /** Zugeordnete Post im Zeitraum. */
  anzahl: number;
  /** Mappentyp: Vorschlag war der gewählte (ohne Vorschlag zählt als nicht getroffen). */
  typ: Treffer;
  /** Je gewähltem Mappentyp. */
  jeTyp: Array<{ typId: string } & Treffer>;
  /** Je Stufe des Vorschlags: sicher (ab SICHER_AB), wahrscheinlich, unsicher – wie oft er stimmte. */
  jeStufe: Array<{ stufe: 'sicher' | 'wahrscheinlich' | 'ohne' } & Treffer>;
  /** Je stärkstem Weg des Vorschlags. */
  jeWeg: Array<{ weg: Weg } & Treffer>;
  /** Zielmappe: nur, wo Ablago eine vorschlug oder eine vorhandene gewählt wurde. */
  mappe: Treffer;
  /** Felder: übernommen von vorgeschlagen, je Mappentyp und Feld. */
  felder: Treffer;
  jeFeld: Array<{ typId: string; feld: string; geaendert: number; abgelehnt: number } & Treffer>;
  /** Ältester Eintrag im Protokoll (für „seit …“). */
  seit: string | null;
  /** Alle Einträge im Protokoll. */
  gesamt: number;
}

const neu = (): Treffer => ({ richtig: 0, von: 0 });
const zaehle = (t: Treffer, ok: boolean) => {
  t.von++;
  if (ok) t.richtig++;
};
/** Zähler in einer Map: anlegen, falls nötig, dann zählen. */
const zaehleIn = <K>(m: Map<K, Treffer>, k: K, ok: boolean) => {
  const t = m.get(k) ?? neu();
  zaehle(t, ok);
  m.set(k, t);
};
type FeldZaehler = { typId: string; feld: string; geaendert: number; abgelehnt: number } & Treffer;
type Stufe = 'sicher' | 'wahrscheinlich' | 'ohne';

/** Zähler der Trefferquote. */
class Zaehler {
  typ = neu();
  mappe = neu();
  felder = neu();
  jeTyp = new Map<string, Treffer>();
  jeStufe = new Map<Stufe, Treffer>();
  jeWeg = new Map<Weg, Treffer>();
  jeFeld = new Map<string, FeldZaehler>();
  constructor(private o: { sicherAb: number; schwelle: number }) {}

  /** Mappentyp: insgesamt, je gewähltem Typ, je Stufe und je Weg des Vorschlags. */
  typen(t: NonNullable<Korrektur['typ']>) {
    const ok = t.vorgeschlagen === t.gewaehlt;
    zaehle(this.typ, ok);
    zaehleIn(this.jeTyp, t.gewaehlt, ok);
    const stufe: Stufe = !t.vorgeschlagen || t.stufe < this.o.schwelle ? 'ohne' : t.stufe >= this.o.sicherAb ? 'sicher' : 'wahrscheinlich';
    zaehleIn(this.jeStufe, stufe, ok);
    if (t.weg && t.vorgeschlagen) zaehleIn(this.jeWeg, t.weg, ok);
  }

  /** Felder: übernommen von vorgeschlagen, je Mappentyp und Feld mit geändert und abgelehnt. */
  feld(typId: string | undefined, f: FeldKorrektur) {
    const ok = f.ergebnis === 'uebernommen';
    zaehle(this.felder, ok);
    if (!typId) return;
    const key = `${typId}>${f.feld}`;
    const z = this.jeFeld.get(key) ?? { typId, feld: f.feld, geaendert: 0, abgelehnt: 0, ...neu() };
    zaehle(z, ok);
    if (f.ergebnis === 'geaendert') z.geaendert++;
    if (f.ergebnis === 'abgelehnt') z.abgelehnt++;
    this.jeFeld.set(key, z);
  }

  /** Ein Eintrag; die Zielmappe nur, wo Ablago eine vorschlug oder eine vorhandene gewählt wurde. */
  eintrag(k: Korrektur) {
    if (k.typ) this.typen(k.typ);
    if (k.mappe && (k.mappe.vorgeschlagen || !k.mappe.neu)) zaehle(this.mappe, k.mappe.vorgeschlagen === k.mappe.gewaehlt);
    for (const f of k.felder ?? []) this.feld(k.typ?.gewaehlt, f);
  }
}

/** Trefferquote der letzten `tage` Tage (#1676). `sicherAb`: ab hier heißt ein Typ „sicher“, `schwelle`: Vorschlag. */
export function trefferquote(
  liste: readonly Korrektur[],
  jetzt: Date,
  o: { sicherAb: number; schwelle: number; tage?: number },
): Trefferquote {
  const tage = o.tage ?? QUOTE_TAGE;
  const ab = new Date(jetzt.getTime() - tage * 86_400_000).toISOString();
  const im = liste.filter((k) => k.am >= ab);
  const z = new Zaehler(o);
  for (const k of im) z.eintrag(k);
  const reihe = ['sicher', 'wahrscheinlich', 'ohne'] as const;
  return {
    tage,
    anzahl: im.length,
    typ: z.typ,
    jeTyp: [...z.jeTyp].map(([typId, t]) => ({ typId, ...t })).sort((a, b) => b.von - a.von || a.typId.localeCompare(b.typId)),
    jeStufe: reihe.filter((s) => z.jeStufe.has(s)).map((stufe) => ({ stufe, ...z.jeStufe.get(stufe)! })),
    jeWeg: [...z.jeWeg].map(([weg, t]) => ({ weg, ...t })).sort((a, b) => b.von - a.von),
    mappe: z.mappe,
    felder: z.felder,
    jeFeld: [...z.jeFeld.values()].sort((a, b) => a.typId.localeCompare(b.typId) || b.von - a.von || a.feld.localeCompare(b.feld)),
    seit: liste.length ? liste.reduce((m, k) => (k.am < m ? k.am : m), liste[0].am) : null,
    gesamt: liste.length,
  };
}
