/**
 * Rauchtests für die Oberfläche (#897): die wichtigsten Wege einmal im echten Browser.
 *
 * Erwartet ein frisch gestartetes Ablago ohne Datenbank-Anbindung (Einrichtungsmodus), wie im Job „pruefen“:
 * Der erste Test geht den Einrichtungsassistenten durch (die Datenbank legt er selbst an), danach legt das Skript
 * über die Schnittstelle ein paar Daten an (Beispiele, zwei Briefe in „Neue Post“, ein zweites Konto). Jeder
 * weitere Test öffnet einen eigenen Browser-Kontext und prüft
 *   - das sichtbare Ergebnis seines Wegs (Überschrift, Meldung, gespeicherter Wert),
 *   - keine Fehler in der Konsole und keine Fehler im Skript der Seite,
 *   - keine fehlgeschlagene Anfrage und keine Antwort ab 400 von Ablago (außer den beim Test erwarteten).
 *
 *   ABLAGO_URL=http://localhost:3000 ABLAGO_DATENWURZEL=… DB_HOST=localhost DB_PASSWORT=dms node web/rauchtest/rauchtest.mjs [fehlerordner] [musterordner]
 *
 * Ablago muss als Testbau gebaut sein (`VITE_MUSTER=1 npm run build`): Der Test „Musterseite der Bausteine“ (#967)
 * fotografiert /muster nach [musterordner] (Vorgabe rauchtest-muster) und prüft die Seite mit axe-core.
 *
 * In der CI laufen drei Gruppen nebeneinander, jede gegen ihr eigenes Ablago (#1752): RAUCHTEST_GRUPPE=ablauf, bausteine
 * oder handy wählt die Bereiche einer Gruppe, ohne die Variable laufen alle.
 *
 * Weitere Variablen: DB_NAME (Vorgabe dms_rauchtest), DB_BENUTZER (Vorgabe dms), ABLAGO_EINRICHTUNGSCODE (statt der
 * Datei unter ABLAGO_DATENWURZEL/geheim). Bei einem Fehler liegt ein Bild der Seite im Fehlerordner.
 *
 * Braucht Playwright mit Chromium: `npm ci` im Ordner web/rauchtest (feste Version mit eigenem Lockfile, #1272).
 * Gewartet wird immer auf Elemente oder Ereignisse, nie eine feste Zeit – sonst wackeln die Tests.
 * Neue Abläufe bekommen ihren Rauchtest im selben PR: einen Block `rauchtest(…)` in der Datei ihres Bereichs unter
 * bereiche/ ergänzen (Entwicklerhandbuch, Seite „Loslegen“, Abschnitt Rauchtests). Ein neuer Bereich ist eine neue
 * Datei unter bereiche/ mit der Zeile „// Reihenfolge im Gesamtlauf (#1775): <Zahl>“ ganz oben – diese Datei hier
 * ändert sich dafür nicht (reihenfolge.mjs).
 *
 * Aufbau (#1234, #1775): Diese Datei startet alle Bereiche nacheinander in der Reihenfolge ihrer Kopfzeile – sie teilen
 * sich ein Ablago und eine Datenbank, spätere Bereiche bauen auf dem Zustand der früheren auf. Gemeinsame Hilfen (Anmelden, Rahmen
 * `rauchtest`, Knopf-Wächter, Verwaltungsmodus) stehen in hilfen.mjs, axe und Tippflächen in muster.mjs, die
 * Einrichtung in einrichtung.mjs. Jeder Bereich bindet einrichtung.mjs zuerst ein und lässt sich gegen ein frisch
 * gestartetes Ablago auch allein starten, z. B. `node web/rauchtest/bereiche/pakete.mjs [fehlerordner]`. Nicht
 * `node --test` über den Ordner: Das startet die Dateien parallel gegen dasselbe Ablago.
 * Höchstens 700 Zeilen je Datei (max-lines in OXLint) – ein wachsender Bereich wird geteilt; der neue Teil bekommt eine
 * freie Zahl zwischen seinen Nachbarn.
 */

// Die Einrichtung zuerst, dann die Bereiche in der Reihenfolge, in der sie aufeinander aufbauen (Kopfzeile, #1775).
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './einrichtung.mjs';
import { bereiche } from './reihenfolge.mjs';

const ORDNER = fileURLToPath(new URL('./bereiche/', import.meta.url));
// RAUCHTEST_GRUPPE (#1752): nur die Bereiche einer Gruppe, wie in der CI; ohne die Variable alle.
for (const datei of bereiche(ORDNER, process.env.RAUCHTEST_GRUPPE)) await import(pathToFileURL(join(ORDNER, datei)).href);
