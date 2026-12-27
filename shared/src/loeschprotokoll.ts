/**
 * Löschprotokoll (#470): Nachweis, dass und wann Mappen und Dokumente gelöscht wurden – ohne den Inhalt
 * zu behalten. Je Mappe Mappentyp, Id und Nummer (Nummernkreis), je Dokument Prüfsumme (SHA-256), Größe,
 * Dateityp und Seitenzahl; nie Titel, Feldwerte oder Dateinamen. Jeder Schritt ist ein eigener Eintrag:
 * in den Papierkorb, endgültig gelöscht, wiederhergestellt – verbunden über die Id.
 */
import { kreisVon } from './nummernkreis';
import type { Archiv, Mappentyp, Werte } from './model';
import { datumsformat } from './region';
import { t } from './texte';
import { datumText, stichtagName } from './archiv';

export const LOESCHGRUENDE = {
  frist: t('gemeinsam.loeschprotokoll.frist-abgelaufen-aufbewahrung'),
  verlangen: t('gemeinsam.loeschprotokoll.auf-verlangen-der-betroffenen'),
  nicht_noetig: t('gemeinsam.loeschprotokoll.nicht-mehr-noetig'),
  sonstiges: 'Sonstiges',
} as const;
export type Loeschgrund = keyof typeof LOESCHGRUENDE;
export const GRUND_TEXT_MAX = 200;

export const LOESCHSCHRITTE = {
  papierkorb: t('gemeinsam.loeschprotokoll.in-den-papierkorb'),
  endgueltig: t('gemeinsam.loeschprotokoll.endgueltig-geloescht'),
  wiederhergestellt: 'wiederhergestellt',
  /** #2594: die Verwaltung hat die Aufbewahrungsfrist einer Mappe aufgehoben oder Fristen neu berechnen lassen. */
  frist: t('gemeinsam.loeschprotokoll.frist-geaendert'),
  /** #2594: Archivmodus eines Mappentyps ein-, ausgeschaltet oder geändert. */
  archiv: t('gemeinsam.loeschprotokoll.archivmodus-geaendert'),
} as const;
export type Loeschschritt = keyof typeof LOESCHSCHRITTE;
/** Diese Einträge bleiben für immer (#2594); die eingestellte Aufbewahrung des Protokolls gilt für sie nicht. */
export const DAUERHAFTE_SCHRITTE: readonly Loeschschritt[] = ['frist', 'archiv'];

/** Wie gelöscht wurde. */
export const LOESCHWEGE = {
  einzeln: 'einzeln',
  mehrere: t('gemeinsam.loeschprotokoll.mehrere-ausgewaehlt'),
  verknuepft: t('gemeinsam.loeschprotokoll.mit-verknuepften-mappen'),
  /** #1031: mit der übergeordneten Mappe gegangen bzw. die übergeordnete Mappe mit ihren Teilen. */
  teile: t('gemeinsam.loeschprotokoll.mit-teilen'),
  dokument: t('gemeinsam.loeschprotokoll.dokument-einzeln'),
  ersetzt: t('gemeinsam.loeschprotokoll.dokument-ersetzt'),
  version: t('gemeinsam.loeschprotokoll.aeltere-version-entfernt'),
  papierkorb: t('gemeinsam.loeschprotokoll.aus-dem-papierkorb'),
  leeren: t('gemeinsam.loeschprotokoll.papierkorb-geleert'),
  abmelden: t('gemeinsam.loeschprotokoll.papierkorb-beim-abmelden-geleert'),
  ablauf: t('gemeinsam.loeschprotokoll.aufbewahrung-im-papierkorb'),
  ausgeschaltet: t('gemeinsam.loeschprotokoll.papierkorb-ausgeschaltet'),
  zurueckgerollt: t('gemeinsam.loeschprotokoll.paketinstallation-zurueckgenommen'),
  /** #936: Aus der Post wurde eine neue Mappe; Dokumente und Historie liegen dort, die leere Post kommt weg. */
  aufgeloest: t('gemeinsam.loeschprotokoll.post-aufgeloest'),
  beispiele: t('gemeinsam.loeschprotokoll.beispiele-eines-pakets'),
  /** #1038: unbenutzte Vorgaben eines Pakets, das entfernt wird. */
  vorgaben: t('gemeinsam.loeschprotokoll.vorgaben-eines-pakets'),
  /** #1554: mit einer anderen Mappe zusammengeführt; Dokumente, Notizen und Verweise liegen jetzt dort. */
  zusammenfuehren: t('gemeinsam.loeschprotokoll.zusammengefuehrt'),
  /** #2594: Frist einer Mappe aufgehoben, Fristen nach der Einstellung neu berechnet, Einstellung am Mappentyp. */
  aufgehoben: t('gemeinsam.loeschprotokoll.frist-aufgehoben'),
  neuberechnet: t('gemeinsam.loeschprotokoll.frist-neu-berechnet'),
  einstellung: t('gemeinsam.loeschprotokoll.einstellung-am-mappentyp'),
} as const;
export type Loeschweg = keyof typeof LOESCHWEGE;

/** Wer: ein Benutzer in der Oberfläche, über die Schnittstelle (API-Schlüssel), ein Paket (Dienstkonto) oder das DMS selbst. */
export const AUSLOESER = { benutzer: 'Benutzer', api: 'Schnittstelle', paket: 'Paket', automatisch: 'automatisch' } as const;
export type Ausloeser = keyof typeof AUSLOESER;

export interface LoeschEintrag {
  id: string;
  zeit: string;
  /** „typ“ (#2594): Einträge zum Archivmodus eines Mappentyps, ohne Mappe. */
  art: 'mappe' | 'dokument' | 'typ';
  schritt: Loeschschritt;
  weg: Loeschweg;
  mappeId: string | null;
  typId: string | null;
  /** Name des Mappentyps beim Löschen (der Typ kann später umbenannt oder gelöscht werden). */
  typ: string;
  /** Nummer der Mappe aus ihrem Nummernkreis (z. B. „R-2026-0042“), auch bei ihren Dokumenten. */
  nummer: string | null;
  /** Nur Dokumente: Archivnummer des Papieroriginals (#345). */
  archivnummer: string | null;
  /** Nur Dokumente. */
  dokumentId: string | null;
  version: number | null;
  sha256: string | null;
  groesse: number | null;
  mime: string | null;
  seiten: number | null;
  /** Nur Mappen: was mit ihr ging. */
  anzahl: { dokumente: number; versionen: number; notizen: number; verweise: number } | null;
  vonId: string | null;
  von: string;
  ausloeser: Ausloeser;
  grund: Loeschgrund | null;
  grundText: string;
  /** Mit verknüpften Mappen (#424): gemeinsame Id; startId = Start-Mappe. */
  vorgang: string | null;
  startId: string | null;
  /** Frist der Mappe bei diesem Schritt (#2594): JJJJ-MM-TT, „offen“ (läuft noch nicht) oder null (keine); fehlt bei älteren Einträgen. */
  frist: string | null;
  /** Nur Archivmodus und Fristen (#2594): was vorher und nachher galt. */
  archiv: ArchivWechsel | null;
}

/** Was sich an Archivmodus oder Fristen geändert hat (#2594). */
export interface ArchivWechsel {
  /** Einstellung des Mappentyps, mit der Beschriftung des Stichtag-Felds von damals. */
  vorher?: ArchivStand | null;
  nachher?: ArchivStand | null;
  /** Neues Ende der Frist einer Mappe: Datum, „offen“ oder null (keine Frist mehr). */
  fristNeu?: string | null;
  /** Bei allen Mappen eines Typs: wie viele eine andere Frist bekamen. */
  mappen?: number;
}
type ArchivStand = Archiv & { stichtagName?: string };
export const archivStand = (typ: { archiv?: Archiv | null; felder: Array<{ key: string; label: string }> }): ArchivStand | null =>
  typ.archiv ? { ...typ.archiv, ...(typ.archiv.stichtag ? { stichtagName: stichtagName(typ) } : {}) } : null;

/** Ein Dokument (oder eine ältere Version) für das Protokoll – ohne Namen. */
export interface LoeschDokument {
  dokumentId: string;
  version: number;
  sha256: string;
  groesse: number;
  mime: string;
  seiten: number | null;
  archivnummer: string | null;
}

/** Grund, wie ihn die Oberfläche bzw. die Schnittstelle schickt. */
export interface LoeschAnlass {
  grund?: Loeschgrund | null;
  text?: string;
}

/** Wer und warum, gesammelt vom Server für einen Löschvorgang. */
export interface LoeschKontext {
  vonId: string | null;
  von: string;
  ausloeser: Ausloeser;
  grund: Loeschgrund | null;
  grundText: string;
}

export function liesAnlass(v: unknown): LoeschAnlass {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const g = typeof o.grund === 'string' && o.grund in LOESCHGRUENDE ? (o.grund as Loeschgrund) : null;
  const t = typeof o.grundText === 'string' ? o.grundText : typeof o.text === 'string' ? o.text : '';
  return { grund: g, text: t.replace(/\s+/g, ' ').trim().slice(0, GRUND_TEXT_MAX) };
}

/** Nummer einer Mappe: Werte der Felder mit Nummernkreis (z. B. „R-2026-0042“), sonst null. */
export function nummerVon(typ: Pick<Mappentyp, 'felder'> | undefined, werte: Werte | undefined): string | null {
  if (!typ || !werte) return null;
  const n = typ.felder
    .filter((f) => kreisVon(f))
    .map((f) => werte[f.key])
    .filter((v): v is string => typeof v === 'string' && !!v.trim());
  return n.length ? n.join(', ') : null;
}

/* ---------- Ansicht: Filter ---------- */

export interface LoeschFilter {
  von?: string;
  bis?: string;
  typId?: string;
  grund?: Loeschgrund | 'ohne';
  schritt?: Loeschschritt;
  art?: LoeschEintrag['art'];
  /** Vorgang (#424) oder Mappen-Id. */
  vorgang?: string;
  /** Nummer (Teil, ohne Groß/klein) oder Prüfsumme (64 Hex-Zeichen, genau). */
  suche?: string;
  max?: number;
  /** Intern: nur diese Mappen- oder Dokument-Ids. */
  ids?: string[];
}
export const LOESCH_MAX = 2000;
export const istSha = (s: string) => /^[0-9a-f]{64}$/i.test(s.trim());

export function liesFilter(q: Record<string, unknown>): LoeschFilter {
  const t = (k: string) => (typeof q[k] === 'string' && (q[k] as string).trim() ? (q[k] as string).trim() : undefined);
  const tag = (k: string) => {
    const v = t(k);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
  };
  const grund = t('grund');
  const schritt = t('schritt');
  const art = t('art');
  const max = Number(q.max);
  return {
    von: tag('von'),
    bis: tag('bis'),
    typId: t('typId'),
    grund: grund === 'ohne' || (grund && grund in LOESCHGRUENDE) ? (grund as LoeschFilter['grund']) : undefined,
    schritt: schritt && schritt in LOESCHSCHRITTE ? (schritt as Loeschschritt) : undefined,
    art: art === 'mappe' || art === 'dokument' || art === 'typ' ? art : undefined,
    vorgang: t('vorgang'),
    suche: t('suche')?.slice(0, 100),
    max: Number.isInteger(max) && max > 0 ? Math.min(max, LOESCH_MAX) : 500,
  };
}

/** Filter auf eine Liste (Arbeitsspeicher; PostgreSQL filtert selbst gleich). Tage in der Zeitzone der Region. */
export function passt(e: LoeschEintrag, f: LoeschFilter): boolean {
  const tag = datumsformat('sv-SE').format(new Date(e.zeit));
  if (f.von && tag < f.von) return false;
  if (f.bis && tag > f.bis) return false;
  if (f.typId && e.typId !== f.typId) return false;
  if (f.grund && (f.grund === 'ohne' ? e.grund !== null : e.grund !== f.grund)) return false;
  if (f.schritt && e.schritt !== f.schritt) return false;
  if (f.art && e.art !== f.art) return false;
  if (f.vorgang && e.vorgang !== f.vorgang && e.mappeId !== f.vorgang) return false;
  if (f.ids && !(e.mappeId && f.ids.includes(e.mappeId)) && !(e.dokumentId && f.ids.includes(e.dokumentId))) return false;
  if (f.suche) {
    const s = f.suche.trim().toLowerCase();
    if (istSha(s)) return e.sha256 === s;
    if (
      !(e.nummer ?? '').toLowerCase().includes(s) &&
      !(e.archivnummer ?? '').toLowerCase().includes(s) &&
      e.mappeId !== s &&
      e.dokumentId !== s
    )
      return false;
  }
  return true;
}

/* ---------- Ausgabe ---------- */

/** „31.12.2036“, „läuft noch nicht“ oder „keine“. */
export const fristText = (f: string | null | undefined): string =>
  f === 'offen' ? t('gemeinsam.loeschprotokoll.frist-offen') : f ? datumText(f) : t('gemeinsam.loeschprotokoll.frist-keine');
const standText = (a: ArchivStand | null | undefined): string =>
  !a
    ? t('gemeinsam.loeschprotokoll.archivmodus-aus')
    : t(
        a.leererStichtag === 'laeuftNicht' ? 'gemeinsam.loeschprotokoll.archivmodus-an-offen' : 'gemeinsam.loeschprotokoll.archivmodus-an',
        {
          anzahl: a.jahre,
          stichtag: a.stichtagName ?? a.stichtag ?? t('gemeinsam.loeschprotokoll.anlagedatum'),
        },
      );

/** Was sich an Archivmodus oder Frist geändert hat, als ein Satzteil: „8 Jahre ab Rechnungsdatum → aus“ (#2594). */
export function wechselText(e: Pick<LoeschEintrag, 'archiv' | 'frist'>): string {
  const w = e.archiv;
  if (!w) return '';
  const teile = [
    ...(w.vorher !== undefined
      ? [`${standText(w.vorher)} → ${standText(w.nachher)}`]
      : w.nachher !== undefined
        ? [standText(w.nachher)]
        : []),
    ...(w.fristNeu !== undefined ? [`${fristText(e.frist)} → ${fristText(w.fristNeu)}`] : []),
    ...(w.mappen !== undefined ? [t('gemeinsam.loeschprotokoll.fristen-von-mappen', { anzahl: w.mappen })] : []),
  ];
  return teile.join(' · ');
}

export const LOESCH_SPALTEN = [
  'Zeit',
  'Schritt',
  'Art',
  'Mappentyp',
  'Nummer',
  t('gemeinsam.loeschprotokoll.mappen-id'),
  t('gemeinsam.loeschprotokoll.dokument-id'),
  'Archivnummer',
  'Version',
  'SHA-256',
  t('gemeinsam.loeschprotokoll.groesse-bytes'),
  'Dateityp',
  'Seiten',
  'Dokumente',
  'Versionen',
  'Notizen',
  t('gemeinsam.loeschprotokoll.verweise-entfernt'),
  'Wie',
  'Von',
  'Auslöser',
  'Grund',
  t('gemeinsam.loeschprotokoll.grund-text'),
  'Vorgang',
  t('gemeinsam.loeschprotokoll.start-mappe'),
  'Frist',
  'Änderung',
];

export function alsZeile(e: LoeschEintrag): string[] {
  const z = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
  return [
    e.zeit,
    LOESCHSCHRITTE[e.schritt],
    { mappe: 'Mappe', dokument: 'Dokument', typ: 'Mappentyp' }[e.art],
    e.typ,
    e.nummer ?? '',
    e.mappeId ?? '',
    e.dokumentId ?? '',
    e.archivnummer ?? '',
    z(e.version),
    e.sha256 ?? '',
    z(e.groesse),
    e.mime ?? '',
    z(e.seiten),
    z(e.anzahl?.dokumente),
    z(e.anzahl?.versionen),
    z(e.anzahl?.notizen),
    z(e.anzahl?.verweise),
    LOESCHWEGE[e.weg] ?? e.weg,
    e.von,
    AUSLOESER[e.ausloeser] ?? e.ausloeser,
    e.grund ? LOESCHGRUENDE[e.grund] : '',
    e.grundText,
    e.vorgang ?? '',
    e.startId ?? '',
    e.frist === 'offen' ? fristText(e.frist) : (e.frist ?? ''),
    wechselText(e),
  ];
}

/** Aufbewahrung des Löschprotokolls in Jahren (Vorschlag 10). */
export const LOESCHPROTOKOLL_STANDARD_JAHRE = 10;
export const LOESCHPROTOKOLL_JAHRE_MAX = 30;
