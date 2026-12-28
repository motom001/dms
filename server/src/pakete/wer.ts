/**
 * Wer ein Paket installiert, aktualisiert oder angehalten hat (#2643): gespeichert ist die Adresse des Kontos. Konten
 * ohne E-Mail-Adresse haben dafür eine nie zustellbare (`…@konto.invalid`, #1963) – angezeigt wird der Name.
 */
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { emailAnzeige } from '../../../shared/src/schutzart';

type Konto = { name: string; email: string };
export type WerText = (adresse: string | null | undefined) => string | null;

/** Name des Kontos zu einer gespeicherten Adresse; ohne Konto die Adresse, wenn sie echt ist, sonst null. */
export function werText(konten: readonly Konto[]): WerText {
  const namen = new Map(konten.map((k) => [k.email.toLowerCase(), k.name.trim()] as const));
  return (adresse) => (adresse && namen.get(adresse.toLowerCase())) || emailAnzeige(adresse) || null;
}

/** Installiertes Paket für die Oberfläche: überall Namen statt gespeicherter Adressen. */
export function paketMitNamen<P extends InstalliertesPaket>(p: P, wer: WerText): P {
  return {
    ...p,
    installiertVon: wer(p.installiertVon),
    aktualisiertVon: wer(p.aktualisiertVon),
    ...(p.herkunft.art === 'hochgeladen' ? { herkunft: { ...p.herkunft, von: wer(p.herkunft.von) } } : {}),
    ...(p.angehalten ? { angehalten: { ...p.angehalten, von: wer(p.angehalten.von) ?? '' } } : {}),
  };
}
