/**
 * Start (#1278, aus `ablago.ts`): Einrichtungscode (#176) und Datenbank aus der Umgebung (#184) mit ihren Hinweisen.
 */
import { codeArtAus, eigenerCode, Einrichtungscode, fensterAus } from '../einrichtung/einrichtungscode';
import { ausUrl, ausVariablen } from '../datenbank/anbindung';
import type { vorbereiten } from './vorbereiten';

/** Was liesUmgebung von früher braucht. */
type Bisher = Pick<Awaited<ReturnType<typeof vorbereiten>>, 'ordner' | 'log'> & { env: NodeJS.ProcessEnv };

/** Einrichtungscode und Datenbank aus der Umgebung. */
export function liesUmgebung(bisher: Bisher) {
  const { ordner, env, log } = bisher;

  // Datenbank-Anbindung (#119): Datei unter /data/geheim, führend; sonst ABLAGO_DATABASE_URL übernehmen;
  // sonst (oder wenn sie nicht funktioniert) der Einrichtungsassistent im Browser.
  // App-Stores (#176): ABLAGO_EINRICHTUNGSCODE=aus – ohne Code einrichten. Vorgabe (#1965): Code nur von außerhalb des
  // Heimnetzes; ABLAGO_EINRICHTUNGSCODE=immer verlangt ihn auch im Heimnetz.
  // Eigener Code (#1593): jeder andere Wert in ABLAGO_EINRICHTUNGSCODE; ein zu schwacher zählt nicht. Zeitfenster nach
  // dem Start ohne Code (#1593): ABLAGO_EINRICHTUNGSFENSTER in Minuten, Vorgabe 5.
  const art = codeArtAus(env.ABLAGO_EINRICHTUNGSCODE);
  const eigener = eigenerCode(env.ABLAGO_EINRICHTUNGSCODE);
  if (eigener && 'fehler' in eigener)
    log.error(
      `ABLAGO_EINRICHTUNGSCODE ist als eigener Code zu schwach (${eigener.fehler}) und wird ignoriert – Ablago erzeugt einen zufälligen Code`,
    );
  const einrichtungscode = new Einrichtungscode(
    ordner.geheim,
    Date.now,
    art,
    eigener && 'code' in eigener ? eigener.code : null,
    fensterAus(env.ABLAGO_EINRICHTUNGSFENSTER, art),
  );
  // Vorlagen für NAS-Systeme (#184): nur ABLAGO_DB_PASSWORT statt einer ganzen ABLAGO_DATABASE_URL.
  const umgebung = ausUrl(env.ABLAGO_DATABASE_URL) ?? ausVariablen(env);
  if (env.ABLAGO_DB_PASSWORT?.startsWith('HIER-'))
    log.warn(
      'ABLAGO_DB_PASSWORT ist noch das Beispiel aus der Vorlage – bitte in der Compose-Datei ein eigenes Passwort eintragen und das Projekt neu erstellen',
    );
  if (env.ABLAGO_DATABASE_URL && !umgebung) log.error('ABLAGO_DATABASE_URL ist keine gültige postgres://-Adresse und wird ignoriert');
  return { einrichtungscode, umgebung };
}
