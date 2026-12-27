import { ohneHttps } from '../../../shared/src/heimnetz';
import type { RoutenKontext } from '../http/routen-kontext';

/** Gepflegte Adresse: vorhanden? Und steht sie im Internet, aber ohne HTTPS (#2604)? Nur ein Hinweis, http:// bleibt erlaubt. */
export function adressStand(x: RoutenKontext['x']) {
  const adresse = x.betrieb?.ansicht().adresse;
  return { adresse: x.betrieb ? !!adresse : true, adresseOhneHttps: x.pc?.stufe === 1 ? null : ohneHttps(adresse) };
}
