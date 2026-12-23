/** „Zum Nachsehen“ (#1568) in PostgreSQL: Tabelle `nachsehen` (Migration 128). */
import type postgres from 'postgres';
import type { NachsehenEintrag } from '../../../shared/src/nachsehen';
import { istUuid } from '../repo';
import type { Nachsehspeicher } from './speicher';

type Zeile = Record<string, unknown>;
const iso = (x: unknown) => (x instanceof Date ? x.toISOString() : String(x));

function alsEintrag(r: Zeile): NachsehenEintrag {
  return {
    id: r.id as string,
    zeit: iso(r.zeit),
    art: r.art as NachsehenEintrag['art'],
    mappe: r.mappe as string,
    post: (r.post as string | null) ?? null,
    felder: (r.felder as NachsehenEintrag['felder']) ?? [],
    grund: (r.grund as string) ?? '',
    aufgabe: (r.aufgabe as string | null) ?? null,
    bewertung: (r.bewertung as NachsehenEintrag['bewertung']) ?? null,
    rueckgaengig: (r.rueckgaengig as NachsehenEintrag['rueckgaengig']) ?? null,
  };
}

export function pgNachsehen(sql: postgres.Sql, haushaltId: string): Nachsehspeicher {
  const json = (x: unknown) => (x === undefined || x === null ? null : sql.json(x as postgres.JSONValue));
  return {
    async lege(e) {
      await sql`
        INSERT INTO nachsehen (id, haushalt_id, zeit, art, mappe, post, felder, grund, aufgabe, bewertung, rueckgaengig)
        VALUES (${e.id}, ${haushaltId}, ${e.zeit}, ${e.art}, ${e.mappe}, ${e.post}, ${json(e.felder)}, ${e.grund}, ${e.aufgabe},
          ${json(e.bewertung)}, ${json(e.rueckgaengig)})`;
    },
    async hole(id) {
      // Ungültige Kennung aus der Anfrage: „gibt es nicht“ statt eines Datenbankfehlers.
      if (!istUuid(id)) return undefined;
      const [r] = await sql`SELECT * FROM nachsehen WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
      return r ? alsEintrag(r) : undefined;
    },
    async liste(o) {
      if ((o.mappe && !istUuid(o.mappe)) || (o.aufgabe && !istUuid(o.aufgabe)) || (o.vor && !istUuid(o.vor.id))) return [];
      const rows = await sql`
        SELECT * FROM nachsehen WHERE haushalt_id = ${haushaltId}
          ${o.offen ? sql`AND bewertung IS NULL AND rueckgaengig IS NULL` : sql``}
          ${o.mappe ? sql`AND (mappe = ${o.mappe} OR post = ${o.mappe})` : sql``}
          ${o.aufgabe ? sql`AND aufgabe = ${o.aufgabe}` : sql``}
          ${o.ohneBrief ? sql`AND NOT (art = 'ausgefuellt' AND mappe IS NOT DISTINCT FROM post)` : sql``}
          ${o.seit ? sql`AND zeit >= ${o.seit}::timestamptz` : sql``}
          ${o.vor ? sql`AND (zeit, id) < (${o.vor.zeit}::timestamptz, ${o.vor.id}::uuid)` : sql``}
        ORDER BY zeit DESC, id DESC LIMIT ${o.grenze}`;
      return rows.map(alsEintrag);
    },
    async setze(id, teil) {
      if (!istUuid(id)) return;
      if (teil.bewertung !== undefined)
        await sql`UPDATE nachsehen SET bewertung = ${json(teil.bewertung)} WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
      if (teil.rueckgaengig !== undefined)
        await sql`UPDATE nachsehen SET rueckgaengig = ${json(teil.rueckgaengig)} WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
    },
    async loescheZu(id) {
      if (!istUuid(id)) return 0;
      return (await sql`DELETE FROM nachsehen WHERE haushalt_id = ${haushaltId} AND (mappe = ${id} OR post = ${id})`).count;
    },
    async bezogene() {
      const rows = await sql`
        SELECT mappe AS id FROM nachsehen WHERE haushalt_id = ${haushaltId}
        UNION SELECT post FROM nachsehen WHERE haushalt_id = ${haushaltId} AND post IS NOT NULL`;
      return rows.map((r) => r.id as string);
    },
  };
}
