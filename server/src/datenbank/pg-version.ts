/**
 * Hauptversion von PostgreSQL beim Start (#1464).
 *
 * - **Getestet** wird mit PostgreSQL 18 und 19 (#1544, #1860): Die Server-Tests der CI laufen mit beiden. Vorlagen und
 *   dms-komplett bringen 18 mit (`PG_GETESTET`, die empfohlene Version); 19 nutzt nur, wer die Datenbank selbst betreibt.
 * - **Mindestens 16:** Ablago nutzt keine Funktion, die erst 17 oder 18 mitbringen; auf 16 laufen die Entwicklung und
 *   die Messungen im Entwicklerhandbuch (Leistung), auf 17 bis 0.305 alle automatischen Tests. 15 und älter hat nie
 *   jemand geprüft – dort lehnt Ablago ab, statt später mit einem schwer verständlichen Fehler mitten im Betrieb.
 * - 16 und 17 starten, mit einem Hinweis im Protokoll: Umzug auf 18 über Sicherung und Wiederherstellung. Neuer als 19
 *   startet ebenso, mit dem Hinweis „noch nicht geprüft“.
 */
import { judgeVersion, serverMajorVersion } from '@basis-app/postgres';
import type postgres from 'postgres';
import { t } from '../sprache/sprache';

export const PG_MINDESTVERSION = 16;
/** Empfohlene Version: Vorlagen, dms-komplett, Startseite bei zu alter Datenbank. */
export const PG_GETESTET = 18;
/** Neueste geprüfte Hauptversion (#1860): Von `PG_GETESTET` bis hier laufen die Server-Tests der CI. */
export const PG_GEPRUEFT_BIS = 19;

/** Datenbank mit einer zu alten Hauptversion – an `name` erkennt die Startseite den Fall (startfehler.ts). */
export class ZuAlteDatenbankFehler extends Error {
  constructor(readonly haupt: number) {
    super(t('meldungen.db.pg-zu-alt', { haupt, mindestens: PG_MINDESTVERSION, getestet: PG_GETESTET }));
    this.name = 'ZuAlteDatenbankFehler';
  }
}

/**
 * Liest die Hauptversion und lehnt zu alte ab (vor den Migrationen, damit keine halbe Datenbank entsteht). Andere
 * als die getestete melden `hinweis` – älter: Umzug empfohlen; neuer: noch nicht geprüft.
 */
export async function pruefePgVersion(sql: postgres.Sql, hinweis: (text: string) => void): Promise<number> {
  const haupt = await serverMajorVersion(sql);
  const urteil = judgeVersion(haupt, { min: PG_MINDESTVERSION, tested: PG_GETESTET, testedUpTo: PG_GEPRUEFT_BIS });
  if (urteil === 'too-old') throw new ZuAlteDatenbankFehler(haupt);
  if (urteil !== 'ok')
    hinweis(
      t(urteil === 'older' ? 'meldungen.db.pg-aelter' : 'meldungen.db.pg-neuer', {
        haupt,
        mindestens: PG_MINDESTVERSION,
        getestet: PG_GETESTET,
        bis: PG_GEPRUEFT_BIS,
      }),
    );
  return haupt;
}
