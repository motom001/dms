art: patch

## Verbessert

- **Schritt „Pakete“ ohne großen Download** (#2022): Um die Pakete in der Einrichtung nach „Was Ablago darf“ einzuordnen, liest Ablago die nötigen Angaben jetzt aus dem signierten Katalog, statt jedes Paket mit Code herunterzuladen (bisher über 100 MB). Der Schritt erscheint so auch mit langsamem Internet in wenigen Sekunden. Beim Installieren prüft Ablago weiter das echte Paket; weicht es von den Angaben im Katalog ab, bricht die Installation mit einer Meldung ab. Kataloge ohne diese Angaben funktionieren wie bisher.
