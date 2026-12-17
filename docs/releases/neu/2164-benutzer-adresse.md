art: minor

## Neu

- **Adresse je Benutzer nur ins Internet** (#2164): Trägt eine Person in Mein Konto eine Adresse für ein Paket ein (etwa ihren Kalender), schickt Ablago nur dorthin und zu Adressen desselben Anbieters, nur über `https://` und nie ins Heimnetz. Jede Verbindung wird beim Aufbau geprüft. Einzelne Hosts im Heimnetz, etwa die eigene Nextcloud, gibt nur die Verwaltung frei (Werkbank → Pakete → Einstellungen). Im Protokoll des Pakets steht zu jedem Abruf der Host und die Benutzer-Id, nie die Adresse.
