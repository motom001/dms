art: minor

## Geändert

- **Lasttest-Daten nicht mehr in der Werkbank** (#1919): Die Seite „Lasttest-Daten“ samt „Beispiele laden“ ist weg; zum Ausprobieren gibt es die Demo-Daten. Die Erzeuger dahinter (`/api/werkbank/demo`, `/api/beispiele`) gibt es nur noch im Lasttest-Modus oder mit `ABLAGO_LASTTEST_DATEN=ja`. Vorhandene Lasttest-Mappen lassen sich weiter entfernen.
- **Texterkennung messen** (#1919): `dms-lasttest scans` legt Mappen mit „gescannten“ PDFs an, für die Messung im Handbuch zum Raspberry Pi.
