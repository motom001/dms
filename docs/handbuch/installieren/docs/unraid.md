# Unraid

!!! info "Geprüft: Vorlage automatisch, Gerät noch nicht"
    Die Vorlage auf dieser Seite wird bei jedem Release probehalber installiert (Linux mit Docker, amd64): einrichten, neu starten, anmelden, Dateien gehören 99:100. Von einem echten Gerät gibt es noch keine Meldung. Was das heißt, steht unter [Geprüfte Plattformen](plattformen.md).

So richtest du Ablago auf **Unraid 6.12 oder neuer** ein. Am einfachsten geht es mit der Vorlage **Ablago**: ein Container, die Datenbank ist eingebaut. Du brauchst kein Datenbank-Passwort und keinen Datenbank-Port.

## 1. Vorlage holen

Ablago steht in **Community Applications**: Öffne **Apps**, suche nach *Ablago* und wähle bei **Ablago** (ohne Zusatz „alt“) **Install**. Unraid öffnet dann gleich die Vorlage, weiter geht es bei Schritt 2 mit den Werten.

**Ohne Community Applications** holst du die Vorlage mit einem Befehl. Öffne oben rechts in Unraid das **Terminal** (Symbol `>_`) und füge diese Zeile ein:

```sh
wget -O /boot/config/plugins/dockerMan/templates-user/my-Ablago.xml https://raw.githubusercontent.com/motom001/dms-appstore/main/unraid/ablago.xml
```

Damit liegt die Vorlage bei deinen eigenen Vorlagen. Das Terminal kannst du danach schließen.

## 2. Container anlegen

1. Hast du die Vorlage mit dem Befehl geholt: **Docker → Add Container**, oben unter **Template** die Vorlage **Ablago** wählen.
2. Die Werte passen meist so, wie sie sind:
    - **Web-Oberfläche:** Port `8080`.
    - **Ordner:** `/mnt/user/appdata/ablago/files`, `…/geheim`, `…/sicherung` und `…/postgres` (die eingebaute Datenbank, nicht von Hand ändern).
    - Unter **Show more settings** (erweiterte Einstellungen): **PUID** `99` und **PGID** `100`. Damit gehören die Dateien wie bei Unraid üblich *nobody:users*, und du kommst über die Freigabe an die Sicherungen.
    - **ABLAGO_TRUST_PROXY** leer lassen. Nur wenn ein Reverse-Proxy direkt auf Unraid läuft (nicht als Container), fragt die Werkbank danach; dort bestätigst du ihn mit **Das ist mein Proxy**.
    - **Einrichtungscode** leer lassen: In den ersten 5 Minuten nach dem Start geht die Einrichtung ohne Code. Richte Ablago deshalb gleich nach dem Start ein.
3. **Apply**. Unraid lädt das Image und startet den Container; die Ordner legt es selbst an.

!!! tip "Optional: Eingangsordner für den Scanner"
    Soll dein Scanner Dateien direkt in Ablago legen ([Eingangsordner](https://help.ablago.app/admin/aktuell/eingangsordner/)), ergänze am Container mit **Add another Path, Port, Variable, Label or Device** einen Pfad: Container `/eingang`, Host `/mnt/user/appdata/ablago/eingang`. Gib den Ordner als SMB-Freigabe für den Scanner frei.

## 3. Einrichten

1. Im Browser `http://<Unraid>:8080` öffnen.
2. Der Assistent führt durch die Einrichtung. Die Datenbank fragt er nicht ab. Kommst du später als 5 Minuten nach dem Start, starte den Container neu, sonst fragt er nach dem Einrichtungscode aus dem Protokoll.

--8<-- "assistent-weiter.md"

## Umstieg von der alten Vorlage { #umstieg }

Bisher gab es zwei Vorlagen, **Ablago (alt, mit eigener Datenbank)** (`dms`) und **Ablago-Datenbank** (`dms-datenbank`), mit Ordnern unter `/mnt/user/appdata/dms/`. Sie sind veraltet. So ziehst du auf die neue Vorlage um, ohne etwas zu verlieren:

1. In der alten Installation unter **Werkbank → Sicherung** eine **Sicherung anlegen**. Halte das [Notfallblatt](https://help.ablago.app/admin/aktuell/verschluesselung/#notfallblatt) mit dem Schlüssel bereit, du brauchst es gleich.
2. Die Sicherungsdatei (`.dms-sicherung`, dazu die `.json` daneben) aus `/mnt/user/appdata/dms/sicherung` nach `/mnt/user/appdata/ablago/sicherung` kopieren, z. B. über die Freigabe `appdata`.
3. Die alten Container `dms` und `dms-datenbank` **stoppen**, aber noch nicht löschen.
4. Die neue Vorlage installieren wie oben unter [1.](#1-vorlage-holen) und [2.](#2-container-anlegen) beschrieben. Den Port `8080` gibt der gestoppte alte Container frei.
5. `http://<Unraid>:8080` öffnen und im Assistenten **Aus einer Sicherung wiederherstellen** wählen, die Sicherung auswählen und den Schlüssel vom Notfallblatt eingeben. Alles Weitere steht unter [Neues NAS, alte Sicherung](https://help.ablago.app/admin/aktuell/wiederherstellen/#neues-nas-alte-sicherung).
6. Anmelden und prüfen, ob alles da ist. Erst dann die alten Container `dms` und `dms-datenbank` entfernen (**Docker** → Symbol des Containers → **Remove**). Den Ordner `/mnt/user/appdata/dms` löschst du, wenn du sicher bist, dass du ihn nicht mehr brauchst.

Hast du Ablago bisher mit dem Compose Manager betrieben (Projekt `dms`), gehst du genauso vor: Sicherung anlegen, Projekt mit **Compose Down** stoppen, neue Vorlage installieren, Sicherung zurückholen.

## Mit eigener Datenbank (zwei Container) { #zwei-container }

Möchtest du PostgreSQL getrennt von Ablago betreiben, damit es Sicherheits-Updates unabhängig bekommt ([Ein oder zwei Container?](index.md#ein-oder-zwei-container)), nimm das Plugin **Docker Compose Manager**:

1. Unter **Apps** (Community Applications) nach *Docker Compose Manager* suchen und installieren.
2. **Docker → Compose → Add New Stack**, Name `dms`.
3. Beim Stack auf **Edit Stack → Compose File** und den Inhalt der Vorlage [`deploy/unraid/docker-compose.yml`](https://github.com/motom001/dms/blob/main/deploy/unraid/docker-compose.yml) einfügen.
4. **Passwort eintragen:** In der Zeile `x-passwort:` ersetzt du `HIER-EIN-LANGES-PASSWORT-EINTRAGEN` durch ein langes Passwort aus Buchstaben und Zahlen. Die Datenbank übernimmt es nur beim allerersten Start.
5. **Save Changes**, dann **Compose Up**. Die Ordner unter `/mnt/user/appdata/dms/` legt Unraid dabei selbst an; `eingang` ist dort schon als Eingangsordner eingebunden.
6. Im Browser `http://<Unraid>:8080` öffnen. Den **Einrichtungscode** zeigt das Protokoll des Containers `dms-app-1` (**Docker** → Symbol des Containers → **Logs**). Er steht auch in `appdata/dms/geheim/EINRICHTUNGSCODE`. In den ersten 5 Minuten nach dem Start fragt der Assistent nicht danach. Die Datenbank fragt der Assistent nicht ab.

## Updates und Sicherung

- **Updates:** Mit der Vorlage zeigt **Docker** ein verfügbares Update an; **Update** holt das neue Image. Mit dem Compose Manager: beim Stack **Update Stack** (bzw. *Compose Pull* und *Compose Up*).
- **Sicherung außer Haus:** Die Sicherungen von Ablago landen in `appdata/ablago/sicherung` (mit dem Compose Manager in `appdata/dms/sicherung`). Das Plugin *Appdata Backup* sichert `appdata` zusätzlich, aber erst eine Kopie an einem anderen Ort schützt vor dem Ausfall des Servers.

!!! info "Bilder folgen"
    Diese Anleitung ist noch ohne Bildschirmfotos. Weicht bei dir ein Menüpunkt ab, schreib es gern in ein [Issue](https://github.com/motom001/dms/issues).
