# Linux without Docker {#linux-ohne-docker}

!!! info "Tested: automatically with every change"
    GitHub's machines test the package on freshly installed **Debian 13** and **Ubuntu 24.04**, each on amd64 and arm64: install, set up in the browser, update, remove. There is no report from a particular device yet, see [Tested platforms](plattformen.md).

On a computer with **Debian 13** or **Ubuntu 24.04** (or newer) you install Ablago like any other program with `apt` – without Docker. Ablago then runs as a system service, starts with the computer and gets updates with `apt upgrade`. The database is your system's PostgreSQL; the package sets it up by itself.

**You need:** a computer with Intel/AMD (amd64) or ARM (arm64, e.g. Raspberry Pi 4/5 with a 64-bit system), 2 GB of memory, about 1 GB for Ablago and PostgreSQL, plus space for your documents and backups. How to get Linux onto a computer is described under [PC or mini PC with Linux](linux.md#1-linux-installieren).

!!! tip "Docker or without Docker?"
    On your own Linux computer, without Docker is the shortest way. On a NAS, with umbrelOS/ZimaOS or if Docker already runs on the computer, the container route stays the right one ([What do you have?](index.md)).

## 1. Add the package repository {#1-paketlager-eintragen}

Ablago's package repository is signed: `apt` only accepts packages signed with Ablago's key. Copy the lines and wait until the prompt appears again:

```sh
sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
```

`stabil` gets the same version as the image `:stabil`. If you want every release right away, take `ablago-aktuell.sources` instead.

## 2. Install Ablago {#2-ablago-installieren}

```sh
sudo apt update
sudo apt install ablago
```

This takes a minute or two. Meanwhile:

- PostgreSQL comes along if it isn't installed yet. The package creates the database `ablago` in it, with its own user without admin rights and a random password only Ablago knows.
- Ablago gets its own user `ablago` and its folders under `/var/lib/ablago` (`files`, `geheim`, `sicherung`, `export`).
- The document tools (preview images, shrinking PDFs) run as their own user `ablago-werkzeug`, separate from Ablago and without network – as in the image.
- The services `ablago` and `ablago-werkzeuge` start, also after every restart of the computer.

## 3. Set up in the browser {#3-einrichten-im-browser}

Open `http://<computer>:8080`, e.g. `http://192.168.1.20:8080`. In the first 5 minutes after the start the setup works without a code; after that the wizard asks for the **setup code**. It is shown by:

```sh
sudo cat /var/lib/ablago/geheim/EINRICHTUNGSCODE
```

The wizard starts right at the account, because the database is already connected. Everything else is in the administrator manual under [The setup wizard](https://help.ablago.app/admin/aktuell/en/installation/#der-einrichtungsassistent).

## Updating {#aktualisieren}

Create a backup first: **Workbench → Backup → Back up now.** It is your way back if something isn't right after the update. Then the new version comes with the other system updates:

```sh
sudo apt update && sudo apt upgrade
```

Ablago then restarts with the new version. Your data and your settings in `/etc/ablago/ablago.env` stay. How to get back with the backup is described under [Going back to the previous version](https://help.ablago.app/admin/aktuell/en/aktualisieren/#zurueck).

With `unattended-upgrades`, updating also happens by itself. Use it only if Ablago backs up every day on a [schedule](https://help.ablago.app/admin/aktuell/en/sicherung/), because nobody asks before such an update. Add the line `"origin=Ablago";` under `Unattended-Upgrade::Origins-Pattern` in `/etc/apt/apt.conf.d/50unattended-upgrades`.

## Settings {#einstellungen}

Your own settings go into `/etc/ablago/ablago.env`, then `sudo systemctl restart ablago`. The file lists the most common ones:

| Setting | What for |
| --- | --- |
| `PORT=8080` | another port for the web interface |
| `ABLAGO_HOST=127.0.0.1` | only reachable on this computer, e.g. behind a reverse proxy such as Caddy |
| `ABLAGO_EINGANG=/srv/scan` | [inbox folder](https://help.ablago.app/admin/aktuell/en/eingangsordner/) for scanners and NAS; the folder must belong to the user `ablago`: `sudo install -d -o ablago -g ablago /srv/scan` |

All other variables are in the administrator manual under [Settings](https://help.ablago.app/admin/aktuell/en/installation/#einstellungen). What it says about the compose file applies to `ablago.env` here.

**Your own database:** If Ablago should use PostgreSQL on another computer, install without the local one: `sudo apt install --no-install-recommends ablago`. The wizard then asks for the database. If PostgreSQL comes to the computer later, the package sets it up for Ablago as long as Ablago has no database yet.

## Commands {#befehle}

| Command | What for |
| --- | --- |
| `sudo ablago status` | version, database, user and limits of the document tools |
| `sudo ablago benutzer` | all accounts |
| `sudo ablago passwort <email>` | set a new password when nobody can get in any more |
| `sudo ablago hilfe` | all commands (the same as `dms` in the container, see [Console](https://help.ablago.app/admin/aktuell/en/konsole/)) |
| `systemctl status ablago` | is the service running? |
| `journalctl -u ablago -f` | follow Ablago's log live |

## Backup {#sicherung}

Backups go to `/var/lib/ablago/sicherung`. Copy the folder regularly to another disk, a NAS or cloud storage; they are encrypted. Keep the key in `/var/lib/ablago/geheim` separate from them. More under [Backup](https://help.ablago.app/admin/aktuell/en/sicherung/).

## Removing {#entfernen}

```sh
sudo apt remove ablago     # program gone, data and settings stay
sudo apt purge ablago      # also /etc/ablago
```

Your archive stays in both cases: the folders under `/var/lib/ablago` and the database `ablago`. If you install Ablago again, everything is there as before. If you really want to delete everything, put a backup aside first, then:

```sh
sudo runuser -u postgres -- dropdb ablago
sudo runuser -u postgres -- dropuser ablago
sudo rm -rf /var/lib/ablago
```

## Without the package repository {#ohne-paketlager}

Every [release](https://github.com/motom001/dms/releases) also has the packages as files (`ablago_<version>_amd64.deb`, `…_arm64.deb`, with checksums in `SHA256SUMS-linux`). Download and install with `sudo apt install ./ablago_<version>_amd64.deb`. Updates then don't come by themselves, though.

## If something doesn't work {#wenn-etwas-nicht-klappt}

- **Page doesn't load:** `systemctl status ablago` and `journalctl -u ablago -n 50`. If a firewall (`ufw`) is running, open the port: `sudo ufw allow 8080/tcp`.
- **The wizard asks for the database although PostgreSQL is installed:** `sudo ablago datenbank-einrichten`, then `sudo systemctl restart ablago`.
- **Note about an older PostgreSQL version:** Ubuntu 24.04 ships PostgreSQL 16. Ablago runs with it, but testing happens with newer versions. You can move later via backup and restore, see [Growing and moving](https://help.ablago.app/admin/aktuell/en/wachsen/).
