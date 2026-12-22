art: minor

## Neu

- **Lasttest mit drei neuen Durchgängen** (#2319): Der Lasttest misst jetzt auch Programme mit API-Schlüssel, die Ähnlichkeitssuche und die Erkennung neuer Post, während andere arbeiten. Die bisherigen Zeilen bleiben vergleichbar.
- **Protokoll nach Sicherheit filtern** (#2317): Anmeldung, Sperren, Rechte und Verwaltungsmodus tragen das Etikett „Sicherheit“ und lassen sich allein anzeigen.

## Verbessert

- **Lasttest im Hintergrund verfolgen** (#2320): Der Titel des Tabs zeigt Stufe und Restdauer, am Ende gibt es auf Wunsch eine Benachrichtigung. Jeder Durchgang nennt sein Ziel und ob es erreicht ist.
- **Lange Datenbankzugriffe übersichtlicher** (#2316): Datenbank und Anfragen lassen sich trennen, jede Zeile nennt Adresse und ob eine Person oder ein API-Schlüssel anfragte. Unter Last fasst das Protokoll viel stärker zusammen.
- **Modul im Protokoll schneller finden** (#2318): Module mit Einträgen stehen oben, die übrigen in einer eigenen Gruppe, und das Feld hat eine Suche.
- **Verwaltungsmodus warnt nur noch bei Auffälligem** (#2317): Beginn und Ende sind eine Information; eine Warnung gibt es bei einer neuen IP-Adresse und nach Fehlversuchen.
- **Speichern unter Volllast schneller** (#2321): Ablago bearbeitet nur so viele Anfragen zugleich, wie die Datenbank schafft; Angemeldete sind zuerst an der Reihe.

## Behoben

- **Überlastschutz traf Angemeldete** (#2321): Eine Flut von Anfragen ohne Anmeldung nimmt angemeldeten Personen keinen Platz mehr weg.
- **Neue Post bremste große Ablagen** (#2319): Beim Erkennen einer Nachricht verglich Ablago sie aufwendig mit dem ganzen Bestand. Mit 200.000 Mappen standen andere Anfragen dadurch sekundenlang still, jetzt nur noch Sekundenbruchteile.
