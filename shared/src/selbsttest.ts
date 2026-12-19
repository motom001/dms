/**
 * Selbsttest der Erkennung (#1675): Wie gut erkennt Ablago die eigene Ablage? Reine Teile für Server, Oberfläche und Tests.
 *
 * Ablago tut je abgelegter Mappe so, als wären ihre Dokumente neue Post („Wohin gehört das?“ und „Aus Dokument
 * ausfüllen“), und vergleicht mit dem, was abgelegt ist. Die Mappe selbst zählt dabei nicht als Beispiel. Es wird nichts
 * geändert. Das Ergebnis enthält nur Kennungen und Zahlen – keine Titel, keine Werte, keine Inhalte. Titel holt die
 * Werkbank beim Anzeigen, nur für Mappen, die die Person lesen darf.
 */
import type { Sicherheit } from './erkennung';
import type { Feld, Wert } from './model';
import { SCHWELLE_MAX, SICHER_AB, type Weg } from './klassifizierung';

/** Schlüssel der Einstellung mit dem letzten Ergebnis. */
export const SELBSTTEST_EINSTELLUNG = 'selbsttest_ergebnis';
/** Größe der Stichprobe. */
export const STICHPROBE = 200;
/** So viele Fehlgriffe behält das Ergebnis (für die Liste mit Links). */
const FEHLGRIFFE_MAX = 300;
/** So viele Verwechslungen zeigt das Ergebnis. */
const VERWECHSLUNGEN_MAX = 10;
/** Ziel für den Vorschlag der Schwelle: „sicher, aber falsch“ unter diesem Anteil. */
const SICHER_FALSCH_ZIEL = 0.01;

export type SelbsttestUmfang = 'stichprobe' | 'alle';

/** Ein Feld einer geprüften Mappe: richtig, falsch (anderer Wert) oder fehlt (kein Vorschlag). */
export interface FeldFall {
  feld: string;
  ergebnis: 'richtig' | 'falsch' | 'fehlt';
  /** Der Vorschlag war „sicher“ (hoch). */
  sicher?: boolean;
}

/** Eine geprüfte Mappe. */
export interface SelbsttestFall {
  mappe: string;
  /** Abgelegter Mappentyp. */
  typ: string;
  /** Typ auf Platz 1 bei „Wohin gehört das?“ (null: keiner). */
  bekommen: string | null;
  /** Dessen Sicherheit (0–1). */
  sicherheit: number;
  /** Der richtige Typ steht unter den ersten drei. */
  top3: boolean;
  /** Stärkster Weg des Typs auf Platz 1. */
  weg?: Weg | null;
  felder: FeldFall[];
}

/** Zähler: richtig von gemessen. */
export interface Quote {
  richtig: number;
  von: number;
}

/** Ein Fehlgriff mit Link zur Mappe. */
interface Fehlgriff {
  mappe: string;
  typId: string;
  art: 'typ' | 'feld';
  /** Typ: was Ablago vorn hatte. */
  bekommen?: string | null;
  sicherheit?: number;
  /** Feld: welches, und war Ablago sicher? */
  feld?: string;
  ergebnis?: 'falsch' | 'fehlt';
  sicher?: boolean;
}

/** Das Ergebnis eines Selbsttests – nur Kennungen und Zahlen. */
export interface SelbsttestErgebnis {
  am: string;
  /** Wer gestartet hat (Benutzer-Id). */
  von: string | null;
  umfang: SelbsttestUmfang;
  mitKi: boolean;
  dauerMs: number;
  abgebrochen?: boolean;
  /** Mappen mit Dokumenten, aus denen gezogen wurde. */
  bestand: number;
  /** Geprüft bzw. übersprungen (kein Text, kein passender Typ, Fehler). */
  geprueft: number;
  uebersprungen: number;
  /** Mappentyp: Platz 1, unter den ersten drei, „sicher, aber falsch“ (von = geprüft). */
  typ: { platz1: Quote; top3: Quote; sicherFalsch: number };
  /**
   * Je abgelegtem Mappentyp. `sicherFalsch`: Mappen dieses Typs, die Ablago „sicher“ einem anderen gab; `sicherFalschAls`
   * (#1695): Mappen anderer Typen, die es „sicher“ diesem gab (fehlt in Ergebnissen von vorher).
   */
  jeTyp: Array<{ typId: string; platz1: Quote; sicherFalsch: number; sicherFalschAls?: number }>;
  /** Je Feld (Mappentyp und Feld). */
  jeFeld: Array<{ typId: string; feld: string; richtig: number; falsch: number; fehlt: number; sicherFalsch: number }>;
  /** Häufigste Verwechslungen: abgelegt → vorn. */
  verwechslungen: Array<{ erwartet: string; bekommen: string; anzahl: number }>;
  /** Vorschlag für die Schwelle (#1645). */
  schwelle: Schwellenvorschlag;
  fehlgriffe: Fehlgriff[];
}

/** Vorschlag für die Schwelle: `vorschlag` null = die eingestellte passt (oder keine reicht, dann `erreichbar` false). */
export interface Schwellenvorschlag {
  aktuell: number;
  vorschlag: number | null;
  erreichbar: boolean;
  /** „Sicher, aber falsch“ (Anteil) bei der eingestellten und bei der vorgeschlagenen Schwelle. */
  sicherFalschJetzt: number;
  sicherFalschDann: number;
  /** Anteil der Dokumente mit Vorschlag bei der eingestellten und bei der vorgeschlagenen Schwelle. */
  vorschlagJetzt: number;
  vorschlagDann: number;
}

const istObjekt = (w: unknown): w is Record<string, unknown> => !!w && typeof w === 'object' && !Array.isArray(w);
const norm = (s: unknown) => String(s).normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('de-DE');

/**
 * Ist der vorgeschlagene Wert der abgelegte? Texte ohne Groß/klein und Leerraum, Beträge auf den Cent, Listen als Menge
 * (Verweise mit mehreren Mappen), Zeiträume nach Anzahl und Einheit.
 */
export function gleicherWert(f: Pick<Feld, 'typ'>, erwartet: Wert | undefined, bekommen: Wert | undefined): boolean {
  if (erwartet == null || bekommen == null) return false;
  if (Array.isArray(erwartet) || Array.isArray(bekommen)) {
    const a = new Set([erwartet].flat().map(norm));
    const b = new Set([bekommen].flat().map(norm));
    return a.size === b.size && [...a].every((x) => b.has(x));
  }
  if (istObjekt(erwartet) || istObjekt(bekommen)) return gleichesObjekt(erwartet, bekommen);
  if (typeof erwartet === 'number' || f.typ === 'zahl') return Math.abs(Number(erwartet) - Number(bekommen)) < 1e-9;
  if (typeof erwartet === 'boolean') return erwartet === bekommen;
  const a = norm(erwartet);
  const b = norm(bekommen);
  return a === b || a.replace(/ /g, '') === b.replace(/ /g, '');
}

/** Betrag (auf den Cent, gleiche Währung), Zeitraum (Anzahl und Einheit), sonst genau gleich. */
function gleichesObjekt(erwartet: unknown, bekommen: unknown): boolean {
  if (!istObjekt(erwartet) || !istObjekt(bekommen)) return false;
  if ('betrag' in erwartet)
    return (
      'betrag' in bekommen &&
      Math.abs(Number(erwartet.betrag) - Number(bekommen.betrag)) < 0.005 &&
      String(erwartet.waehrung ?? 'EUR') === String(bekommen.waehrung ?? 'EUR')
    );
  if ('anzahl' in erwartet) return Number(bekommen.anzahl) === Number(erwartet.anzahl) && bekommen.einheit === erwartet.einheit;
  return JSON.stringify(erwartet) === JSON.stringify(bekommen);
}

/** Ein Feld bewerten: kein Vorschlag = fehlt, sonst richtig oder falsch (mit „sicher“). */
export function bewerteFeld(
  f: Pick<Feld, 'key' | 'typ'>,
  erwartet: Wert | undefined,
  v: { wert: Wert; sicherheit: Sicherheit } | undefined,
): FeldFall {
  if (!v) return { feld: f.key, ergebnis: 'fehlt' };
  const richtig = gleicherWert(f, erwartet, v.wert);
  return { feld: f.key, ergebnis: richtig ? 'richtig' : 'falsch', ...(v.sicherheit === 'hoch' ? { sicher: true } : {}) };
}

/** Ab welcher Sicherheit „sicher“ gilt: mindestens SICHER_AB, mindestens die Schwelle (wie „Wie sicher ist Ablago?“). */
export const sicherAb = (schwelle: number) => Math.max(SICHER_AB, schwelle);

/** Typ falsch, aber „sicher“ bei dieser Schwelle? */
const sicherFalsch = (f: SelbsttestFall, schwelle: number) => !!f.bekommen && f.bekommen !== f.typ && f.sicherheit >= sicherAb(schwelle);

const anteil = (n: number, von: number) => (von ? n / von : 0);
const rund = (x: number) => Math.round(x * 100) / 100;

/**
 * Vorschlag für die Schwelle (#1645): die kleinste Schwelle ab der eingestellten, bei der „sicher, aber falsch“ unter 1 %
 * liegt. Unter SICHER_AB ändert die Schwelle „sicher“ nicht – also nur die eingestellte oder Stufen ab SICHER_AB in 5er-Schritten.
 * Dazu, wie viele Dokumente dann noch einen Vorschlag bekämen: Eine höhere Schwelle kostet Vorschläge.
 */
export function schwellenVorschlag(faelle: readonly SelbsttestFall[], aktuell: number): Schwellenvorschlag {
  const n = faelle.length;
  const sf = (s: number) => anteil(faelle.filter((f) => sicherFalsch(f, s)).length, n);
  const mitVorschlag = (s: number) => anteil(faelle.filter((f) => !!f.bekommen && f.sicherheit >= s).length, n);
  const jetzt = { sicherFalschJetzt: sf(aktuell), vorschlagJetzt: mitVorschlag(aktuell) };
  if (!n || jetzt.sicherFalschJetzt < SICHER_FALSCH_ZIEL)
    return {
      aktuell,
      vorschlag: null,
      erreichbar: true,
      ...jetzt,
      sicherFalschDann: jetzt.sicherFalschJetzt,
      vorschlagDann: jetzt.vorschlagJetzt,
    };
  for (let s = Math.max(rund(sicherAb(aktuell) + 0.05), rund(SICHER_AB + 0.05)); s <= SCHWELLE_MAX + 1e-9; s = rund(s + 0.05)) {
    if (sf(s) < SICHER_FALSCH_ZIEL)
      return { aktuell, vorschlag: s, erreichbar: true, ...jetzt, sicherFalschDann: sf(s), vorschlagDann: mitVorschlag(s) };
  }
  return {
    aktuell,
    vorschlag: null,
    erreichbar: false,
    ...jetzt,
    sicherFalschDann: jetzt.sicherFalschJetzt,
    vorschlagDann: jetzt.vorschlagJetzt,
  };
}

/** Alles zusammenzählen – je Typ, je Feld, Verwechslungen, Schwelle, Fehlgriffe. */
export function fasseZusammen(
  faelle: readonly SelbsttestFall[],
  schwelle: number,
  rahmen: Pick<SelbsttestErgebnis, 'am' | 'von' | 'umfang' | 'mitKi' | 'dauerMs' | 'bestand' | 'uebersprungen'> & { abgebrochen?: boolean },
): SelbsttestErgebnis {
  const jeTyp = new Map<string, { typId: string; platz1: Quote; sicherFalsch: number; sicherFalschAls: number }>();
  const typEintrag = (id: string) => {
    const t = jeTyp.get(id) ?? { typId: id, platz1: { richtig: 0, von: 0 }, sicherFalsch: 0, sicherFalschAls: 0 };
    jeTyp.set(id, t);
    return t;
  };
  const jeFeld = new Map<string, SelbsttestErgebnis['jeFeld'][number]>();
  const verw = new Map<string, { erwartet: string; bekommen: string; anzahl: number }>();
  const fehlgriffe: Fehlgriff[] = [];
  const typ = { platz1: { richtig: 0, von: 0 }, top3: { richtig: 0, von: 0 }, sicherFalsch: 0 };
  for (const f of faelle) {
    const richtig = f.bekommen === f.typ;
    const sf = sicherFalsch(f, schwelle);
    typ.platz1.von++;
    typ.top3.von++;
    if (richtig) typ.platz1.richtig++;
    if (f.top3) typ.top3.richtig++;
    if (sf) typ.sicherFalsch++;
    const t = typEintrag(f.typ);
    t.platz1.von++;
    if (richtig) t.platz1.richtig++;
    if (sf) t.sicherFalsch++;
    // In die andere Richtung (#1695): „sicher“ als dieser Typ, aber abgelegt ist ein anderer.
    if (sf && f.bekommen) typEintrag(f.bekommen).sicherFalschAls++;
    if (!richtig) {
      if (f.bekommen) {
        const k = `${f.typ}>${f.bekommen}`;
        const v = verw.get(k) ?? { erwartet: f.typ, bekommen: f.bekommen, anzahl: 0 };
        v.anzahl++;
        verw.set(k, v);
      }
      fehlgriffe.push({ mappe: f.mappe, typId: f.typ, art: 'typ', bekommen: f.bekommen, sicherheit: f.sicherheit });
    }
    for (const x of f.felder) {
      const k = `${f.typ}>${x.feld}`;
      const z = jeFeld.get(k) ?? { typId: f.typ, feld: x.feld, richtig: 0, falsch: 0, fehlt: 0, sicherFalsch: 0 };
      z[x.ergebnis]++;
      if (x.ergebnis === 'falsch' && x.sicher) z.sicherFalsch++;
      jeFeld.set(k, z);
      if (x.ergebnis !== 'richtig')
        fehlgriffe.push({
          mappe: f.mappe,
          typId: f.typ,
          art: 'feld',
          feld: x.feld,
          ergebnis: x.ergebnis,
          ...(x.sicher ? { sicher: true } : {}),
        });
    }
  }
  // Fehlgriffe: zuerst „sicher, aber falsch“, dann falsche Typen, dann falsche Felder, dann fehlende.
  const rang = (g: Fehlgriff) =>
    g.art === 'typ' ? ((g.sicherheit ?? 0) >= sicherAb(schwelle) ? 0 : 1) : g.ergebnis === 'falsch' ? (g.sicher ? 0 : 2) : 3;
  fehlgriffe.sort((a, b) => rang(a) - rang(b));
  return {
    ...rahmen,
    geprueft: faelle.length,
    typ,
    jeTyp: [...jeTyp.values()].sort((a, b) => b.platz1.von - a.platz1.von || a.typId.localeCompare(b.typId)),
    jeFeld: [...jeFeld.values()].sort(
      (a, b) =>
        a.typId.localeCompare(b.typId) || b.richtig + b.falsch + b.fehlt - (a.richtig + a.falsch + a.fehlt) || a.feld.localeCompare(b.feld),
    ),
    verwechslungen: [...verw.values()].sort((a, b) => b.anzahl - a.anzahl).slice(0, VERWECHSLUNGEN_MAX),
    schwelle: schwellenVorschlag(faelle, schwelle),
    fehlgriffe: fehlgriffe.slice(0, FEHLGRIFFE_MAX),
  };
}

/** Ergebnis aus der Einstellung lesen; Ungültiges = keins. */
export function liesSelbsttest(v: unknown): SelbsttestErgebnis | null {
  if (!istObjekt(v) || typeof v.am !== 'string' || typeof v.geprueft !== 'number' || !istObjekt(v.typ)) return null;
  const e = v as unknown as SelbsttestErgebnis;
  return {
    ...e,
    jeTyp: Array.isArray(e.jeTyp) ? e.jeTyp : [],
    jeFeld: Array.isArray(e.jeFeld) ? e.jeFeld : [],
    verwechslungen: Array.isArray(e.verwechslungen) ? e.verwechslungen : [],
    fehlgriffe: Array.isArray(e.fehlgriffe) ? e.fehlgriffe : [],
  };
}

/** Prozent mit höchstens einer Nachkommastelle. */
export const prozent = (q: Quote | number, von?: number): number => {
  const [n, m] = typeof q === 'number' ? [q, von ?? 1] : [q.richtig, q.von];
  return m ? Math.round((1000 * n) / m) / 10 : 0;
};

/**
 * „Zahlen kopieren“ (#1675): nur Zahlen, ohne Titel, Werte oder Inhalte – zum Teilen in einem Issue. Mappentypen und Felder
 * aus Paketen mit ihrer Kennung (z. B. `finanzen:kontoauszug`), eigene nur als „eigener Typ 1“, „Feld 1“: Deren Namen
 * können Persönliches verraten.
 */
export function zahlenText(e: SelbsttestErgebnis, kennung: (typId: string) => string | null, version?: string): string {
  const eigene = new Map<string, string>();
  const typ = (id: string) => kennung(id) ?? eigene.get(id) ?? (eigene.set(id, `eigener Typ ${eigene.size + 1}`), eigene.get(id)!);
  const felder = new Map<string, string>();
  const feld = (typId: string, key: string) =>
    kennung(typId)
      ? key
      : (felder.get(`${typId}>${key}`) ?? (felder.set(`${typId}>${key}`, `Feld ${felder.size + 1}`), felder.get(`${typId}>${key}`)!));
  const p = (q: Quote) => `${prozent(q)} % (${q.richtig}/${q.von})`;
  const z: string[] = [
    `Selbsttest der Erkennung${version ? ` (Ablago ${version})` : ''}: ${e.geprueft} Mappen${e.uebersprungen ? `, ${e.uebersprungen} übersprungen` : ''}, ${e.umfang === 'alle' ? 'alle' : 'Stichprobe'}, ${e.mitKi ? 'mit' : 'ohne'} Sprachmodell${e.abgebrochen ? ', abgebrochen' : ''}`,
    `Mappentyp Platz 1: ${p(e.typ.platz1)} · unter den ersten drei: ${p(e.typ.top3)} · sicher, aber falsch: ${prozent(e.typ.sicherFalsch, e.geprueft)} % (${e.typ.sicherFalsch})`,
    `Schwelle: ${Math.round(e.schwelle.aktuell * 100)} %${e.schwelle.vorschlag ? ` · Vorschlag ${Math.round(e.schwelle.vorschlag * 100)} %` : ''}`,
    '',
    'Je Mappentyp (Platz 1 · sicher, aber falsch):',
    ...e.jeTyp.map((t) => `- ${typ(t.typId)}: ${p(t.platz1)} · ${t.sicherFalsch}`),
  ];
  if (e.verwechslungen.length)
    z.push('', 'Häufigste Verwechslungen:', ...e.verwechslungen.map((v) => `- ${typ(v.erwartet)} → ${typ(v.bekommen)}: ${v.anzahl}`));
  if (e.jeFeld.length)
    z.push(
      '',
      'Je Feld (richtig · falsch · fehlt · sicher, aber falsch):',
      ...e.jeFeld.map((f) => `- ${typ(f.typId)} / ${feld(f.typId, f.feld)}: ${f.richtig} · ${f.falsch} · ${f.fehlt} · ${f.sicherFalsch}`),
    );
  return z.join('\n');
}
