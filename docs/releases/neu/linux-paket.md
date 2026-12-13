art: minor

## Neu

- **Ablago unter Linux ohne Docker** (#1958): Für Debian 13 und Ubuntu 24.04 gibt es Ablago als Paket für `apt` (amd64 und arm64). Es bringt sein eigenes Node.js mit, richtet das PostgreSQL des Rechners ein und läuft als systemd-Dienst; die Dokumentwerkzeuge laufen wie im Image als eigener Benutzer ohne Netz. Updates kommen über ein signiertes Paketlager mit `apt upgrade`, der Befehl `ablago` entspricht `dms` im Container. Die Pakete hängen an jedem Release. Anleitung: Installationshandbuch, „Linux ohne Docker“.
