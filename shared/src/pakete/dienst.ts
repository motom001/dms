import { t } from '../texte';

/**
 * Anbieter und Kosten eines Dienstes im Internet (dms-registry #420), Manifest-Feld `dienst`: wer hinter der festen
 * Adresse aus `code.netz` steht, was er kostet, wo Preise und Datenschutzerklärung stehen. Der Katalog trägt dieselben
 * Angaben je Version. Ältere Ablago-Versionen übergehen das Feld (#635).
 */
const KOSTENARTEN = ['kostenlos', 'freikontingent', 'einmalig', 'abo', 'nutzung'] as const;
export type Kostenart = (typeof KOSTENARTEN)[number];

export interface PaketDienst {
  /** Firma, Behörde oder Person, die den Dienst betreibt. */
  anbieter: string;
  /** Land, in dem der Anbieter seinen Sitz hat. */
  ort: string;
  /** Eine oder mehrere Arten; `kostenlos` steht allein. */
  kosten: Kostenart[];
  /** Kosten in einem Satz je Sprache, z. B. „25 Rechnungen im Monat frei, danach 5 € im Monat“. */
  kostenText?: Record<string, string>;
  /** Preisseite; Pflicht, sobald der Dienst etwas kosten kann. */
  preise?: string;
  datenschutz: string;
}

const TEXT_MAX = 100;
const KOSTENTEXT_MAX = 200;
const URL_MAX = 300;

const istText = (v: unknown, max: number): v is string => typeof v === 'string' && !!v.trim() && v.length <= max && !/[<>]/.test(v);

function istHttps(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > URL_MAX) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}

function liesKosten(v: unknown): Kostenart[] | null {
  if (!Array.isArray(v) || !v.length || !v.every((x) => KOSTENARTEN.includes(x as Kostenart))) return null;
  const arten = [...new Set(v as Kostenart[])];
  return arten.includes('kostenlos') && arten.length > 1 ? null : arten;
}

function liesKostenText(v: unknown): Record<string, string> | null {
  if (v === undefined) return {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const e = Object.entries(v as Record<string, unknown>);
  return e.every(([k, x]) => /^[a-z]{2,3}(-[A-Z]{2})?$/.test(k) && istText(x, KOSTENTEXT_MAX))
    ? (Object.fromEntries(e) as Record<string, string>)
    : null;
}

/** Liest `dienst` (Manifest oder Katalog); undefined, wenn nicht da. fehler: die ungültigen Angaben. */
export function liesDienst(v: unknown): { dienst?: PaketDienst; fehler: string[] } {
  if (v === undefined || v === null) return { fehler: [] };
  const o = typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const kosten = liesKosten(o.kosten);
  const kostenText = liesKostenText(o.kostenText);
  const mitKosten = !!kosten && !kosten.includes('kostenlos');
  const falsch = [
    istText(o.anbieter, TEXT_MAX) ? '' : 'anbieter',
    istText(o.ort, TEXT_MAX) ? '' : 'ort',
    kosten ? '' : 'kosten',
    kostenText ? '' : 'kostenText',
    (o.preise === undefined && !mitKosten) || istHttps(o.preise) ? '' : 'preise',
    istHttps(o.datenschutz) ? '' : 'datenschutz',
  ].filter(Boolean);
  if (falsch.length) return { fehler: falsch.map((feld) => t('gemeinsam.pakete.dienst-ungueltig', { feld })) };
  return {
    dienst: {
      anbieter: (o.anbieter as string).trim(),
      ort: (o.ort as string).trim(),
      kosten: kosten!,
      ...(Object.keys(kostenText!).length ? { kostenText: kostenText! } : {}),
      ...(o.preise !== undefined ? { preise: o.preise as string } : {}),
      datenschutz: o.datenschutz as string,
    },
    fehler: [],
  };
}

/** Kann der Dienst Geld kosten? */
export const kostetEtwas = (d: PaketDienst | undefined): boolean => !!d && !d.kosten.includes('kostenlos');

/**
 * Ist zu Anbieter und Kosten (neu) nachzufragen? Beim Installieren, wenn der Dienst Geld kosten kann; beim Update, wenn
 * Kosten dazukommen oder der genannte Anbieter wechselt. Nennt ein Update einen kostenlosen Dienst zum ersten Mal, nicht.
 */
export function dienstNeu(vorher: PaketDienst | undefined, jetzt: PaketDienst | undefined): boolean {
  if (!jetzt) return false;
  const alt = new Set(vorher?.kosten);
  return (kostetEtwas(jetzt) && jetzt.kosten.some((k) => !alt.has(k))) || (!!vorher && vorher.anbieter !== jetzt.anbieter);
}

/** Der Kostensatz in der Sprache der Person, sonst Englisch, sonst Deutsch, sonst irgendeiner. */
export function kostenTextIn(d: PaketDienst, sprache: string): string | undefined {
  const k = d.kostenText;
  return k && (k[sprache] ?? k[sprache.split('-')[0]] ?? k.en ?? k.de ?? Object.values(k)[0]);
}
