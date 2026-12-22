/**
 * „Region Deutschland“ je nach „Was Ablago darf“ (#2333): Das Paket liegt Ablago bei (`server/beigelegt/`), damit dafür
 * keine Verbindung ins Internet nötig ist. Bestehende Installationen bekommen es nach dem Update angeboten („Erkennen und
 * vorlegen“) oder installiert („Alles erledigen, ich prüfe danach“); bei „Keine – nur Ablago selbst“ und „Nichts von sich
 * aus“ geschieht nichts. Entschieden wird einmal: Wer ablehnt, das Paket entfernt oder bei der Einrichtung gewählt hat,
 * wird nicht noch einmal gefragt.
 *
 * Neue Fassung beilegen: Archiv aus dem Release von dms-registry nach `server/beigelegt/`, Version und Prüfsumme hier
 * ändern. Installiert zählt das Paket wie aus dem offiziellen Katalog – Updates kommen also von dort.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DARF_EINSTELLUNG, erlaubt, liesDarf } from '../../../shared/src/darf';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { liesRegion } from '../../../shared/src/region';
import { regionspaketFuer } from '../../../shared/src/regionspaket';
import { liesSpracheinstellung } from '../../../shared/src/sprachwahl';
import type { Einstellungen } from '../einstellungen/einstellungen';

/** Das beigelegte Paket. */
export const REGIONSPAKET = {
  id: 'region_de',
  version: '1.1.0',
  sha256: '9f4d7a2fc191c03d286b26b0161febc0d4fd6e43f01ea2fac4c1f2d5a6b3b93d',
  land: 'DE',
  sprache: 'de',
} as const;

/** Einstellung mit der einmal getroffenen Entscheidung. */
const REGIONSPAKET_EINSTELLUNG = 'regionspaket';
/** Schlüssel der Hinweise in der Übersicht. */
export const REGIONSPAKET_ANGEBOT = 'region.angebot';
export const REGIONSPAKET_INSTALLIERT = 'region.installiert';

type Entscheidung = 'einrichtung' | 'installiert' | 'abgelehnt' | 'entfernt';
interface Stand {
  entschieden: Entscheidung;
  am: string;
  /** Von selbst installiert und noch nicht zur Kenntnis genommen. */
  hinweis?: boolean;
}

/** Inhalt des beigelegten Archivs, gegen die Prüfsumme geprüft. */
export function beigelegtesRegionspaket(): Buffer {
  const hier = dirname(fileURLToPath(import.meta.url));
  const datei = `${REGIONSPAKET.id}-${REGIONSPAKET.version}.zip`;
  const kandidaten = [
    join(hier, '..', 'beigelegt', datei),
    join(hier, '..', '..', 'beigelegt', datei),
    join(process.cwd(), 'beigelegt', datei),
    join(process.cwd(), 'server', 'beigelegt', datei),
  ];
  const pfad = kandidaten.find((k) => existsSync(k));
  if (!pfad) throw new Error(`Beigelegtes Paket fehlt (${datei}, gesucht in ${kandidaten.join(', ')})`);
  const daten = readFileSync(pfad);
  if (createHash('sha256').update(daten).digest('hex') !== REGIONSPAKET.sha256)
    throw new Error(`Beigelegtes Paket ${datei}: Die Prüfsumme passt nicht`);
  return daten;
}

/** Die Entscheidung merken; danach bietet Ablago das Paket nicht mehr an. */
export async function merkeRegionspaket(einst: Einstellungen | undefined, entschieden: Entscheidung, hinweis = false): Promise<void> {
  const stand: Stand = { entschieden, am: new Date().toISOString(), ...(hinweis ? { hinweis } : {}) };
  await einst?.schreibe(REGIONSPAKET_EINSTELLUNG, stand);
}

/** Was mit dem Paket zu tun ist: anbieten, von selbst installieren, sagen, dass es installiert wurde – oder nichts. */
export async function regionspaketLage(
  einst: Einstellungen | undefined,
  pakete: () => Promise<InstalliertesPaket[]>,
): Promise<'anbieten' | 'installieren' | 'installiert' | null> {
  if (!einst) return null;
  const stand = (await einst.lies(REGIONSPAKET_EINSTELLUNG)) as Stand | null;
  if (stand) return stand.entschieden === 'installiert' && stand.hinweis ? 'installiert' : null;
  const darf = liesDarf(await einst.lies(DARF_EINSTELLUNG));
  // Ohne gespeicherte Antworten: vor der Einrichtung, oder der Server leitet sie nach dem Update erst noch ab.
  if (!darf || !erlaubt(darf.pakete, 'vorlagen') || darf.selbst === 'nichts') return null;
  if (liesRegion(await einst.lies('region')).land !== REGIONSPAKET.land) return null;
  if (liesSpracheinstellung(await einst.lies('sprachen')).standard !== REGIONSPAKET.sprache) return null;
  if (regionspaketFuer(await pakete(), REGIONSPAKET.land)) return null;
  return darf.selbst === 'alles' ? 'installieren' : 'anbieten';
}
