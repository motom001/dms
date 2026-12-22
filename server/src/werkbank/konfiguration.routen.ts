/** Konfigurationsfehler (#2306) und Aufgaben ohne Empfänger (#719) für die Übersicht: was sie aus dem Routenkontext braucht. */
import { taugtAlsAufgabenEmpfaenger } from '../aufgaben';
import type { RoutenKontext } from '../http/routen-kontext';
import type { KonfigurationsQuellen } from './konfiguration';

export const quellenAus = ({ dienst }: RoutenKontext): KonfigurationsQuellen => ({
  typen: () => dienst.mappentypen.listeTypen(),
  fehlerhafteTypen: () => dienst.mappentypen.fehlerhafteTypen(),
  sichten: () => dienst.kern.repo.listeSichten(),
  nummernkreise: () => dienst.kern.repo.listeNummernkreise(),
  stempel: () => dienst.stempelvorlagen.stempelVorlagen(),
});

/**
 * Wer im Alltag die Aufgaben ohne Empfänger bekommt (#719); `moeglich` = aktive Benutzer, die sie bekommen können,
 * `ungueltig`: Die gewählte Person kann sie nicht mehr bekommen.
 */
export async function aufgabenEmpfaengerStand({ dienst, konten }: RoutenKontext) {
  const { wirksam, gespeichert } = await dienst.ohneEmpfaenger.alltagsEmpfaenger();
  const moeglich = (await konten.listeBenutzer()).filter(taugtAlsAufgabenEmpfaenger);
  return {
    benutzerId: wirksam,
    moeglich: moeglich.length,
    ungueltig: !!gespeichert && !moeglich.some((b) => b.id === gespeichert),
  };
}
