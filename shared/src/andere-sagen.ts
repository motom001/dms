/**
 * Wörter aus Beruf und Alltag (#1917): Wer „Wiedervorlage“ sucht, meint in Ablago die Erinnerung; wer „Aktenart“ sucht,
 * den Mappentyp. Das Glossar nennt diese Wörter je Begriff unter `andere_sagen` (`docs/glossar.yml`,
 * `docs/glossar.en.yml`); `docs/handbuch/werkzeuge/glossar.py` schreibt daraus `andere-sagen.json`, ein Test prüft,
 * dass beide zusammenpassen. So gibt es die Wörter nur an einer Stelle.
 *
 * Genutzt von der Handbuchsuche im Assistenten und der Werkbank-Suche. Die Suche über Mappeninhalte bleibt davon
 * unberührt – dort gelten die gleichbedeutenden Wörter der Verwaltung.
 */
import woerter from './andere-sagen.json';
import { falte } from './suche';
import { sprache } from './sprache';

type Woerter = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
const JE_SPRACHE: Woerter = woerter;

/** So lang muss ein angefangenes Wort sein, damit es zählt („Wiede“ → Wiedervorlage). */
const ANFANG_MIN = 4;

/**
 * Begriffe von Ablago, die jemand mit `suche` meint (#1917): „Wiedervorlage“ → [„Erinnerung“]. Das ganze Suchwort
 * zählt, gleich oder als Anfang eines der Wörter (ab vier Zeichen); Groß/klein und Umlaute egal. `spr`: Sprache, sonst
 * die aktuelle; ohne Wörter in dieser Sprache die ihrer Grundsprache („de-formal“ → „de“).
 */
export function andereSagen(suche: string, spr: string = sprache()): string[] {
  const s = falte(suche.trim());
  if (s.length < ANFANG_MIN) return [];
  const liste = JE_SPRACHE[spr] ?? JE_SPRACHE[spr.split('-')[0]] ?? {};
  const erg = new Set<string>();
  for (const [wort, begriffe] of Object.entries(liste)) {
    const w = falte(wort);
    if (w === s || w.startsWith(s)) for (const b of begriffe) erg.add(b);
  }
  return [...erg];
}

/**
 * Stamm eines Begriffs für die Suche in Überschriften: „Erinnerung“ → „Erinner“ (findet „Erinnern“), „Reminder“ →
 * „Remind“ (findet „Remind“). Nur gängige Endungen, und nur, wenn genug übrig bleibt.
 */
export function begriffsstamm(begriff: string): string {
  const m = /^(.{5,}?)(?:ungen|ung|er|en|e)$/iu.exec(begriff.trim());
  return m ? m[1] : begriff.trim();
}
