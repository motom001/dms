art: minor

## Verbessert

- **Überlastschutz zählt nur geprüfte Anmeldungen** (#1870): Die Plätze für angemeldete Personen nutzen nur Sitzungen und Schlüssel, die Ablago geprüft hat, unbekannte prüft es gleich beim Eingang. Anfragen ohne geprüfte Anmeldung müssen ihren Inhalt innerhalb von 60 Sekunden senden.
