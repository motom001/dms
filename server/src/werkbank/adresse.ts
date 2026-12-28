import { ohneHttps } from '../../../shared/src/heimnetz';

/**
 * Gepflegte Adresse in der Übersicht: Fehlt sie? Und steht sie im Internet, aber ohne HTTPS (#2604)? Das ist nur ein
 * Hinweis, http:// bleibt erlaubt. Ohne Betriebseinstellungen (`undefined`) und nur am eigenen PC gibt es nichts zu sagen.
 */
export const adressStand = (adresse: string | null | undefined, nurHier: boolean) => ({
  adresse: adresse === undefined || !!adresse,
  adresseOhneHttps: nurHier ? null : ohneHttps(adresse),
});
