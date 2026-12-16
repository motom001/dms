art: minor

## Verbessert

- **Daten und Nummern auf Knicken** (#1898): Liest die Texterkennung an einem Knick „Fällig am 3l.0e.2026“, schlägt Ablago neben der Bezeichnung den 31.08.2026 vor, als „unsicher“ – bisher galt das nur für das Datum des Schreibens. In Nummern aus Ziffern werden verlesene Zeichen („12345678O9“) zu Ziffern, als „wahrscheinlich“, und eine auf dem Knick getrennte Nummer („Rechnung 12345 67890“) wird ganz gelesen statt nur zur Hälfte.
