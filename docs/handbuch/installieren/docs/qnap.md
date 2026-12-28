# QNAP-NAS (Container Station)

!!! info "Geprüft: Vorlage automatisch, Gerät noch nicht"
    Die Vorlage auf dieser Seite startet bei jeder Änderung probehalber auf den Rechnern von GitHub (Linux mit Docker, amd64). Von einem echten Gerät gibt es noch keine Meldung. Was das heißt, steht unter [Geprüfte Plattformen](plattformen.md).

So richtest du Ablago auf einem QNAP-NAS mit QTS 5 oder QuTS hero und **Container Station 3** ein, ohne Kommandozeile.

!!! tip "Am einfachsten: ein Container"
    Für den Anfang empfehlen wir **einen Container** aus dem Image `ghcr.io/motom001/dms-komplett:stabil` – ohne Projekt und Passwort, siehe [Ein Container: dms-komplett](komplett.md#in-der-oberflache-eines-nas) und [Ein oder zwei Container?](index.md#ein-oder-zwei-container). Das Projekt mit zwei Containern unten ist der Weg für Fortgeschrittene.

## 1. Container Station installieren

Im **App Center** die **Container Station** installieren und einmal öffnen. Dabei entsteht der freigegebene Ordner `Container`.

## 2. Ordner anlegen

In der **File Station** im Ordner `Container` einen Ordner `dms` anlegen. Darin vier Ordner: `postgres`, `files`, `geheim` und `sicherung`.

!!! tip "Eingangsordner für den Scanner"
    Leg auch einen fünften Ordner `eingang` daneben an. Die Vorlage bindet ihn ein, und manche NAS brechen beim Start ab, wenn ein eingebundener Ordner fehlt. Er wird zum [Eingangsordner](https://help.ablago.app/admin/aktuell/eingangsordner/): Jede Datei, die dein Scanner oder das NAS dort ablegt, wird neue Post. Gib ihn im NAS für den Scanner frei. Brauchst du keinen Scanner, bleibt er einfach leer.

## 3. Anwendung erstellen

1. **Container Station → Anwendungen → Erstellen**.
2. **Anwendungsname:** `dms`.
3. Den Inhalt der Vorlage [`deploy/qnap/docker-compose.yml`](https://github.com/motom001/dms/blob/main/deploy/qnap/docker-compose.yml) in das YAML-Feld einfügen.
4. **Ganz oben das Passwort eintragen:** In der Zeile `x-passwort:` ersetzt du `HIER-EIN-LANGES-PASSWORT-EINTRAGEN` durch ein langes Passwort aus Buchstaben und Zahlen.
5. Die Pfade `/share/Container/dms/…` passen zum Ordner aus Schritt 2. Liegt er woanders, passe sie an.
6. **Überprüfen** und **Erstellen**.

!!! warning "Passwort vor dem ersten Start ändern"
    Die Datenbank übernimmt das Passwort nur beim allerersten Start.

## 4. Einrichten

1. Im Browser `http://<NAS>:8080` öffnen.
2. Den **Einrichtungscode** zeigt **Container Station → Container → `dms-app-1` → Protokolle**. Er steht auch in der Datei `Container/dms/geheim/EINRICHTUNGSCODE`. In den ersten 5 Minuten nach dem Start fragt der Assistent nicht danach.
3. Die Datenbank fragt der Assistent nicht ab, sie ist schon angebunden.

--8<-- "assistent-weiter.md"

## Updates

**Container Station → Anwendungen → `dms`** → **Aktion → Neu erstellen**, dabei die Images neu ziehen. Die Daten bleiben in den Ordnern.

## Sicherung außer Haus

Die Sicherungen von Ablago (**Werkbank → Sicherung**) landen in `Container/dms/sicherung`. Mit **Hybrid Backup Sync** kopierst du den Ordner auf eine USB-Platte, ein zweites NAS oder in einen Cloudspeicher. Die Sicherungen sind verschlüsselt, ein Cloudspeicher sieht also nur unlesbare Dateien. Exporte sind nicht darin: Ein [Vollexport](https://help.ablago.app/admin/aktuell/export/) ist unverschlüsselt und liegt deshalb im eigenen [Export-Ordner](https://help.ablago.app/admin/aktuell/export/#export-ordner), nie bei den Sicherungen.

!!! info "Bilder folgen"
    Diese Anleitung ist noch ohne Bildschirmfotos. Weicht bei dir ein Menüpunkt ab, schreib es gern in ein [Issue](https://github.com/motom001/dms/issues).
