/**
 * Einzelne Teile einer Sicherung lesen – mit dem Leser aus basis-app und den Meldungen von Ablago: Prüfsumme, Kopf,
 * Inhaltsangabe. Ganz liest sie der Baustein selbst (Prüfen, Wiederherstellen).
 */
import { backupArchiveKey, backupChecksum, readBackup, readBackupHeader } from '@basis-app/server/backup';
import { alsFachfehler } from './sicherung-baustein';
import { ABLAGO_FORMAT } from './sicherung-dateiformat';
import { alsStelle, type Ort } from './sicherungsformat';

/** SHA-256 einer Sicherung. */
export const sha256Von = (ort: Ort): Promise<string> => backupChecksum(alsStelle(ort));

/** Der unverschlüsselte Kopf (Verfahren, Fingerabdruck des Schlüssels), ohne Schlüssel. */
export async function liesKopf(ort: Ort) {
  try {
    return (await readBackupHeader(alsStelle(ort), ABLAGO_FORMAT)).header;
  } catch (e) {
    throw alsFachfehler(e);
  }
}

/** Nur der erste Eintrag, die Inhaltsangabe, mit den Namen von Ablago. Echt ist die Datei erst, wenn alles gelesen ist. */
export async function liesInhaltsangabe(ort: Ort, schluessel: Buffer): Promise<Record<string, unknown>> {
  try {
    for await (const e of readBackup(alsStelle(ort), backupArchiveKey(schluessel, ABLAGO_FORMAT), undefined, ABLAGO_FORMAT)) {
      if (e.kind === 'M') return ABLAGO_FORMAT.entry!.write(e).head;
      break;
    }
  } catch (e) {
    throw alsFachfehler(e);
  }
  throw new Error('Die Sicherung beginnt nicht mit der Inhaltsangabe – die Datei ist beschädigt.');
}
