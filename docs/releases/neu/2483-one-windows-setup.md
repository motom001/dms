art: minor
tipp: keiner – betrifft nur die Installation unter Windows, in Ablago selbst ist nichts Neues zu sehen

## Beim Update beachten

- **Windows-Server: anderer Dateiname** (#2483): Die Datei `Ablago-Server-Setup` gibt es nicht mehr. Für ein Update lädst du `Ablago-Setup-<Version>.exe`; „Als Server für mehrere im Netz“ ist dort schon ausgewählt, Daten und Einstellungen bleiben. Eigene Skripte ohne Fenster brauchen zusätzlich `/ALLUSERS`. Ablago am eigenen PC aktualisiert sich weiter selbst.

## Geändert

- **Ein Setup für Windows statt zwei** (#2483): `Ablago-Setup-<Version>.exe` fragt auf der ersten Seite, ob Ablago nur für dich an diesem PC oder als Server für mehrere im Netz laufen soll. Nach Adminrechten fragt Windows erst, wenn du den Server wählst.
