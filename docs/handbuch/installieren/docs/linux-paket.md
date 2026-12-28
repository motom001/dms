# Linux ohne Docker

!!! info "Geprüft: automatisch bei jeder Änderung"
    Das Paket prüfen die Rechner von GitHub auf frisch installierten Systemen mit **Debian 13** und **Ubuntu 24.04**, je auf amd64 und arm64: installieren, im Browser einrichten, aktualisieren, entfernen. Von einem bestimmten Gerät gibt es noch keine Meldung, siehe [Geprüfte Plattformen](plattformen.md).

Auf einem Rechner mit **Debian 13** oder **Ubuntu 24.04** (oder neuer) installierst du Ablago wie jedes andere Programm mit `apt` – ohne Docker. Ablago läuft dann als Dienst des Systems, startet mit dem Rechner und bekommt Updates mit `apt upgrade`. Die Datenbank ist das PostgreSQL deines Systems; das Paket richtet sie selbst ein.

**Du brauchst:** einen Rechner mit Intel/AMD (amd64) oder ARM (arm64, z. B. Raspberry Pi 4/5 mit 64-Bit-System), 2 GB Arbeitsspeicher, etwa 1 GB für Ablago und PostgreSQL, dazu Platz für deine Dokumente und Sicherungen. Wie du Linux auf einen Rechner bekommst, steht unter [PC oder Mini-PC mit Linux](linux.md#1-linux-installieren).

!!! tip "Docker oder ohne Docker?"
    Ohne Docker ist es auf einem eigenen Linux-Rechner der kürzeste Weg. Auf einem NAS, mit umbrelOS/ZimaOS oder wenn auf dem Rechner ohnehin Docker läuft, bleibt der Weg mit Container der richtige ([Was hast du?](index.md)).

## 1. Paketlager eintragen

Das Paketlager von Ablago ist signiert: `apt` nimmt nur Pakete an, die mit dem Schlüssel von Ablago unterschrieben sind. Kopiere die Zeilen und warte, bis die Eingabezeile wieder erscheint:

```sh
sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
```

`stabil` bekommt dieselbe Version wie das Image `:stabil`. Willst du jedes Release sofort, nimm stattdessen `ablago-aktuell.sources`.

## 2. Ablago installieren

```sh
sudo apt update
sudo apt install ablago
```

Das dauert ein, zwei Minuten. Dabei geschieht:

- PostgreSQL kommt mit, falls es noch nicht installiert ist. Das Paket legt darin die Datenbank `ablago` an, mit einem eigenen Benutzer ohne Verwaltungsrechte und einem zufälligen Passwort, das nur Ablago kennt.
- Ablago bekommt einen eigenen Benutzer `ablago` und seine Ordner unter `/var/lib/ablago` (`files`, `geheim`, `sicherung`, `export`).
- Die Dokumentwerkzeuge (Vorschaubilder, PDFs verkleinern) laufen als eigener Benutzer `ablago-werkzeug`, getrennt von Ablago und ohne Netz – wie im Image.
- Die Dienste `ablago` und `ablago-werkzeuge` starten, auch nach jedem Neustart des Rechners.

## 3. Einrichten im Browser

Öffne `http://<Rechner>:8080`, also z. B. `http://192.168.1.20:8080`. In den ersten 5 Minuten nach dem Start geht die Einrichtung ohne Code; danach fragt der Assistent nach dem **Einrichtungscode**. Den zeigt:

```sh
sudo cat /var/lib/ablago/geheim/EINRICHTUNGSCODE
```

Der Assistent beginnt gleich beim Konto, denn die Datenbank ist schon angebunden. Alles Weitere steht im Administratorhandbuch unter [Der Einrichtungsassistent](https://help.ablago.app/admin/aktuell/installation/#der-einrichtungsassistent).

## Aktualisieren

Lege zuerst eine Sicherung an: **Werkbank → Sicherung → Jetzt sichern.** Sie ist dein Rückweg, falls nach dem Update etwas nicht stimmt. Danach kommt die neue Version mit den übrigen Updates des Systems:

```sh
sudo apt update && sudo apt upgrade
```

Ablago startet danach mit der neuen Version neu. Deine Daten und deine Einstellungen in `/etc/ablago/ablago.env` bleiben. Wie du mit der Sicherung zurückkommst, steht unter [Zurück auf die vorige Version](https://help.ablago.app/admin/aktuell/aktualisieren/#zurueck).

Mit `unattended-upgrades` geht das Aktualisieren auch von selbst. Nimm das nur, wenn Ablago nach [Zeitplan](https://help.ablago.app/admin/aktuell/sicherung/) jeden Tag sichert, denn vor einem solchen Update fragt niemand nach. Dazu trägst du in `/etc/apt/apt.conf.d/50unattended-upgrades` unter `Unattended-Upgrade::Origins-Pattern` die Zeile `"origin=Ablago";` ein.

## Einstellungen

Eigene Einstellungen gehören in `/etc/ablago/ablago.env`, danach `sudo systemctl restart ablago`. Die Datei nennt die häufigsten:

| Einstellung | Wozu |
| --- | --- |
| `PORT=8080` | anderer Port der Weboberfläche |
| `ABLAGO_HOST=127.0.0.1` | nur auf diesem Rechner erreichbar, z. B. hinter einem Reverse-Proxy wie Caddy |
| `ABLAGO_EINGANG=/srv/scan` | [Eingangsordner](https://help.ablago.app/admin/aktuell/eingangsordner/) für Scanner und NAS; der Ordner muss dem Benutzer `ablago` gehören: `sudo install -d -o ablago -g ablago /srv/scan` |

Alle übrigen Variablen stehen im Administratorhandbuch unter [Einstellungen](https://help.ablago.app/admin/aktuell/installation/#einstellungen). Was dort über die Compose-Datei steht, gilt hier für `ablago.env`.

**Eigene Datenbank:** Soll Ablago ein PostgreSQL auf einem anderen Rechner nutzen, installiere ohne das lokale: `sudo apt install --no-install-recommends ablago`. Der Assistent fragt dann nach der Datenbank. Kommt PostgreSQL später auf den Rechner, richtet das Paket es für Ablago ein, solange Ablago noch keine Datenbank hat.

## Befehle

| Befehl | Wozu |
| --- | --- |
| `sudo ablago status` | Version, Datenbank, Benutzer und Grenzen der Dokumentwerkzeuge |
| `sudo ablago benutzer` | alle Konten |
| `sudo ablago passwort <E-Mail>` | Passwort neu setzen, wenn niemand mehr hineinkommt |
| `sudo ablago hilfe` | alle Befehle (dieselben wie `dms` im Container, siehe [Konsole](https://help.ablago.app/admin/aktuell/konsole/)) |
| `systemctl status ablago` | läuft der Dienst? |
| `journalctl -u ablago -f` | Protokoll von Ablago live mitlesen |

## Sicherung

Die Sicherungen landen in `/var/lib/ablago/sicherung`. Kopiere den Ordner regelmäßig auf eine andere Platte, ein NAS oder in einen Cloudspeicher; sie sind verschlüsselt. Den Schlüssel in `/var/lib/ablago/geheim` bewahrst du getrennt davon auf. Mehr unter [Sicherung](https://help.ablago.app/admin/aktuell/sicherung/).

## Entfernen

```sh
sudo apt remove ablago     # Programm weg, Daten und Einstellungen bleiben
sudo apt purge ablago      # zusätzlich /etc/ablago
```

Deine Ablage bleibt in beiden Fällen erhalten: die Ordner unter `/var/lib/ablago` und die Datenbank `ablago`. Installierst du Ablago wieder, ist alles wie vorher da. Willst du wirklich alles löschen, erst eine Sicherung beiseitelegen, dann:

```sh
sudo runuser -u postgres -- dropdb ablago
sudo runuser -u postgres -- dropuser ablago
sudo rm -rf /var/lib/ablago
```

## Ohne Paketlager

Jedes [Release](https://github.com/motom001/dms/releases) hat die Pakete auch als Datei (`ablago_<version>_amd64.deb`, `…_arm64.deb`, mit Prüfsummen in `SHA256SUMS-linux`). Herunterladen und mit `sudo apt install ./ablago_<version>_amd64.deb` installieren. Updates kommen dann aber nicht von selbst.

## Wenn etwas nicht klappt

- **Seite lädt nicht:** `systemctl status ablago` und `journalctl -u ablago -n 50`. Läuft eine Firewall (`ufw`), den Port freigeben: `sudo ufw allow 8080/tcp`.
- **Assistent fragt nach der Datenbank, obwohl PostgreSQL installiert ist:** `sudo ablago datenbank-einrichten`, danach `sudo systemctl restart ablago`.
- **Hinweis auf eine ältere PostgreSQL-Version:** Ubuntu 24.04 bringt PostgreSQL 16 mit. Ablago läuft damit, geprüft wird aber mit neueren Versionen. Umziehen geht später über Sicherung und Wiederherstellung, siehe [Wachsen und umziehen](https://help.ablago.app/admin/aktuell/wachsen/).
