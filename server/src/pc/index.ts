/**
 * Ablago als Programm auf dem PC (#1960) – Tür des Ordners für Ablago selbst. Der Starter (starter.ts) bindet die übrigen
 * Dateien dieses Ordners direkt ein; er läuft als eigener Prozess vor Ablago.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { rechnerNamen, type Stufe } from './zugang';

export { hostErlaubt, hostName, loeseEinmalLinkEin, pcSchranke, pcStufeAus, rechnerNamen, vonDiesemRechner, type Stufe } from './zugang';
export { EINMAL_DATEI, neuerEinmalLink } from './einmal';
export { PcStartseite, START_KOPF } from './startseite';
export {
  adresse as postgresAdresse,
  beende as beendePostgres,
  laeuft as postgresLaeuft,
  starte as startePostgres,
  raeumeAltDatenAuf,
  sichereDatenbank,
  stelleDatenbankWiederHer,
} from './postgres';

/** Einstellung mit der Kennung des Kontos, das der Einmal-Link anmeldet. */
export const PC_KONTO = 'pc_konto';

/** Was HTTP und Routen am PC brauchen. */
export interface PcZugang {
  stufe: Stufe;
  /** Namen des Rechners für `Host` in Stufe 3. */
  namen: string[];
  /** Ordner „geheim“ der Datenwurzel – dort legt der Starter den Einmal-Link ab. */
  geheim: string;
  /** Konto, das der Einmal-Link anmeldet; `null`, wenn es keins (mehr) gibt. */
  konto(): Promise<string | null>;
  /** Neue Zugriffsstufe: in pc.json des Starters schreiben und ihn um einen Neustart von Ablago bitten. */
  aendereStufe(stufe: Stufe, von: string): Promise<void>;
}

interface PcAbhaengigkeiten {
  stufe: Stufe;
  env: Record<string, string | undefined>;
  geheim: string;
  einrichtungNoetig: boolean;
  einrichtung: { einrichtenAmPc(mandant: string, name: string): Promise<{ id: string }> };
  einstellungen: { lies(k: string): Promise<unknown>; schreibe(k: string, w: unknown): Promise<void> };
  /** Datenordner des Starters (pc.json); ohne ihn lässt sich die Stufe nicht ändern. */
  daten: string | null;
  /** Den Starter bitten, Ablago neu zu starten (IPC). */
  neustart: () => void;
  /** Ist das Konto da und aktiv? */
  aktiv: (id: string) => Promise<boolean>;
  /** Aktive Konten mit „Gesamte Verwaltung“ – falls das gemerkte Konto fehlt. */
  verwaltende: () => Promise<{ id: string }[]>;
}

/**
 * Am PC beim Start: Beim ersten Start Ablage und Konto „Ich“ anlegen und das Konto merken. Fehlt das gemerkte Konto
 * später (gelöscht oder deaktiviert), meldet der Einmal-Link die einzige verwaltende Person an – bei mehreren keine.
 */
export async function richtePcEin(d: PcAbhaengigkeiten): Promise<PcZugang> {
  if (d.einrichtungNoetig) {
    const ich = await d.einrichtung.einrichtenAmPc(t('meldungen.pc.ablage-name'), t('meldungen.pc.konto-name'));
    await d.einstellungen.schreibe(PC_KONTO, ich.id);
  }
  protokoll.modul('system').info('Ablago läuft als Programm auf dem PC', { stufe: d.stufe });
  return {
    stufe: d.stufe,
    namen: rechnerNamen(d.env, hostname()),
    geheim: d.geheim,
    aendereStufe: async (stufe, von) => {
      if (!d.daten) throw new Fachfehler(409, t('meldungen.pc.ohne-starter'));
      const datei = join(d.daten, 'pc.json');
      const alt = await readFile(datei, 'utf8').then(
        (x) => JSON.parse(x) as Record<string, unknown>,
        () => ({}),
      );
      await writeFile(datei, JSON.stringify({ ...alt, stufe }, null, 2));
      protokoll.modul('system').warn('Zugriffsstufe am PC geändert, Ablago startet neu', { von, stufe });
      d.neustart();
    },
    konto: async () => {
      const gemerkt = await d.einstellungen.lies(PC_KONTO);
      if (typeof gemerkt === 'string' && (await d.aktiv(gemerkt))) return gemerkt;
      const verwaltende = await d.verwaltende();
      return verwaltende.length === 1 ? verwaltende[0].id : null;
    },
  };
}
export { eigeneFassung, lade, liesFassungen, pruefeSignatur, suche, vergleiche } from './update';
export { liesServerEinstellungen, liesZertifikat, starteHttps } from './dienst';
