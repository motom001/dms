import type { HerkunftPruefung, InstalliertesPaket, Katalog, SprachenBeimAbruf } from '../../../../shared/src/pakete';
import type { PaketQuelle } from '../../api/pakete';

/** Was die Seite „Pakete“ vom Server hat; eigene Datei, damit Liste, Fenster und Test ohne React damit rechnen (#2645). */
export interface PaketeStand {
  stand: { installiert: InstalliertesPaket[]; katalogUrl: string; quellen: PaketQuelle[]; dms: string; land: string } | null;
  kataloge: {
    liste: Array<{ url: string; offiziell: boolean; katalog: Katalog | null; fehler: string | null; pruefung?: HerkunftPruefung | null }>;
    abgerufen: string;
    sprachen?: SprachenBeimAbruf;
  } | null;
}

/** Zum gemeinsamen Installieren angehakt (#2486) und was „Was Ablago darf“ nicht erlaubt (#2645): Paket-Id, Grund. */
export interface PaketeAuswahl {
  auswahl: string[];
  nichtErlaubt: Record<string, string>;
}
