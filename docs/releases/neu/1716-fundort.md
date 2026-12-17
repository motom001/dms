art: minor

## Verbessert

- **Fundort** (#1716): „Aus Dokument ausfüllen“ sucht Angaben bevorzugt dort, wo sie auf dem Papier stehen – Datum und Nummern oben auf der ersten Seite, den Betrag unten auf der letzten, eine Auswahl auf der ersten Seite. Stehen zwei passende Werte im Brief, gewinnt der am üblichen Ort; Treffer in der Fußzeile oder unter „Erläuterungen“, „Hinweise“ oder Bedingungen zählen weniger. Eine Rangfolge, kein Filter: Ein Wert, der nur anderswo steht, wird weiter gefunden.

## Für Entwickler

- **Fundort für Pakete** (#1716): Feld-Eigenschaft `erkennung.fundort` (`kopf`, `ende`, `erste`, `ueberall`) für Pakete; ohne Angabe je Art der Erkennung. Lage aus dem Text (`shared/src/erkennung/fundort.ts`), nicht aus Rahmen.
