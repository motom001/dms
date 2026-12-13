# Synology-NAS (Container Manager)

!!! info "Geprüft: Vorlage automatisch, Gerät noch nicht"
    Die Vorlage auf dieser Seite startet bei jeder Änderung probehalber auf den Rechnern von GitHub (Linux mit Docker, amd64). Von einem echten Gerät gibt es noch keine Meldung. Was das heißt, steht unter [Geprüfte Plattformen](plattformen.md).

So richtest du Ablago auf einem Synology-NAS mit DSM 7.2 oder neuer ein, ganz ohne Kommandozeile. Du brauchst ein Modell mit **Container Manager**, also die meisten Plus-Modelle mit Intel- oder AMD-Prozessor. Ob dein Modell dazu gehört, zeigt das Paket-Zentrum: Gibt es dort den Container Manager, passt es.

--8<-- "ausgeblendet-schritt.md"

!!! tip "Am einfachsten: ein Container"
    Für den Anfang empfehlen wir **einen Container** aus dem Image `ghcr.io/motom001/dms-komplett:stabil` – ohne Projekt und Passwort, siehe [Ein Container: dms-komplett](komplett.md#in-der-oberflache-eines-nas) und [Ein oder zwei Container?](index.md#ein-oder-zwei-container). Das Projekt mit zwei Containern unten ist der Weg für Fortgeschrittene.

## 1. Container Manager installieren

**Paket-Zentrum** öffnen, nach *Container Manager* suchen und **Installieren**. Dabei entsteht der freigegebene Ordner `docker`.

## 2. Ordner anlegen

In der **File Station** im Ordner `docker` einen Ordner `dms` anlegen. Darin vier Ordner:

```
docker/dms/postgres
docker/dms/files
docker/dms/geheim
docker/dms/sicherung
```

!!! tip "Sicherungen auf eine andere Platte"
    Hat dein NAS mehrere Speicherpools, lege `sicherung` besser auf einen anderen. Dann ändere in der Vorlage später nur diese eine Zeile, z. B. auf `/volume2/sicherung/dms`.

!!! tip "Eingangsordner für den Scanner"
    Leg auch einen fünften Ordner `eingang` daneben an. Die Vorlage bindet ihn ein, und manche NAS brechen beim Start ab, wenn ein eingebundener Ordner fehlt. Er wird zum [Eingangsordner](https://help.ablago.app/admin/aktuell/eingangsordner/): Jede Datei, die dein Scanner oder das NAS dort ablegt, wird neue Post. Gib ihn im NAS für den Scanner frei. Brauchst du keinen Scanner, bleibt er einfach leer.

## 3. Projekt anlegen

1. **Container Manager → Projekt → Erstellen**.
2. **Projektname:** `dms`. **Pfad:** den Ordner `docker/dms` wählen.
3. **Quelle:** *docker-compose.yml erstellen*.
4. Den Inhalt der Vorlage [`deploy/synology/docker-compose.yml`](https://github.com/motom001/dms/blob/main/deploy/synology/docker-compose.yml) einfügen. Auf GitHub kopierst du ihn mit dem Knopf *Copy raw file* oben rechts.
5. **Ganz oben das Passwort eintragen:** In der Zeile `x-passwort:` ersetzt du `HIER-EIN-LANGES-PASSWORT-EINTRAGEN` durch ein langes Passwort aus Buchstaben und Zahlen. Merken musst du es dir nicht, es bleibt in dieser Datei.
6. Steht dein Docker-Ordner nicht auf `volume1`, passe die Pfade `/volume1/docker/dms/…` an.
7. **Weiter** und **Fertig**. Den Hinweis auf *Web Station* kannst du überspringen. Das NAS lädt die Images und startet beide Container.

!!! warning "Passwort vor dem ersten Start ändern"
    Die Datenbank übernimmt das Passwort nur beim allerersten Start. Änderst du es später in der Vorlage, passt es nicht mehr zur Datenbank.

## 4. Einrichten

1. Im Browser `http://<NAS>:8080` öffnen, z. B. `http://192.168.1.20:8080`.
2. Aus dem Heimnetz geht die Einrichtung ohne Code. Nur wenn du Ablago von außerhalb aufrufst, fragt der Assistent nach dem **Einrichtungscode**. Er steht im **Container Manager → Container → `dms-app-1` → Protokoll** (eine auffällige Zeile *Einrichtungscode für Ablago*). Er steht auch in der Datei `docker/dms/geheim/EINRICHTUNGSCODE`, die du in der File Station öffnen kannst.
3. Die Datenbank fragt der Assistent nicht ab, sie ist schon angebunden.

--8<-- "assistent-weiter.md"

## Updates

**Container Manager → Projekt → `dms` → Aktion → Erstellen** (bzw. *Build*). Das lädt das neueste Image und startet Ablago neu. Die Daten bleiben in den Ordnern. Was sich geändert hat, steht unter **Werkbank → Systemzustand → Version und Updates**. Vorher kannst du den Wartungsmodus einschalten, siehe [Aktualisieren](https://help.ablago.app/admin/aktuell/aktualisieren/).

## Sicherung außer Haus

Ablago sichert sich selbst in den Ordner `sicherung` (**Werkbank → Sicherung**). Mit **Hyper Backup** kopierst du diesen Ordner zusätzlich auf eine USB-Platte, ein zweites NAS oder einen Cloudspeicher. Die Sicherungen sind verschlüsselt, ein Cloudspeicher sieht also nur unlesbare Dateien. Exporte sind nicht darin: Ein [Vollexport](https://help.ablago.app/admin/aktuell/export/) ist unverschlüsselt und liegt deshalb im eigenen [Export-Ordner](https://help.ablago.app/admin/aktuell/export/#export-ordner), nie bei den Sicherungen.

## Von unterwegs erreichbar

Erst **nach** der Einrichtung: In DSM unter **Systemsteuerung → Anmeldeportal → Erweitert → Reverse Proxy** einen Eintrag von `https://dms.<deine-domain>` auf `http://localhost:8080` anlegen. Ein Zertifikat gibt es unter **Sicherheit → Zertifikat**. In Ablago dann unter **Werkbank → E-Mail und Adresse** die öffentliche Adresse eintragen.

Der Reverse-Proxy von DSM läuft auf dem NAS selbst und erreicht Ablago über das Gateway des Docker-Netzes. Dem glaubt Ablago nicht von selbst; die Werkbank meldet dann „Ablago kann Heimnetz und Internet nicht unterscheiden“ und nennt die Adresse. Trage sie in der Vorlage unter `environment` ein, z. B. `ABLAGO_TRUST_PROXY: "172.18.0.1"`, und erstelle das Projekt neu. Anmelden geht auch vorher; erst danach sieht Ablago aber die echten Adressen der Geräte, etwa für den Anmeldeschutz. Hintergrund: [Hinter einem Reverse-Proxy](https://help.ablago.app/admin/aktuell/installation/#hinter-einem-reverse-proxy).

!!! info "Bilder folgen"
    Diese Anleitung ist noch ohne Bildschirmfotos. Die Menüpunkte entsprechen DSM 7.2. Weicht bei dir etwas ab, schreib es gern in ein [Issue](https://github.com/motom001/dms/issues).
