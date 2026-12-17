art: minor

## Neu

- **Einrichtung ohne Suchen im Protokoll** (#1593): In den ersten 5 Minuten nach jedem Start geht die Einrichtung auch von außerhalb des Heimnetzes ohne Einrichtungscode. Wer später kommt, startet den Container neu. Einstellbar mit `ABLAGO_EINRICHTUNGSFENSTER` (Minuten, `0` = aus), mit `ABLAGO_EINRICHTUNGSCODE=immer` ist es aus. Einen eigenen Code legst du mit `ABLAGO_EINRICHTUNGSCODE` fest (mindestens 12 Buchstaben und Ziffern) oder legst ihn vorab in die Datei `EINRICHTUNGSCODE`, etwa als Hoster. Außerdem nennt das Protokoll einen Link zum Weitergeben, `<Adresse von Ablago>/#einrichtungscode=…`. Wer ihn öffnet, überspringt den Schritt Einrichtungscode; der Code steht hinter dem `#` und kommt so in kein Server- oder Proxy-Protokoll.
