import { istUuid, type HochladeLinkIntern, type RepoTeil } from '..';
import type { PgKontext } from './kontext';
import { iso, type Zeile } from './zeilen';

const isoOder = (v: unknown) => (v === null || v === undefined ? null : iso(v));

/** Zeile der Tabelle hochlade_links (#2004). */
const hochladeLinkAus = (z: Zeile): HochladeLinkIntern => ({
  id: String(z.id),
  titel: String(z.titel),
  text: String(z.text ?? ''),
  an: String(z.an),
  schluessel: String(z.schluessel),
  passwort: z.passwort === null || z.passwort === undefined ? null : String(z.passwort),
  erstellt: iso(z.erstellt),
  erstelltVon: String(z.erstellt_von),
  ablauf: iso(z.ablauf),
  maxDateien: Number(z.max_dateien),
  dateien: Number(z.dateien),
  zuletzt: isoOder(z.zuletzt),
  widerrufen: isoOder(z.widerrufen),
});

/** Hochlade-Links (#2004): anlegen, lesen, Platz belegen und freigeben, widerrufen. */
export function pgHochladeLinks(k: PgKontext) {
  const { sql, haushaltId } = k;
  return {
    async hochladeLinks(f = {}) {
      if ((f.id !== undefined && !istUuid(f.id)) || (f.erstelltVon !== undefined && !istUuid(f.erstelltVon))) return [];
      const r = await sql`SELECT * FROM hochlade_links WHERE haushalt_id = ${haushaltId}
        ${f.id ? sql`AND id = ${f.id}::uuid` : sql``}
        ${f.erstelltVon ? sql`AND erstellt_von = ${f.erstelltVon}::uuid` : sql``}
        ORDER BY erstellt DESC, id LIMIT 500`;
      return r.map(hochladeLinkAus);
    },
    async hochladeLinkPerSchluessel(hash) {
      const [z] = await sql`SELECT * FROM hochlade_links WHERE haushalt_id = ${haushaltId} AND schluessel = ${hash}`;
      return z ? hochladeLinkAus(z) : undefined;
    },
    async legeHochladeLinkAn(l, max) {
      return sql.begin(async (tx) => {
        // Grenze auch bei gleichzeitigen Anfragen und mehreren Prozessen: Sperre je Person bis zum Ende der Transaktion.
        await tx`SELECT pg_advisory_xact_lock(2004, hashtext(${l.erstelltVon}::text))`;
        const [{ n }] = await tx`SELECT count(*)::int AS n FROM hochlade_links
          WHERE haushalt_id = ${haushaltId} AND erstellt_von = ${l.erstelltVon} AND widerrufen IS NULL AND ablauf > now()`;
        if (Number(n) >= max) return false;
        await tx`INSERT INTO hochlade_links (id, haushalt_id, titel, text, an, schluessel, passwort, erstellt, erstellt_von, ablauf, max_dateien)
          VALUES (${l.id}, ${haushaltId}, ${l.titel}, ${l.text}, ${l.an}, ${l.schluessel}, ${l.passwort}, ${l.erstellt}, ${l.erstelltVon}, ${l.ablauf}, ${l.maxDateien})`;
        return true;
      });
    },
    async belegeHochladeLink(id) {
      if (!istUuid(id)) return null;
      // Ablauf, Widerruf und Höchstzahl in derselben Anweisung: Von gleichzeitigen Anfragen kommt keine über die Grenze.
      const [z] = await sql`UPDATE hochlade_links SET dateien = dateien + 1, zuletzt = now()
        WHERE haushalt_id = ${haushaltId} AND id = ${id} AND widerrufen IS NULL AND ablauf > now() AND dateien < max_dateien
        RETURNING dateien`;
      return z ? Number(z.dateien) : null;
    },
    async gibHochladeLinkFrei(id) {
      if (!istUuid(id)) return;
      await sql`UPDATE hochlade_links SET dateien = greatest(dateien - 1, 0) WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
    },
    async widerrufeHochladeLink(id) {
      if (!istUuid(id)) return false;
      const r = await sql`UPDATE hochlade_links SET widerrufen = now()
        WHERE haushalt_id = ${haushaltId} AND id = ${id} AND widerrufen IS NULL RETURNING id`;
      return r.length > 0;
    },
  } satisfies RepoTeil;
}
