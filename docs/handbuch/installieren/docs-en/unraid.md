# Unraid

!!! info "Tested: template automatically, device not yet"
    The template on this page is installed as a trial with every release (Linux with Docker, amd64): set up, restart, sign in, files belong to 99:100. There is no report from a real device yet. What that means is described under [Tested platforms](plattformen.md).

This is how you set up Ablago on **Unraid 6.12 or newer**. The easiest way is the template **Ablago**: one container with the database built in. You need no database password and no database port.

## 1. Fetch the template {#1-vorlage-holen}

Ablago is listed in **Community Applications**: open **Apps**, search for *Ablago* and choose **Install** at **Ablago** (without "alt" in the name). Unraid then opens the template right away; continue with the values in step 2.

**Without Community Applications** you fetch the template with one command. Open the **Terminal** at the top right in Unraid (icon `>_`) and paste this line:

```sh
wget -O /boot/config/plugins/dockerMan/templates-user/my-Ablago.xml https://raw.githubusercontent.com/motom001/dms-appstore/main/unraid/ablago.xml
```

The template is now among your own templates. You can close the terminal afterwards.

## 2. Create the container {#2-container-anlegen}

1. If you fetched the template with the command: **Docker → Add Container**, at the top under **Template** choose the template **Ablago**.
2. The values usually fit as they are:
    - **Web interface:** port `8080`.
    - **Folders:** `/mnt/user/appdata/ablago/files`, `…/geheim`, `…/sicherung` and `…/postgres` (the built-in database, do not change by hand).
    - Under **Show more settings** (advanced settings): **PUID** `99` and **PGID** `100`. The files then belong to *nobody:users*, as usual on Unraid, and you can reach the backups through the share.
    - Leave **ABLAGO_TRUST_PROXY** empty. Only if a reverse proxy runs directly on Unraid (not as a container) does the Workbench ask about it; confirm it there with **This is my proxy**.
    - Leave **Setup code** empty: in the first 5 minutes after the start, setup works without a code. So set up Ablago right after it starts.
3. **Apply**. Unraid pulls the image and starts the container; it creates the folders itself.

!!! tip "Optional: intake folder for the scanner"
    If your scanner should put files straight into Ablago ([intake folder](https://help.ablago.app/admin/aktuell/en/eingangsordner/)), add a path to the container with **Add another Path, Port, Variable, Label or Device**: container `/eingang`, host `/mnt/user/appdata/ablago/eingang`. Share the folder as an SMB share for the scanner.

## 3. Set up {#3-einrichten}

1. Open `http://<Unraid>:8080` in your browser.
2. The wizard guides you through setup. It does not ask for the database. If you come later than 5 minutes after the start, restart the container; otherwise it asks for the setup code from the log.

--8<-- "assistent-weiter.md"

## Switching from the old template { #umstieg }

Until now there were two templates, **Ablago (alt, mit eigener Datenbank)** (`dms`) and **Ablago-Datenbank** (`dms-datenbank`), with folders under `/mnt/user/appdata/dms/`. They are deprecated. This is how you move to the new template without losing anything:

1. In the old installation, **create a backup** under **Workbench → Backup**. Have the [emergency sheet](https://help.ablago.app/admin/aktuell/en/verschluesselung/#notfallblatt) with the key ready; you will need it shortly.
2. Copy the backup file (`.dms-sicherung`, plus the `.json` next to it) from `/mnt/user/appdata/dms/sicherung` to `/mnt/user/appdata/ablago/sicherung`, for example through the `appdata` share.
3. **Stop** the old containers `dms` and `dms-datenbank`, but do not delete them yet.
4. Install the new template as described above under [1.](#1-vorlage-holen) and [2.](#2-container-anlegen). The stopped old container frees port `8080`.
5. Open `http://<Unraid>:8080`, choose **Restore from a backup** in the wizard, select the backup and enter the key from the emergency sheet. Everything else is described under [New NAS, old backup](https://help.ablago.app/admin/aktuell/en/wiederherstellen/#neues-nas-alte-sicherung).
6. Sign in and check that everything is there. Only then remove the old containers `dms` and `dms-datenbank` (**Docker** → the container's icon → **Remove**). Delete the folder `/mnt/user/appdata/dms` once you are sure you no longer need it.

If you ran Ablago with the Compose Manager so far (project `dms`), do the same: create a backup, stop the project with **Compose Down**, install the new template, restore the backup.

## With its own database (two containers) { #zwei-container }

If you want to run PostgreSQL separately from Ablago so that it gets security updates independently ([One or two containers?](index.md#ein-oder-zwei-container)), use the plugin **Docker Compose Manager**:

1. Under **Apps** (Community Applications), search for *Docker Compose Manager* and install it.
2. **Docker → Compose → Add New Stack**, name `dms`.
3. On the stack, go to **Edit Stack → Compose File** and paste the content of the template [`deploy/unraid/docker-compose.yml`](https://github.com/motom001/dms/blob/main/deploy/unraid/docker-compose.yml).
4. **Enter the password:** in the line `x-passwort:`, replace `HIER-EIN-LANGES-PASSWORT-EINTRAGEN` with a long password made of letters and numbers. The database takes it over only on the very first start.
5. **Save Changes**, then **Compose Up**. Unraid creates the folders under `/mnt/user/appdata/dms/` itself; `eingang` is already mounted there as the intake folder.
6. Open `http://<Unraid>:8080` in your browser. The **setup code** is shown in the log of the container `dms-app-1` (**Docker** → the container's icon → **Logs**). It is also in `appdata/dms/geheim/EINRICHTUNGSCODE`. In the first 5 minutes after the start the wizard doesn't ask for it. The wizard does not ask for the database.

## Updates and backup {#updates-und-sicherung}

- **Updates:** with the template, **Docker** shows an available update; **Update** pulls the new image. With the Compose Manager: on the stack, **Update Stack** (or *Compose Pull* and *Compose Up*).
- **Off-site backup:** Ablago's backups end up in `appdata/ablago/sicherung` (with the Compose Manager in `appdata/dms/sicherung`). The plugin *Appdata Backup* additionally backs up `appdata`, but only a copy in another place protects against the server failing.

!!! info "Pictures to follow"
    This guide has no screenshots yet. If a menu item looks different for you, feel free to write it in an [issue](https://github.com/motom001/dms/issues).
