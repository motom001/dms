# Prüfstand auf dem eigenen Rechner oder NAS – mit und ohne KI-Assistent (#1698)

Misst die Erkennung über den Demo-Satz (dms-grundlagen/demodaten) auf dem eigenen Rechner oder NAS: einmal Ablago allein,
einmal mit dem KI-Assistenten als zweiter Stufe – Claude über die API oder ein Sprachmodell in Ollama (im eigenen
Container oder irgendwo im Heimnetz). Jeder Lauf bekommt eine frische Ablago, die nur den Demo-Satz kennt – an den
KI-Dienst gehen nur erfundene Demo-Briefe. Einen anderen Satz lehnt der Prüfstand mit KI ab: Er nimmt nur den Ordner
`demodaten` aus einem Klon von `motom001/dms-grundlagen`.

Der Prüfstand in GitHub Actions erreicht kein Ollama im Heimnetz, und ein API-Schlüssel gehört nicht als Geheimnis ins
Repository. Deshalb läuft der Vergleich mit KI hier, bei dem, der testet: Er weiß, wann womit gemessen wurde.

Braucht Docker mit Compose und Internet (Image, Satz, Pakete, KI-Dienst). Kein Port nach außen.

## Einmal einrichten

```sh
mkdir -p ~/ablago-pruefstand && cd ~/ablago-pruefstand
for f in docker-compose.yml lauf.sh start.sh ki.env.beispiel; do
  curl -fsSLO "https://raw.githubusercontent.com/motom001/dms/main/server/werkzeuge/pruefstand/nas/$f"
done
chmod +x start.sh
cp ki.env.beispiel ki.env    # Modell und Budget eintragen, Schlüssel leer lassen; Werte ohne Anführungszeichen
```

## Starten

Ein Befehl misst beide Läufe – `messen` (ohne KI) und `ki-assistent` – und schreibt den Bericht.

**Mit Claude:** Den Schlüssel nur beim Aufruf mitgeben. So steht er in keiner Datei und nicht in der Shell-Historie;
im Bericht und in den Protokollen steht er ohnehin nie. Ablago bekommt ihn für die Dauer des Laufs in die
Einstellungen des Pakets; `start.sh` löscht diese Ablago danach samt ihren Daten.

```sh
read -rs KI_SCHLUESSEL && export KI_SCHLUESSEL   # Schlüssel einfügen, Enter (nichts wird angezeigt)
HOECHSTENS=50 ./start.sh     # Probe: die ersten 50 Briefe, ohne KI und mit KI
./start.sh                   # alle Briefe
unset KI_SCHLUESSEL
```

**Mit Ollama im eigenen Container:** keine `ki.env` nötig, kein Schlüssel, keine Kosten. Das Modell wird beim ersten
Mal geladen und bleibt in `./ollama`.

```sh
OLLAMA_MODELL=granite4.1:3b HOECHSTENS=50 ./start.sh
```

**Mit Ollama im Heimnetz** (eigener Rechner mit Grafikkarte): in `ki.env` `KI_ANBIETER=openai`,
`KI_DIENST=http://<rechner>:11434/v1`, `KI_MODELL=<modell>` und `KI_KOSTENLOS=ja`, dann `./start.sh`.

**Bestimmte Version und lokaler Satz:**

```sh
ABLAGO_VERSION=0.354.0 SATZ=~/src/dms-grundlagen ./start.sh
```

| Variable | Bedeutung | Vorgabe |
|---|---|---|
| `HOECHSTENS` | nur die ersten n Briefe je Lauf | alle |
| `LAEUFE` | welche Läufe, durch Leerzeichen getrennt | `messen ki-assistent` |
| `ABLAGO_VERSION` | Ablago in dieser Version (Image `dms-komplett:<Version>`) | – |
| `ABLAGO_IMAGE` | Stand von Ablago, z. B. `…:main` für den neuesten Merge | `ghcr.io/motom001/dms-komplett:latest` |
| `SATZ` | lokaler Klon von dms-grundlagen (Wurzel mit `.git`), nur lesend eingebunden | frisch von GitHub |
| `OLLAMA_MODELL` | KI-Assistent mit Ollama im eigenen Container, z. B. `granite4.1:3b` | – |
| `KI_SCHLUESSEL` | API-Schlüssel aus der Umgebung des Aufrufs (geht `ki.env` vor) | – |
| `DMS_REF`, `SATZ_REF` | Stand von Werkzeug und Demo-Satz (ohne `SATZ`) | `main` |
| `PRUEFSTAND_ARGS` | weitere Schalter, z. B. `--text-sekunden 300` für ein langsames NAS | – |

Namen der Läufe: `messen` (ohne KI), `lernen` (ordnet nach jedem Brief richtig zu), `ki-assistent` bzw. Teil
`-ki-assistent` = KI-Assistent aus `ki.env` oder Ollama (früher `-claude`, das geht weiter), Teil `-ki` = „KI lokal –
Ähnlichkeit“. Beispiel: `LAEUFE="lernen lernen-ki-assistent" ./start.sh`.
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

`ergebnis/<Datum>/bericht.md` – Kennzahlen je Lauf nebeneinander mit Zeit je Dokument (Mittel und 90 %), Abschnitt
„KI-Dienst“ mit Anbieter, Modell, Dienst, Aufrufen (auch je Dokument), Token, geschätzten Kosten und den Antworten, die
die Prüfung des Kerns verworfen hat, Abschnitt „Mit und ohne KI-Assistent“ (beide Läufe derselben Version über dieselben
Dokumente, Unterschied in Punkten) und der Vergleich mit dem letzten Bericht in `ergebnis/berichte/`. Daneben je Lauf
das JSON (alles je Brief) und die Protokolle.

**Weitergeben:** `bericht.md` und die JSON-Dateien enthalten keinen Schlüssel und keine Adresse aus dem Heimnetz: Der
Dienst steht nur als Hostname da, eine IP aus dem eigenen Netz als „eigenes Netz“, mit `KI_DIENST_ZEIGEN=nein` nur
„ausgeblendet“. Die Protokolle (`*.log`) sind zum Nachsehen gedacht, nicht zum Weitergeben.

## Kosten im Blick

- **Hartes Budget** `KI_BUDGET` (US-Dollar, Vorgabe 5): Ablago zählt die Token jedes Aufrufs; ist das Budget erreicht,
  pausiert Ablago den Dienst und der Prüfstand bricht den Lauf ab. Alle 10 Briefe steht der Stand im Protokoll.
- Zusätzlich in der Claude Console ein Ausgabenlimit setzen.
- Grob je Brief (eigene Messung mit Attrappe, Dezember 2026): 2 Aufrufe für „Wohin gehört das?“ und etwa 6 für
  „Aus Dokument ausfüllen“, zusammen rund 30 000 Token hinein. Voller Lauf (582 Briefe) etwa: Haiku 5.5 3–5 USD,
  Sonnet 5.5 60–80 USD, Opus 5.5 120–160 USD. Mit `KI_AUSFUELLEN=nein` (nur Mappentyp) etwa ein Viertel davon.
