art: patch

## Sicherheit

- **Mail-Baustein `mailparser` aktualisiert**: Er bringt jetzt selbst das korrigierte `domutils` mit, das mehrere bekannte Schwachstellen bei präpariertem HTML hatte. Ablago ruft die betroffenen Funktionen nicht auf; das Update schließt die Meldungen trotzdem.
- **Eingebaute Bibliotheken werden mit geprüft** (#2459): Bibliotheken, die in einer anderen fest eingebaut sind, stehen jetzt in der Liste der Bestandteile am Release, und der wöchentliche Sicherheitsabgleich prüft sie mit.
