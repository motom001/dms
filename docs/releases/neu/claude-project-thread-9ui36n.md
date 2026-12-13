art: minor

## Neu

- **Aus Datum ableiten mit mehreren Datumsfeldern** (#1730): Am Verweisfeld lassen sich unter „Ist es leer, dann aus“ weitere Datumsfelder wählen; es zählt das erste gefüllte. Beispiel Rechnung: Steuerjahr aus *Bezahlt am*, solange das leer ist aus dem Rechnungsdatum. Wird *Bezahlt am* später gefüllt und liegt in einem anderen Jahr, schlägt Ablago das neue Steuerjahr vor – überschrieben wird nur ein Wert, den Ablago selbst vorgeschlagen hat (oder der genau aus dem bisherigen Datum folgt), nie von Hand Gewähltes. In Paketen: `ausDatum: { datumFeld: [bezahlt_am, datum], zielFeld: jahr }`; ein einzelnes Feld geht weiter wie bisher.
