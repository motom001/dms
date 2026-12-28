# Archive mode and retention {#archivmodus-und-aufbewahrung}

Some receipts you have to keep: in Germany, tradespeople's invoices privately for 2 years (§ 14b UStG); with bookkeeping or a cash-basis accounting, accounting receipts for 8 years (since 2025), books for 10 years, business letters for 6 years – each from the end of the calendar year. **Archive mode** keeps such folders unchangeable until the end of their period and tells you afterwards what may go.

--8<-- "ausgeblendet-organisation.md"

!!! tip "Readable over many years"
    Three things help documents stay readable throughout the whole period: the [archive version (PDF/A)](texterkennung.md#archivfassung-pdfa), a format that any program will still open in many years; [Check all files](#alle-dateien-prufen), which compares every file with its checksum; and the [full export](export.md), a copy in open formats that you can read without Ablago.

!!! warning "Supports – replaces nothing"
    Archive mode **supports retention in line with the GoBD**. There is no official "GoBD certificate" for software: it only becomes proper through software, procedure and a **procedure documentation** together (you'll find a template under [Procedure documentation](verfahrensdokumentation.md)). It replaces neither this nor tax advice.

## Switching on {#einschalten}

In the folder type under **Archive mode**:

- **Switch on archive mode** (default: off).
- **Retention period** in years: suggestions 2, 6, 8, 10 or your own number (up to 30).
- **Reference date:** which date field counts, e.g. *Invoice date*; without a field, the folder's creation date. The period runs until **31.12.** of the reference year plus the years – an invoice of 2 March 2026 with 8 years thus until 31.12.2034.
- **If ‹reference date› is empty** (only with a date field): **from the creation date (as before)** or **doesn't expire yet** – see [below](#ist-der-stichtag-leer).

This also applies immediately to existing folders, but **never makes** their period **shorter** – see [The period stays with the folder](#frist-an-der-mappe). When switching on and changing, Ablago shows how many folders are affected, how many of them would already "may go" and for how many the date field is empty. Switching on, changing and switching off are recorded in the [log](fehlersuche.md#protokoll) – only when **saving** the folder type, with the state before and after (on/off, period, reference date, and "if the reference date is empty" as soon as one side is "doesn't expire yet"); trying things out in the editor without saving leaves no entry. Each of these changes is also recorded permanently in the [deletion log](datenschutz.md#loschprotokoll). Switching off asks first.

### If the reference date is empty { #ist-der-stichtag-leer }

For some things the reference date is only known later: a contract runs until it is ended; a documentation version applies until it is replaced. You set what applies while a folder's date field is empty:

- **from the creation date (as before)** – the default. The period runs from the folder's creation date; existing folder types stay like this.
- **doesn't expire yet** – the folder is locked as within the period, but there is no end yet. The folder shows **Archive · keep, period starts with ‹reference date field›**, and it doesn't appear under "Retention expired". Once the field is filled in, the period starts from that date (31.12. of the year plus the years, as above) – this is recorded in the folder's history, as is emptying it again.

Example: a tenancy agreement with the reference date *Ended on* and 6 years is kept while it runs; if it ends on 30.6.2027, it must be kept until 31.12.2033.

## During the period {#wahrend-der-frist}

- Every folder shows **Archive · keep until 31.12.YYYY**, the list a note **Archive**. If the date field changes, Ablago recalculates – the period can become longer at any time, shorter only within the first 24 hours after the folder was created. This is recorded in the folder's history.
- **No deletion before the end of the period:** neither the folder nor individual documents, not even in administration mode, via multiple selection, bin or the [interface](api.md) (409 with the date, with "doesn't expire yet" with the reference date field). Folders that were already in the bin before switching on stay there until the end of the period and are not emptied automatically.
- **Documents only change as a new version:** [versioning](mappentypen.md#register) is mandatory for all document tabs of the folder type; older versions remain until the end of the period ("only the last N" doesn't apply here).
- **Field changes** remain possible and are recorded in the history as always. The history of these folders is never cleaned up.

### The period stays with the folder { #frist-an-der-mappe }

Every folder carries its own retention period. The folder type sets it, but no longer takes it away:

- **Setting changed:** a longer period also applies to existing folders. A shorter one applies only to new ones. If you switch archive mode off, existing folders keep their period and new ones get none. You can't delete a folder type that has such folders.
- **Date changed:** a later reference date extends the period. Within the **first 24 hours** after creating the folder you can freely correct a typo in the date; the period then follows in both directions, but never below what you changed on the folder type after the folder was created. After that, a different date no longer makes it shorter.
- **When updating to this version**, every folder in archive mode gets the period it showed until then.

### Lifting a period { #frist-aufheben }

Archive mode was on by mistake, or ten years were too many? Whoever has full administration can shorten or lift a period in [administration mode](verwalten.md#der-verwaltungsmodus):

- **One folder:** open it and choose **Lift period …** next to "keep until". Either Ablago **recalculates** by the folder type's current setting, or you lift the period **completely**. The folder can then be deleted right away.
- **All folders of a folder type:** set archive mode correctly or switch it off, and save. Below it you see how many folders keep a different period. **Recalculate periods …** aligns all of them at once.

Both require a fresh sign-in with your password and a **reason**. Who, when, why, the old and the new period are recorded permanently in the [deletion log](datenschutz.md#loschprotokoll). Ablago doesn't ask for a second person. If someone else should always be involved, make that a rule, for example in the [procedure documentation](verfahrensdokumentation.md), and look at the deletion log now and then.

!!! info "Where the lock ends"
    The lock applies to everything that goes through Ablago. Whoever manages the server itself can also reach the database and files, and an older backup brings back an older state. Only a copy in a place the same person can't change helps against that, see [Copies nobody can delete](sicherung.md#schreibgeschuetzt).

<a id="nach-der-frist-darf-weg"></a>

## After the period: "Retention expired" { #nach-der-frist-aufbewahrung-abgelaufen }

Under **Workbench → Retention expired** are all folders from folder types in archive mode whose period has expired, with the date. You choose individual ones or all and delete them – with the bin into it, otherwise permanently. **Nothing is ever deleted automatically.** How archive mode, "Retention expired" and the bin fit together into a locking and deletion concept under the GDPR is described under [Data protection in Ablago](datenschutz.md#sperr-und-loschkonzept-aufsetzen), with a [deletion concept template](loeschkonzept.md).

## Archive mode from a package { #archivmodus-aus-einem-paket }

A [package](pakete.md) can suggest an archive mode for the folder types it **newly creates** – for example "2 years, 10 years when used for work, from *Replaced on*, if it is empty: doesn't expire yet". The preview when installing names it per folder type; with the attribute ["used for work"](organisation.md#nutzung) the longer period applies. Afterwards it is your archive mode: you change it on the folder type like any other.

A package never changes the archive mode of an **existing** folder type – neither installing nor an update shortens the period, switches archive mode off or on, or changes what you have set. Switching on by a package is recorded in the [log](fehlersuche.md#protokoll) with the package.

## Check all files { #alle-dateien-prufen }

Under **Workbench → Maintenance → Maintenance operations → Check all files**, Ablago reads every stored file – including older versions – and compares it with its checksum (SHA-256). Deviations ("content changed", "file missing") are listed with document and folder and in the log. Check this, for example, after moving the storage and before destroying paper.

### On a schedule { #alle-dateien-prufen-zeitplan }

So that immutability is proven regularly (GoBD) without you having to think about it, the check also runs on a **schedule** – in the same section under **Schedule**:

- **Check regularly:** off (default), **monthly** (on the 1st of the month) or **weekly** on a weekday, each at a **time**. Not at the same time as the automatic [backup](sicherung.md#zeitplan-und-aufbewahrung): if it is switched on, there must be at least one hour between the two times.
- The run **doesn't noticeably slow down the archive**: after each file it pauses briefly (at least as long as checking took), and while a backup, a restore or [maintenance mode](wartungsmodus.md) is running, it waits. **Cancel** stops a running check; the next date then starts from the beginning.
- If Ablago restarts, the check **continues** where it was: it records its progress every 25 files. Below it says "Started on …: n of m files checked".
- The **result** goes to the log and the [records](pakete.md#recht-nachweise) (`unveraenderbarkeit.pruefung`) as with a manual run. With **findings**, a red notice appears on the workbench start page and an item in the daily summary to everyone who administers Ablago (with email sending set up). A later run without findings – scheduled or by hand – removes the notice.
- Packages with the right [Read setup](pakete.md#recht-einrichtung) see the schedule under `unveraenderbarkeit.zeitplan` ("aus", "monatlich/03:30" or "woechentlich/6/03:30"); comparing two states shows when it changed.

## Backup {#sicherung}

The archive settings belong to the folder type and are part of every [backup](sicherung.md); after a restore they apply unchanged.
