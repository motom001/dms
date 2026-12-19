/**
 * Sicherung im Browser hochladen (#2270), ohne Oberfläche: eine Datei in Stücken bis 8 MB an Ablago geben, jedes mit
 * seiner SHA-256. Nennt Ablago eine andere Stelle (409), geht es dort weiter; bei einem Netzfehler fragt es nach der
 * Stelle und macht dort weiter – höchstens ein paar Mal hintereinander. Abbrechen verwirft das Begonnene.
 */
import { ApiFehler } from '../api/anfrage';
import type { WhHochladestand } from '../api/einrichtung';
import { pruefwert } from '../pruefwert';

/** So groß ist jedes Stück (wie STUECK_MAX im Server) – passt durch übliche Reverse Proxys. */
export const STUECK = 8 * 1024 * 1024;
/** Bei Netzfehlern hintereinander so oft weiter an der Stelle, die Ablago nennt. */
const VERSUCHE = 5;

export interface HochladenApi {
  whHochladen: (datei: string, groesse: number) => Promise<WhHochladestand>;
  whHochladenStueck: (datei: string, versatz: number, stueck: Blob, sha256?: string) => Promise<WhHochladestand>;
  whHochladenFertig: (datei: string) => Promise<unknown>;
  whHochladenVerwerfen: (datei: string) => Promise<unknown>;
}
type Datei = Blob & { name: string };

/** .json zuerst: Dann prüft Ablago die Sicherung beim Abschluss gleich gegen ihre Prüfsumme. */
export const inReihenfolge = <T extends { name: string }>(dateien: T[]) =>
  [...dateien].sort((a, b) => Number(!a.name.toLowerCase().endsWith('.json')) - Number(!b.name.toLowerCase().endsWith('.json')));

/** Eine Datei hochladen; false, wenn abgebrochen. Wirft mit dem Grund von Ablago, wenn es nicht weitergeht. */
export async function ladeHoch(api: HochladenApi, d: Datei, halt: { ab: boolean }, fortschritt: (bytes: number) => void): Promise<boolean> {
  let { versatz } = await api.whHochladen(d.name, d.size);
  let versuche = 0;
  fortschritt(versatz);
  while (versatz < d.size) {
    if (halt.ab) {
      await api.whHochladenVerwerfen(d.name);
      return false;
    }
    const stueck = d.slice(versatz, Math.min(versatz + STUECK, d.size));
    try {
      versatz = (await api.whHochladenStueck(d.name, versatz, stueck, await pruefwert(stueck))).versatz;
      versuche = 0;
    } catch (e) {
      const erwartet = e instanceof ApiFehler ? (e.details as { versatz?: number } | undefined)?.versatz : undefined;
      versuche += 1;
      // Ablago nennt die Stelle (409): dort weiter. Ein anderer Fehler der Anfrage (außer einem beschädigten Stück) ist endgültig.
      if (typeof erwartet === 'number' && versuche < VERSUCHE) versatz = erwartet;
      else if (versuche >= VERSUCHE || (e instanceof ApiFehler && e.status >= 400 && e.status < 500 && e.status !== 422)) throw e;
      else versatz = (await api.whHochladen(d.name, d.size)).versatz;
    }
    fortschritt(versatz);
  }
  await api.whHochladenFertig(d.name);
  return true;
}
