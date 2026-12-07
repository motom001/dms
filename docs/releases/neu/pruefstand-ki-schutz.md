art: keine

## Werkzeuge

- **Prüfstand mit KI-Dienst:** `--ki` richtet den KI-Assistenten nur noch in einem Ablago ein, das der Prüfstand selbst frisch aufgesetzt hat (sonst `--ki-bestehend` nötig). Für lokale Dienste ohne Kosten gibt es `KI_KOSTENLOS`.
- **Prüfstand ohne Konsole:** `server/werkzeuge/pruefstand/nas/docker-compose.oberflaeche.yml` startet beide Läufe samt Bericht aus der NAS-Oberfläche (Synology Container Manager, Portainer), alle Einstellungen in dieser einen Datei.
