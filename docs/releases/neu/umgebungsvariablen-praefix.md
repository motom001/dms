art: minor

## Für Administratoren

- **Alle Umgebungsvariablen von Ablago beginnen jetzt mit `ABLAGO_`**: Die bisherigen `DMS_`-Variablen heißen `ABLAGO_…` (z. B. `ABLAGO_DB_PASSWORT`, `ABLAGO_EINRICHTUNGSCODE`, `ABLAGO_PROZESSE`), dazu `ABLAGO_DATABASE_URL`, `ABLAGO_TRUST_PROXY`, `ABLAGO_HOST`, `ABLAGO_LOG_LEVEL`, `ABLAGO_WEB_DIR` und `ABLAGO_MIGRATIONS_DIR`. So kommt Ablago nicht mit gleichnamigen Variablen anderer Programme in Konflikt. Standardnamen bleiben, weil NAS-Oberflächen und Plattformen sie so erwarten: `PORT`, `PUID`, `PGID`, `TZ`, `NODE_ENV`. Die alten Namen werden nicht mehr gelesen – wer eine eigene Compose-Datei hat, benennt die Variablen dort um. Die Vorlagen unter `deploy/` und im Handbuch sind angepasst.
