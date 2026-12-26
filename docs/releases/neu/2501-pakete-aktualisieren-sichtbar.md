art: patch

## Verbessert

- **Pakete aktualisieren sagt, worauf es wartet** (#2501): Das Fenster zeigt die Sicherung mit Fortschritt, lässt sich schließen und abbrechen, und das Update läuft im Hintergrund weiter. Eine Zeile oben zeigt den Stand und führt zurück, auch bei einem einzelnen Paket.
- **Passwort vor dem Start** (#2501): Braucht ein Update eine Bestätigung, fragt Ablago danach, bevor Sicherung und Updates beginnen, nicht mehr mittendrin.

## Behoben

- **Pakete, die aufeinander warten** (#2501): Braucht ein Umbau erst die neue Version eines anderen Pakets, steht er als „kommt danach“ in der Liste, und Ablago führt am Ende dorthin.
- **Updates mit Umbau nach langer Sicherung** (#2501): Eine inzwischen abgelaufene Anmeldung lässt das Update nicht mehr scheitern, und ohne fertige Sicherung beginnt kein Umbau.
