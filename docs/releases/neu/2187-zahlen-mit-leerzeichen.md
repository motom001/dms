art: patch

## Behoben

- **Zahlen mit Leerzeichen** (#2187): Ablago liest Leerzeichen jeder Breite als Tausendertrennung („12 345 km“). Hat die Texterkennung eine Zahl getrennt („93 63“), übernimmt Ablago die ganze Zahl, aber nur als „unsicher“ mit Hinweis – statt „93“ als sicher. Ein Kilometer- oder Zählerstand, der kleiner ist als ein früherer zum selben Fahrzeug, ist ebenfalls höchstens „unsicher“.
