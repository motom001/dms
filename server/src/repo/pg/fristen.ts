/** Frist an der Mappe (PostgreSQL, #2594): vielen Mappen auf einmal setzen, auch denen im Papierkorb. */
import type postgres from 'postgres';
import { type Archiv, type Aufbewahrung, fristNachEinstellung, fristNeu, gleicheFrist } from '../../../../shared/src/archiv';
import type { Werte } from '../../../../shared/src/model';
import type { PgKontext } from './kontext';
import { json } from './sql';
import { iso } from './zeilen';

/** So viele Mappen auf einmal lesen und schreiben. */
const TEIL = 1000;
type Frist = { id: string; aufbewahrung: Aufbewahrung | null };

/** Fristen schreiben; „zuletzt geändert“, Suchtext und Termine der Mappen bleiben unberührt. */
export async function schreibeFristen(k: PgKontext, liste: Frist[], sql: postgres.ISql = k.sql) {
  for (let i = 0; i < liste.length; i += TEIL) {
    const teil = liste.slice(i, i + TEIL);
    const neu = sql`unnest(${teil.map((x) => x.id)}::uuid[], ${teil.map((x) => (x.aufbewahrung ? JSON.stringify(x.aufbewahrung) : null))}::text[]) AS n(id, frist)`;
    await sql`UPDATE mappen m SET aufbewahrung = n.frist::jsonb FROM ${neu} WHERE m.id = n.id AND m.haushalt_id = ${k.haushaltId}`;
    await sql`
      UPDATE papierkorb p SET mappe = p.mappe || jsonb_build_object('aufbewahrung', n.frist::jsonb)
      FROM ${neu} WHERE p.id = n.id AND p.haushalt_id = ${k.haushaltId}`;
  }
}

/**
 * Frist neuer Mappen nach dem Archivmodus ihrer Typen; NULL ohne. FOR SHARE: Schaltet ihn gerade jemand ein, wartet eins
 * aufs andere.
 */
export async function fristBeimAnlegen(k: PgKontext, tx: postgres.TransactionSql, typIds: string[]) {
  const typen = await tx`SELECT id, archiv FROM mappentypen WHERE id = ANY(${typIds}::uuid[]) FOR SHARE`;
  const archive = new Map(typen.map((z) => [z.id as string, z.archiv as Archiv | null] as const));
  const erstellt = new Date().toISOString();
  return (typId: string, werte: Werte) => {
    const frist = fristNeu(archive.get(typId), { werte, erstellt });
    return frist ? json(k.sql, frist) : null;
  };
}

/** Der Archivmodus eines Typs hat sich geändert: alle seine Mappen, in Teilen – es können sehr viele sein. */
export async function fristenNachEinstellung(k: PgKontext, tx: postgres.TransactionSql, typId: string, archiv: Archiv) {
  const neu = (z: postgres.Row): Frist[] => {
    const bisher = (z.aufbewahrung as Aufbewahrung | null) ?? null;
    const m = { werte: z.werte as Werte, erstellt: iso(z.erstellt), aufbewahrung: bisher };
    const aufbewahrung = fristNachEinstellung(archiv, m);
    return gleicheFrist(aufbewahrung, bisher) ? [] : [{ id: z.id as string, aufbewahrung }];
  };
  // Von den Werten zählt nur der Stichtag.
  const feld = archiv.stichtag ?? '';
  let nach = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const r = await tx`
      SELECT id, erstellt, aufbewahrung, jsonb_build_object(${feld}::text, werte -> ${feld}::text) AS werte FROM mappen
      WHERE haushalt_id = ${k.haushaltId} AND typ_id = ${typId} AND id > ${nach}::uuid ORDER BY id LIMIT ${TEIL} FOR NO KEY UPDATE`;
    if (!r.length) break;
    await schreibeFristen(k, r.flatMap(neu), tx);
    nach = r[r.length - 1].id as string;
  }
  const korb = await tx`
    SELECT id, mappe ->> 'erstellt' AS erstellt, mappe -> 'aufbewahrung' AS aufbewahrung, mappe -> 'werte' AS werte
    FROM papierkorb WHERE haushalt_id = ${k.haushaltId} AND typ_id = ${typId}`;
  await schreibeFristen(k, korb.flatMap(neu), tx);
}
