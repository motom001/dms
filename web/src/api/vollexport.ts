/** Schnittstelle Werkbank → Vollexport (#254, #1195): Stand, starten, prüfen, laden, löschen. Teil von `betriebApi`. */
import type { Auftrag } from '../../../shared/src/auftrag';
import { anfrage } from './anfrage';
import type { KontaktZuordnung, VollexportStand } from './konto';

export const vollexportApi = {
  vollexport: () => anfrage<VollexportStand>('GET', '/api/werkbank/export'),
  vollexportStarten: (o: {
    passwoerter: boolean;
    passwoerterBestaetigt: boolean;
    protokolle: boolean;
    kontakte: Record<string, KontaktZuordnung>;
  }) => anfrage<Auftrag>('POST', '/api/werkbank/export', o),
  vollexportPruefen: (name: string) =>
    anfrage<{ ok: boolean; dateien: number; fehlend: string[]; abweichend: string[] }>(
      'POST',
      `/api/werkbank/export/${encodeURIComponent(name)}/pruefen`,
    ),
  /** SHA256SUMS eines Exports (#1195), auch nach dem Herunterladen der ZIP. */
  vollexportPruefsummenUrl: (name: string) => `/api/werkbank/export/${encodeURIComponent(name)}/pruefsummen`,
  vollexportZipUrl: (name: string) => `/api/werkbank/export/${encodeURIComponent(name)}/zip`,
  vollexportLoeschen: (name: string) => anfrage<null>('DELETE', `/api/werkbank/export/${encodeURIComponent(name)}`),
  vollexportUmzugGesehen: () => anfrage<null>('POST', '/api/werkbank/export/umzug-gesehen'),
};
