# Workbench and overview {#werkbank-und-ubersicht}

The **workbench** only exists in [Administration mode](verwalten.md#der-verwaltungsmodus): user menu → **Administer Ablago**. Afterwards you land on the **overview** – it shows the messages of your own areas. If a link leads you into the workbench (e.g. from an email "Backup failed"), you land exactly there after "Administer Ablago". You can reach the **Library** in this mode at any time via **Library** at the top, for instance to check what a folder contains. At the very top left it says **You are in administration**, with the way back to the Library – so it is clear where you are, even the first time. Below it are the areas you may manage, in groups, ordered by what you want to do right now – manage users, build the Library, data protection, bring in post, back up data, change basic settings or track down an error. At the top is what you need most often after the first setup: users, folder types and views. You usually install **packages** once while setting up; that is why they are at the end of *Build the Library*. Which areas you see depends on the [Template](#werkbank-anpassen):

<!-- bereiche:gruppen -->
| Group | Areas |
| --- | --- |
| **Users and security** | [Users](benutzer.md), [Encryption](verschluesselung.md), [Retention expired](archiv.md#nach-der-frist-aufbewahrung-abgelaufen) (only with archive mode), [Stamps](stempel.md) |
| **Build the Library** | [Folder types](mappentypen.md), [Views](sichten.md), [Number sequences](nummernkreise.md), [Automations](automatisierungen.md), [Automation templates](automatisierungsvorlagen.md), [Tours](rundgaenge.md), [Tips](tipps.md), [Packages](pakete.md), [Demo data](demodaten.md) |
| **Data protection** | [Data protection requests](datenschutz.md#auskunft-erteilen), [Deletion concept](loeschkonzept.md#aus-dem-dms-erzeugen), [Deletion log](datenschutz.md#loschprotokoll) |
| **Post and intake** | [Mailboxes](postfaecher.md), [Intake folder](eingangsordner.md) (only if the folder is mounted), [WebDAV drive](webdav.md), [Synonyms](suche.md#gleichbedeutende-worter) |
| **Back up data** | [Backup](sicherung.md), [Full export](export.md), [Bin](papierkorb.md) |
| **Settings** | [Email and address](installation.md#e-mail-und-adresse), [Limits and warnings](technik.md#last), [Language and region](region.md), [Own organisation](organisation.md), [Settings → Users](benutzerprofile.md), [Sign-in protection](anmeldeschutz.md), [Themes](designs.md), [Database connection](installation.md#datenbank-anbindung) |
| **Maintenance and troubleshooting** | [System health](speicherplatz.md), [Log](fehlersuche.md#protokoll), [Reports](fehlersuche.md#meldungen), [Maintenance](wartungsmodus.md), [User tasks](aufgaben.md#werkbank-aufgaben) |
<!-- /bereiche:gruppen -->

Every setting has exactly one place. The areas' addresses (`/werkbank/sicherung` …) stayed the same when they were re-sorted in version 0.116; bookmarks and a saved selection under *Customise workbench* still apply.

When the workbench was tidied up, some areas were merged: **Restore** is a section under *Backup*, **Technology** is *Version and updates* and the long database accesses are under *System health*, **Maintenance mode** and **Maintenance operations** together under *Maintenance*, **Search** under *Search and full text*, and "Can go" is now called **Retention expired**. What applies to all users (formerly *User profiles* and parts of *Users* and *Sign-in protection*) is under *Settings → Users*, **Region** and **Languages** are together under *Language and region*, and "Tasks" is now called **User tasks** under *Maintenance and troubleshooting*. Old addresses such as `/werkbank/darfweg`, `/werkbank/technik` or `/werkbank/wartungsmodus` lead to the new place. The search field at the top of the bar also finds an area by its old name. **Search and full text** is under [Packages → Included with Ablago](pakete.md#von-ablago-mitgeliefert) as *Text from PDF and text recognition*, as is "Shrink new PDFs automatically" (at *Edit PDF*); `/werkbank/texterkennung` leads there.

Which areas are there you decide under [Customise workbench](#werkbank-anpassen). At the very bottom of the bar are *Support the project* and the link to this manual. On a phone you go in steps, see [The workbench on a phone](#am-handy).

Next to the areas it says how much is set up there – for instance the number of folder types, number sequences, installed packages, active users or open tasks. The numbers are there immediately when you open the workbench and change as soon as you create or delete something in the area. If nothing is set up, no number is shown.

## Finding settings { #einstellungen-suchen }

The workbench has two search fields. On the left in the bar is the **quick search**: a few letters, one click, and you are in the right area. At the top in the header is the **detailed search**: it also searches the explanations and the manual and shows a preview.

### Quick search in the bar { #schnellsuche }

The quick search finds not only areas but also **sections and settings** inside them – in users, packages and folder types as well as for backup, sending emails, region, WebDAV drive and bin. Each result shows its **path**, for instance *Users › Jonas Becker › Stand-in › Absence*, and below it, for settings, the **kind** (switch, number, choice …) and the **current value** ("on, 22 Dec 2026 to 6 Jan 2027"). A section names the settings it contains. One click jumps there and opens the section.

- **Several words** must all occur – in the path, the name or the value: *absent jonas* finds Jonas's absence.
- The **beginning of a word** is enough, from four letters on also part of a word (*mail* finds *Sending emails*); other word forms count too. Upper and lower case and umlauts do not matter.
- **Everyday words** from the [glossary](https://help.ablago.app/benutzer/aktuell/en/begriffe/) count like Ablago's terms: *vacation* finds the absence, *trash* the bin.
- Without results Ablago suggests a similar word (**Did you mean Bin?**); one click searches with it.
- **Tab** completes the last word (*abs* → *Absence*); below it says what Tab would insert.
- The list updates after a short pause in typing. The most precise result comes first, the levels above it follow below.

### Detailed search in the header { #ausfuehrliche-suche }

The field at the top in the middle is the same as in the Library; the **/** key jumps into it. It searches the **path**, the **explanation** and the **current value** of a setting, also views and mailboxes, and the **admin manual** your installation brings along. With [developer mode](https://help.ablago.app/benutzer/aktuell/en/profil/) switched on, the developer manual is added.

A window opens below the field:

- **On the left the results** in three groups: *Settings*, *Entries* (users, packages, folder types, views, mailboxes) and *Manual*. Each group first shows five results and their number; **Show all …** or the filter at the top shows the rest. On the right of a row is the current value; a switch that is off is yellow.
- **On the right the preview** of the selected result: the whole explanation, the value, what is next to it, and the matching page of the manual. You cannot change anything here.
- **Jump there** (or a click on the result) opens the page and briefly highlights the setting. Results in the manual open in a new tab.

You can write the way you speak: *mails are not arriving* finds sending emails and the page about it in the manual. Ablago leaves out words like “not” or “are” and says at the bottom of the window how it understands the search (**Understood as: mails**). Your browser works this out, without AI and without the internet.

**In an area** such as *Packages* the field first searches only there and shows this as **in: Packages**. If there is more elsewhere, it says below how many results are outside; one click searches the whole workbench. The **×** on the area or Backspace in the empty field also removes the area.

The arrow keys select a result, **Enter** jumps there, **Esc** or a click elsewhere closes the window.

### What the search does not show { #suche-geheimnisse }

Neither search finds or shows secrets such as passwords, only whether one is **set**. Anyone who administers only some areas finds only their settings and entries.

## How you work in the workbench {#so-arbeitest-du-in-der-werkbank}

Areas in which you create and edit something – whether there are many entries or few: folder types, views, number sequences, automations, packages, users, data protection requests, stamps, tasks, designs, mailboxes – and lists you look through – bin, log and reports – have **three parts**: if you choose an area on the left, its list is in the middle and the form of the chosen entry on the right; the green button at the top of the list creates one – it names what you create (**+ Folder type**, **+ View**, **+ User** …).

### Searching and filtering in the middle { #suchen-und-filtern }

Above the lists in the middle is the same **search field as in the Library**, below it the list's filters and the number of results – for folder types, views, number sequences, data protection requests and reports; tasks and the log use the search field with their filters. The search runs as you type, ignores upper and lower case and knows umlaut variants: “kuendigen” and “kundigen” find “kündigen”. Several words must all occur. The **×** in the field or **Esc** clears it.

Under every result it says **where** Ablago found the word – the area in bold, then the passage with the word highlighted, e.g. “Field “Cancel by” · help text: … the date by which you have to **cancel** …”. More than two places are summed up as “+ 3 more”. A match in the name is highlighted in the name itself. If the search finds nothing, **Reset search and filters** resets everything.

Where entries come from [packages](pakete.md), there is the filter **Package**: *All*, *Own (no package)* or one package, e.g. only *Household*. Built-in entries such as the folder types *User*, *Post* and *Role* are under *Ablago (built in)*, not among your own. You can choose the packages that occur in the list. Search and filter work together; the number of results shows the outcome.

The **search box at the top, in the header** searches the workbench itself here, see [Detailed search](#ausfuehrliche-suche). The **assistant** is here too, at the bottom right in the same place as in the library – on a phone as well, with its own strip at the bottom: under **Manual** it searches the **admin manual** in the Workbench (the user manual in the Library), without the internet, in the manual your installation brings along; plus **Tips** and, with an answering package, **Ask** ([User manual: Assistant](https://help.ablago.app/benutzer/aktuell/en/assistent/)).

All other areas have **two parts**: the areas on the left, the whole page on the right. Small or read-only lists – for instance the long database accesses, the blocked addresses, the existing exports or the latest accesses to the WebDAV drive – are there as a section of their own with a fixed height that you scroll.

Every form ends with the same bar, which stays visible at the bottom when scrolling: on the right the main button with the subject in its name – for instance **Create number sequence** or **Save mailbox** –, to its left **Discard**:

- **Creating:** **Discard draft** closes the form without creating anything, and you are back in the list.
- **Editing:** **Discard changes** resets all fields to the saved state. Both buttons only work once you have changed something; until then the bar says "Unsaved changes".
- **Esc** in the form acts like Discard. If you have changed something, Ablago asks first.
- If you click another entry or area with unsaved changes or close the tab, Ablago asks whether you want to discard the changes.

Buttons such as **Test connection** or **Check now** are above it in the form; on the left of the bar, where it exists, is **Delete** or **Remove**. While such a button is working it shows “Working …”; the result appears right below it, not at the top of the page.

To **create** something, every list has a green button at the top right that names the item – in the Workbench **+ Folder type**, **+ Number sequence**, **+ Template** …, in the Library for example **+ Contract**.

### When a job is done { #auftrag-fertig }

Some things run for a while in the background – **Back up now**, the [full export](export.md), *Assign numbers retrospectively*, *Check all files* … You can leave the page and carry on. If a job you started yourself runs for longer than about half a minute, Ablago quietly lets you know when it is done:

- **A quiet line at the top**, wherever you are – in the Workbench, in the Library and under My account: “Done: Full export” with **View**. It disappears by itself after a few seconds. If the job **failed**, the line is yellow, gives the reason and stays until you close it or open the page.
- **“done” next to the area** in the Workbench sidebar (yellow “error” if it failed), until you open the area once.
- **The dot in the tab** while the line is showing – if [New items in the tab](https://help.ablago.app/benutzer/aktuell/en/profil/#im-tab) is on.
- **The browser notification**, if you switched it on for this device ([My account → Notifications → In the browser](https://help.ablago.app/benutzer/aktuell/en/profil/#browser-meldung)) and Ablago is in the background. It only says “The backup is done” or “Your job in the Workbench is done” – no title, because a job can name a person (“Access request for …”) and the notification also appears on the lock screen.

If you are on the job’s page, you see the end there and no notice comes. Only the tab in which you started the job reports it, and only while it is open – without any third-party push service and without email. While the tab is in the background, the browser checks less often, so the notice can come up to a minute later. If you end admin mode before the job is done, there is no notice. That a backup **failed** you also learn [by email](sicherung.md#hinweise-bei-problemen), as before.

## The workbench on a phone { #am-handy }

On a phone the workbench uses the screen for the content. What it looks like depends on the **width**, not on the device: up to 767 pixels – any phone – you get the phone view; an **iPad in portrait** (from 768 pixels) and in landscape shows the full workbench as on a computer. Turn the device and the view changes with it. On an iPad in portrait (768 to 820 pixels) the bar with the areas starts collapsed so that the list and the page have room; the narrow tab on the left expands it, and it then stays that way. There is no separate template for the phone: your [template](#werkbank-anpassen) applies on all devices.

You go in steps, as in the settings of a phone:

1. **Areas** – on the overview via **Areas ›** at the top. Below the search field come the areas **on the go** first: overview, system status, backup, mailboxes, maintenance, users, encryption (with the emergency sheet) and packages – what you need when something is stuck while you are out. Below that, **All areas** holds the rest, by group: tap a group, for instance *Build the Library*, and its areas appear below. At the very bottom are hidden areas to expand, *Customise workbench*, *Support the project* and the link to this manual.
2. **List or page** – without the areas above it, the content starts at the top. Above it there is only the way back: **‹ Build the Library** leads to the areas with this group, for the areas on the go **‹ Areas**.
3. **Entry** – in collections such as folder types or users; **‹ To the list** leads back.

On a phone **nothing is locked**: every area stays reachable, also through the quick search and the magnifier in the header. There you tap a result, first see its preview and then jump there. Setting up folder types, automations or packages works on a phone too, but is easier on a computer or tablet. At the top, as on a computer, is the quiet line of [administration mode](verwalten.md#der-verwaltungsmodus).

### What works on a phone { #was-am-handy-geht }

What you need on the go when something is wrong is **fully usable** on a phone – every field reachable, large touch targets, nothing wider than the screen, the result right next to the button:

| Task | Where |
|---|---|
| Check that everything is running | **Overview**; on a phone **System status** shows load and storage first, the thresholds after that |
| React to a message | **Overview**, e.g. after “Backup failed” back up again under **Backup** |
| Act right away | **Backup** → **Back up now**; **Mailboxes** → **Fetch now**; **Maintenance** → **Lock immediately** or **End maintenance**, on a phone right below the status |
| Users | create; **Lock access** (for instance when a phone is lost) and **Sign out everywhere** at the top of the user; **Create password link** under *Sign-in and security* |
| Emergency | **Encryption** with the emergency sheet; emergency access under **Sign-in protection**; confirm administration |
| Packages | **install** from the catalogue – preview, confirm permissions, done, with the package's defaults |

**Protected just as on a computer:** sensitive actions ask the same question on a phone – the focus starts on **Cancel** – and need the same fresh sign-in as on a computer, for instance when you loosen sign-in protection. With a passkey (such as Face ID) that takes one tap; a phone is never checked less.

On a phone the introduction of a page is a single line; **More** shows the whole text.

Pages for building – folder types, views, number sequences, automations and their templates, tours, tips, stamps and designs – work on a phone too. At the top a quiet line then says “Easier on a computer or tablet.”; nothing is locked or redirected.

## Overview {#ubersicht}

The workbench begins with the **overview**. It is split in two like the start page of the Library: the areas on the left, the overview itself wide on the right – on a phone the overview alone, where **Areas ›** at the top leads to the areas. At the very top is the card **[What Ablago may do](was-ablago-darf.md)** with your two answers and **Change …**. Below it are the **tiles**: first **To do for you** with the number of open notes below (and how many of them are warnings, the same number as at *Overview* in the sidebar) – a click jumps to them. Then the text recognition queue, bin, reports, collection (folders, documents, storage, users and the **tasks open in the library**, the open tasks of the users) and version. That way you first see what you yourself should do.

Below them, under **Notes**, are the **messages**, each exactly once: one or two sentences, below them a button with the action (such as **Set up email**) and next to it **Acknowledge** (for plain notices **Hide**) – **No, thanks** only where the note really asks a question. **This also applies to areas that are hidden in your template.** They are sorted by severity:

1. **Red – critical:** something isn't working here or data is at risk. You have to deal with it.
2. **Yellow – warning:** something is missing or set up in a risky way.
3. **Notice:** a recommendation or something to catch up on.

Within a level, messages with a date (e.g. a failed backup) come first, newest first. If everything is set up, it says "Everything set up".

![Workbench → Overview](bilder/werkbank-uebersicht.png)

When you come back to the overview after an action – or bring the tab to the front again – it reloads its notes by itself; whatever is done disappears. You no longer need **Reload** at the top right for that; it stays for the impatient.

**Errors in the configuration** are collected: each time the overview loads, Ablago checks whether saved views, number ranges, stamps and folder types are still right and whether the person for [tasks without a recipient](benutzerprofile.md#aufgaben-ohne-empfanger) can still receive them. Errors of the same kind are **one** notice, e.g. "3 views with conditions that have no effect", with the names as links straight to the place where you fix them. They count in the tile **To do for you**. You only see what you may administer; views keep working for everyone else.

**Recommended packages** appear as **one** note: one row per missing package with a sentence on what it is for (text recognition: so scans become searchable; notifications: daily summary, post for you) and **Install**; below that **Install all recommended**: this opens the [package list](pakete.md#mehrere-pakete-auswaehlen) with all available packages, the recommended ones already ticked. Installed packages disappear from the list; once all are there, the note disappears. Migration notes such as "Text recognition is now a package" only appear in installations that come from an older version, not after a fresh setup.

The number after *Overview* in the bar names the red and yellow messages still open – without notices and without deliberately accepted ones.

### Deliberately accepting warnings { #bewusst-akzeptieren }

Some warnings you accept deliberately, for instance "The backup folder is not a volume of its own" in a test installation. So that it doesn't stay at the top forever, choose **Acknowledge** on the message – for a plain notice the button is called **Hide**. It takes effect immediately; for a few seconds **Undo** is shown at the top in case you clicked by mistake. A reason is optional: **Add a reason** right afterwards or later in the list at the bottom.

- The message moves into the collapsed section **Deliberately accepted (…)** at the very bottom. There it says who accepted it when and with what reason; if there is none, **Add a reason** is shown there. With **Show again** you bring it back to the top.
- The [log](fehlersuche.md#protokoll) records every accepting and showing again (module *werkbank*, with the message's identifier from the table below).
- **If the situation changes, the message is back at the top:** when it becomes more severe (a notice becomes yellow, yellow becomes red) or when it was fixed and the same cause occurs again.
- **Red messages can't be accepted.** They have to be dealt with.

Accepted messages apply to everyone who manages this installation.

Two notices you close with a button of their own instead – they don't come back afterwards (both only with "Full administration", in the log with your name):

- **"Good if someone else can manage, in case you're not around."** After setup, Ablago recommends a second person with management permission as long as only one person may manage. **Invite person** leads to *Users → New*; the person gets an invitation link, then you tick **May manage Ablago** for them (see [Who may manage Ablago?](verwalten.md)). If you don't want that, choose **No, thanks** – then the notice stays away for good.
- **"Emergency access was used …"** is shown in red at the top after someone set a new password with the emergency code from the emergency sheet ([I can't get in any more](was-ist-passiert.md#kein-zugang)). With **Read** it disappears.

### All messages of the overview { #meldungen }

| Message | Severity | Identifier in the log |
| --- | --- | --- |
| Emergency access is active (RESCUE file) | red | `notfallzugang` |
| Emergency access was used with the emergency code – until "Read" | red | `notfallzugang.benutzt` |
| Is this your reverse proxy? Requests arrive with the gateway address of the Docker network ([Behind a reverse proxy](anmeldeschutz.md#reverse-proxy)) | yellow | `proxy.unbestaetigt` |
| ABLAGO_TRUST_PROXY names a whole network instead of your proxy's address: requests come directly from the gateway, and the network covers it ([Behind a reverse proxy](anmeldeschutz.md#reverse-proxy)) | yellow | `proxy.netz` |
| Your Ablago address starts with `http://` and is on the internet – passwords then travel unencrypted ([HTTPS and certificates](installation.md#https-und-zertifikate)) | note | `adresse.ohne-https` |
| PUID and PGID are missing – data folders on a NAS folder now belong to the default 1000:1000 ([Without administrator rights](aktualisieren.md#ohne-root)) | yellow | `kennung.puid` |
| The password is switched off – anyone on the network gets in without signing in ([How you sign in](anmeldeschutz.md#schutzart)) | yellow | `anmeldung.ohne-passwort` |
| Storage limit reached | red | `speicherplatz.grenze` |
| Storage space is getting tight | yellow | `speicherplatz.knapp` |
| Enough space again – end maintenance? | yellow | `speicherplatz.wartung-beenden` |
| Automations paused | red | `automatisierung.angehalten` |
| Planned runs paused (the person may no longer carry them out) | yellow | `ablaeufe.angehalten` |
| Automations with failed runs | yellow | `automatisierung.fehlgeschlagen` |
| Reminders taken over on the update | notice | `automatisierung.umgezogen` |
| Package "Notifications" installed, but no daily summary switched on (if the package is missing, it is under "Recommended packages") | notice | `automatisierung.ohne-benachrichtigungen` |
| No switched-on automation “Post for you” (package older than 1.3.0 or switched off) | notice | `automatisierung.ohne-post-fuer-dich` |
| Addresses accept [calls from outside](automatisierungen.md#aufruf-von-aussen) – with **Switch all off** instead of “Hide” | notice | `automatisierung.aufrufe` |
| CPU or memory above 90 % for 5 minutes | yellow | `auslastung` |
| Bottleneck (waiting time, connections, workers, overload) | yellow | `engpass` |
| Search extensions missing or in the wrong place | yellow | `erweiterungen` |
| Maintenance mode announced or active; active with "Maintenance mode: nothing goes in or out" ([what rests](wartungsmodus.md#nichts-geht-rein-oder-raus)) | yellow | `wartung` |
| No key for passwords yet | yellow | `tresor.fehlt` |
| The key for passwords is missing | red | `tresor.verloren` |
| The key file doesn't match | red | `tresor.falsch` |
| The key file is not on a volume of its own | yellow | `tresor.volume` |
| Passwords unreadable or unencrypted | yellow | `tresor.betroffen` |
| Mailbox: sign-in expired or revoked | red | `postfach.abgelaufen` |
| Mailbox not signed in yet | yellow | `postfach.anmelden` |
| The last backup failed | red | `sicherung.fehler` |
| There is no backup yet | yellow | `sicherung.keine` |
| The last backup is older than 2 days | yellow | `sicherung.alt` |
| The emergency sheet is missing, belongs to an earlier key, has no emergency code yet or its emergency code was used (button **Go to emergency sheet** leads to [Encryption](verschluesselung.md#notfallblatt)) | yellow | `sicherung.notfallblatt` |
| The last test restore failed | red | `sicherung.probe-fehler` |
| Test restore missing or old | notice | `sicherung.probe` |
| The backup folder is not a volume of its own | yellow | `sicherung.volume` |
| Backups on the same disk as the documents | notice | `sicherung.gleiche-platte` |
| After a new setup: next step, set up an off-site copy ([First backup](sicherung.md#erste-sicherung); then replaces the "same disk" notice) | notice (yellow on the same disk) | `sicherung.ausser-haus` |
| The first backup after setup or its test failed – the cause is shown under Workbench → Backup | red | `sicherung.erste-fehler` |
| Off-site backup failed | red | `sicherung.extern-fehler` |
| Off-site backup more than 2 days behind | yellow | `sicherung.extern-alt` |
| “Keep only the newest locally” currently not in effect | yellow | `sicherung.nur-neueste` |
| The [export folder](export.md#export-ordner) is inside the backup folder | red | `export.im-sicherungsordner` |
| Exports moved out of the backup folder on the update | notice (red if something was left behind) | `export.umzug` |
| dms-komplett: the database is only stored inside the container (`/data/postgres` without a volume) and would be lost with the next update – [rescue the data](https://help.ablago.app/installieren/aktuell/en/komplett/#datenbank-retten) | red | `datenbank.ohne-volume` |
| ABLAGO_DATABASE_URL differs from the database connection | yellow | `anbindung.abweichend` |
| Database connection changed, restart needed | yellow | `anbindung.neustart` |
| Ablago still logs in to the database with MD5 – [switch to SCRAM](installation.md#scram); also in the system status | yellow | `datenbank.md5` |
| ABLAGO_LASTTEST in a real installation | yellow | `lasttest` |
| [Demo data](demodaten.md) is loaded (until you remove it) | notice | `demodaten` |
| Package still needs settings | yellow | `paket-einstellungen` |
| Request for a package – a family member asked for it under [Report](fehlersuche.md#meldungen) or in “New post”; **View package** leads to installing it | notice | `paket.bitte` |
| Packages paused – each with the reason in words ([Pausing](pakete.md#anhalten)) | yellow | `pakete.angehalten` |
| Errors are piling up for a package – one per package, with the kind of error in words ([Activity](pakete.md#fehler-gehaeuft)) | yellow | `paket-fehler` |
| Packages not complete – solutions on the package ([Damaged package](pakete.md#beschaedigt)) | yellow | `pakete.beschaedigt` |
| So far only these folder types may go to services on the network – allow all? (once, for existing installations with “Also helpers that use services on the network” and their previous list; “Hide”) | notice | `ki.typen` |
| Assigning post automatically now follows “What Ablago may do” (once, for existing installations with folder types whose switch was off; “View exceptions”, “Hide”) | notice | `post.zuordnen` |
| New: What Ablago may do – please take a look once (once after the update; “Hide”) | notice | `darf.neu` |
| May Ablago now load missing packages by itself? ([once](was-ablago-darf.md#fehlende-pakete), if “Do everything” was chosen before the update; “Agree”) | notice | `pakete.bei-bedarf` |
| Add Region Deutschland? ([depending on “What Ablago may do”](was-ablago-darf.md#region-deutschland); “Install”, “No, thanks”) | notice | `region.angebot` |
| Region Deutschland is now included (Ablago installed it after the update; “View package”, “Hide”) | notice | `region.installiert` |
| Skipped during setup (address and email sending; packages are under "Recommended packages") | notice | `einrichtung` |
| Good if someone else can manage – only one person may manage | notice | `verwaltung.zweite-person` |
| New since version … (after every update; “View” opens [What’s new](aktualisieren.md#was-ist-neu), “Hide” applies to everyone in administration) | notice | `version.neu` |
| Environment variables that are no longer needed (each with a reason) | notice | `variablen` |
| Email sending is not set up | yellow | `mail` |
| Recommended packages: text recognition, notifications – **Install** per row | notice (yellow as soon as scans wait for text recognition) | `pakete.empfohlen` |
| Open reports: errors and wishes | yellow | `fehlermeldungen` |
| Intake folder: files older than the limit (default 180 days) | yellow | `eingangsordner.alt` |
| Intake folder: all files together above the limit (default 2 GB) | yellow | `eingangsordner.groesse` |
| Intake folder: files in `fehler/` | yellow | `eingangsordner.fehler` |
| Intake folder: more files than the limit (default 100) | yellow | `eingangsordner.anzahl` |
| Intake folder: folder belongs to no user (post without “To”) | yellow | `eingangsordner.ohne-person` |
| Intake folder: a person’s folder could not be renamed after the e-mail address changed | yellow | `eingangsordner.umbenennen` |
| Text recognition is now a package (only after an update from an older version) | notice (yellow as soon as scans are waiting) | `texterkennung.paket` |
| Documents with an error in text recognition | yellow | `texterkennung.fehler` |
| At least 3 text recognition jobs cancelled within 24 hours because of the [time limit](texterkennung.md#zeitgrenze) | yellow | `texterkennung.zeitgrenze` |
| A tool for reading PDFs is missing: no text from PDFs, no page images ([Built-in tools](fehlersuche.md#werkzeuge); button **View and check again**) | red | `werkzeug.fehlt:poppler` |
| A tool for editing PDFs is missing: protected PDFs can't be unlocked, shrinking works less well ([Built-in tools](fehlersuche.md#werkzeuge)) | yellow | `werkzeug.fehlt:qpdf` |
| Fonts for PDFs are missing: PDFs without embedded fonts show no text in page images, thumbnails and the archive version ([Built-in tools](fehlersuche.md#werkzeuge)) | yellow | `schriften.fehlen` |
| Document files are missing from the storage folder (e.g. `/data/files` without a volume) – details in the log, module *Documents* | red | `dateien.fehlen` |
| "Check all files" (by hand or [on a schedule](archiv.md#alle-dateien-prufen-zeitplan)) found deviations | red | `dateien.befund` |
| Nobody gets the tasks without a recipient | notice | `aufgabenempfaenger` |
| The person for [tasks without a recipient](benutzerprofile.md#aufgaben-ohne-empfanger) can no longer receive them | yellow | `konfiguration.aufgabenempfaenger` |
| [Views](sichten.md#bedingungen) with conditions that have no effect, e.g. on a deleted field | yellow | `konfiguration.bedingungen` |
| Views with faulty permissions | yellow | `konfiguration.sichtrechte` |
| [Number ranges](nummernkreise.md) with an invalid pattern | yellow | `konfiguration.nummernkreise` |
| [Stamps](stempel.md) with errors, e.g. an unknown placeholder | yellow | `konfiguration.stempel` |
| [Folder types](mappentypen.md) with errors, e.g. a link to a deleted folder type | yellow | `konfiguration.typen` |
| Tasks with people without read permission | yellow | `aufgaben.ohne-leserecht` |
| Tasks without a recipient | notice | `aufgaben.ohne-empfaenger` |
| Folders that don't fit the definition | notice | `mappen.unpassend` |

For messages that exist per mailbox, package, emergency access, used emergency code, intake folder subfolder or skipped step, the identifier in the log is followed by a colon and the id, e.g. `postfach.anmelden:…`.

## Customising the workbench { #werkbank-anpassen }

Not everyone needs every area. A household may never touch number sequences, mailboxes or the technical log. Under **Customise workbench** (at the very bottom of the bar) you decide which areas are on the left and in which order. This applies to everyone who manages. Each person only sees the areas they may manage – showing an area never opens it to someone who may not manage it (see [management rights](verwalten.md#der-verwaltungsmodus)).

!!! info "Hiding doesn't switch anything off"
    A hidden area keeps running. A mailbox keeps collecting post, the backup keeps running. Direct links, the help and the overview's buttons still lead there. **Notices always get through:** if a hidden area has a problem, for example "Backup too old", it is in the overview, and the area appears with its notice in the bar.

At the top you pick the **level for everyone** from the list – five, ascending; each includes the previous one:

- **Beginner**: only the essentials – users, packages, demo data, backup and bin. Default for purely private use. If another area needs your help, it appears by itself.
- **Household**: adds what a household sets up itself – folder types, views, automations, post and intake, search, the settings, encryption, system status, log and maintenance.
- **Self-employed**: adds number sequences, retention expired and data protection – for the self-employed and landlords. Default if you use Ablago both at home and for work.
- **Business**: adds themes and tours – for businesses with several people. Default if you use Ablago only for work. If you have already written your own tours or switched off an included one, “Tours” stays in the bar at a smaller level too.
- **Everything**: every area, including the database connection and data for measurements. It stays like this for older installations until you choose something else.

You choose the level in the setup wizard in the step “Use” and later here. Existing installations keep their template (Household, Business or Everything).

<!-- bereiche:stufen -->
| Area | Beginner | Household | Self-employed | Business | Everything |
| --- | :-: | :-: | :-: | :-: | :-: |
| Overview | ● | ● | ● | ● | ● |
| [Users](benutzer.md) | ● | ● | ● | ● | ● |
| [Encryption](verschluesselung.md) |   | ● | ● | ● | ● |
| [Retention expired](archiv.md#nach-der-frist-aufbewahrung-abgelaufen) |   |   | ● | ● | ● |
| [Stamps](stempel.md) |   | ● | ● | ● | ● |
| [Folder types](mappentypen.md) |   | ● | ● | ● | ● |
| [Views](sichten.md) |   | ● | ● | ● | ● |
| [Number sequences](nummernkreise.md) |   |   | ● | ● | ● |
| [Automations](automatisierungen.md) |   | ● | ● | ● | ● |
| [Automation templates](automatisierungsvorlagen.md) |   | ● | ● | ● | ● |
| [Tours](rundgaenge.md) |   |   |   | ● | ● |
| [Tips](tipps.md) |   | ● | ● | ● | ● |
| [Packages](pakete.md) | ● | ● | ● | ● | ● |
| [Demo data](demodaten.md) | ● | ● | ● | ● | ● |
| [Data protection requests](datenschutz.md#auskunft-erteilen) |   |   | ● | ● | ● |
| [Deletion concept](loeschkonzept.md#aus-dem-dms-erzeugen) |   |   | ● | ● | ● |
| [Deletion log](datenschutz.md#loschprotokoll) |   |   | ● | ● | ● |
| [Mailboxes](postfaecher.md) |   | ● | ● | ● | ● |
| [Intake folder](eingangsordner.md) |   | ● | ● | ● | ● |
| [WebDAV drive](webdav.md) |   | ● | ● | ● | ● |
| [Synonyms](suche.md#gleichbedeutende-worter) |   | ● | ● | ● | ● |
| [Backup](sicherung.md) | ● | ● | ● | ● | ● |
| [Full export](export.md) |   | ● | ● | ● | ● |
| [Bin](papierkorb.md) | ● | ● | ● | ● | ● |
| [Email and address](installation.md#e-mail-und-adresse) |   | ● | ● | ● | ● |
| [Limits and warnings](technik.md#last) |   | ● | ● | ● | ● |
| [Language and region](region.md) |   | ● | ● | ● | ● |
| [Own organisation](organisation.md) |   | ● | ● | ● | ● |
| [Settings → Users](benutzerprofile.md) |   | ● | ● | ● | ● |
| [Sign-in protection](anmeldeschutz.md) |   | ● | ● | ● | ● |
| [Themes](designs.md) |   |   |   | ● | ● |
| [Database connection](installation.md#datenbank-anbindung) |   |   |   |   | ● |
| [System health](speicherplatz.md) |   | ● | ● | ● | ● |
| [Log](fehlersuche.md#protokoll) |   | ● | ● | ● | ● |
| [Reports](fehlersuche.md#meldungen) |   | ● | ● | ● | ● |
| [Maintenance](wartungsmodus.md) |   | ● | ● | ● | ● |
| [User tasks](aufgaben.md#werkbank-aufgaben) |   | ● | ● | ● | ● |
| **Number** | **6** | **29** | **34** | **36** | **37** |
<!-- /bereiche:stufen -->

The data protection areas also follow only the level (from Self-employed) and your own shows and hides – whether Ablago is used for work does not matter for the bar. It still decides whether your own organisation appears in disclosures.

Below are the groups with their areas. Per area you show or hide it with the **in the sidebar** switch, deviating from the level.

**Order:** use the handle to drag a whole group up or down, for example *Build the Library* before *Users and security*. Within a group you sort the areas the same way, for example *Example Library* before *Packages*. An area always stays in its group – the groups' composition is fixed so that help and manual fit every workbench. Without a mouse, use **Alt + arrow up/down** on the handle. **Original order** restores the shipped one. After an update a new area appears at the end of its group. On a phone the most important areas stay fixed at the top; the groups below follow your order.

A level of your own per person (“My sidebar”) and “only for me” no longer exist. Whatever individual people had shown for themselves is, since the update, in the bar for everyone who may manage that area. The level only orders the bar and is not a permission.

If a hidden area is set up, for instance a mailbox or sign-in via a provider, it says "set up, but hidden". At the bottom of the bar the button **Show … hidden areas** shows them all for the moment, in italics and without changing a setting. **Hide hidden areas** puts them away again.

![Workbench → Customise workbench](bilder/werkbank-anpassen.png)

### Which area do I need for what? {#welchen-bereich-brauche-ich-wofur}

<!-- bereiche:wofuer -->
| Area | What for | Level |
| --- | --- | --- |
| [Users](benutzer.md) | Create users and roles | from Beginner |
| [Encryption](verschluesselung.md) | The key for passwords and backups | from Household |
| [Retention expired](archiv.md#nach-der-frist-aufbewahrung-abgelaufen) | Check and delete folders whose retention period has expired (only with archive mode) | from Self-employed |
| [Stamps](stempel.md) | Templates for stamps and watermarks when passing on | from Household |
| [Folder types](mappentypen.md) | Build your own kinds of folders | from Household |
| [Views](sichten.md) | Arrange the collections on the left in the library | from Household |
| [Number sequences](nummernkreise.md) | Sequential numbers, e.g. for invoices | from Self-employed |
| [Automations](automatisierungen.md) | Set up procedures following the pattern When – And – Then: on an event or date set fields or give someone a task | from Household |
| [Automation templates](automatisierungsvorlagen.md) | Templates for runs on a folder: “Assign task”, “Remind”, follow-up – when they run, who gets the task and what is asked when applying them | from Household |
| [Tours](rundgaenge.md) | When your business wants to write its own tours or switch tours on or off – short guided tours of the real interface. | from Business |
| [Tips](tipps.md) | When you want to adapt tips to the way you work, write your own or switch some off. | from Household |
| [Packages](pakete.md) | Install ready-made folder types and views | from Beginner |
| [Demo data](demodaten.md) | Load invented, consistent documents to try out and remove them again | from Beginner |
| [Data protection requests](datenschutz.md#auskunft-erteilen) | Access requests under Art. 15 GDPR for customers, tenants and contacts: request, create, deliver, evidence | from Self-employed |
| [Deletion concept](loeschkonzept.md#aus-dem-dms-erzeugen) | Create a deletion concept: close gaps and set which folder types contain personal data | from Self-employed |
| [Deletion log](datenschutz.md#loschprotokoll) | Evidence of what was deleted when – view, filter, export as PDF or CSV | from Self-employed |
| [Mailboxes](postfaecher.md) | Fetch post from an email account | from Household |
| [Intake folder](eingangsordner.md) | Take over scans from a folder | from Household |
| [WebDAV drive](webdav.md) | Connect the library in Explorer, Finder or the Files app and drop files into it | from Household |
| [Synonyms](suche.md#gleichbedeutende-worter) | Groups of words the search treats alike (e.g. car, vehicle, auto): add your own, view those from packages | from Household |
| [Backup](sicherung.md) | Set up, check and restore backups | from Beginner |
| [Full export](export.md) | Take all data with you in open formats | from Household |
| [Bin](papierkorb.md) | Bring back deleted folders | from Beginner |
| [Email and address](installation.md#e-mail-und-adresse) | Email sending and Ablago’s address | from Household |
| [Limits and warnings](technik.md#last) | Set when Ablago warns or holds back: storage space, long database accesses, prices and budget of the AI | from Household |
| [Language and region](region.md) | Country, federal state, time zone and formats – for public holidays, “today”, times, dates, numbers, phone numbers and the first day of the week; plus the allowed languages | from Household |
| [Own organisation](organisation.md) | Whether the Library is also used for work, plus name, address and controllers of your own business – kept at the organisation in the Library | from Household |
| [Settings → Users](benutzerprofile.md) | What applies to all users: what they may do themselves, profile, tasks without recipient, own export and the sign-in type | from Household |
| [Sign-in protection](anmeldeschutz.md) | Sign out after inactivity, require two-factor, sign-in through a provider, locked addresses | from Household |
| [Themes](designs.md) | Logo, colours and custom CSS | from Business |
| [Database connection](installation.md#datenbank-anbindung) | The connection to the database | Everything only |
| [System health](speicherplatz.md) | See how the server is doing: storage, shrink PDFs, load of CPU, memory, network and database, version and updates | from Household |
| [Log](fehlersuche.md#protokoll) | Read the technical log | from Household |
| [Reports](fehlersuche.md#meldungen) | What users report: errors, package requests, wishes | from Household |
| [Maintenance](wartungsmodus.md) | Temporarily lock users out (maintenance mode) and one-off upkeep work | from Household |
| [User tasks](aufgaben.md#werkbank-aufgaben) | Keep an eye on the tasks of all users and pass them on when something is left lying | from Household |
<!-- /bereiche:wofuer -->
