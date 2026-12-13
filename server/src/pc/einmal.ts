/**
 * Einmal-Link für die Zugriffsstufe „Nur mein Windows-Benutzer“ (#1960): Der Starter legt einen Zufallswert an, schreibt
 * nur seinen Prüfwert (SHA-256) mit Ablaufzeit in den Ordner „geheim“ und öffnet den Browser mit dem Wert in der
 * Adresse. Ablago löst ihn genau einmal gegen eine Sitzung ein (anmeldung/pc-anmeldung) und löscht die Datei.
 *
 * Sicher ist das, weil nur der Windows-Benutzer selbst (und Administratoren) seinen Ordner unter %LOCALAPPDATA% lesen
 * können: Ein anderer Benutzer am selben PC erreicht 127.0.0.1 zwar auch, hat aber weder den Wert noch ein Passwort.
 */
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PcOrte } from './orte';

export const EINMAL_DATEI = 'pc-anmeldung.json';
/** So lange gilt ein Link: genug für einen langsam startenden Browser, zu kurz zum Weitergeben. */
const EINMAL_GUELTIG_MS = 2 * 60_000;

export const pruefwert = (wert: string) => createHash('sha256').update(wert).digest('hex');

export interface EinmalEintrag {
  pruefwert: string;
  bis: number;
}

/** Neuen Einmal-Link anlegen; ein älterer, noch nicht genutzter verfällt damit. */
export async function neuerEinmalLink(o: Pick<PcOrte, 'ablago'>, basis: string, jetzt = Date.now()): Promise<string> {
  const wert = randomBytes(32).toString('base64url');
  const geheim = join(o.ablago, 'geheim');
  await mkdir(geheim, { recursive: true });
  const e: EinmalEintrag = { pruefwert: pruefwert(wert), bis: jetzt + EINMAL_GUELTIG_MS };
  await writeFile(join(geheim, EINMAL_DATEI), JSON.stringify(e), { mode: 0o600 });
  // Der Wert steht hinter „#“: Er geht nicht in Protokolle, den Verlauf des Servers oder einen Referer; die Seite
  // /pc/anmelden schickt ihn per POST an Ablago.
  return `${basis}/pc/anmelden#${wert}`;
}
