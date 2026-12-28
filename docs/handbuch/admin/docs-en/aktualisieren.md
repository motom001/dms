# Updating and backing up { #aktualisieren-und-sichern }

--8<-- "ausgeblendet-schritt.md"

## Updating { #aktualisieren }

1. **Back up first:** **Workbench → [Backup](sicherung.md) → Back up now.** This is your way back if something isn't right after the update – it usually only takes minutes.
2. Read under [Releases](https://github.com/motom001/dms/releases) what has changed.
3. Switch on [maintenance mode](wartungsmodus.md) so that nobody is working in the middle of the update.
4. Pull the image again and restart the project – on the command line:
   ```sh
   docker compose pull && docker compose up -d
   ```
   or "Rebuild project" in the NAS's container manager. With [dms-komplett](https://help.ablago.app/installieren/aktuell/en/komplett/) it is just one container; database and Ablago come with the same image. If a new image brings a new major version of PostgreSQL, see [Growing and moving](wachsen.md#neue-hauptversion-von-postgresql).
5. Database migrations run automatically at start-up and in one transaction: if one fails, the database stays unchanged and Ablago doesn't start. The page at the usual address shows the reason (see below); the exact message is in the container log.
6. Briefly check that everything runs, then end maintenance mode.

### What you see after the start { #nach-dem-start }

Right after the container starts, the address can be reached. As long as Ablago is still running migrations or getting ready, it shows the page **"Ablago is starting …"** with the current step, e.g. "Updating the database – migration 3 of 5". You haven't done anything wrong: on the first start and with large libraries this takes a few minutes. The page reloads by itself and then shows the sign-in, the setup assistant or – in load test mode – the load test page.

![The page "Ablago is starting …" with the migration step, a progress bar and the note that you haven't done anything wrong](grafiken/ablago-startet.en.svg){ .grafik }

The steps in the order in which they come:

| Step on the page | What happens |
| --- | --- |
| Creating the database (first start only) | dms-komplett only: PostgreSQL creates its database in the folder `/data/postgres`. On a NAS this can take a minute. |
| Starting the database | dms-komplett only: PostgreSQL inside the container starts. |
| Starting Ablago | dms-komplett only: the database is running, Ablago itself starts. |
| Connecting to the database | Ablago connects to the database. |
| The database is not reachable yet – new attempt n of 30 | The database doesn't answer yet, e.g. because its own container is still starting. Ablago tries every 2 seconds for about a minute; after that the setup assistant shows the reason. |
| The database is locked … | A second Ablago on the same database is updating it right now. Ablago waits until it is done. |
| Updating the database – migration n of m | The migrations after an update, with a progress bar. |
| Loading keys …, search index …, folders …, titles …, users …, folder types …, background work … | Ablago gets ready, partly with a count ("120 of 200"). |

In dms-komplett a small pre-start shows the page from the very first moment, even before PostgreSQL is created or started. As soon as Ablago itself runs, it takes over the port without interruption.

- The page only shows steps and numbers, no data from the Library – and before sign-in no version, no paths and no host names either. It loads nothing from other servers and appears in German or English, depending on the browser's language. Until then, sign-in, API and WebDAV answer with `503` and `Retry-After`; programs and packages simply wait.
- `/api/gesundheit` reports `503` with `"zustand": "startet"` until the end, then `200` with `"zustand": "laeuft"`. The image's health check, a NAS or a reverse proxy thus only see the container as ready when Ablago is. It also checks the database: if it doesn't answer or no connection is free, it reports `503` with `"zustand": "datenbank"` (see [Ablago doesn't load or stays black](was-ist-passiert.md#laedt-nicht)).
- **If something goes wrong at start-up**, the same page says "Ablago could not start" with the reason in plain language, e.g. which migration step failed, below it **What you can do** and the pointer to the container log and [Troubleshooting](fehlersuche.md#start-datenbank). `/api/gesundheit` then reports `"zustand": "fehler"`. After a few minutes Ablago exits so that Docker restarts the container and tries again.
- **If the database is unreachable or blocked** (connection refused, lock, storage full, too many connections), the page says exactly that and the way out, e.g. restarting the container or the database's container. In dms-komplett this also applies to errors before Ablago itself runs: permissions of the database folder, another major version of PostgreSQL, the database can't be created or was stopped. The overview is under [Troubleshooting](fehlersuche.md#start-datenbank).
- **If the database comes from a newer version** (lock against going back), the page says so too and stays there – a restart doesn't help. It names both ways: stay on the newer version or [go back to the previous one](#zurueck).
- Ablago only does the first reconciliation of deadlines in the background after the start; the address doesn't wait for it.

During the restart, Ablago is briefly unreachable or not yet ready. Open pages then show "Ablago can't be reached right now" at the top and ask again at growing intervals (2 to 30 seconds) until it answers again. Entries stay; nothing is saved automatically. If another version runs afterwards, the bar asks you to reload the page – otherwise the browser keeps working with the old interface against the new server. This is recognised via `/api/gesundheit`, which returns, besides `ok`, an identifier of the running build (a hash of version, commit and build time, so that no version is visible without signing in).

Which version is running and whether there are newer ones is shown in **Workbench → system health → Version and updates** (see [Troubleshooting](fehlersuche.md#technik)).

### What’s new { #was-ist-neu }

After an update, the [overview of the workbench](uebersicht.md#meldungen) shows **“New since version …”**. **View** leads to **System health → Version and updates → What’s new**: everything added since your previous version, sorted by section (Security, Note when updating, New …) – even across several skipped versions. Ablago brings these notes along and does not ask the internet for them. So far they are only available in German.

Where a line offers **Show me**, a click takes you to the new feature or to the matching page of the manual.

**Hide** in the overview or **Mark as read** below the list closes the notice for everyone in administration. If you update again before that, the list stays complete: it keeps counting from the version you last marked as read.

### Update history { #verlauf }

Below it, **Update history** shows when Ablago and the packages changed from which version to which. The entries come from the evidence journal; they are kept for 25 months and are part of every backup.

Ablago writes the same to the file **`aktualisierungen.log`** in the backup folder (`/data/sicherung`). It helps when Ablago no longer starts after an update: the beginning is already in it before the database changes, followed by the migrations and the end or the reason for the error. The entries are in German.

```text
2026-12-22 22:57:21 +00:00  Ablago 0.350.0 → 0.356.0: begonnen
2026-12-22 22:57:22 +00:00  Ablago 0.350.0 → 0.356.0: fertig
```

The file contains no names of people and nothing from your folders. The times are in UTC.

### Going back to the previous version { #zurueck }

An older version doesn't start on a database that a newer one has already set up. The way back therefore needs an **empty database** and the **backup from before the update**. Everything added since that backup is missing afterwards.

Have ready:

- the **backup** from before the update; in the backup folder you recognise it by date and time,
- the **number of the previous version**; it is in `aktualisierungen.log` in the same folder ([update history](#verlauf)),
- the [emergency sheet](verschluesselung.md#notfallblatt), in case the key is no longer in the folder `geheim`.

**With containers (NAS, Docker):**

1. If the newer version still runs, back up once more first. That way new entries aren't lost if you want to move forward again after all.
2. Stop the project.
3. **Rename** the database folder (`postgres`), e.g. to `postgres-newer`, and create an empty folder with the old name. The folders `files`, `geheim` and `sicherung` stay as they are. If the database is in a Docker volume, enter a new name for the volume in the Compose file.
4. In the Compose file, enter the previous number for the image, e.g. `ghcr.io/motom001/dms:0.356.0` (for dms-komplett `ghcr.io/motom001/dms-komplett:0.356.0`), not `:stabil`.
5. Start the project and open Ablago in the browser. The setup assistant appears. Choose **Restore from a backup** and restore the backup ([all steps](wiederherstellen.md#neues-nas-alte-sicherung)).
6. Sign in and check briefly (folders, documents, **Workbench → System status**). Delete the renamed folder only once everything runs.

**With the Linux package** (`0.356.0` stands for the previous number):

1. If the newer version still runs, back up once more first.
2. Stop Ablago and set the database and its connection aside:
   ```sh
   sudo systemctl stop ablago
   sudo runuser -u postgres -- psql -c 'ALTER DATABASE ablago RENAME TO ablago_newer'
   sudo mv /var/lib/ablago/geheim/datenbank.json /var/lib/ablago/geheim/datenbank-newer.json
   ```
3. Install the previous version, set up an empty database and start:
   ```sh
   sudo apt install --allow-downgrades ablago=0.356.0
   sudo ablago datenbank-einrichten
   sudo systemctl restart ablago
   ```
   The package repository keeps the last three versions. Older ones are available as a file with their [release](https://github.com/motom001/dms/releases).
4. Open Ablago in the browser, choose **Restore from a backup** and restore the backup.
5. So that the next `apt upgrade` doesn't bring the newer version straight back: `sudo apt-mark hold ablago`. Later, `sudo apt-mark unhold ablago` lifts this.
6. Sign in and check briefly. Once everything runs, `sudo runuser -u postgres -- dropdb ablago_newer` deletes the database you set aside.

If Ablago uses your own database on another server, create an empty one there and enter it in the assistant.

### Which image tag? { #image-tag }

The templates use **`:stabil`**. That way, when updating you only get versions with a number and release notes – nothing that isn't described anywhere.

| Tag | What you get | For whom |
|---|---|---|
| `ghcr.io/motom001/dms:stabil` (or `dms-komplett:stabil`) | the tested version: the weekly release, once it has proven itself (one to two weeks later) | **Recommended** for everyone |
| `ghcr.io/motom001/dms:latest` (or `dms-komplett:latest`) | the weekly release with number and release notes, every Tuesday early morning (plus rare emergency releases) | anyone who always wants the newest |
| `ghcr.io/motom001/dms:0.158.0` (a fixed number) | exactly this version, until you raise the number yourself | whoever wants to start every update themselves |
| `ghcr.io/motom001/dms:main` | every state on `main`, right after each change – including unreleased ones without number and release notes | for the curious and for testing |

Without a tag (e.g. `docker pull ghcr.io/motom001/dms`), Docker uses `:latest`. Many NAS interfaces do the same if you don't enter a tag. You then get the newest version, not the tested one: enter `:stabil` if you want the tested version.

**Stable versions only, as an image of their own:** `ghcr.io/motom001/ablago:<version>` is the same image as `ghcr.io/motom001/dms:<version>` (same digest, amd64 and arm64, same provenance) but only carries versions that were promoted to `:stabil` – without `:latest` and without `:stabil`. It is meant for app catalogues that look for the newest version tag themselves (such as TrueNAS with Renovate). If `:stabil` is reset, nothing disappears there; the catalogue gets a newer version again with the next promotion. For your own Compose file, `ghcr.io/motom001/dms:stabil` remains the recommendation.

!!! note "Two different “Latest”"
    - The **image tag `:latest`** points to the **most recently released** version, i.e. Tuesday's release. It moves with every release.
    - The **“Latest” marker on the [releases on GitHub](https://github.com/motom001/dms/releases)** is on the **stable** version, the same as `:stabil`. Its title therefore ends in “(stabil)”, e.g. “Ablago v0.339.0 (stabil)”. The notice about a new version in the workbench follows it.

    From Tuesday until the promotion, the two therefore point to different versions, afterwards to the same one.

**Releases appear once a week**, early on Tuesday: from everything added since the last release, and only if something has changed. The release notes sum up all changes of the week.

`:stabil` follows afterwards (checked daily): to the newest version that has proven itself: it is at least seven days old, no severe bug speaks against it, the maintainer has approved it or not objected for seven more days, and it has passed all checks – release with number and release notes, both images built for amd64 and arm64 with provenance, and an **update test** from the previous `:stabil` to the new version (with sample data, all migrations and a test restore of the old backup). If a version was skipped, the versions come bundled with `:stabil`, and the release of the new stable version lists every version added since then under *Seit der letzten stabilen Version* (since the last stable version). If the maintainer rejects a version, for example because a large rework needs more testing, it never becomes `:stabil`; the next suitable one follows.

**Urgent fixes** (for example for a security vulnerability) don't wait for Tuesday: with the label `sofort-stabil` on the pull request, the release is created right after the merge and `:stabil` moves along immediately – with the same checks. The maintainer can also trigger a release by hand at any time.

If you want new versions earlier, use `:latest`; if you want to see every state before the release, `:main`. The notice about a new version under **Workbench → System health → Version and updates** follows the stable version: with `:stabil` it appears about once a week. With `:latest` or `:main` you usually run a version above the stable one. Then, with `:latest`, it names newer releases that aren’t stable yet, and with `:main`, newer states on `main`.

With two containers, PostgreSQL gets its security updates through its own image (`postgres:18` for the 18 series) – independently of Ablago's tag.

!!! note "If a stable version has a serious bug"
    The maintainer then sets `:stabil` back to the previous version (workflow *:stabil zurücksetzen*, which also works forwards) and holds back the faulty version so that the next run doesn't pick it again. What happened is in the [Releases](https://github.com/motom001/dms/releases).

    - **Not yet updated:** on the next update you get the previous, proven version.
    - **Already updated:** stay on the newer version and wait for the fix – enter the fixed number in the tag for that (e.g. `:0.160.0`). An older version doesn't start on your database: Ablago notices that a newer version has already set up the database and stops with a notice instead of overlooking new data. The only way back is the backup from before the update, [step by step](#zurueck).
    - **Newly set up from 0.158.3:** such libraries and their backups can't be opened with versions up to 0.158.2 – not via a backup either.

    If the container starts with *This database comes from a newer version of Ablago*, the tag contains an older version than last time – or `:stabil` was set back. Enter the number used last.

!!! info "Where does the image come from?"
    Every Ablago image carries **provenance**: a signature proving that it was built by GitHub from exactly this repository, and a **bill of materials** (SBOM) of all packages it contains. Both are public and can be checked with the GitHub command line:

    ```sh
    gh attestation verify oci://ghcr.io/motom001/dms:stabil -R motom001/dms
    ```

    Before every release, CI also checks the images for known security vulnerabilities. In addition, the project checks the delivered images `:stabil` and `:latest` against new security reports once a week, with a second database and, for important programs such as poppler, also directly against the public NVD database – even if Alpine does not list a case yet. How quickly a fix arrives depends on the severity; the target times are in the [security policy](https://github.com/motom001/dms/blob/main/SECURITY.en.md#responsibility-and-response-times). You get the fix like any update: through `:stabil`, in urgent cases without waiting for the week.

### PostgreSQL 18 (from 0.306) { #postgresql-18 }

From Ablago 0.306, **PostgreSQL 18** is the standard: `dms-komplett` includes 18, the templates suggest `postgres:18`, and all automated tests run with 18. On a NAS, Ablago handled a good third more requests under high load with 18, with shorter response times. PostgreSQL 18 can't open a database from 17; moving works via a backup.

**Which versions work?** Ablago starts from PostgreSQL 16 on, **tested with 18 and 19**: tests, load tests and the update checks run on 18, the automated server tests also on 19. With 16 or 17 there is a note in the log at start. According to the PostgreSQL project, PostgreSQL 16 gets fixes until 9 Nov 2028. Overview: [Platforms → PostgreSQL](https://help.ablago.app/installieren/aktuell/en/plattformen/#postgresql).

!!! warning "Note when updating"
    **dms-komplett** no longer starts with its current database folder. The page at the usual address then shows "Ablago could not start" with the reason and the way out; nothing is deleted. This is how you move:

    1. Set the image to **`ghcr.io/motom001/dms-komplett:0.305.0`** – the last version with PostgreSQL 17 – and start the container. If you already backed up before the update, you can skip this step and the next.
    2. **Workbench → Backup → Back up now.** Keep the [emergency sheet](verschluesselung.md#notfallblatt) at hand in case the key is no longer in the folder `geheim`.
    3. Stop the container. **Rename** the folder for `/data/postgres` (e.g. to `postgres-17`) and create an empty folder with the old name.
    4. Set the image back to `:stabil` (or the new version) and start it. The wizard appears: choose **Restore from a backup** and restore the backup from step 2.
    5. Log in and check briefly (folders, documents, **Workbench → System status**). Delete the folder `postgres-17` only once everything runs.

    **Two containers** (`dms` and `postgres:17`): you don't have to do anything. Ablago keeps running with PostgreSQL 17 and writes a note to the log on start. You can move whenever it suits you:

    1. **Workbench → Backup → Back up now.**
    2. In the Compose file, for the service `db`: `image: postgres:18`, under `environment` the line `PGDATA: /var/lib/postgresql/data`, and for the volume a **new, empty folder** instead of the current one (e.g. `…/dms/postgres18:/var/lib/postgresql/data`). The easiest way is to take the lines from the [current template](https://github.com/motom001/dms/tree/main/deploy).
    3. Recreate the project. The wizard appears: choose **Restore from a backup** and restore the backup.
    4. Check as above; delete the old folder only once everything runs.

    Without the line `PGDATA`, `postgres:18` doesn't store the database in the mounted folder but under `/var/lib/postgresql/18/docker` in an unnamed volume – it would be gone when the container is recreated. If the volume still points to the old folder, PostgreSQL 18 doesn't start (the data stays unchanged); then the new, empty folder is missing.

- **How long it takes:** backing up and restoring take a few minutes for a collection with 200,000 folders (measured: see [Restore](wiederherstellen.md#dauer)). Afterwards Ablago refreshes the database statistics (`ANALYZE`) so that it is fast again right away.
- **Backups work for both versions:** Ablago's backup doesn't depend on PostgreSQL's major version. A backup from an installation with 18 (e.g. from the TrueNAS catalogue) can be restored into one with 17 and vice versa – as long as Ablago's version is the same as or newer than the backup's.
- **Your own database:** Ablago needs at least **PostgreSQL 16**; it is tested with 18 and 19. With 15 or older Ablago doesn't start and states the reason. Let Ablago log in with **SCRAM**, not MD5: MD5 passwords are deprecated from PostgreSQL 18 (see [Database connection](installation.md#datenbank-anbindung)).

### Without administrator rights (root) { #ohne-root }

Ablago no longer runs in administration mode (root) inside the container but as its own user: like the owner of your folders, otherwise `ablago` (ID 1000, group 1000). The programs Ablago uses to read and rasterise PDFs (poppler and qpdf) run separately again, as user `ablago-werkzeug` (61000) – with a limit for memory (default 1024 MB per call), CPU time and file size. They may only write to their own working folder and can reach neither the files Ablago creates under `/data` (readable only by Ablago) nor the database. They can't reach the network either: they may only open connections inside the container, and every call gets its own working folder with a random name that the others can't list. If a PDF needs more, only that one step fails with a message (for example when redacting); Ablago keeps running. The image needs no additional rights from Docker for this. Whether it works is shown under **Workbench → System status → Runtime** in the row "Document tools", e.g. "separate, memory limit 1024 MB, no network". If the block can't be set on a machine, the tools don't start rather than run without it. If the container starts with `docker run --user` or `user:` in the Compose file, the image can't separate the tools: the row then says "without a user of their own", and a notice at the top of System status points this out. The limits still apply; for the separation, leave out `--user` or `user:` and set the user with `PUID` and `PGID` if needed.

**Which user Ablago runs as:** Ablago follows the owner of your folders. If the mounted folders (`/data/files`, `/data/geheim`, `/data/sicherung`, where present `/data/export` or `/data` itself) belong to a user of your NAS, for example `1026` with group `100` on a Synology, Ablago runs as exactly that user. You can then keep reaching backups and exports through the file share without entering anything. If the folders belong to root (for example a fresh Docker volume or folders Docker created itself), the default `1000:1000` applies. Ablago never takes root (0) or the ID of the document tools (61000), not even as a group. The log says so in one sentence, e.g. `Ablago läuft als Benutzer 1026 und Gruppe 100 – wie der Besitzer des Datenordners (/data/files).` The start page and **Workbench → System status → Runtime** ("Ablago’s user", "Ablago’s group", each with its origin) show the same.

**What the start changes – as little as possible:**

- Whatever already belongs to Ablago’s user stays as it is: owner, group and the permissions of others.
- Whatever still belongs to **root** (created by Docker or by a version before 0.299.0) the script takes over once for Ablago’s user. The log then shows for each folder `Ohne root: übernehme /data/files für Benutzer 1000 und Gruppe 1000 (was root gehört) – einmalig …`, and the start page shows **"Setting up folders for Ablago (once)"**. With many files this takes a few minutes.
- Any of the four folders that the script creates or takes over in the process is closed to other users in the container (`o-rwx`). Folders of your NAS user stay untouched.
- `/data/geheim` holds the keys. If the group or anyone else can read a file there, it can only be read by Ablago afterwards (`go-rwx`). Ablago creates them that way anyway.
- Entries that belong to another user stay as they are; the log names them.
- Folders that only live inside the container (without a volume of their own, e.g. `/data/export` in the templates) belong to Ablago’s user afterwards. Nothing changes on your NAS because of this.

Every change to your folders appears in the log, on the start page (while Ablago starts) and in the system status under "Changed on …". The container remembers the choice: a restart changes nothing more and does not search again.

- **`PUID` and `PGID` only as an exception:** If Ablago should explicitly run as a different user than the one owning the folders, set both in the compose file. Values you set always take precedence. The script then takes over, as before, everything that does not belong to exactly this user and group. If one of the two is missing, `1000` applies to it.
  ```yaml
      environment:
        PUID: "1026"
        PGID: "100"
  ```
- **Inbox folder:** What the scanner puts into `/eingang` usually belongs to a NAS user. Ablago only takes over what belongs to root there. If it cannot move anything in the folder, the log shows a warning with the folder’s owner.
- **`dms` command:** `docker exec <container> dms …` runs as the same user as Ablago by itself, even without `PUID` in the compose file.
- **Back to the previous version:** Versions before 0.299.0 run as root and keep reading the folders. 0.299.0 itself does not yet follow the owner: without `PUID`/`PGID` it takes the folders over for `1000:1000`.

**Already updated to 0.299.0?** Then your folders now belong to `1000:1000`, and Ablago stays with that. If there is nothing to rewrite, nothing changes. If the folders should belong to your NAS user again so that you can reach them through the file share: run `sudo chown -R 1026:100 /volume1/docker/dms/files /volume1/docker/dms/geheim /volume1/docker/dms/sicherung` once on the NAS (numbers and paths adapted to your NAS) and restart the container. Ablago then runs as that user by itself. As long as `PUID` and `PGID` are missing, the default applies and the folders are folders on your NAS (bind mount, not a named Docker volume), the Workbench overview points this out.

**If the container does not start:** If Ablago cannot write to one of its folders, the start page shows what Ablago saw and the fix as ready-made lines to paste. Example: `/data/files` belongs to `1026:100`, but `/data/geheim` to `1027:101`. The page then says which folder belongs to whom, followed by:

```yaml
    environment:
      PUID: "1027"
      PGID: "101"
```

Or the other way round on the NAS: `sudo chown -R 1026:100 <folder on your NAS, mounted as /data/geheim>`. If a folder is mounted read-only (`:ro`), the page says so and how to fix it. With a network share using `root_squash`, root in the container may not change permissions; then only the `chown` on the NAS or server helps. The log has the same lines (`FEHLER: Ablago (Benutzer …) kann nicht in /data/… schreiben. Der Ordner gehört …`). After a few minutes the container stops.

**More settings:**

- `ABLAGO_WERKZEUG_SPEICHER_MB`: memory per call of a document tool in MB (128–65536, default `1024`, `0` = no limit). Raise it only for unusually large pages such as building plans, posters or very large scans; when the limit hits, the message names the setting.
- `docker run --user …` or `user:` in the compose file still works. The container then takes over no folders, and the document tools run as the same user as Ablago (with the same limits).
- The templates also contain `security_opt: [no-new-privileges:true]`: no process in the container can regain rights afterwards. For an existing compose file the line is optional.

**dms-komplett:** The `dms` role of the database inside the container is no longer a superuser. Over `127.0.0.1` it signs in with a password that the container sets anew on every start and hands only to Ablago – there is nothing to enter. To get in by hand, use the socket as root: `docker exec -it <container> psql -h /run/postgresql -U dms -d dms`.

### Text recognition as a package (from 0.134) { #texterkennung-als-paket-ab-0134 }

Text recognition (Tesseract) is no longer in the image; this makes the image smaller (when it was added in 0.11, about 50 MB came on top). Scans and photos are now recognised by the package **Text recognition (German and English)** (identifier `texterkennung`) from the catalogue:

- **Existing full text stays** unchanged – including what the built-in text recognition recognised. Ablago still reads PDFs with text itself.
- After the update, the [Workbench overview](uebersicht.md) says **"Text recognition is now a package"** with **Install now**. Until the package is installed, new scans stay without text ("waiting for text recognition – no package installed"); afterwards they go to the package by themselves.
- Languages that you had added via your own image (`tesseract-ocr-data-…`) or mounted files now come as **additional languages** (e.g. *Text recognition – additional language French*); you can replace your own image with the official one again. See [Further languages](texterkennung.md#weitere-sprachen).
- Text recognition's settings (language, pages, file types) are now with the package; TIFF, WebP, GIF and BMP images no longer get full text.

### Updating to 0.11 { #auf-011-aktualisieren }

- Add a volume for the key in the Compose file (see [template](https://github.com/motom001/dms/blob/main/deploy/nas/docker-compose.yml)):
  ```yaml
  volumes:
    - /volume1/docker/dms/files:/data/files
    - /volume1/docker/dms/geheim:/data/geheim
  ```
  Then create the key under **Workbench → Encryption**. An SMTP password already saved is encrypted in the process; until then sending works as before.
- The image now contains text recognition and is about 50 MB larger as a result.
- Existing documents only get their full text when you start "Regenerate full text → For documents without text" under **Workbench → Maintenance → [Maintenance operations](texterkennung.md#wartungsoperationen)**.

### PostgreSQL { #postgresql }

You get minor versions (18.x) by pulling the image `postgres:18` again. Changing the major version (e.g. 17 → 18) needs a backup and restore – PostgreSQL can't open the data of an older major version directly. How that works is described under [PostgreSQL 18](#postgresql-18).

## How new versions come about { #wie-neue-versionen-entstehen }

Every version of Ablago has a number like `0.8.1`. Changes collect on `main`. Every Tuesday early morning, everything added since the last release gets a new number – only if the program has changed. Once all checks have passed, these arise automatically:

- a **release** on GitHub with the changelog – [Releases](https://github.com/motom001/dms/releases),
- an **image** with this number, e.g. `ghcr.io/motom001/dms:0.8.1`,
- right after that, the tag **`:latest`** on this version (for `dms` and `dms-komplett`, amd64 and arm64),
- one to two weeks later the tag **`:stabil`**, if no severe bug speaks against it, the maintainer does not reject it and the update test has passed – for an urgent fix (label `sofort-stabil`) right after the release, which then doesn't wait for Tuesday either.

Until the next Tuesday, every change only lands in the image `main` (rebuilt with every merge), as does the weekly rebuild with fresh Alpine packages – never in `:stabil` or `:latest`.

## Backing up { #sichern }

The easiest way is for Ablago to back itself up: **Workbench → [Backup](sicherung.md)** – database and files at the same point in time, encrypted, on a schedule if you like. The rest of this section describes the manual way, e.g. for an additional copy.

The backup is a format of its own, encrypted – to restore it you need Ablago. A copy you can read **even without Ablago** is the [full export](export.md) in open formats (CSV, JSON, files in folders).

These folders from the Compose template are to be backed up by hand:

| Folder | Content |
| --- | --- |
| `postgres` | the database: folder types, folders, users, settings (with dms-komplett in the container under `/data/postgres`) |
| `files` | the uploaded files, each under its SHA-256 checksum |
| `geheim` | the key `dms.schluessel` for all stored secrets (see [Encryption](verschluesselung.md)) and backups, the database connection `datenbank.json` (with password), until setup the setup code, and if needed the [RESCUE file](notfall.md) – keep it **separate** from the others |
| `sicherung` | Ablago's backups (encrypted) |

For a consistent database backup during operation, create a dump first:

```sh
docker exec <db-container> pg_dump -U dms dms > dms.sql
```

With dms-komplett the command is `docker exec <container> pg_dump -h 127.0.0.1 -U dms dms > dms.sql`. Back up `dms.sql` together with the folder `files`.

### Restoring { #wiederherstellen }

You restore Ablago's backups in the workbench: [Restoring](wiederherstellen.md). For a manual dump:

1. Stop the project, copy the folder `files` back.
2. Empty the database and import:
   ```sh
   docker compose up -d db
   docker exec -i <db-container> psql -U dms -d dms < dms.sql
   ```
3. Start the project.

This way applies to two containers: there the database can be started on its own. With dms-komplett, Ablago and database run in the same container and always start together. There, bring back an earlier state with an Ablago backup, as described under [Restoring](wiederherstellen.md).

!!! warning "Files and database belong together"
    The database knows every file by its checksum. Always back up and restore both from the same point in time.

!!! warning "No passwords without the key"
    Stored passwords can only be read with the key file from `geheim`. If it is missing after a restore, **Workbench → [Encryption](verschluesselung.md)** shows which passwords have to be entered again. Keep the key file separate from the database backup – if both are together, encryption doesn't protect the backup.
