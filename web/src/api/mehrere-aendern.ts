/** Felder für mehrere Mappen auf einmal ändern (#1414): Recht, Vorschau, Start, Stand und Abbrechen eines Laufs. */
import type { AenderModus, AuslassEintrag, GemeinsamesFeld, MehrereAendernLauf } from '../../../shared/src/mehrere-aendern';
import type { Wert } from '../../../shared/src/model';
import { anfrage } from './anfrage';

export interface MehrereAendernVorschau {
  darf: boolean;
  anzahl: number;
  typen: Array<{ id: string; name: string; anzahl: number }>;
  felder: GemeinsamesFeld[];
  feld?: {
    key: string;
    gesetzt: number;
    leer: number;
    aendern: number;
    ausgelassen: number;
    liste: AuslassEintrag[];
    automatisierungen: Array<{ id: string; name: string; aussen: boolean }>;
  };
}

interface Auftrag {
  ids: string[];
  feld?: string;
  modus?: AenderModus;
  wert?: Wert | null;
}

let recht: Promise<boolean> | null = null;

export const mehrereAendernApi = {
  /** Einmal je Sitzung der Seite gefragt; ein Fehler gilt als „nein“. */
  darf: () =>
    (recht ??= anfrage<{ darf: boolean }>('GET', '/api/mehrere-aendern/recht')
      .then((r) => r.darf)
      .catch(() => false)),
  vorschau: (a: Auftrag) => anfrage<MehrereAendernVorschau>('POST', '/api/mehrere-aendern/vorschau', a),
  starte: (a: Auftrag & { feld: string; modus: AenderModus }) => anfrage<MehrereAendernLauf>('POST', '/api/mehrere-aendern', a),
  stand: (id: string) => anfrage<MehrereAendernLauf>('GET', `/api/mehrere-aendern/${encodeURIComponent(id)}`),
  abbrechen: (id: string) => anfrage<null>('DELETE', `/api/mehrere-aendern/${encodeURIComponent(id)}`),
};
