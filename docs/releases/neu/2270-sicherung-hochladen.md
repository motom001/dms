art: minor

## Neu

- **Sicherung im Browser hochladen** (#2270): Wer keinen Zugriff auf die Dateien des Servers hat – etwa bei einem Cloud-Anbieter ohne Shell und ohne Datei-Upload –, lädt die Sicherung jetzt beim Wiederherstellen einfach im Browser hoch: im Einrichtungsassistenten unter „Aus einer Sicherung wiederherstellen“ und unter Werkbank → Sicherung → Wiederherstellen. Erlaubt sind die heruntergeladene ZIP oder die Sicherungsdatei mit ihrer `.json` vom Ziel außer Haus. Ablago lädt sie in Teilen zu 8 MB hoch, damit sie auch durch einen Reverse Proxy kommt, macht nach einem Abbruch an der letzten Stelle weiter und prüft jedes Teil und am Ende die ganze Sicherung, bevor sie im Sicherungsordner liegt. Vorhandene Dateien überschreibt es nie.

## Behoben

- **Gelöschte Sicherung nicht mehr zum Wiederherstellen angeboten** (#2270): Nach dem Löschen einer Sicherung in Werkbank → Sicherung bot die Liste unter „Wiederherstellen“ sie weiter an, bis man „Sicherungsordner neu prüfen“ klickte. Jetzt lädt die Liste gleich neu.
