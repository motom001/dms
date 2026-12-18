art: patch

## Behoben

- **Suche ohne Fehler in der Browser-Konsole** (#2209): Suchst du oben nach einem Wort mit Ziffer, prüft Ablago wie bisher, ob es eine Archivnummer ist. Gibt es keine, steht dafür kein Fehler 404 mehr in der Browser-Konsole, sodass echte Fehler dort auffallen. Die API v1 antwortet weiter mit 404; mit `?ohneTreffer=leer` antwortet sie ohne Treffer leer.
