art: patch
tipp: keiner – nichts Neues zu bedienen, Einrichtungscode und Konfigurationsdatei liest nur ein gemeinsamer Teil

## Intern

- **Einrichtungscode und Konfigurationsdatei aus der gemeinsamen Basis** (#2561): Code, Zeitfenster nach dem Start und das Lesen, Prüfen und Schreiben der Konfigurationsdatei kommen jetzt aus `@basis-app/server`. Einstellungen, Protokollzeilen, Dateiname, Schema und Meldungen bleiben; Dateien älterer Versionen lassen sich wie bisher laden. Ein leer abgeschicktes Feld zählt nicht mehr als falscher Code.
