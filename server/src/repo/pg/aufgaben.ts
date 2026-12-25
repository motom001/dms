/** Aufgaben (PostgreSQL, #54) und Aufgaben bei Personen ohne Leserecht (#798). */
import { FRIST_SCHLUESSEL, FRIST_VERLAENGERT } from '../../../../shared/src/auskunft';
import { t } from '../../sprache/sprache';
import type { Aufgabenziel } from '../../../../shared/src/model';
import { istUuid, type RepoTeil } from '..';
import type { PgKontext } from './kontext';
import { alsAufgabe, alsFall, iso } from './zeilen';

const uuidOder = (id: string | null | undefined) => (istUuid(id) ? id : null);
/** Empfänger als Spalten (#2244): Benutzer oder Rolle, nie beides. */
const zielSpalten = (z: Aufgabenziel) =>
  z !== null && typeof z === 'object' ? { benutzer: null, rolle: uuidOder(z.rolle) } : { benutzer: uuidOder(z), rolle: null };

/** Aufgaben anlegen, lesen, erledigen. */
export function pgAufgaben(k: PgKontext) {
  const { sql, haushaltId } = k;
  return {
    /* ---------- Aufgaben (#54) ---------- */
    async aufgabenZurPassung(liste) {
      const offen = liste.filter((x) => x.problem && istUuid(x.id));
      const fertig = liste.filter((x) => !x.problem && istUuid(x.id)).map((x) => x.id);
      if (offen.length) {
        const ids = offen.map((x) => x.id);
        const texte = offen.map((x) => t('meldungen.repopg.passt-nicht-zur-definition', { problem: String(x.problem) }));
        await sql`
          UPDATE aufgaben a SET text = n.text FROM unnest(${ids}::uuid[], ${texte}::text[]) AS n(mappe_id, text)
          WHERE a.mappe_id = n.mappe_id AND a.art = 'passung' AND a.erledigt IS NULL AND a.text <> n.text`;
        await sql`
          INSERT INTO aufgaben (id, haushalt_id, mappe_id, empfaenger_id, art, text)
          SELECT gen_random_uuid(), ${haushaltId}, n.mappe_id, m.erstellt_von, 'passung', n.text
          FROM unnest(${ids}::uuid[], ${texte}::text[]) AS n(mappe_id, text) JOIN mappen m ON m.id = n.mappe_id
          WHERE NOT EXISTS (SELECT 1 FROM aufgaben a WHERE a.mappe_id = n.mappe_id AND a.art = 'passung' AND a.erledigt IS NULL)`;
      }
      if (fertig.length) {
        await sql`UPDATE aufgaben SET erledigt = now() WHERE mappe_id = ANY(${fertig}::uuid[]) AND art = 'passung' AND erledigt IS NULL`;
      }
    },
    async legeAufgabeAn(a) {
      const [r] = await sql`
        INSERT INTO aufgaben (id, haushalt_id, mappe_id, empfaenger_id, empfaenger_rolle_id, vorher_rolle_id, art, text, feld_key, erstellt_von, datum, anlass)
        VALUES (${a.id}, ${haushaltId}, ${a.mappeId}, ${uuidOder(a.empfaengerId)}::uuid, ${uuidOder(a.rolle)}::uuid, ${uuidOder(a.vorherRolle)}::uuid,
          ${a.art}, ${a.text}, ${a.feldKey ?? null},
          ${istUuid(a.erstelltVon) ? a.erstelltVon : null}::uuid, ${a.datum ?? null}::date, ${a.anlass ? sql.json(a.anlass as never) : null})
        RETURNING *`;
      return alsAufgabe(r);
    },
    async holeAufgabe(id) {
      if (!istUuid(id)) return undefined;
      const [r] = await sql`SELECT * FROM aufgaben WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
      return r ? alsAufgabe(r) : undefined;
    },
    async aufgabenVon(mappeId) {
      if (!istUuid(mappeId)) return [];
      return (
        await sql`SELECT * FROM aufgaben WHERE haushalt_id = ${haushaltId} AND mappe_id = ${mappeId} ORDER BY erledigt IS NOT NULL, erstellt DESC, id`
      ).map(alsAufgabe);
    },
    async aufgabenVonMappen(mappeIds) {
      const gueltig = [...new Set(mappeIds.filter(istUuid))];
      if (!gueltig.length) return [];
      return (
        await sql`SELECT * FROM aufgaben WHERE haushalt_id = ${haushaltId} AND mappe_id = ANY(${gueltig}::uuid[]) ORDER BY mappe_id, erledigt IS NOT NULL, erstellt DESC, id`
      ).map(alsAufgabe);
    },
    async aufgabenDurch(benutzerId) {
      if (!istUuid(benutzerId)) return [];
      return (
        await sql`
        SELECT a.*, m.typ_id FROM aufgaben a JOIN mappen m ON m.id = a.mappe_id
        WHERE a.haushalt_id = ${haushaltId} AND (a.empfaenger_id = ${benutzerId} OR a.erstellt_von = ${benutzerId} OR a.erledigt_von = ${benutzerId})
        ORDER BY a.erstellt DESC, a.id`
      ).map(alsAufgabe);
    },
    async offeneAufgaben(f = {}) {
      const rollen = (f.rollen ?? []).filter(istUuid);
      const wer = f.benutzerId
        ? sql`AND (a.empfaenger_id = ${uuidOder(f.benutzerId)}::uuid
            ${rollen.length ? sql`OR a.empfaenger_rolle_id = ANY(${rollen}::uuid[])` : sql``}
            ${f.admin ? sql`OR (a.empfaenger_id IS NULL AND a.empfaenger_rolle_id IS NULL)` : sql``})`
        : sql``;
      const welche = f.mappeIds ? sql`AND a.mappe_id = ANY(${f.mappeIds.filter(istUuid)}::uuid[])` : sql``;
      return (
        await sql`
        SELECT a.*, m.titel AS mappe_titel, m.typ_id FROM aufgaben a JOIN mappen m ON m.id = a.mappe_id
        WHERE a.haushalt_id = ${haushaltId} AND a.erledigt IS NULL ${wer} ${welche}
        ORDER BY a.erstellt, a.id`
      ).map(alsAufgabe);
    },
    async erledigteAufgaben(max) {
      return (
        await sql`
        SELECT a.*, m.titel AS mappe_titel, m.typ_id FROM aufgaben a JOIN mappen m ON m.id = a.mappe_id
        WHERE a.haushalt_id = ${haushaltId} AND a.erledigt IS NOT NULL ORDER BY a.erledigt DESC, a.id LIMIT ${max}`
      ).map(alsAufgabe);
    },
    async erledigeAufgabe(id, von) {
      const r =
        await sql`UPDATE aufgaben SET erledigt = now(), erledigt_von = ${uuidOder(von)}::uuid WHERE haushalt_id = ${haushaltId} AND id = ${id} AND erledigt IS NULL`;
      return r.count > 0;
    },
    async aendereAufgabeText(id, text) {
      await sql`UPDATE aufgaben SET text = ${text} WHERE haushalt_id = ${haushaltId} AND id = ${id} AND erledigt IS NULL`;
    },
    async verlaengereFrist(id, datum, text) {
      if (!istUuid(id)) return false;
      const r = await sql`
        UPDATE aufgaben SET datum = ${datum}::date, text = ${text}, feld_key = ${FRIST_VERLAENGERT}
        WHERE haushalt_id = ${haushaltId} AND id = ${id} AND erledigt IS NULL AND feld_key = ${FRIST_SCHLUESSEL}`;
      return r.count > 0;
    },
    async fristAufgaben(mappeIds) {
      const welche = mappeIds ? sql`AND a.mappe_id = ANY(${mappeIds.filter(istUuid)}::uuid[])` : sql``;
      return (
        await sql`
        SELECT a.*, m.titel AS mappe_titel, m.typ_id FROM aufgaben a JOIN mappen m ON m.id = a.mappe_id
        WHERE a.haushalt_id = ${haushaltId} AND a.art = 'frist' ${welche} ORDER BY a.erstellt, a.id`
      ).map(alsAufgabe);
    },
  } satisfies RepoTeil;
}

/** Wechsel des Empfängers – weitergeben, Aufgaben einer Rolle übernehmen (#2244) – und welche Rollen gerade offene haben. */
export function pgEmpfaengerwechsel(k: PgKontext) {
  const { sql, haushaltId } = k;
  return {
    async aufgabenBeiAnderen(benutzerId, erledigtSeit) {
      if (!istUuid(benutzerId)) return [];
      return (
        await sql`
        SELECT a.*, m.titel AS mappe_titel, m.typ_id FROM aufgaben a JOIN mappen m ON m.id = a.mappe_id
        WHERE a.haushalt_id = ${haushaltId} AND (a.erledigt IS NULL OR a.erledigt >= ${erledigtSeit})
          AND (a.empfaenger_rolle_id IS NOT NULL OR a.empfaenger_id <> ${benutzerId})
          AND ((a.erstellt_von = ${benutzerId} AND a.art IN ('manuell', 'erinnerung'))
            OR EXISTS (SELECT 1 FROM historie h WHERE h.mappe_id = a.mappe_id AND h.art = 'aufgabe' AND h.benutzer_id = ${benutzerId}
              AND h.daten->>'aufgabe' = a.id::text AND (h.daten ? 'anId' OR h.daten ? 'anRolle')))
        ORDER BY a.erledigt IS NOT NULL, a.erstellt, a.id LIMIT 200`
      ).map(alsAufgabe);
    },
    async delegiereAufgabe(id, an, o = {}) {
      const z = zielSpalten(an);
      await sql`
        UPDATE aufgaben SET empfaenger_id = ${z.benutzer}::uuid, empfaenger_rolle_id = ${z.rolle}::uuid, vorher_rolle_id = ${uuidOder(o.vorherRolle)}::uuid
          ${o.feldKey === undefined ? sql`` : sql`, feld_key = ${o.feldKey}`}
        WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
    },
    async uebernimmAufgabe(id, benutzerId, rolleId) {
      if (!istUuid(id) || !istUuid(benutzerId) || !istUuid(rolleId)) return false;
      const r = await sql`
        UPDATE aufgaben SET empfaenger_id = ${benutzerId}::uuid, empfaenger_rolle_id = NULL, vorher_rolle_id = ${rolleId}::uuid
        WHERE haushalt_id = ${haushaltId} AND id = ${id} AND erledigt IS NULL AND empfaenger_rolle_id = ${rolleId}::uuid`;
      return r.count > 0;
    },
    async rollenMitOffenenAufgaben() {
      const r = await sql`
        SELECT DISTINCT empfaenger_rolle_id AS id FROM aufgaben
        WHERE haushalt_id = ${haushaltId} AND erledigt IS NULL AND empfaenger_rolle_id IS NOT NULL ORDER BY 1`;
      return r.map((x) => x.id as string);
    },
  } satisfies RepoTeil;
}

/** Aufgaben bei Personen ohne Leserecht (#798): Fälle und Leserecht auf Zeit. */
export function pgFaelle(k: PgKontext) {
  const { sql, haushaltId } = k;
  return {
    // Aufgaben bei Personen ohne Leserecht (#798)
    async faelleOhneLeserecht(f = {}) {
      const offen = f.offen ? sql`AND f.ende IS NULL` : sql``;
      const welche = f.mappeIds ? sql`AND f.mappe_id = ANY(${f.mappeIds.filter(istUuid)}::uuid[])` : sql``;
      return (
        await sql`
        SELECT f.*, m.titel AS mappe_titel, m.typ_id FROM aufgaben_ohne_leserecht f LEFT JOIN mappen m ON m.id = f.mappe_id
        WHERE f.haushalt_id = ${haushaltId} ${offen} ${welche}
        ORDER BY f.ende IS NOT NULL, coalesce(f.ende, f.beginn) DESC, f.id LIMIT ${f.max ?? 1000}`
      ).map(alsFall);
    },
    async legeFallAn(f) {
      const r = await sql`
        INSERT INTO aufgaben_ohne_leserecht (id, haushalt_id, aufgabe_id, mappe_id, benutzer_id, rolle_id, aufgabentext)
        VALUES (${f.id}, ${haushaltId}, ${f.aufgabeId}, ${f.mappeId}, ${f.benutzerId}, ${f.rolle ?? null}, ${f.aufgabentext})
        ON CONFLICT (aufgabe_id, coalesce(benutzer_id, rolle_id)) WHERE ende IS NULL DO NOTHING`;
      return r.count > 0;
    },
    async beendeFall(id, grund, zeit) {
      const r = await sql`UPDATE aufgaben_ohne_leserecht SET ende = coalesce(${zeit ?? null}::timestamptz, now()), ende_grund = ${grund}
        WHERE haushalt_id = ${haushaltId} AND id = ${id} AND ende IS NULL`;
      return r.count > 0;
    },
    async gibLeserechtAufZeit(id, von) {
      const r = await sql`UPDATE aufgaben_ohne_leserecht SET leserecht_seit = now(), leserecht_von = ${istUuid(von) ? von : null}::uuid
        WHERE haushalt_id = ${haushaltId} AND id = ${id} AND ende IS NULL AND leserecht_seit IS NULL AND benutzer_id IS NOT NULL`;
      return r.count > 0;
    },
    async leserechteAufZeit(benutzerId) {
      if (!istUuid(benutzerId)) return [];
      return (
        await sql`
        SELECT f.id, f.mappe_id, m.typ_id, f.aufgabe_id, f.aufgabentext, f.leserecht_seit, f.leserecht_von
        FROM aufgaben_ohne_leserecht f JOIN aufgaben a ON a.id = f.aufgabe_id JOIN mappen m ON m.id = f.mappe_id
        WHERE f.haushalt_id = ${haushaltId} AND f.benutzer_id = ${benutzerId} AND f.ende IS NULL AND f.leserecht_seit IS NOT NULL
          AND a.erledigt IS NULL AND a.empfaenger_id = f.benutzer_id AND a.mappe_id = f.mappe_id`
      ).map((r) => ({
        fallId: r.id as string,
        mappeId: r.mappe_id as string,
        typId: r.typ_id as string,
        aufgabeId: r.aufgabe_id as string,
        aufgabentext: r.aufgabentext as string,
        seit: iso(r.leserecht_seit),
        von: (r.leserecht_von as string | null) ?? null,
      }));
    },
  } satisfies RepoTeil;
}
