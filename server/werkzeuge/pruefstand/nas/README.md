# Prüfstand auf dem eigenen NAS – mit und ohne KI-Dienst

Misst die Erkennung über den Demo-Satz (dms-grundlagen/demodaten) auf dem eigenen Rechner oder NAS: einmal Ablago allein,
einmal mit dem KI-Assistenten als zweiter Stufe (z. B. Claude über die API). Jeder Lauf bekommt eine frische Ablago, die
nur den Demo-Satz kennt – an den KI-Dienst gehen nur erfundene Demo-Briefe.

Braucht Docker mit Compose und Internet (Image, Satz, Pakete, KI-Dienst). Kein Port nach außen.

## Einmal einrichten

```sh
mkdir -p ~/ablago-pruefstand && cd ~/ablago-pruefstand
for f in docker-compose.yml lauf.sh start.sh ki.env.beispiel; do
  curl -fsSLO "https://raw.githubusercontent.com/motom001/dms/main/server/werkzeuge/pruefstand/nas/$f"
done
chmod +x start.sh
cp ki.env.beispiel ki.env    # Schlüssel und Modell eintragen; Werte ohne Anführungszeichen
```

## Starten

```sh
HOECHSTENS=50 ./start.sh     # Probe: die ersten 50 Briefe, ohne KI und mit KI
./start.sh                   # alle Briefe
```

| Variable | Bedeutung | Vorgabe |
|---|---|---|
| `HOECHSTENS` | nur die ersten n Briefe je Lauf | alle |
| `LAEUFE` | welche Läufe, durch Leerzeichen getrennt | `messen messen-claude` |
| `ABLAGO_IMAGE` | Stand von Ablago, z. B. `…:main` für den neuesten Merge | `ghcr.io/motom001/dms-komplett:latest` |
| `DMS_REF`, `SATZ_REF` | Stand von Werkzeug und Demo-Satz | `main` |
| `PRUEFSTAND_ARGS` | weitere Schalter, z. B. `--text-sekunden 300` für ein langsames NAS | – |

Namen der Läufe: `messen` (ohne KI), `lernen` (ordnet nach jedem Brief richtig zu), Teil `-claude` = KI-Assistent aus
`ki.env`, Teil `-ki` = „KI lokal – Ähnlichkeit“. Beispiel: `LAEUFE="lernen lernen-claude" ./start.sh`.
Der KI-Assistent kommt immer in der neuesten Version aus dem Katalog; der Bericht nennt die Versionen.

## Ohne Konsole (NAS-Oberfläche)

Für Synology Container Manager, Portainer und andere Oberflächen mit Compose reicht eine einzige Datei:
[`docker-compose.oberflaeche.yml`](https://raw.githubusercontent.com/motom001/dms/main/server/werkzeuge/pruefstand/nas/docker-compose.oberflaeche.yml)
(im Browser öffnen, alles kopieren). Der Container „pruefstand“ holt Werkzeug und Satz selbst, misst erst ohne, dann
mit KI und schreibt am Ende den Bericht ins Protokoll.

1. **Synology:** Container Manager → Projekt → Erstellen, Ordner wählen (z. B. `docker/ablago-pruefstand`), „docker-
   compose.yml erstellen“ und den Inhalt einfügen. **Portainer:** Stacks → Add stack → Web editor, Inhalt einfügen.
2. Oben unter `pruefstand` → `environment` eintragen: `HOECHSTENS` (leer = alle), `KI_MODELL`, `KI_SCHLUESSEL`,
   `KI_BUDGET` und was sonst gewünscht ist (Bedeutung wie in `ki.env.beispiel`). Die Werte in Anführungszeichen lassen.
3. Erstellen bzw. Deploy. Fortschritt und Bericht: Protokoll des Containers `ablago-pruefstand-pruefstand-1`. Die
   Dateien liegen im Unterordner `ergebnis` des Projektordners (bei Portainer nur im Protokoll, außer man trägt bei
   `./ergebnis` einen festen Pfad ein).
4. Danach das Projekt stoppen. **Für jeden neuen Lauf** das Projekt bereinigen (Synology: Aktion → Bereinigen) bzw.
   den Stack löschen und neu anlegen: Nur so sind beide Ablago wieder leer. Ein bloßer Neustart scheitert mit Absicht.

Die Datei enthält danach den Schlüssel: nicht weitergeben und nirgends hochladen. Die beiden Ablago haben keinen Port
nach außen und laufen deshalb ohne Einrichtungscode.

## Ergebnis

`ergebnis/<Datum>/bericht.md` – Kennzahlen je Lauf nebeneinander, Abschnitt „KI-Dienst“ mit Modell, Aufrufen, Token
und geschätzten Kosten, Vergleich mit dem letzten Bericht in `ergebnis/berichte/`. Daneben je Lauf das JSON (alles je
Brief) und die Protokolle. Der Schlüssel steht in keiner dieser Dateien.

## Kosten im Blick

- **Hartes Budget** `KI_BUDGET` (US-Dollar, Vorgabe 5): Ablago zählt die Token jedes Aufrufs; ist das Budget erreicht,
  pausiert Ablago den Dienst und der Prüfstand bricht den Lauf ab. Alle 10 Briefe steht der Stand im Protokoll.
- Zusätzlich in der Claude Console ein Ausgabenlimit setzen.
- Grob je Brief (eigene Messung mit Attrappe, Dezember 2026): 2 Aufrufe für „Wohin gehört das?“ und etwa 6 für
  „Aus Dokument ausfüllen“, zusammen rund 30 000 Token hinein. Voller Lauf (582 Briefe) etwa: Haiku 5.5 3–5 USD,
  Sonnet 5.5 60–80 USD, Opus 5.5 120–160 USD. Mit `KI_AUSFUELLEN=nein` (nur Mappentyp) etwa ein Viertel davon.
