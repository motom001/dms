art: patch

## Behoben

- **Demo-Daten lassen sich wieder ganz entfernen** (#2339): Hatte das Paket Verträge inzwischen „Kündigen bis“ berechnet, endete das Entfernen mit einem internen Fehler. Berechnete Werte zählen jetzt nicht mehr als Änderung. Hast du selbst eine Demo-Mappe geändert, bleiben auch die Mappen, auf die sie verweist. Dasselbe gilt für Beispiel-Mappen aus Paketen.

## Für Entwickler

- **Paketbilder aus dem Demo-Satz** (motom001/dms-registry#328): Die Bilder im Paketkatalog zeigen die Personas der Demo-Daten statt eigener Beispiel-Mappen der Pakete. Der Einrichtungsassistent steht nicht mehr davor.
