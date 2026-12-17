art: minor

## Neu

- **Eigene Wenn-Karten aus Paketen** (#1318): Pakete mit Code können eigene Wenn-Karten anmelden, etwa „Neue Rechnung erkannt“. Im Editor der Automatisierungen stehen sie unter „Paket: *Name*“, mit der Beschreibung des Pakets. Nur das Paket selbst löst seine Karten aus, über sein Dienstkonto; mitgeschickte Werte stehen als Platzhalter bereit, nur wie angemeldet. Höchstens 30 Auslösungen je Paket und Minute, jede steht ohne Werte im Verlauf des Pakets. Bietet ein Paket eine Karte nicht mehr an, werden Automatisierungen daran ausgeschaltet und angehalten, mit Grund. Für Entwickler: `code.wenn_karten` im Manifest und `POST /api/v1/pakete/wenn/{karte}`.
