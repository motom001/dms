import { anfrage, sendeDatei } from './anfrage';

/** Handbuch mit Bildern (#2115) – wie `HilfeBilderAnsicht` in server/src/oberflaeche/hilfe-bilder.ts. */
export interface HilfeBilderAnsicht {
  version: string | null;
  passt: boolean;
  herkunft: 'heruntergeladen' | 'hochgeladen' | null;
  am: string | null;
  bytes: number;
  laeuft: boolean;
  fehler: string | null;
  eigeneVersion: string;
  adresse: string;
}

/** Handbuch mit Bildern (#2115): Stand, im Hintergrund herunterladen, Datei hochladen, entfernen. */
export const hilfeBilderApi = {
  stand: () => anfrage<HilfeBilderAnsicht>('GET', '/api/werkbank/betrieb/hilfe-bilder'),
  herunterladen: () => anfrage<HilfeBilderAnsicht>('POST', '/api/werkbank/betrieb/hilfe-bilder/herunterladen'),
  hochladen: (datei: Blob) => sendeDatei('/api/werkbank/betrieb/hilfe-bilder', datei) as Promise<HilfeBilderAnsicht>,
  entfernen: () => anfrage<HilfeBilderAnsicht>('DELETE', '/api/werkbank/betrieb/hilfe-bilder'),
};
