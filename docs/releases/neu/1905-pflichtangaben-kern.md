art: minor

## Für Paket-Entwickler

- **Steuerangaben einer Rechnung erkennen** (#1905): Die neue Erkennungsart `steuerangabe` füllt ein Feld mit USt-IdNr., Steuernummer und Hinweisen auf Steuerbefreiung, Umkehr der Steuerschuld (§ 13b UStG) oder Kleinunternehmer (§ 19 UStG). Damit kann das Paket „Rechnungen und Bestellungen“ bald prüfen, ob die Pflichtangaben nach § 14 UStG da sind. Pakete mit Code lesen außerdem die Merkmale der Ablage (`GET /api/v1/merkmale`, etwa „beruflich genutzt“) ohne eigenes Recht.
