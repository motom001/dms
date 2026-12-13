/**
 * Start (#1960): Ablago als Programm auf dem PC – Zugriffsstufe, beim ersten Start Ablage und Konto „Ich“, Befehle des
 * Starters über IPC („Sicherung jetzt“ aus dem Taskleisten-Symbol). Ohne `ABLAGO_VARIANTE=pc` geschieht hier nichts.
 */
import { pcStufeAus, richtePcEin, type PcZugang } from '../pc';
import { pgEinstellungen } from '../einstellungen/einstellungen';
import { protokoll } from '../protokoll/protokoll';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import type { baueDienst } from './dienst';
import type { verbindeDatenbank } from './datenbank';
import type { vorbereiten } from './vorbereiten';
import type { richteSicherungEin } from './sicherung';
import type { richteEingangEin } from './eingang';

type Bisher = Pick<Awaited<ReturnType<typeof baueDienst>>, 'konten'> &
  Pick<Awaited<ReturnType<typeof verbindeDatenbank>>, 'sql'> &
  Pick<Awaited<ReturnType<typeof vorbereiten>>, 'cfg' | 'ordner'> &
  Pick<Awaited<ReturnType<typeof richteSicherungEin>>, 'sicherung'> &
  Pick<Awaited<ReturnType<typeof richteEingangEin>>, 'einrichtung' | 'einrichtungNoetig'> & { env: NodeJS.ProcessEnv };

const log = protokoll.modul('system');

export async function richtePcBetriebEin(bisher: Bisher): Promise<PcZugang | undefined> {
  const { env, konten, sql, cfg, ordner, sicherung, einrichtung, einrichtungNoetig } = bisher;
  const stufe = pcStufeAus(env);
  if (!stufe) return undefined;
  const pc = await richtePcEin({
    stufe,
    env,
    geheim: ordner.geheim,
    einrichtungNoetig,
    einrichtung,
    einstellungen: pgEinstellungen(sql, cfg.haushalt),
    daten: env.ABLAGO_PC_DATEN || null,
    neustart: () => process.send?.({ ablago: 'neustart' }),
    aktiv: async (id) => !!(await konten.listeBenutzer()).find((b) => b.id === id && b.aktiv),
    verwaltende: async () => (await konten.listeBenutzer()).filter((b) => b.aktiv && hatGesamt(b)),
  });
  // „Sicherung jetzt“ aus dem Taskleisten-Symbol: wie von Hand, mit dem Symbol als Auslöser im Protokoll.
  process.on('message', (m: unknown) => {
    if ((m as { ablago?: unknown } | null)?.ablago !== 'sichern') return;
    sicherung.starte('manuell', 'Ablago-Symbol').then(
      () => log.info('Sicherung über das Ablago-Symbol gestartet'),
      (e: unknown) => log.warn('Sicherung über das Ablago-Symbol nicht gestartet', { grund: (e as Error).message }),
    );
  });
  return pc;
}
