art: minor

## Verbessert

- **Einrichtungscode nur noch von außerhalb des Heimnetzes** (#1965): Wer Ablago zu Hause einrichtet, muss den Code nicht mehr im Protokoll des Containers suchen – der Assistent überspringt den Schritt. Von außerhalb (Port-Freigabe, Reverse-Proxy ohne passendes `ABLAGO_TRUST_PROXY`) bleibt der Code Pflicht; er steht weiter im Protokoll und in `geheim/EINRICHTUNGSCODE`. Wer sein Netz mit anderen teilt, verlangt ihn mit `ABLAGO_EINRICHTUNGSCODE=immer` wie bisher auch im Heimnetz.
