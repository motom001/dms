# Intake folder {#eingangsordner}

Ablago can watch a folder and **take over every file that lands there as new [post](https://help.ablago.app/benutzer/aktuell/en/post/)**. That way scanners ("Scan to Folder"), the NAS or any other program bring documents into Ablago without anyone opening the browser.

--8<-- "ausgeblendet-organisation.md"

## Mounting {#einbinden}

The intake folder is a separate folder in the container: **`/eingang`**. The templates for Synology, UGREEN, QNAP, TrueNAS, Unraid (with its own database) and `dms-komplett` already mount it, e.g.

```yaml
      # Intake folder (optional): scanner and NAS put files here → new post
      - /volume1/docker/dms/eingang:/eingang
```

If the line is missing, there is no intake folder and the workbench doesn't show it – existing installations keep running unchanged. After adding it, recreate the project.

The Unraid template **Ablago** (database built in) does not mount an intake folder; how to add it is described under [Unraid](https://help.ablago.app/installieren/aktuell/en/unraid/#2-container-anlegen).

The app from the [TrueNAS catalogue](https://help.ablago.app/installieren/aktuell/en/truenas/#aus-dem-app-katalog) does not mount an intake folder. There you add it under **Apps → Ablago → Edit** as additional storage (*Additional Storage*) with the path `/eingang` in the container.

You share the folder `eingang` on the NAS for the scanner (SMB), e.g. as a subfolder of an existing share. In the scanner you enter this share as the target for "Scan to Folder".

!!! warning "Changed in this version: only the full e-mail address"
    Until now a folder with the name, first name or the part of the e-mail address before the @ (e.g. `eingang/thomas/`) also set **To**. That no longer applies: only a folder that matches **exactly the e-mail address** of an active user, e.g. `eingang/thomas@example.org/`, sets "To". Post from a previous folder arrives without "To", and the workbench overview points the folder out ("Folder “thomas” does not belong to any user"). Rename such folders or create them anew with **Create now**, and change the scanner's target.

## Settings {#einstellungen}

Under **Workbench → intake folder**, in sections:

**Basic details**

- **Intake folder** (switch) – on or off (default: on).
- **Check interval** – how often Ablago looks, 5 to 3600 seconds (default: 30).

**Behaviour**

- **After taking over** – delete the file or move it to `erledigt/`. Whoever sets up the intake folder anew is offered **delete**: the file is in the post afterwards anyway. If there already is an `erledigt/` and nothing was ever saved, moving stays as before.
- **Skip duplicate files** – if exactly this file (same checksum) is already in Ablago, no post is created; the file is tidied away like one taken over and listed as "duplicate – skipped" (default: off).
- **Create folders for new users automatically** – every new person gets their [folder](#ordner-je-person) (default: off). If active users still have no folder of their own, a short line right below says so, e.g. "2 active users have no folder of their own yet.", with **Create now**. If everyone has a folder, nothing is shown there. The **?** at the checkbox leads here.
- **Folders for these roles** – if you have roles of your own, tick which ones should get a [folder](#ordner-je-rolle), and see or change its name. The list appears from the level *Self-employed* on.

**Monitoring**

- **Warn when files pile up** – limits for the [monitoring](#uberwachung): files older than **180** days, all together larger than **2** GB, more than **100** files. 0 turns a warning off.
- Above that is the tree of all files per folder.

**Status**

- At the top, whether the intake folder is running and when it was last checked – as with the [mailboxes](postfaecher.md).
- **Check now** – look immediately. If you have changed something, save first.
- Below that, files still being written, errors and the files taken over most recently with a link to the post.

## One folder per person {#ordner-je-person}

A folder that matches **exactly the e-mail address** of an active user (ignoring upper and lower case) enters that user under **To**, e.g. `eingang/lena@example.org/`. The post appears under "To do" for them. Name, first name or the part before the @ deliberately do not count – only the e-mail address is unique, and a document must never end up with the wrong person.

- **Create now** (Workbench → intake folder, below the checkbox **Create folders for new users automatically**) creates a folder for every active person that does not have one yet. With **Create folders for new users automatically** this happens for every new person.
- **If the e-mail address changes**, Ablago renames a folder it created itself. If that is not possible – e.g. because the new folder already exists – it shows up as a warning in the workbench overview. Ablago does not touch folders created by hand.
- **Subfolders** below a person's folder, e.g. date folders some scanners create (`eingang/lena@example.org/2026/11/`), belong to the same person. The nearest person's folder above the file counts.
- **Other subfolders** (e.g. `eingang/scanner/`) count like the main folder: post without "To". The workbench overview names every such folder post came from ("Folder “scanner” does not belong to any user"); if that is intended, you acknowledge the warning.
- **`erledigt/` per person:** files taken over from a person's folder move to `eingang/<e-mail>/erledigt/`, not to a shared `erledigt/`. That way nobody sees the others' post via the NAS.

## One folder per role {#ordner-je-rolle}

Post that a team handles goes into a role's folder: **`eingang/rolle-<folder name>/`**, e.g. `eingang/rolle-buchhaltung/`. Post from it has the role under **To**: everyone with the role sees it under "To do", and [one of them completes it for all](aufgaben.md#aufgabe-fuer-eine-rolle).

- **Creating:** tick the role under **Folders for these roles**, save and **Create now**. Roles never get a folder automatically. If you create a role's folder by hand, it works the same way.
- **The folder name** is formed from the role's name ("Tax and Finance" becomes `tax-and-finance`) and stays when you rename the role. You can change it in the same list: lowercase letters, digits and hyphens, 2 to 40 characters. Afterwards you rename the folder on the NAS by hand; Ablago reminds you.
- **Otherwise the same applies as for people:** subfolders belong to it, files taken over move to `eingang/rolle-<folder name>/erledigt/`.
- **A folder `rolle-…` without a matching role** counts as a foreign folder. The post arrives without *To*, and the workbench overview says "Folder “rolle-einkauf” belongs to no role".

### Shares on the NAS per folder {#freigaben-im-nas-je-ordner}

On the NAS, share each person's folder only with **that person and Ablago** (read and write), a role's folder only with its members and Ablago. The main folder `eingang/` is only needed by the scanner, Ablago and whoever drops in post without a recipient. That way everyone can save straight into their folder from the iPhone via SMB ([Use as a drive](https://help.ablago.app/benutzer/aktuell/en/laufwerk/#iphone-und-ipad-dateien-app)) without seeing anyone else's post. Ablago itself needs read, write and delete in the whole intake folder.

## "To" is not a read permission {#fuer-ist-kein-leserecht}

**To** says who the post is meant for – it appears under "To do" for that person or the members of that role. Who may **read** the post is set only by the [permissions](berechtigungen.md) of the folder type *Post*. Without rules of your own, everyone who may read post also sees post for others.

If every person should only see their own post, set up the following under **Workbench → Folder types → Post → Permissions**:

1. **Default:** read off (create on as needed, so that everyone can still capture post).
2. **Rule "My post":** *If* **Field of the folder** · **To** · **points to** · **current user** → read and edit allowed.
3. **Rule "Post of my roles"** (only if post goes to roles): *If* **Field of the folder** · **To** · **points to** · **roles of the current user** → read and edit allowed.
4. **Rule "Sort post without recipient":** *If* **User has role** · *Post intake* (a role of your own, e.g. for Lena or the office management) *and* **Field of the folder** · **To** · **is empty** → read and edit allowed. That way nothing ends up in no man's land.
5. **Rule "Deputy":** *If* **Open task for the user** → read allowed. Deputies get the task via the [deputy arrangement](https://help.ablago.app/benutzer/aktuell/en/profil/#abwesenheit) and so see the post. The condition also counts tasks for a role: as long as one is open, all members may read the post.
6. Check with the **Test run** per person: Jonas only sees his post, Lena also the post without a recipient.
7. **Note:** this changes the visibility of **all** existing post, not just new post.

## Monitoring {#uberwachung}

So that nothing piles up unnoticed in the intake folder, the workbench overview shows yellow warnings when

- files **older than 180 days** are there,
- all files together are **larger than 2 GB**,
- **`fehler/`** contains files (could not be processed),
- there are **more than 100 files** in total.

All files under `/eingang` count, including those in `erledigt/` and `fehler/` – only the NAS systems' folders (`@eaDir`, `#recycle` …) do not. You set the limits under Workbench → intake folder; like other warnings they can be [acknowledged](uebersicht.md#bewusst-akzeptieren).

A click on **View folders** shows a tree under **Monitoring**: per folder the number of files, the space used and the date of the oldest file. The cause of the warning is highlighted – the date that is too old, the folders with the largest share, the row `fehler/`. Files lying deeper than 5 levels, which are therefore not taken over, are shown there too ("too deep").

Ablago recalculates the overview with the normal check, but at most every five minutes – so it does not slow the intake folder down. **Check now** recalculates at once. Monitoring also runs when checking is switched off.

## What happens when taking over {#was-beim-ubernehmen-passiert}

- **Every file becomes a separate post** with channel *Folder*, direction incoming, status *New*. The subject is the file name without the extension. The history says "taken over from the intake folder (eingang/…)"; it was created by the *Intake folder*, not by a user.
- **One folder per person:** if the file is in a folder named after a user's full e-mail address (e.g. `eingang/thomas@example.org/`) or below it, this user is entered under **To** – see [One folder per person](#ordner-je-person). For a folder `rolle-…` it is the role ([One folder per role](#ordner-je-rolle)). That way everyone chooses their own target on the scanner. Other subfolders count like the main folder. Ablago looks up to **5 levels** deep into subfolders; files in deeper folders stay where they are and appear in the [monitoring](#uberwachung).
- **Only finished files:** a file is only taken over once its size and modification time haven't changed over two checks – scanners write slowly.
- **Skipped** are hidden and temporary files (`.*`, `~*`, `*.tmp`, `*.part`, `*.crdownload`, `*.partial`, `Thumbs.db`, `desktop.ini`), the NAS systems' folders (`@eaDir`, `#recycle`, `.@__thumb`, `@Recycle`, `.Trash*`) as well as `erledigt/` (also `<e-mail>/erledigt/` and `rolle-<folder name>/erledigt/`) and `fehler/`.
- **Rejected** are empty files and files over 100 MB: they move to **`fehler/`**, with a text file stating the reason next to them; the workbench shows a message. If the [storage space](speicherplatz.md) limit is reached, the file stays and gets its turn as soon as there is space again.
- **Same content:** if folders with the same file already exist, a new post is created anyway (except with *Skip duplicate files*). Its history says "This file is already in Ablago" – without a title, because the post is often seen by more people than the other folder. Where the file is, **Assign** shows to everyone who may read the folder.
- **No double takeover**, not even after a restart or crash in the middle of taking over: the file is only moved or deleted once the post is saved.
- In [maintenance mode](wartungsmodus.md) and during a [restore](wiederherstellen.md), the intake folder rests. If several instances of Ablago run with the same database, only one takes over.

!!! tip "Doesn't watch, but polls"
    Ablago looks regularly instead of waiting for messages from the file system. Such messages don't arrive reliably via SMB/NFS and some Docker mounts.
