import { statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { aufVolume, geraetVon } from '../geheimnisse/tresor';
import { t } from '../sprache/sprache';

/**
 * Feste Ordner im Container (#115). Wohin sie auf dem NAS zeigen, bestimmt allein das
 * Volume-Mapping der Compose-Datei; es gibt dafür keine Umgebungsvariablen mehr.
 *
 *   /data/files      hochgeladene Dateien, Logos, Fehlerbilder
 *   /data/geheim     Schlüssel (dms.schluessel), RESCUE-Datei
 *   /data/sicherung  Sicherungen
 *   /data/export     Exporte (#797, exportordner.ts) – unverschlüsselt, daher nie im Sicherungsordner;
 *                    kein Pflicht-Volume, deshalb nicht in `Ordner` und nicht in der Speicherplatz-Belegung
 *
 * Ohne Docker (Entwicklung, Tests) liegen sie unter ./data im Projekt; ABLAGO_DATENWURZEL
 * verlegt sie für Entwicklung und CI (nicht im Admin-Handbuch).
 */
export interface Ordner {
  dateien: string;
  geheim: string;
  sicherung: string;
}
export type OrdnerArt = keyof Ordner;

export const ORDNER_NAMEN: Record<OrdnerArt, string> = { dateien: 'files', geheim: 'geheim', sicherung: 'sicherung' };
export const ORDNER_TEXT: Record<OrdnerArt, string> = {
  dateien: t('meldungen.ordner.dateien-dokumente-logos-fehlerbilder'),
  geheim: t('meldungen.ordner.schluessel-und-notfallzugang'),
  sicherung: 'Sicherungen',
};
export const SCHLUESSELDATEI = 'dms.schluessel';
export const CONTAINER_WURZEL = '/data';

export function ordnerUnter(wurzel: string): Ordner {
  return {
    dateien: join(wurzel, ORDNER_NAMEN.dateien),
    geheim: join(wurzel, ORDNER_NAMEN.geheim),
    sicherung: join(wurzel, ORDNER_NAMEN.sicherung),
  };
}

export interface OrdnerPruefung {
  ordner: Ordner;
}

/**
 * Ordner bestimmen. `standardWurzel` ist die Wurzel ohne Docker (./data im Projekt); im Image
 * (NODE_ENV=production) gilt /data.
 */
export function pruefeOrdner(env: Record<string, string | undefined>, standardWurzel: string): OrdnerPruefung {
  const wurzel = env.ABLAGO_DATENWURZEL || (env.NODE_ENV === 'production' ? CONTAINER_WURZEL : standardWurzel);
  return { ordner: ordnerUnter(wurzel) };
}

/* ---------- Belegung (für Technik und Speicherplatz, #115, #116) ---------- */

export interface OrdnerBelegung {
  art: OrdnerArt;
  pfad: string;
  text: string;
  /** Größe des Datenträgers, frei und belegt (in Bytes); null, wenn nicht messbar. */
  gesamt: number | null;
  frei: number | null;
  belegt: number | null;
  /** Liegt auf einem eigenen Volume (nur im Container feststellbar). */
  volume: boolean | null;
  /** Gleiche Kennung = derselbe Datenträger. */
  geraet: string | null;
}

export type Messer = (pfad: string) => Promise<{ gesamt: number; frei: number }>;
export const statfsMesser: Messer = async (pfad) => {
  const f = await statfs(pfad);
  return { gesamt: f.blocks * f.bsize, frei: f.bavail * f.bsize };
};

export async function belegung(
  o: Ordner,
  messer: Messer = statfsMesser,
  volume: (p: string) => boolean | null = aufVolume,
  geraet: (p: string) => string | null = geraetVon,
): Promise<OrdnerBelegung[]> {
  return Promise.all(
    (Object.keys(ORDNER_NAMEN) as OrdnerArt[]).map(async (art) => {
      let gesamt: number | null = null,
        frei: number | null = null;
      try {
        ({ gesamt, frei } = await messer(o[art]));
      } catch {
        /* Ordner fehlt oder nicht lesbar */
      }
      return {
        art,
        pfad: o[art],
        text: ORDNER_TEXT[art],
        gesamt,
        frei,
        belegt: gesamt !== null && frei !== null ? Math.max(0, gesamt - frei) : null,
        volume: volume(o[art]),
        geraet: geraet(o[art]),
      };
    }),
  );
}
